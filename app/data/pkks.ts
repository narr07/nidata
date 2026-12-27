import type { Field, Template, Values } from './templates'
import type { Block, IsiPoster } from '~/utils/blocks'
import type { Profil } from '~/utils/profil'
import { POSTER } from './poster'
import { S, TITIK, angka, baris, isi, kepsek, kolom, komite, sk, tempatTgl } from './skKerangka'
import { bulanRomawi, hariIni, hariTgl, tahun, tahunAjaranSekarang, tglPanjang } from '~/utils/tanggal'

/**
 * Dokumen bukti PKKS. Kunci `pkks` menunjuk butir instrumen.
 * Data yang harus berasal dari sekolah (tanggal kegiatan, nilai rapor, realisasi dana, hasil kegiatan)
 * sengaja kosong dan tercetak sebagai titik-titik atau ruang tulis tangan.
 */

/* ───────────── pembantu ───────────── */
/** Ruang tulis tangan setinggi n baris (spasi tak terputus supaya tingginya sama di pratinjau dan Word). */
const ruang = (n: number) => Array.from({ length: n }, () => '\u00A0').join('\n')
const isiAtau = (s: string | undefined, n: number) => s?.trim() || ruang(n)
const hariAtau = (iso?: string) => iso ? hariTgl(iso) : TITIK

const h = (text: string): Block => ({ t: 'p', text, bold: true })
const teks = (text: string): Block => ({ t: 'p', text, align: 'justify' })
const nomor = (...items: string[]): Block => ({ t: 'list', style: 'num', items })
const tabel = (head: string[], widths: number[], rows: string[][], tall = false): Block => ({ t: 'table', head, widths, rows, tall })
const bernomor = (head: string[], widths: number[], rows: string[][], tall = false) =>
  tabel(['No', ...head], widths, rows.map((r, i) => [String(i + 1), ...r]), tall)
const formulir = (rows: [string, string][]) => tabel(['Hal', 'Isian'], [32, 68], rows, true)
const halKop: Block[] = [{ t: 'break' }, { t: 'kop' }]
const ttdKepsek = (p: Profil, tgl: string): Block => ({ t: 'sign', right: kepsek(p, tempatTgl(p, tgl)) })

const F = {
  tp: { key: 'tp', label: 'Tahun pelajaran', default: () => tahunAjaranSekarang() } as Field,
  tgl: { key: 'tgl', label: 'Tanggal dokumen', type: 'date', default: () => hariIni() } as Field,
  nomor: (kode: string): Field => ({ key: 'nomor', label: 'Nomor surat', default: p => `${kode}/___/${p.kodeSurat}/${tahun(hariIni())}`, hint: 'Sesuaikan dengan buku agenda dan pola nomor di daerah Anda.' }),
  tglKegiatan: { key: 'tglKegiatan', label: 'Tanggal kegiatan', type: 'date', hint: 'Bila kosong, tercetak titik-titik.' } as Field,
  waktu: { key: 'waktu', label: 'Waktu', default: '08.00 WIB sampai selesai' } as Field,
  tempat: { key: 'tempat', label: 'Tempat', default: p => S(p) } as Field,
}
const kepalaSurat = (p: Profil, v: Values, lampiran: string, perihal: string, yth: string): Block[] => [
  { t: 'kop' },
  { t: 'p', text: tempatTgl(p, v.tgl!), align: 'right' },
  { t: 'meta', rows: [['Nomor', isi(v.nomor)], ['Lampiran', lampiran], ['Perihal', `**${perihal}**`]] },
  { t: 'p', text: `Yth. ${yth}\ndi Tempat` },
  { t: 'p', text: 'Dengan hormat,' },
]

type Dasar = Pick<Template, 'id' | 'judul' | 'deskripsi' | 'fields' | 'build'> & { pkks: string }
const dok = (d: Dasar): Template => ({ kategori: 'PKKS', peran: ['kepsek', 'operator'], ...d })

/* ───────────── 7.4, 9.3 ───────────── */
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

const pengelolaan: Template[] = [
  dok({
    id: 'pkks-realisasi-bos', pkks: '7.4', judul: 'Laporan Realisasi Dana BOS untuk Warga Sekolah',
    deskripsi: 'Ringkasan rencana, belanja, dan sisa dana per bulan. Sisa, jumlah, dan persentase dihitung otomatis.',
    fields: [
      { key: 'ta', label: 'Tahun anggaran', default: () => String(tahun(hariIni())) },
      { key: 'sampai', label: 'Keadaan sampai dengan', type: 'date', default: () => hariIni() },
      F.tgl,
      { key: 'rincian', label: 'Rencana dan belanja per bulan', type: 'textarea', kolom: ['Bulan', 'Rencana RKAS (Rp)', 'Sudah dibelanjakan (Rp)'], default: BULAN.map(b => `${b}|0|0`).join('\n'), hint: 'Salin dari ARKAS atau Buku Kas Umum.' },
    ],
    build: (p, v) => {
      const rp = (n: number) => n.toLocaleString('id-ID')
      const r = kolom(v.rincian).map(x => ({ bulan: x[0] || '', rencana: angka(x[1]), belanja: angka(x[2]) }))
      const rencana = r.reduce((s, x) => s + x.rencana, 0)
      const belanja = r.reduce((s, x) => s + x.belanja, 0)
      return [
        { t: 'kop' },
        { t: 'title', text: 'LAPORAN REALISASI DANA BOS REGULER', sub: `${p.sekolah}\nTAHUN ANGGARAN ${isi(v.ta)}` },
        { t: 'p', text: `Untuk orang tua/wali, komite, dan warga sekolah. Keadaan sampai ${tglPanjang(v.sampai!)}.`, align: 'center' },
        { t: 'table', head: ['Bulan rencana', 'Rencana RKAS (Rp)', 'Sudah dibelanjakan (Rp)', 'Sisa (Rp)'], widths: [22, 25, 32, 21], align: ['left', 'right', 'right', 'right'], rows: [
          ...r.map(x => [x.bulan, rp(x.rencana), rp(x.belanja), rp(x.rencana - x.belanja)]),
          ['**Jumlah**', `**${rp(rencana)}**`, `**${rp(belanja)}**`, `**${rp(rencana - belanja)}**`],
        ] },
        ...(rencana ? [teks(`Dari rencana Rp${rp(rencana)}, sekolah telah membelanjakan Rp${rp(belanja)} atau ${(belanja / rencana * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%.`)] : []),
        h('Keterangan'),
        nomor('Sumber data: ARKAS dan Buku Kas Umum.', 'Angka disusun menurut bulan rencana, bukan tanggal belanja.', 'Rincian belanja dapat dilihat di sekolah melalui bendahara BOS pada jam kerja.'),
        ttdKepsek(p, v.tgl!),
      ]
    },
  }),
  dok({
    id: 'pkks-evaluasi-kurikulum', pkks: '9.3', judul: 'Evaluasi Kurikulum Satuan Pendidikan per Semester',
    deskripsi: 'Mekanisme evaluasi, data Rapor Pendidikan, temuan, dan rekomendasi perbaikan pembelajaran.',
    fields: [
      F.tp,
      { key: 'semester', label: 'Semester', default: 'I' },
      F.tgl,
      { key: 'tahunRapor', label: 'Tahun Rapor Pendidikan', default: () => String(tahun(hariIni())) },
      { key: 'capaian', label: 'Data Rapor Pendidikan', type: 'textarea', kolom: ['Kode', 'Indikator', 'Kategori', 'Tahun ini', 'Tahun lalu'], hint: 'Salin nilainya dari Rapor Pendidikan sekolah Anda.', default: ['A.1|Kemampuan literasi', 'A.2|Kemampuan numerasi', 'A.3|Karakter', 'D.1|Kualitas pembelajaran', 'D.3.2|Pengelolaan kurikulum satuan pendidikan'].map(x => `${x}|....|....|....`).join('\n') },
      { key: 'temuan', label: 'Temuan dan rekomendasi', type: 'textarea', kolom: ['Temuan', 'Rekomendasi', 'Waktu'], hint: 'Rekomendasi hanya usulan. Tulis temuannya, lalu hapus baris yang tidak sesuai.', default: [
        `${TITIK}|Tetapkan kegiatan membaca dan berhitung dasar yang terjadwal, lalu kelompokkan murid menurut hasil asesmen awal.|....`,
        `${TITIK}|Perbanyak diskusi, praktik, dan proyek sederhana. Jadikan metode sebagai bahan supervisi dan KKG.|....`,
        `${TITIK}|Catat tindak lanjut setelah setiap asesmen: remedial, pengayaan, atau pengulangan.|Setiap unit belajar`,
      ].join('\n') },
    ],
    build: (p, v) => [
      { t: 'kop' },
      { t: 'title', text: 'EVALUASI KURIKULUM SATUAN PENDIDIKAN', sub: `SEMESTER ${isi(v.semester)} TAHUN PELAJARAN ${isi(v.tp)}\n${p.sekolah}` },
      h('A. Dasar'),
      teks(`Evaluasi ini merupakan pelaksanaan bagian evaluasi dalam Kurikulum Satuan Pendidikan (KSP) ${S(p)} Tahun Pelajaran ${isi(v.tp)} dan disusun dari data Rapor Pendidikan ${isi(v.tahunRapor)}.`),
      h('B. Mekanisme evaluasi berkala'),
      tabel(['Waktu', 'Yang dievaluasi', 'Pelaksana', 'Hasil'], [16, 32, 27, 25], [
        ['Harian', 'Keterlaksanaan pembelajaran dan catatan murid', 'Guru kelas/mapel', 'Perbaikan rencana hari berikutnya'],
        ['Per unit belajar', 'Ketercapaian tujuan pembelajaran dan perangkat ajar', 'Guru secara berkelompok', 'Perbaikan ATP dan modul ajar'],
        ['Per semester', 'Hasil asesmen dan refleksi pembelajaran', 'Guru dan kepala sekolah', 'Laporan evaluasi semester'],
        ['Per tahun', 'Ketercapaian profil lulusan, visi, misi, dan tujuan', 'Tim pengembang kurikulum, kepala sekolah, dan komite', 'Perbaikan KSP tahun berikutnya'],
      ]),
      h('C. Data yang dipakai'),
      { t: 'table', head: ['Kode', 'Indikator Rapor Pendidikan', 'Kategori', 'Tahun ini', 'Tahun lalu'], widths: [10, 45, 15, 15, 15], align: ['center', 'left', 'center', 'center', 'center'], rows: kolom(v.capaian).map(r => [0, 1, 2, 3, 4].map(i => r[i] || '')) },
      { t: 'break' },
      h('D. Temuan dan rekomendasi'),
      tabel(['Temuan', 'Rekomendasi perbaikan', 'Waktu'], [34, 48, 18], kolom(v.temuan).map(r => [0, 1, 2].map(i => r[i] || ''))),
      h('E. Tindak lanjut'),
      teks('Rekomendasi ini menjadi bahan rapat guru pada awal semester berikutnya dan bahan perbaikan KSP. Hasil pembahasan rapat dicatat dalam notula tersendiri.'),
      ttdKepsek(p, v.tgl!),
    ],
  }),
]

/* ───────────── 11.2 ───────────── */
const layanan: Template[] = [
  dok({
    id: 'pkks-layanan-belajar', pkks: '11.2', judul: 'Program Layanan Kebutuhan Belajar Murid yang Beragam',
    deskripsi: 'Program untuk guru, orang tua, dan murid, dilengkapi lembar identifikasi kebutuhan belajar.',
    fields: [F.tp, F.tgl],
    build: (p, v) => [
      { t: 'kop' },
      { t: 'title', text: 'PROGRAM LAYANAN KEBUTUHAN BELAJAR MURID YANG BERAGAM', sub: `${p.sekolah} TAHUN PELAJARAN ${isi(v.tp)}` },
      h('A. Dasar'),
      teks('Program ini menjabarkan layanan belajar dalam Kurikulum Satuan Pendidikan. Bentuknya remedial, bimbingan, latihan, dan observasi, sesuai hasil identifikasi dan asesmen murid.'),
      h('B. Tujuan'),
      nomor('Guru mengenali kebutuhan belajar murid dan menyesuaikan pembelajaran.', 'Orang tua/wali mengetahui kebutuhan anak dan ikut mendampingi.', 'Murid memperoleh bantuan yang sesuai dan merasa diterima di kelas.'),
      h('C. Kegiatan'),
      tabel(['Sasaran', 'Kegiatan', 'Waktu', 'Penanggung jawab', 'Bukti'], [17, 34, 14, 17, 18], [
        ['Guru', 'Berbagi cara mengenali kebutuhan belajar murid', '1 kali tiap semester', 'Kepala sekolah', 'Daftar hadir, foto, bahan'],
        ['Guru', 'Mengisi lembar identifikasi murid', 'Awal semester', 'Guru kelas', 'Lembar identifikasi'],
        ['Orang tua/wali', 'Sosialisasi kebutuhan belajar yang beragam', '1 kali tiap semester', 'Kepala sekolah, guru', 'Daftar hadir, foto'],
        ['Orang tua/wali', 'Konsultasi perorangan', 'Sesuai kebutuhan', 'Guru kelas', 'Catatan konsultasi'],
        ['Murid', 'Remedial dan pengayaan', 'Mingguan', 'Guru kelas', 'Jadwal, foto'],
        ['Murid', 'Teman sebaya membantu belajar', 'Mingguan', 'Guru kelas', 'Foto, jurnal'],
      ]),
      h('D. Evaluasi'),
      teks('Kemajuan murid ditinjau setiap akhir semester dan dibahas dalam rapat guru.'),
      ttdKepsek(p, v.tgl!),
      { t: 'halaman', orientasi: 'landscape' },
      { t: 'title', text: 'LEMBAR IDENTIFIKASI KEBUTUHAN BELAJAR', sub: `Kelas: ${TITIK}   Guru kelas: ${TITIK}` },
      bernomor(['Inisial murid', 'Kekuatan dan minat', 'Kebutuhan belajar', 'Bentuk bantuan', 'Perkembangan'], [5, 13, 20, 21, 21, 20], Array.from({ length: 10 }, () => ['', '', '', '', '']), true),
      { t: 'p', text: 'Gunakan inisial. Simpan lembar terisi di sekolah dan jangan diunggah ke tautan terbuka.', italic: true },
    ],
  }),
  dok({
    id: 'pkks-bahan-layanan', pkks: '11.2', judul: 'Bahan Berbagi untuk Guru dan Orang Tua',
    deskripsi: 'Bahan pertemuan guru 60 menit, lembar pendampingan belajar di rumah, dan catatan konsultasi.',
    fields: [],
    build: () => [
      { t: 'kop' },
      { t: 'title', text: 'BAHAN BERBAGI PRAKTIK GURU', sub: 'MEMBANTU MURID DENGAN KEBUTUHAN BELAJAR YANG BERAGAM' },
      { t: 'p', text: 'Lama kegiatan 60 menit. Dipakai dalam pertemuan guru.', align: 'center' },
      h('A. Kenali kebutuhannya'),
      tabel(['Yang terlihat di kelas', 'Yang dapat dilakukan guru'], [36, 64], [
        ['Belum lancar membaca', 'Beri teks pendek, baca bersama, dan pasangkan dengan teman yang sabar'],
        ['Sulit memahami hitungan', 'Gunakan benda nyata dan gambar sebelum angka. Kurangi jumlah soal, bukan tujuannya'],
        ['Sulit duduk lama atau mudah teralihkan', 'Bagi tugas menjadi langkah kecil, beri jeda bergerak, dan tempatkan dekat guru'],
        ['Pendiam atau takut menjawab', 'Beri waktu berpikir, izinkan menjawab secara tertulis atau berdua'],
        ['Cepat selesai', 'Beri tantangan lanjutan, bukan soal yang sama dalam jumlah lebih banyak'],
        ['Sulit melihat atau mendengar', 'Pindahkan ke depan, tulis lebih besar, berbicara menghadap murid, dan sampaikan kepada orang tua agar diperiksa'],
      ]),
      h('B. Susunan kegiatan'),
      tabel(['Waktu', 'Kegiatan'], [18, 82], [
        ['10 menit', 'Setiap guru menceritakan satu murid (tanpa menyebut nama) dan kebutuhannya'],
        ['20 menit', 'Membahas tabel di atas dan memilih bantuan yang sesuai'],
        ['20 menit', 'Mengubah satu tugas yang sudah ada menjadi tiga tingkat: dibantu, mandiri, dan tantangan'],
        ['10 menit', 'Menulis satu hal yang akan dicoba minggu depan'],
      ]),
      teks('Guru tidak mendiagnosis murid. Bila hambatan menetap, bicarakan dengan orang tua dan sarankan pemeriksaan di fasilitas kesehatan.'),
      ...halKop,
      { t: 'title', text: 'LEMBAR UNTUK ORANG TUA/WALI', sub: 'MENDAMPINGI ANAK BELAJAR DI RUMAH' },
      h('Yang membantu'),
      nomor('Sediakan waktu belajar yang tetap, 15 sampai 30 menit setiap hari.', 'Bacakan cerita atau minta anak membaca dengan suara keras.', 'Gunakan kegiatan sehari-hari: menghitung kembalian, menakar beras, atau membaca petunjuk.', 'Puji usahanya, misalnya "Kamu tidak menyerah, bagus."', 'Tanyakan apa yang sulit hari ini, lalu sampaikan kepada guru.'),
      h('Yang sebaiknya dihindari'),
      nomor('Membandingkan anak dengan saudara atau temannya.', 'Memarahi atau menghukum ketika anak salah menjawab.', 'Mengerjakan tugas anak.'),
      h('Kapan perlu berbicara dengan guru'),
      nomor('Anak sering menolak sekolah atau tampak takut.', 'Anak belum lancar membaca di kelas III ke atas.', 'Anak mendekatkan buku ke mata atau sering tidak mendengar panggilan.'),
      ...halKop,
      { t: 'title', text: 'CATATAN KONSULTASI ORANG TUA/WALI', sub: 'Satu lembar untuk satu pertemuan. Simpan di sekolah dan jangan diunggah.' },
      formulir([['Hari, tanggal', ''], ['Inisial murid / kelas', ''], ['Yang disampaikan orang tua', ruang(4)], ['Yang disampaikan guru', ruang(4)], ['Kesepakatan di rumah', ruang(3)], ['Kesepakatan di sekolah', ruang(3)], ['Pertemuan berikutnya', '']]),
    ],
  }),
]

/* ───────────── 12.2, 12.3 ───────────── */
const aman: Template[] = [
  {
    id: 'sk-tppk', judul: 'SK TPPK, SOP Penanganan, dan Kode Etik', kategori: 'SK', bidang: 'Kesiswaan', pkks: '12.2', peran: ['kepsek', 'operator'],
    deskripsi: 'SK lengkap dengan susunan tim, prosedur penanganan laporan, formulir laporan, dan kode etik guru. Dipakai bila daerah masih meminta nama TPPK.',
    fields: [
      { key: 'nomor', label: 'Nomor SK', default: p => `421.2/___/${p.kodeSurat}/${bulanRomawi(hariIni())}/${tahun(hariIni())}` },
      F.tgl, F.tp,
      { key: 'susunan', label: 'Susunan tim', type: 'textarea', kolom: ['Nama', 'Unsur', 'Kedudukan'], orang: 'guru', hint: 'Baris pertama adalah ketua dan penerima laporan. Kepala sekolah menjadi penanggung jawab, bukan anggota.', default: p => [`${TITIK}|Guru|Ketua`, `${TITIK}|Guru|Anggota`, `${TITIK}|Guru|Anggota`, `${isi(p.komite)}|Komite Sekolah|Anggota`, `${TITIK}|Perwakilan orang tua/wali|Anggota`].join('\n') },
      { key: 'kanal', label: 'Kanal pengaduan (satu per baris)', type: 'textarea', default: p => `Menyampaikan langsung kepada guru kelas, Ketua TPPK, atau kepala sekolah.\nSurat dalam amplop tertutup yang diserahkan kepada Ketua TPPK.${p.email ? `\nPos-el sekolah: ${p.email}.` : ''}` },
      { key: 'dasar', label: 'Dasar hukum (satu per baris)', type: 'textarea', hint: 'Diperiksa 27 Desember 2026. Sesuaikan bila ada aturan baru.', default: 'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional\nUndang-Undang Nomor 23 Tahun 2002 tentang Perlindungan Anak sebagaimana telah diubah dengan Undang-Undang Nomor 35 Tahun 2014\nPeraturan Menteri Pendidikan Dasar dan Menengah Nomor 6 Tahun 2026 tentang Budaya Sekolah Aman dan Nyaman\nKeputusan Menteri Pendidikan Dasar dan Menengah Nomor 17 Tahun 2026 tentang Pedoman Penyelenggaraan Budaya Sekolah Aman dan Nyaman' },
    ],
    build: (p, v) => {
      const tim = kolom(v.susunan)
      const nip = (nama: string) => p.pilihan?.guru.find(g => g.nama === nama)?.nip || p.gtk.find(g => g.nama === nama)?.nip || ''
      const ketua = tim[0]?.[0] || TITIK
      const lampiran = (n: string): Block => ({ t: 'p', text: `**LAMPIRAN ${n} KEPUTUSAN KEPALA ${p.sekolah}**\nNomor : ${isi(v.nomor)}\nTanggal : ${tglPanjang(v.tgl!)}` })
      return sk(p, {
        nomor: isi(v.nomor), tgl: v.tgl!,
        tentang: `Tim Pencegahan dan Penanganan Kekerasan (TPPK) dalam Penyelenggaraan Budaya Sekolah Aman dan Nyaman Tahun Pelajaran ${isi(v.tp)}`,
        menimbang: [
          'bahwa setiap warga sekolah berhak belajar dan bekerja di lingkungan yang aman, nyaman, dan bebas dari perundungan serta kekerasan;',
          'bahwa sekolah perlu melakukan deteksi dini, menyediakan kanal pengaduan, serta menangani pelanggaran secara kolaboratif;',
          'bahwa berdasarkan pertimbangan huruf a dan b, perlu menetapkan pembagian peran di sekolah dengan Keputusan Kepala Sekolah.',
        ],
        mengingat: baris(v.dasar),
        diktum: [
          ['KESATU', `Menetapkan TPPK ${S(p)} dengan susunan sebagaimana tercantum dalam Lampiran I.`],
          ['KEDUA', `Menugaskan ${ketua}${nip(ketua) ? ` (NIP ${nip(ketua)})` : ''} sebagai Ketua TPPK sekaligus guru yang ditunjuk untuk menerima pengaduan warga sekolah.`],
          ['KETIGA', 'TPPK membantu kepala sekolah melaksanakan pencegahan, deteksi dini, penerimaan laporan, dan penanganan pelanggaran, dengan uraian tugas dalam Lampiran I serta prosedur dalam Lampiran II.'],
          ['KEEMPAT', 'Seluruh guru dan tenaga kependidikan wajib menaati kode etik dalam Lampiran III.'],
          ['KELIMA', 'TPPK wajib menjaga kerahasiaan identitas pelapor, korban, saksi, dan terlapor, serta melaporkan pelaksanaan tugas kepada kepala sekolah paling sedikit satu kali setiap semester.'],
          ['KEENAM', 'Biaya yang timbul akibat keputusan ini dibebankan pada anggaran sekolah sesuai ketentuan yang berlaku.'],
          ['KETUJUH', `Keputusan ini berlaku sejak tanggal ditetapkan sampai dengan akhir Tahun Pelajaran ${isi(v.tp)}. Kekeliruan yang ditemukan kemudian akan diperbaiki sebagaimana mestinya.`],
        ],
        lampiran: [
          lampiran('I'),
          { t: 'title', text: 'SUSUNAN DAN URAIAN TUGAS TPPK' },
          bernomor(['Nama', 'Unsur', 'Kedudukan'], [7, 45, 28, 20], tim.map(r => [`${r[0] || TITIK}${nip(r[0] || '') ? `\nNIP. ${nip(r[0]!)}` : ''}`, r[1] || '', r[2] || ''])),
          { t: 'p', text: 'Kepala Sekolah bertindak sebagai penanggung jawab dan tidak menjadi anggota tim.', italic: true },
          tabel(['Kedudukan', 'Uraian tugas'], [28, 72], [
            ['Penanggung jawab (Kepala Sekolah)', 'Menetapkan tata tertib, kode etik, dan prosedur; membina guru; memutuskan tindak lanjut; menyampaikan rujukan kepada Kelompok Kerja (Pokja) atau Dinas Pendidikan.'],
            ['Ketua', 'Menyusun rencana pencegahan; menerima pengaduan; memimpin klarifikasi; menyusun kesimpulan dan rekomendasi; menyimpan berkas secara rahasia; melapor kepada kepala sekolah.'],
            ['Anggota unsur guru', 'Melakukan deteksi dini di kelas dan di lapangan; mendampingi murid yang terdampak; membantu sosialisasi; mencatat kejadian.'],
            ['Anggota unsur komite dan orang tua', 'Menyampaikan informasi dari orang tua; membantu sosialisasi; memberi pertimbangan dalam penyelesaian yang mendidik.'],
          ]),
          { t: 'sign', right: kepsek(p) },
          { t: 'break' },
          lampiran('II'),
          { t: 'title', text: 'PROSEDUR OPERASIONAL STANDAR', sub: 'PENERIMAAN LAPORAN DAN PENANGANAN PELANGGARAN' },
          h('Kanal pengaduan'),
          nomor(...baris(v.kanal)),
          h('Langkah penanganan'),
          tabel(['No', 'Langkah', 'Pelaksana', 'Batas waktu sekolah'], [7, 49, 21, 23], [
            ['1', 'Hentikan kejadian dan pastikan korban aman. Bila terluka, beri pertolongan pertama atau bawa ke fasilitas kesehatan.', 'Guru yang mengetahui', 'Saat itu juga'],
            ['2', 'Catat laporan pada formulir dan jaga kerahasiaan.', 'Ketua TPPK', 'Hari yang sama'],
            ['3', 'Hubungi orang tua/wali murid yang terlibat.', 'Guru kelas dan ketua', 'Paling lambat 1 hari kerja'],
            ['4', 'Kenali dan golongkan: pelanggaran tata tertib/kode etik atau pelanggaran peraturan perundang-undangan.', 'TPPK dan kepala sekolah', 'Paling lambat 2 hari kerja'],
            ['5a', 'Pelanggaran tata tertib/kode etik: klarifikasi terpisah, pembinaan yang mendidik, dan pemulihan hubungan.', 'TPPK', 'Paling lambat 7 hari kerja'],
            ['5b', 'Dugaan pelanggaran hukum, termasuk kekerasan seksual: jangan didamaikan di sekolah. Laporkan ke Pokja; bila belum terbentuk, ke Dinas Pendidikan bersama dinas urusan perlindungan anak.', 'Kepala sekolah', 'Segera, paling lambat 1 hari kerja'],
            ['6', 'Susun kesimpulan, rekomendasi, dan rencana pemulihan.', 'TPPK', 'Setelah pemeriksaan selesai'],
            ['7', 'Pantau keadaan murid yang terdampak dan pelaku.', 'Guru kelas', 'Setiap minggu selama 1 bulan'],
          ]),
          h('Ketentuan penting'),
          nomor('Hak belajar murid yang terlibat tidak boleh terputus selama penanganan.', 'Dugaan pelanggaran oleh kepala sekolah dilaporkan langsung kepada Pokja.', 'Pihak yang tidak terbukti bersalah berhak atas pemulihan nama baik.', 'Bantuan luar sekolah: layanan SAPA 129 untuk kekerasan terhadap perempuan dan anak.'),
          { t: 'break' },
          { t: 'title', text: 'FORMULIR LAPORAN', sub: '(RAHASIA)' },
          formulir([['Nomor dan tanggal laporan', ''], ['Penerima laporan', ''], ['Pelapor (boleh tidak disebutkan)', ''], ['Hari, tanggal, dan tempat kejadian', ''], ['Pihak yang terdampak (inisial, kelas)', ''], ['Pihak terlapor (inisial, kelas)', ''], ['Saksi (inisial)', ''], ['Uraian kejadian', ruang(5)], ['Tindakan awal', ruang(3)], ['Penggolongan', 'Pelanggaran tata tertib/kode etik   /   Rujukan'], ['Kesimpulan dan rekomendasi', ruang(4)], ['Tanggal orang tua/wali dihubungi', '']]),
          { t: 'sign', left: kepsek(p, 'Mengetahui,'), right: { atas: `${p.kota}, ${TITIK}`, jabatan: 'Ketua TPPK', nama: ketua, nip: nip(ketua) || undefined } },
          { t: 'break' },
          lampiran('III'),
          { t: 'title', text: 'KODE ETIK GURU DAN TENAGA KEPENDIDIKAN', sub: 'TANPA PERUNDUNGAN DAN KEKERASAN' },
          teks(`Setiap guru dan tenaga kependidikan ${S(p)} wajib:`),
          nomor('Memperlakukan setiap murid dengan hormat, ramah, dan adil tanpa membedakan latar belakang maupun kemampuan.', 'Tidak memukul, mencubit, menjewer, atau memberi hukuman fisik dalam bentuk apa pun.', 'Tidak membentak, menghina, mengejek, memberi julukan, atau mempermalukan murid.', 'Membina murid melalui dialog, kesepakatan kelas, dan konsekuensi yang mendidik.', 'Menjaga batas yang wajar dalam sentuhan, percakapan, dan komunikasi digital dengan murid.', 'Tidak menyebarkan foto, video, atau data pribadi murid tanpa izin.', 'Segera melaporkan dugaan perundungan atau kekerasan kepada TPPK atau kepala sekolah.'),
          { t: 'sign', right: kepsek(p) },
        ],
      })
    },
  },
  dok({
    id: 'pkks-komitmen-ortu', pkks: '12.3', judul: 'Undangan Sosialisasi dan Komitmen Orang Tua Cegah Perundungan',
    deskripsi: 'Surat undangan orang tua dan lembar komitmen bersama orang tua dan sekolah.',
    fields: [F.nomor('400.3'), F.tgl, F.tglKegiatan, F.waktu, F.tempat, { key: 'acara', label: 'Acara (satu per baris)', type: 'textarea', default: 'Mengenali tanda perundungan\nCara melapor dan alur penanganan di sekolah\nPeran orang tua, termasuk mendampingi penggunaan gawai\nPenandatanganan komitmen bersama' }],
    build: (p, v) => [
      ...kepalaSurat(p, v, '1 (satu) lembar', 'Undangan sosialisasi pencegahan perundungan', `Bapak/Ibu Orang Tua/Wali Murid ${S(p)}`),
      { t: 'p', text: 'Kami mengundang Bapak/Ibu untuk mengikuti sosialisasi pencegahan dan penanganan perundungan serta kekerasan lainnya. Kegiatan akan dilaksanakan pada:', align: 'justify', indent: true },
      { t: 'meta', rows: [['Hari/Tanggal', `**${hariAtau(v.tglKegiatan)}**`], ['Waktu', isi(v.waktu)], ['Tempat', isi(v.tempat)], ['Acara', baris(v.acara).map((a, i) => `${i + 1}. ${a}`).join('\n')]] },
      { t: 'p', text: 'Kehadiran Bapak/Ibu sangat berarti bagi keamanan dan kenyamanan anak-anak kita. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.', align: 'justify', indent: true },
      { t: 'sign', right: kepsek(p) },
      ...halKop,
      { t: 'title', text: 'KOMITMEN ORANG TUA/WALI DAN SEKOLAH', sub: 'CEGAH PERUNDUNGAN DAN KEKERASAN' },
      { t: 'meta', rows: [['Nama orang tua', TITIK], ['Nama murid/kelas', TITIK]] },
      h('Sebagai orang tua/wali, saya berkomitmen:'),
      nomor('Menjadi teladan dengan tidak menggunakan kekerasan fisik maupun kata-kata yang merendahkan.', 'Membiasakan anak menghargai teman, meminta maaf, dan berani bercerita.', 'Mendampingi penggunaan gawai dan media sosial anak.', 'Memperhatikan perubahan perilaku anak dan segera menghubungi sekolah bila ada kekhawatiran.', 'Tidak menyelesaikan masalah dengan mendatangi atau memarahi anak lain.', 'Tidak menyebarkan foto, video, atau nama anak yang terlibat dalam suatu kejadian.'),
      h('Sekolah berkomitmen:'),
      nomor('Menindaklanjuti setiap laporan dan menjaga kerahasiaannya.', 'Melibatkan orang tua/wali dalam penyelesaian yang mendidik.', 'Melindungi hak belajar semua murid.'),
      { t: 'sign', left: { atas: `${p.kota}, ${TITIK}`, jabatan: 'Orang tua/wali', nama: TITIK }, right: kepsek(p) },
    ],
  }),
  dok({
    id: 'pkks-notula-ortu', pkks: '12.3', judul: 'Notula Pertemuan Sekolah, Komite, dan Orang Tua',
    deskripsi: 'Notula dengan pokok bahasan, kesepakatan, dan halaman foto. Bagian yang belum diisi tercetak kosong.',
    fields: [
      F.tglKegiatan,
      { ...F.waktu, default: '' }, F.tempat,
      { key: 'pemimpin', label: 'Pemimpin rapat', orang: 'guru' },
      { key: 'notulis', label: 'Notulis', orang: 'guru' },
      { key: 'hadir', label: 'Jumlah orang tua/wali yang hadir' },
      { key: 'bahasan', label: 'Pokok bahasan', type: 'textarea', kolom: ['Pokok bahasan', 'Isi pembahasan'], default: 'Pencegahan perundungan dan kekerasan|\nKebutuhan belajar murid dan pendampingan di rumah|\nHasil belajar murid|', hint: 'Hapus yang tidak dibahas dalam pertemuan.' },
      { key: 'sepakat', label: 'Kesepakatan dan tindak lanjut (satu per baris)', type: 'textarea' },
      { key: 'foto', label: 'Jumlah kotak foto', type: 'number', default: '4' },
    ],
    build: (p, v) => [
      { t: 'kop' },
      { t: 'title', text: 'NOTULA PERTEMUAN', sub: `SEKOLAH, KOMITE, DAN ORANG TUA/WALI\n${p.sekolah}` },
      { t: 'meta', rows: [['Hari/Tanggal', hariAtau(v.tglKegiatan)], ['Waktu', isi(v.waktu)], ['Tempat', isi(v.tempat)], ['Pemimpin rapat', isi(v.pemimpin)], ['Notulis', isi(v.notulis)], ['Orang tua/wali hadir', v.hadir ? `${v.hadir} orang` : TITIK]] },
      h('Hal yang dibahas'),
      bernomor(['Pokok bahasan', 'Isi pembahasan'], [7, 33, 60], kolom(v.bahasan).map(r => [r[0] || '', isiAtau(r[1], 2)])),
      h('Kesepakatan dan tindak lanjut'),
      baris(v.sepakat).length ? nomor(...baris(v.sepakat)) : nomor(TITIK, TITIK, TITIK),
      { t: 'sign', left: kepsek(p, 'Mengetahui,'), center: komite(p), right: { jabatan: 'Notulis', nama: isi(v.notulis) } },
      ...foto(v, `DOKUMENTASI PERTEMUAN\n${hariAtau(v.tglKegiatan)}`),
    ],
  }),
]

/** Halaman foto; tanpa halaman bila jumlahnya 0. */
function foto(v: Values, sub: string): Block[] {
  const n = Math.min(angka(v.foto), 12)
  return n > 0 ? [...halKop, { t: 'title', text: 'DOKUMENTASI', sub: sub.replace(/^DOKUMENTASI /, '') }, { t: 'photos', n }] : []
}

/* ───────────── 13.4, 14.3 ───────────── */
const lingkungan: Template[] = [
  dok({
    id: 'pkks-sop-evakuasi', pkks: '13.4', judul: 'SOP Evakuasi Gempa dan Kebakaran serta Rencana Simulasi',
    deskripsi: 'Pembagian tugas, langkah penyelamatan, nomor penting, rencana simulasi, dan daftar periksa.',
    fields: [
      F.tgl,
      { key: 'petugas', label: 'Pembagian tugas', type: 'textarea', kolom: ['Peran', 'Nama petugas', 'Tugas'], orang: 'guru', default: p => [
        `Penanggung jawab|${p.kepsek}|Memberi perintah evakuasi dan menyatakan keadaan aman`,
        `Pemberi tanda|${TITIK}|Membunyikan tanda bahaya dan menghubungi bantuan`,
        'Pemandu kelas|Guru yang sedang mengajar|Memimpin murid keluar, membawa daftar hadir, dan menghitung murid',
        `Pemeriksa ruang|${TITIK}|Memeriksa kelas dan toilet bila keadaan memungkinkan`,
        `Petugas P3K|${TITIK}|Menyiapkan kotak P3K dan menolong korban`,
        `Petugas alat pemadam|${TITIK}|Menggunakan alat pemadam untuk api kecil bila aman`].join('\n') },
      { key: 'telepon', label: 'Nomor penting', type: 'textarea', kolom: ['Layanan', 'Nomor telepon'], default: 'Puskesmas|....\nPemadam kebakaran|....\nBPBD kabupaten|....\nKepolisian|....\nLayanan darurat|112' },
      { key: 'titik', label: 'Titik kumpul', default: 'halaman sekolah, di titik yang bebas dari bangunan dan pohon' },
    ],
    build: (p, v) => [
      { t: 'kop' },
      { t: 'title', text: 'PROSEDUR OPERASIONAL STANDAR', sub: `EVAKUASI GEMPA BUMI DAN KEBAKARAN\n${p.sekolah}` },
      h('A. Tujuan'),
      teks('Warga sekolah mengetahui cara melindungi diri, jalur keluar, dan titik kumpul, sehingga dapat menyelamatkan diri dengan tertib.'),
      h('B. Pembagian tugas'),
      tabel(['Peran', 'Petugas', 'Tugas'], [22, 31, 47], kolom(v.petugas).map(r => [0, 1, 2].map(i => r[i] || ''))),
      h('C. Tanda bahaya'),
      nomor('Gempa atau kebakaran: bel atau kentongan dibunyikan pendek berulang-ulang.', 'Keadaan aman: satu bunyi panjang setelah ada perintah kepala sekolah.'),
      h('D. Saat gempa bumi'),
      nomor('Merunduk, lindungi kepala dengan tas atau di bawah meja, dan berpegangan sampai guncangan berhenti.', 'Jauhi kaca, lemari, dan benda yang mudah jatuh.', 'Setelah guncangan berhenti, keluar berbaris melalui jalur evakuasi. Jangan berlari, mendorong, atau kembali.', 'Berkumpul di titik kumpul, jauh dari bangunan, pohon besar, dan tiang listrik.', 'Guru menghitung murid dan melapor kepada kepala sekolah.', 'Jangan masuk ke gedung sebelum dinyatakan aman. Waspadai gempa susulan.'),
      h('E. Saat kebakaran'),
      nomor('Teriakkan kebakaran dan bunyikan tanda bahaya.', 'Keluar melalui jalur yang jauh dari api. Bila berasap, merunduk dan tutup hidung dengan kain.', 'Matikan listrik bila aman. Alat pemadam hanya untuk api kecil dan digunakan orang dewasa.', 'Berkumpul, hitung murid, dan hubungi pemadam kebakaran.'),
      h('F. Nomor penting dan titik kumpul'),
      tabel(['Layanan', 'Nomor telepon'], [50, 50], kolom(v.telepon).map(r => [r[0] || '', r[1] || ''])),
      teks(`Titik kumpul: ${isi(v.titik)}. Tandai dengan papan "TITIK KUMPUL".`),
      ttdKepsek(p, v.tgl!),
      ...halKop,
      { t: 'title', text: 'RENCANA SIMULASI EVAKUASI', sub: 'DUA KALI SETAHUN, SATU KALI TIAP SEMESTER' },
      tabel(['Waktu', 'Kegiatan', 'Pelaksana'], [16, 56, 28], [
        ['10 menit', 'Penjelasan tanda bahaya, jalur, dan titik kumpul', 'Kepala sekolah'],
        ['10 menit', 'Latihan merunduk, melindungi kepala, dan berpegangan', 'Guru kelas'],
        ['10 menit', 'Simulasi: tanda berbunyi, berlindung, lalu keluar berbaris', 'Semua warga sekolah'],
        ['5 menit', 'Penghitungan murid dan laporan guru kelas', 'Guru kelas'],
        ['10 menit', 'Pembahasan hasil bersama murid', 'Kepala sekolah dan guru'],
      ]),
      h('Daftar periksa persiapan'),
      bernomor(['Hal yang diperiksa', 'Sudah', 'Belum'], [7, 67, 13, 13], ['Denah jalur evakuasi ditempel di setiap kelas', 'Tanda panah dan papan titik kumpul terpasang', 'Pintu dan lorong bebas dari hambatan', 'Alat pemadam mudah dijangkau dan belum kedaluwarsa', 'Kotak P3K lengkap', 'Murid yang memerlukan bantuan khusus sudah ada pendampingnya', 'Orang tua dan warga sekitar diberi tahu bahwa ini latihan'].map(x => [x, '', ''])),
      h('Hasil penghitungan saat simulasi'),
      tabel(['Kelas', 'Murid hadir', 'Tiba di titik kumpul', 'Waktu tempuh', 'Guru'], [12, 18, 22, 20, 28], ['I', 'II', 'III', 'IV', 'V', 'VI'].map(x => [x, '', '', '', ''])),
    ],
  }),
  dok({
    id: 'pkks-jajanan-sehat', pkks: '14.3', judul: 'Imbauan dan Pemantauan Jajanan Sehat',
    deskripsi: 'Surat imbauan untuk pedagang, panduan memilih jajanan, dan lembar pemantauan.',
    fields: [F.nomor('400.7'), F.tgl],
    build: (p, v) => [
      ...kepalaSurat(p, v, '1 (satu) lembar', 'Imbauan penyediaan jajanan sehat', `Pemilik Warung dan Pedagang di Sekitar ${S(p)}`),
      { t: 'p', text: 'Kami berterima kasih karena Bapak/Ibu ikut melayani kebutuhan murid setiap hari. Untuk menjaga kesehatan mereka, kami mengimbau Bapak/Ibu agar:', align: 'justify', indent: true },
      nomor('menyediakan makanan dan minuman yang bersih, tertutup, dan belum kedaluwarsa;', 'tidak menjual jajanan yang memakai pewarna tekstil, boraks, formalin, atau pemanis dan pengawet yang tidak sesuai ketentuan;', 'mengutamakan air putih, buah, dan makanan rebus atau kukus, serta mengurangi minuman yang terlalu manis;', 'memakai minyak goreng yang masih baik dan pembungkus yang aman, bukan kertas bekas atau koran;', 'tidak menjual rokok, rokok elektrik, dan minuman beralkohol kepada murid.'),
      { t: 'p', text: 'Guru akan memantau jajanan di sekitar sekolah secara berkala dan menyampaikan masukan secara langsung. Atas kerja sama Bapak/Ibu, kami ucapkan terima kasih.', align: 'justify', indent: true },
      { t: 'sign', right: kepsek(p) },
      ...halKop,
      { t: 'title', text: 'PANDUAN JAJANAN SEHAT', sub: 'UNTUK MURID, ORANG TUA, DAN PEDAGANG' },
      tabel(['Pilih', 'Batasi', 'Hindari'], [33, 33, 34], [['Buah potong yang tertutup\nJagung, ubi, dan pisang rebus\nTelur rebus\nNasi atau lontong dengan lauk\nAir putih', 'Gorengan\nMinuman kemasan manis\nPermen dan cokelat\nMi instan dan makanan sangat asin', 'Warna terlalu mencolok atau menempel di tangan\nBerbau tengik, asam, atau apak\nKemasan rusak atau tanpa tanggal kedaluwarsa\nDihinggapi lalat atau tidak ditutup']]),
      h('Cek sebelum membeli (KLIK)'),
      nomor('Kemasan utuh, tidak rusak atau kembung.', 'Label terbaca jelas.', 'Izin edar ada untuk makanan kemasan.', 'Kedaluwarsa belum lewat.'),
      { t: 'halaman', orientasi: 'landscape' },
      { t: 'title', text: 'LEMBAR PEMANTAUAN JAJANAN DI SEKITAR SEKOLAH', sub: `Hari, tanggal: ${TITIK}   Petugas: ${TITIK}` },
      bernomor(['Warung/pedagang', 'Tertutup dan bersih', 'Tidak berwarna mencolok', 'Ada tanggal kedaluwarsa', 'Catatan dan paraf pedagang'], [5, 25, 15, 16, 16, 23], Array.from({ length: 10 }, () => ['', '', '', '', '']), true),
    ],
  }),
]

/* ───────────── 14.4, 14.6 ───────────── */
const kesehatan: Template[] = [
  dok({
    id: 'pkks-kesehatan-mental', pkks: '14.4', judul: 'Program Kesadaran Kesehatan Mental',
    deskripsi: 'Program untuk murid, guru, dan tenaga kependidikan, lengkap dengan panduan sesi kelas 35 menit.',
    fields: [F.tp, F.tgl, { key: 'latar', label: 'Latar belakang', type: 'textarea', hint: 'Tambahkan data Rapor Pendidikan sekolah Anda bila ada.', default: 'Kesejahteraan psikologis murid, guru, dan tenaga kependidikan memengaruhi mutu pembelajaran. Program ini dibuat sederhana agar dapat dilaksanakan oleh guru kelas.' }],
    build: (p, v) => [
      { t: 'kop' },
      { t: 'title', text: 'PROGRAM KESADARAN KESEHATAN MENTAL', sub: `MURID, GURU, DAN TENAGA KEPENDIDIKAN\n${p.sekolah} TAHUN PELAJARAN ${isi(v.tp)}` },
      h('A. Latar belakang'),
      teks(isi(v.latar)),
      h('B. Tujuan'),
      nomor('Murid mampu mengenali dan menyampaikan perasaannya dengan cara yang baik.', 'Guru dan tenaga kependidikan mengenali tanda stres pada diri sendiri dan murid.', 'Warga sekolah tahu kepada siapa harus meminta bantuan.'),
      h('C. Kegiatan'),
      tabel(['Sasaran', 'Kegiatan', 'Waktu', 'Bukti'], [21, 38, 20, 21], [
        ['Murid kelas I-III', 'Papan perasaan: murid menunjuk gambar perasaannya saat datang', 'Setiap pagi, 5 menit', 'Foto papan dan kegiatan'],
        ['Murid kelas IV-VI', 'Jurnal perasaan dan latihan napas tenang', 'Seminggu sekali, 15 menit', 'Foto, contoh jurnal tanpa nama'],
        ['Semua murid', 'Sesi kelas "Mengenali Perasaanku"', '1 kali tiap semester', 'Foto, daftar hadir'],
        ['Guru dan tenaga kependidikan', 'Berbagi cerita dan mengelola stres kerja', '1 kali tiap semester', 'Daftar hadir, foto, notula'],
        ['Murid yang memerlukan', 'Pendampingan guru kelas; bila perlu dirujuk ke puskesmas', 'Sesuai kebutuhan', 'Catatan rahasia'],
      ]),
      { t: 'break' },
      h('D. Panduan sesi "Mengenali Perasaanku" (35 menit)'),
      tabel(['Waktu', 'Langkah'], [18, 82], [
        ['5 menit', 'Pembukaan. Murid memilih gambar wajah yang sesuai dengan perasaannya hari ini.'],
        ['10 menit', 'Guru menjelaskan bahwa senang, sedih, marah, takut, dan kecewa adalah wajar. Yang perlu dijaga adalah cara menyampaikannya.'],
        ['10 menit', 'Latihan: tarik napas 4 hitungan, tahan 2 hitungan, embuskan perlahan. Lalu berlatih mengucapkan "Aku merasa ... karena ..., aku ingin ...".'],
        ['5 menit', 'Setiap murid menyebut satu orang dewasa yang bisa diajak bercerita.'],
        ['5 menit', 'Penutup dan foto bersama.'],
      ]),
      teks('Jangan memaksa murid bercerita. Bila murid mengungkapkan kekerasan atau keinginan menyakiti diri, dampingi, jangan ditinggal sendiri, dan segera hubungi kepala sekolah serta orang tua atau fasilitas kesehatan.'),
      ttdKepsek(p, v.tgl!),
    ],
  }),
  dok({
    id: 'pkks-bahan-mental', pkks: '14.4', judul: 'Bahan Kesehatan Mental Guru dan Tenaga Kependidikan',
    deskripsi: 'Bahan berbagi 45 menit: tanda stres, cara mengatasinya, dan susunan kegiatan.',
    fields: [],
    build: () => [
      { t: 'kop' },
      { t: 'title', text: 'BAHAN BERBAGI', sub: 'MENJAGA KESEHATAN MENTAL GURU DAN TENAGA KEPENDIDIKAN' },
      { t: 'p', text: 'Lama kegiatan 45 menit. Dipakai dalam pertemuan guru.', align: 'center' },
      h('A. Kenali tandanya'),
      tabel(['Pada diri sendiri', 'Pada murid'], [50, 50], [['Mudah marah atau menangis\nSulit tidur atau sangat lelah\nTidak bersemangat mengajar\nSering sakit kepala atau nyeri lambung', 'Menyendiri atau berubah sikap\nNilai turun mendadak\nSering mengeluh sakit atau tidak masuk\nMudah marah atau takut pada orang tertentu']]),
      h('B. Yang dapat dilakukan'),
      nomor('Berhenti sejenak dan tarik napas perlahan sebelum menanggapi murid.', 'Buat batas waktu kerja, termasuk membalas pesan di luar jam sekolah.', 'Bagi tugas dan minta bantuan rekan. Meminta bantuan bukan tanda lemah.', 'Sediakan waktu untuk ibadah, keluarga, gerak badan, dan istirahat.', 'Temui tenaga kesehatan bila keluhan berlangsung lebih dari dua minggu atau mengganggu pekerjaan.'),
      h('C. Susunan kegiatan'),
      tabel(['Waktu', 'Kegiatan'], [18, 82], [
        ['5 menit', 'Setiap peserta memilih satu kata untuk perasaannya hari ini'],
        ['15 menit', 'Membahas tanda stres dan cara mengatasinya'],
        ['15 menit', 'Berbagi pengalaman secara sukarela. Isi cerita tidak dibawa keluar ruangan'],
        ['10 menit', 'Menulis satu kebiasaan sehat yang dimulai minggu ini'],
      ]),
      teks('Bila ada yang mengungkapkan keinginan menyakiti diri, jangan ditinggal sendiri. Hubungi keluarga dan fasilitas kesehatan terdekat, atau telepon 112 dalam keadaan darurat.'),
    ],
  }),
  dok({
    id: 'pkks-edukasi-reproduksi', pkks: '14.6', judul: 'Permohonan Narasumber dan Rencana Edukasi Kesehatan Reproduksi serta Pencegahan Adiksi',
    deskripsi: 'Surat ke puskesmas dan rencana kegiatan 60 menit dengan materi sesuai usia.',
    fields: [F.nomor('400.7'), F.tgl, F.tp, { key: 'puskesmas', label: 'Nama puskesmas', default: p => `Puskesmas ${p.kecamatan}` }, F.tglKegiatan, { ...F.waktu, default: '08.00 s.d. 09.00 WIB' }, F.tempat, { key: 'peserta', label: 'Peserta', default: 'Murid kelas IV, V, dan VI' }],
    build: (p, v) => [
      ...kepalaSurat(p, v, '1 (satu) berkas', 'Permohonan narasumber penyuluhan', `Kepala ${isi(v.puskesmas)}`),
      { t: 'p', text: `${S(p)} akan melaksanakan edukasi kesehatan reproduksi sesuai usia dan pencegahan adiksi bagi murid. Kami memohon kesediaan Bapak/Ibu menugaskan narasumber pada:`, align: 'justify', indent: true },
      { t: 'meta', rows: [['Hari/Tanggal', `**${hariAtau(v.tglKegiatan)}**`], ['Waktu', isi(v.waktu)], ['Tempat', isi(v.tempat)], ['Peserta', isi(v.peserta)], ['Materi', 'Pubertas dan kebersihan diri; bahaya rokok, rokok elektrik, dan NAPZA']] },
      { t: 'p', text: 'Atas perhatian dan kerja samanya, kami ucapkan terima kasih.', indent: true },
      { t: 'sign', right: kepsek(p) },
      ...halKop,
      { t: 'title', text: 'RENCANA EDUKASI KESEHATAN REPRODUKSI', sub: `DAN PENCEGAHAN ADIKSI\n${p.sekolah} TAHUN PELAJARAN ${isi(v.tp)}` },
      h('A. Tujuan'),
      nomor('Murid mampu menjaga kebersihan dan melindungi tubuhnya sesuai usia.', 'Murid kelas atas memahami perubahan pada masa pubertas tanpa takut atau malu.', 'Murid berani menolak rokok dan NAPZA serta membatasi penggunaan gawai.'),
      h('B. Materi sesuai usia'),
      tabel(['Kelas', 'Kesehatan reproduksi', 'Pencegahan adiksi'], [10, 56, 34], [
        ['I-III', 'Nama bagian tubuh, bagian pribadi yang tidak boleh disentuh orang lain, berani menolak, lari, dan bercerita kepada orang tua atau guru; kebersihan diri', 'Bahaya asap rokok; waktu bermain gawai yang cukup'],
        ['IV-VI', 'Tanda pubertas, menstruasi dan mimpi basah, kebersihan diri, menghargai perubahan tubuh teman, perlindungan dari pelecehan', 'Bahaya rokok, rokok elektrik, dan NAPZA; cara menolak; kecanduan gawai'],
      ]),
      h('C. Susunan kegiatan (60 menit)'),
      tabel(['Waktu', 'Kegiatan', 'Pelaksana'], [14, 60, 26], [
        ['5 menit', 'Pembukaan', 'Kepala sekolah'],
        ['20 menit', 'Materi kesehatan reproduksi (putra dan putri dapat dipisah)', 'Narasumber atau guru'],
        ['15 menit', 'Materi pencegahan adiksi', 'Narasumber atau guru'],
        ['10 menit', 'Bermain peran: cara menolak ajakan', 'Guru kelas'],
        ['10 menit', 'Tanya jawab melalui kertas tanpa nama dan penutup', 'Narasumber atau guru'],
      ]),
      teks('Beri tahu orang tua/wali sebelum kegiatan. Sampaikan materi dengan bahasa yang sopan dan ilmiah, tanpa gambar yang tidak sesuai usia.'),
      ttdKepsek(p, v.tgl!),
    ],
  }),
  dok({
    id: 'pkks-bahan-reproduksi', pkks: '14.6', judul: 'Bahan Ajar Kesehatan Reproduksi dan Pencegahan Adiksi',
    deskripsi: 'Bahan ajar terpisah untuk kelas I-III dan IV-VI, dengan pertanyaan pemahaman.',
    fields: [],
    build: () => [
      { t: 'kop' },
      { t: 'title', text: 'TUBUHKU BERHARGA', sub: 'BAHAN AJAR KELAS I SAMPAI III' },
      nomor('Tubuhku milikku. Bagian yang tertutup pakaian renang adalah bagian pribadi.', 'Orang lain tidak boleh melihat atau menyentuh bagian pribadiku. Dokter boleh memeriksa bila ada orang tua yang mendampingi.', 'Kalau ada yang membuatku tidak nyaman, aku berkata TIDAK, lalu pergi, dan bercerita kepada orang dewasa yang kupercaya.', 'Rahasia yang membuat takut atau sedih harus diceritakan. Itu bukan salahku.', 'Aku mandi, berganti pakaian dalam, dan membersihkan diri setelah buang air.'),
      h('Pertanyaan untuk murid'),
      nomor('Siapa tiga orang dewasa yang bisa kamu ajak bercerita?', 'Apa yang kamu lakukan bila ada yang memaksamu menyimpan rahasia?'),
      ...halKop,
      { t: 'title', text: 'TUMBUH SEHAT DAN BERANI MENOLAK', sub: 'BAHAN AJAR KELAS IV SAMPAI VI' },
      h('A. Perubahan pada masa pubertas'),
      tabel(['Perempuan dan laki-laki', 'Perempuan', 'Laki-laki'], [36, 32, 32], [['Bertambah tinggi, muncul jerawat, lebih mudah berkeringat, dan perasaan mudah berubah', 'Payudara mulai tumbuh dan mengalami menstruasi', 'Suara menjadi lebih berat dan dapat mengalami mimpi basah']]),
      teks('Waktu setiap orang berbeda. Semua itu wajar dan tidak boleh dijadikan bahan ejekan. Ganti pembalut setiap 4 jam atau saat sudah penuh, ganti pakaian dalam setiap hari, dan tanyakan kepada orang tua atau guru bila bingung.'),
      h('B. Bahaya rokok, rokok elektrik, dan narkoba'),
      nomor('Rokok dan umumnya rokok elektrik mengandung nikotin yang membuat orang sulit berhenti dan merusak paru-paru.', 'Narkoba merusak otak, membahayakan nyawa, dan melanggar hukum.', 'Bermain gawai tanpa batas mengganggu tidur, belajar, dan pertemanan. Sepakati waktunya dengan orang tua.'),
      h('C. Latihan menolak'),
      nomor('Katakan dengan jelas: "Tidak, aku tidak mau."', 'Beri alasan singkat: "Aku mau tetap sehat."', 'Ajak melakukan hal lain, atau pergi.', 'Ceritakan kepada orang tua atau guru.'),
      h('D. Lima pertanyaan untuk mengecek pemahaman'),
      nomor('Sebutkan dua perubahan pada masa pubertas.', 'Mengapa kita tidak boleh mengejek perubahan tubuh teman?', 'Apa isi rokok yang membuat orang sulit berhenti?', 'Tuliskan kalimatmu sendiri untuk menolak ajakan merokok.', 'Kepada siapa kamu bercerita bila ada yang menyentuhmu tanpa izin?'),
    ],
  }),
]

/* ───────────── laporan umum & poster ───────────── */
const laporan = dok({
  id: 'pkks-laporan-kegiatan', pkks: '11.2, 12.3, 13.4, 14.4, 14.6', judul: 'Laporan Pelaksanaan Kegiatan dan Daftar Hadir',
  deskripsi: 'Satu format untuk semua kegiatan: laporan, foto, dan daftar hadir. Isi setelah kegiatan selesai, atau cetak kosong untuk ditulis tangan.',
  fields: [
    { key: 'kegiatan', label: 'Nama kegiatan', hint: 'Mis. Simulasi Evakuasi Bencana, Sosialisasi Pencegahan Perundungan.' },
    F.tglKegiatan, { ...F.waktu, default: '' }, F.tempat,
    { key: 'narasumber', label: 'Narasumber/pemandu' },
    { key: 'jumlah', label: 'Jumlah peserta' },
    { key: 'uraian', label: 'Uraian singkat kegiatan', type: 'textarea' },
    { key: 'hasil', label: 'Hasil dan tanggapan peserta', type: 'textarea' },
    { key: 'hambatan', label: 'Hambatan', type: 'textarea' },
    { key: 'lanjut', label: 'Tindak lanjut', type: 'textarea' },
    { key: 'pelaksana', label: 'Pelaksana', orang: 'guru' },
    { key: 'nip', label: 'NIP pelaksana' },
    { key: 'foto', label: 'Jumlah kotak foto', type: 'number', default: '4' },
    { key: 'baris', label: 'Jumlah baris daftar hadir', type: 'number', default: '16' },
  ],
  build: (p, v) => {
    const judul = isi(v.kegiatan).toUpperCase()
    return [
      { t: 'kop' },
      { t: 'title', text: 'LAPORAN PELAKSANAAN', sub: judul },
      formulir([['Hari, tanggal', v.tglKegiatan ? hariTgl(v.tglKegiatan) : ''], ['Waktu', v.waktu || ''], ['Tempat', v.tempat || ''], ['Narasumber/pemandu', v.narasumber || ''], ['Jumlah peserta', v.jumlah || ''], ['Uraian singkat kegiatan', isiAtau(v.uraian, 5)], ['Hasil dan tanggapan peserta', isiAtau(v.hasil, 4)], ['Hambatan', isiAtau(v.hambatan, 3)], ['Tindak lanjut', isiAtau(v.lanjut, 4)]]),
      { t: 'sign', left: kepsek(p, 'Mengetahui,'), right: { atas: `${p.kota}, ${TITIK}`, jabatan: 'Pelaksana', nama: isi(v.pelaksana), nip: v.nip || TITIK } },
      ...foto(v, judul),
      ...halKop,
      { t: 'title', text: 'DAFTAR HADIR', sub: `${judul}\nHari, tanggal: ${hariAtau(v.tglKegiatan)}` },
      bernomor(['Nama', 'Jabatan / kelas / orang tua dari', 'Tanda tangan'], [7, 40, 28, 25], Array.from({ length: Math.min(Math.max(angka(v.baris), 1), 200) }, () => ['', '', '']), true),
    ]
  },
})

const BANTUAN = 'Butuh bantuan? Ceritakan kepada orang tua, wali kelas, atau guru yang kamu percaya.'
const poster = (id: string, pkks: string, judul: string, isiPoster: IsiPoster, bantuan = BANTUAN, kontak = 'Telepon SAPA 129') => dok({
  id, pkks, judul: `Poster: ${judul}`,
  deskripsi: 'Poster A3 berwarna dengan nama dan logo sekolah dari Profil. Pakai PDF untuk dicetak; versi Word hanya memuat teksnya.',
  fields: [
    { key: 'bantuan', label: 'Kalimat di kaki poster', type: 'textarea', default: bantuan },
    { key: 'kontak', label: 'Kontak di kaki poster', default: kontak },
  ],
  build: (_, v) => [{ t: 'poster', isi: isiPoster, bantuan: v.bantuan ?? '', kontak: v.kontak ?? '' }],
})

export const pkks: Template[] = [
  ...pengelolaan, ...layanan, ...aman, ...lingkungan, ...kesehatan, laporan,
  poster('poster-bencana', '13.4', POSTER.bencana.judul, POSTER.bencana, 'Dalam keadaan darurat, minta orang dewasa menelepon.', 'Telepon 112'),
  poster('poster-perasaan', '14.4', POSTER.perasaan.judul, POSTER.perasaan),
  poster('poster-tubuhku', '14.6', POSTER.tubuhku.judul, POSTER.tubuhku),
  poster('poster-tolak', '14.6', POSTER.tolak.judul, POSTER.tolak),
]
