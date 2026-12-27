import type { Field, Template, Values } from './templates'
import type { Block } from '~/utils/blocks'
import type { Profil } from '~/utils/profil'
import { S, TITIK, baris, isi, kepsek, kolom, mengingatUmum, sk } from './skKerangka'
import { TINGKAT_LIST } from '~/utils/daftar1'
import { orang } from '~/utils/pilihanOrang'
import { bulanRomawi, hariIni, tahun, tahunAjaranSekarang, tglPanjang } from '~/utils/tanggal'

/** Pengelompokan SK di halaman Template Dokumen. */
export const BIDANG_SK = ['Kurikulum', 'Kesiswaan', 'Kepanitiaan', 'Tenaga & Tugas', 'Sarana & Layanan', 'Penetapan'] as const
export type BidangSk = typeof BIDANG_SK[number]

/**
 * Satu SK sekolah. Teks boleh memuat {S} (nama sekolah) dan {kunci isian}, mis. {tp}.
 * Dasar hukum diperiksa 19 Desember 2026; pengguna bisa mengubahnya di formulir.
 */
interface DefinisiSk {
  id: string
  judul: string
  bidang: BidangSk
  /** Butir instrumen PKKS yang dibuktikan SK ini. */
  pkks?: string
  deskripsi: string
  tentang: string
  /** Alasan (huruf a pada Menimbang), tanpa kata "bahwa". */
  alasan: string
  /** Dasar hukum selain UU Sisdiknas dan PP Standar Nasional Pendidikan. */
  dasar: string[]
  /** Kalimat diktum KESATU. */
  kesatu: string
  /** Tugas (diktum KEDUA). Dikosongkan untuk SK penetapan yang memakai `diktum`. */
  tugas?: string[]
  /** Isi diktum setelah KESATU untuk SK penetapan. */
  diktum?: string[]
  /** Penunjukan satu orang: nama dan jabatan diisi di formulir, tanpa lampiran. */
  perorangan?: boolean
  /** `orang`: sumber pilihan nama (bawaan guru; "ketik" = diisi sendiri). */
  lampiran?: { judul: string, kolom: string[], lebar: number[], isi: (p: Profil) => string[], label?: string, orang?: 'guru' | 'murid' | 'ketik' }
  isian?: Field[]
  petunjuk?: string
}

/* ───────────── dasar hukum ───────────── */
const permen = (nomor: string, tentang: string) => `Peraturan Menteri Pendidikan Dasar dan Menengah Nomor ${nomor} tentang ${tentang}`
const permenLama = (nomor: string, tentang: string) => `Peraturan Menteri Pendidikan, Kebudayaan, Riset, dan Teknologi Nomor ${nomor} tentang ${tentang}`
const KURIKULUM = `${permenLama('12 Tahun 2024', 'Kurikulum pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah')} sebagaimana telah diubah dengan Peraturan Menteri Pendidikan Dasar dan Menengah Nomor 13 Tahun 2025`
const BEBAN_KERJA = permen('11 Tahun 2025', 'Pemenuhan Beban Kerja Guru')
const PENGELOLAAN = permen('26 Tahun 2025', 'Standar Pengelolaan pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah')
const PENILAIAN = permenLama('21 Tahun 2022', 'Standar Penilaian Pendidikan pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah')
const BSAN = permen('6 Tahun 2026', 'Budaya Sekolah Aman dan Nyaman')
const SPMB = permen('3 Tahun 2025', 'Sistem Penerimaan Murid Baru')
const SARPRAS = permenLama('22 Tahun 2023', 'Standar Sarana dan Prasarana pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah')
const UU_ANAK = 'Undang-Undang Nomor 23 Tahun 2002 tentang Perlindungan Anak sebagaimana telah diubah dengan Undang-Undang Nomor 35 Tahun 2014'
const UU_KESEHATAN = 'Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan'
const UU_PERPUS = 'Undang-Undang Nomor 43 Tahun 2007 tentang Perpustakaan'
const UKS = 'Peraturan Bersama Menteri Pendidikan dan Kebudayaan, Menteri Kesehatan, Menteri Agama, dan Menteri Dalam Negeri Nomor 6/X/PB/2014, Nomor 73 Tahun 2014, Nomor 41 Tahun 2014, dan Nomor 81 Tahun 2014 tentang Pembinaan dan Pengembangan Usaha Kesehatan Sekolah/Madrasah'

/* ───────────── susunan lampiran ───────────── */
const TIM = { kolom: ['Nama', 'Jabatan / Unsur', 'Kedudukan dalam Tim'], lebar: [7, 39, 26, 28] }
/** Susunan tim: kepala sekolah sebagai penanggung jawab, sisanya diisi pengguna ("Kedudukan" atau "Kedudukan|Unsur"). */
const tim = (...anggota: string[]) => (p: Profil) => [
  `${p.kepsek}|Kepala Sekolah|Penanggung jawab`,
  ...anggota.map((a) => {
    const [kedudukan, unsur] = a.split('|')
    return `${TITIK}|${unsur ?? 'Guru'}|${kedudukan}`
  }),
]
const timStandar = tim('Ketua', 'Sekretaris', 'Anggota', 'Anggota')
const kosong = (n: number, kolomLain: number) => Array.from({ length: n }, () => [TITIK, ...Array.from({ length: kolomLain }, () => '....')].join('|'))

/** Guru kelas dan kelas yang diampu, berurutan dari kelas 1. */
function guruKelas(p: Profil): string[] {
  const daftar = orang(p).guru
    .filter(g => /^guru kelas/i.test(g.jabatan ?? ''))
    .sort((a, b) => (a.kelas ?? 'Z').localeCompare(b.kelas ?? 'Z'))
    .map(g => `${g.nama}|${g.jabatan}|${g.kelas ?? '....'}`)
  return daftar.length ? daftar : TINGKAT_LIST.map(t => `${TITIK}|Guru Kelas|Kelas ${t}`)
}

function tenagaKependidikan(p: Profil): string[] {
  const daftar = orang(p).guru.filter(g => /tendik|tenaga|administrasi|penjaga|kebersihan|operator|pustaka/i.test(g.jabatan ?? ''))
  return daftar.length ? daftar.map(g => `${g.nama}|${g.jabatan}|....`) : [`${TITIK}|Tenaga administrasi|Administrasi umum dan persuratan`, `${TITIK}|Penjaga sekolah|Keamanan dan kebersihan lingkungan sekolah`]
}

/* ───────────── daftar SK ───────────── */
const daftar: DefinisiSk[] = [
  /* Kesiswaan */
  {
    id: 'sk-pembina-ekskul', judul: 'SK Pembina Ekstrakurikuler (Semua Kegiatan)', bidang: 'Kesiswaan',
    deskripsi: 'Satu SK untuk seluruh pembina ekskul: Pramuka, tari, olahraga, keagamaan, dan lainnya.',
    tentang: 'Penunjukan Pembina Ekstrakurikuler {S} Tahun Pelajaran {tp}',
    alasan: 'untuk mengembangkan bakat, minat, dan potensi murid melalui kegiatan ekstrakurikuler, perlu menunjuk pembina yang mampu dan bertanggung jawab',
    dasar: [KURIKULUM, BEBAN_KERJA],
    kesatu: 'Menunjuk pembina ekstrakurikuler {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program kerja dan jadwal latihan;', 'membimbing dan melatih murid sesuai jadwal serta menjaga keselamatan murid selama kegiatan;', 'mencatat kehadiran murid dan pelaksanaan kegiatan;', 'menilai perkembangan murid untuk laporan hasil belajar;', 'menyiapkan murid untuk kegiatan atau lomba yang sesuai;', 'menyampaikan laporan kegiatan setiap semester.'],
    lampiran: {
      judul: 'DAFTAR PEMBINA EKSTRAKURIKULER TAHUN PELAJARAN {tp}', kolom: ['Ekstrakurikuler', 'Nama Pembina', 'Sasaran', 'Hari / Waktu'], lebar: [6, 25, 33, 16, 20],
      label: 'Pembina',
      isi: () => ['Pramuka Siaga|Kelas 1-4', 'Pramuka Penggalang|Kelas 5-6', 'Seni Tari|Kelas 3-6', 'Olahraga|Kelas 4-6', 'Baca Tulis Al-Quran|Kelas 1-6', 'Dokter Kecil / UKS|Kelas 4-5'].map((k) => {
        const [nama, sasaran] = k.split('|')
        return `${nama}|${TITIK}|${sasaran}|....`
      }),
    },
    petunjuk: 'Hapus kegiatan yang tidak ada dan tambah baris untuk kegiatan lain. Satu kegiatan dengan minimal 20 murid dan dilaksanakan tiap minggu setara 2 jam tatap muka bagi guru (Permendikdasmen 11/2025).',
  },
  {
    id: 'sk-pembina-ekskul-satu', judul: 'SK Pembina Ekstrakurikuler (Perorangan)', bidang: 'Kesiswaan', perorangan: true,
    deskripsi: 'SK tersendiri untuk satu pembina, misalnya untuk lampiran SPJ honor atau portofolio guru.',
    tentang: 'Penunjukan Pembina Ekstrakurikuler {kegiatan} {S} Tahun Pelajaran {tp}',
    alasan: 'untuk kelancaran kegiatan ekstrakurikuler {kegiatan}, perlu menunjuk pembina yang mampu dan bertanggung jawab',
    dasar: [KURIKULUM, BEBAN_KERJA],
    kesatu: 'sebagai Pembina Ekstrakurikuler {kegiatan} {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program kerja dan jadwal latihan;', 'membimbing dan melatih murid serta menjaga keselamatan murid selama kegiatan;', 'mencatat kehadiran murid dan menilai perkembangannya;', 'menyampaikan laporan kegiatan setiap semester.'],
    isian: [{ key: 'kegiatan', label: 'Nama ekstrakurikuler', default: 'Seni Tari' }],
  },
  {
    id: 'sk-pembina-pramuka', judul: 'SK Pembina Pramuka', bidang: 'Kesiswaan',
    deskripsi: 'Pembina perindukan Siaga dan pasukan Penggalang, putra dan putri.',
    tentang: 'Penunjukan Pembina Pramuka {S} Tahun Pelajaran {tp}',
    alasan: 'pendidikan kepramukaan merupakan layanan ekstrakurikuler yang disediakan sekolah untuk membentuk karakter murid sehingga perlu menunjuk pembina Pramuka',
    dasar: ['Undang-Undang Nomor 12 Tahun 2010 tentang Gerakan Pramuka', KURIKULUM, BEBAN_KERJA],
    kesatu: 'Menunjuk Pembina Pramuka {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program latihan Siaga dan Penggalang;', 'melaksanakan latihan rutin sesuai jadwal;', 'membimbing murid mencapai syarat kecakapan;', 'menjaga keselamatan murid dalam latihan dan perkemahan;', 'mengelola administrasi dan perlengkapan Pramuka;', 'menyampaikan laporan kegiatan setiap semester.'],
    lampiran: {
      judul: 'SUSUNAN PEMBINA PRAMUKA TAHUN PELAJARAN {tp}', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Tugas Pembinaan'],
      isi: tim('Koordinator pembina', 'Pembina Siaga putra', 'Pembina Siaga putri', 'Pembina Penggalang putra', 'Pembina Penggalang putri'),
    },
  },
  {
    id: 'sk-tim-bsan', judul: 'SK Tim Budaya Sekolah Aman dan Nyaman (Pengganti TPPK)', bidang: 'Kesiswaan', pkks: '12.2',
    deskripsi: 'TPPK berakhir sejak Permendikdasmen 6/2026 berlaku. SK ini menugaskan tim internal untuk membantu kepala sekolah.',
    tentang: 'Penugasan Tim Pendukung Budaya Sekolah Aman dan Nyaman {S} Tahun Pelajaran {tp}',
    alasan: 'sekolah perlu membangun budaya yang aman dan nyaman bagi seluruh warga sekolah, dan kepala sekolah memerlukan dukungan dalam pencegahan, deteksi dini, dan penanganan pelanggaran',
    dasar: [UU_ANAK, BSAN],
    kesatu: 'Menugaskan Tim Pendukung Budaya Sekolah Aman dan Nyaman {S} Tahun Pelajaran {tp}',
    tugas: ['membantu menyusun tata tertib, kode etik, dan prosedur operasional standar;', 'memberikan edukasi pencegahan kekerasan, perundungan, dan keamanan digital kepada warga sekolah;', 'menyediakan dan menyosialisasikan saluran pengaduan yang mudah dijangkau murid dan orang tua;', 'melakukan deteksi dini serta mencatat laporan dengan menjaga kerahasiaan identitas murid;', 'membantu kepala sekolah menyiapkan penanganan pelanggaran, pendampingan murid, dan rujukan kepada Kelompok Kerja (Pokja) Budaya Sekolah Aman dan Nyaman;', 'membantu pemantauan dan evaluasi paling sedikit satu kali dalam satu tahun.'],
    lampiran: { judul: 'SUSUNAN TIM PENDUKUNG BUDAYA SEKOLAH AMAN DAN NYAMAN', ...TIM, isi: tim('Koordinator', 'Penerima laporan dan pencatatan', 'Edukasi dan pencegahan', 'Pendampingan murid', 'Anggota|Komite Sekolah', 'Anggota|Perwakilan orang tua') },
    petunjuk: 'Tim ini bersifat internal. Keputusan penanganan tetap pada kepala sekolah, dan pelanggaran hukum dirujuk ke Pokja daerah. SK TPPK lama cukup disimpan sebagai arsip.',
  },
  {
    id: 'sk-tim-uks', judul: 'SK Tim Pelaksana UKS/M', bidang: 'Kesiswaan',
    deskripsi: 'Susunan tim UKS: kepala sekolah, guru pembina UKS, komite, puskesmas, dan kader murid.',
    tentang: 'Pembentukan Tim Pelaksana Usaha Kesehatan Sekolah (UKS) {S} Tahun Pelajaran {tp}',
    alasan: 'untuk meningkatkan kemampuan hidup sehat dan derajat kesehatan murid melalui pendidikan kesehatan, pelayanan kesehatan, dan pembinaan lingkungan sekolah sehat, perlu membentuk Tim Pelaksana UKS',
    dasar: [UU_KESEHATAN, UKS],
    kesatu: 'Membentuk Tim Pelaksana UKS {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun dan melaksanakan program pendidikan kesehatan, pelayanan kesehatan, dan pembinaan lingkungan sekolah sehat;', 'mengelola ruang UKS, obat, dan perlengkapan P3K;', 'bekerja sama dengan puskesmas untuk penjaringan kesehatan, imunisasi, dan rujukan;', 'membina kader kesehatan atau dokter kecil;', 'bekerja sama dengan orang tua dan masyarakat;', 'melakukan evaluasi dan menyampaikan laporan kepada Tim Pembina UKS Kecamatan.'],
    lampiran: { judul: 'SUSUNAN TIM PELAKSANA UKS TAHUN PELAJARAN {tp}', ...TIM, isi: tim('Ketua', 'Sekretaris / Guru pembina UKS', 'Anggota|Guru PJOK', 'Anggota|Komite Sekolah', 'Anggota|Petugas UKS Puskesmas', 'Anggota|Kader kesehatan / dokter kecil') },
  },
  {
    id: 'sk-pembina-uks', judul: 'SK Guru Pembina UKS', bidang: 'Kesiswaan', perorangan: true,
    deskripsi: 'Penunjukan satu guru sebagai pembina UKS.',
    tentang: 'Penunjukan Guru Pembina Usaha Kesehatan Sekolah (UKS) {S} Tahun Pelajaran {tp}',
    alasan: 'untuk kelancaran pelaksanaan Trias UKS di sekolah, perlu menunjuk guru pembina UKS',
    dasar: [UU_KESEHATAN, UKS],
    kesatu: 'sebagai Guru Pembina UKS {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program kerja dan jadwal kegiatan UKS;', 'mengelola ruang, perlengkapan, obat, dan administrasi UKS;', 'memberikan pertolongan pertama dan menghubungi orang tua atau puskesmas bila diperlukan;', 'membina dokter kecil;', 'berkoordinasi dengan puskesmas;', 'menyampaikan laporan kegiatan setiap semester.'],
  },
  {
    id: 'sk-dokter-kecil', judul: 'SK Dokter Kecil / Kader Kesehatan', bidang: 'Kesiswaan',
    deskripsi: 'Penetapan murid sebagai dokter kecil atau kader UKS.',
    tentang: 'Penetapan Dokter Kecil {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menumbuhkan perilaku hidup bersih dan sehat di kalangan murid, perlu menetapkan dokter kecil sebagai penggerak hidup sehat di sekolah',
    dasar: [UU_KESEHATAN, UKS],
    kesatu: 'Menetapkan Dokter Kecil {S} Tahun Pelajaran {tp}',
    tugas: ['memberi contoh perilaku hidup bersih dan sehat;', 'mengajak teman menjaga kebersihan diri dan lingkungan;', 'membantu guru pembina UKS sesuai kemampuan dan di bawah pengawasan guru;', 'segera melaporkan kepada guru bila ada teman yang sakit.'],
    lampiran: { judul: 'DAFTAR DOKTER KECIL TAHUN PELAJARAN {tp}', kolom: ['Nama Murid', 'Kelas', 'Keterangan'], lebar: [7, 48, 15, 30], label: 'Murid', orang: 'murid', isi: () => kosong(10, 2) },
  },
  {
    id: 'sk-pendamping-lomba', judul: 'SK Pembina dan Pendamping Lomba', bidang: 'Kesiswaan',
    deskripsi: 'Pembina untuk O2SN, FLS3N, OSN, lomba keagamaan, dan lomba lain.',
    tentang: 'Penunjukan Pembina dan Pendamping Lomba Murid {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menyiapkan murid mengikuti lomba akademik dan nonakademik, perlu menunjuk pembina dan pendamping lomba',
    dasar: [KURIKULUM, BEBAN_KERJA],
    kesatu: 'Menunjuk pembina dan pendamping lomba murid {S} Tahun Pelajaran {tp}',
    tugas: ['melakukan seleksi murid secara adil dan terbuka;', 'menyusun jadwal dan melaksanakan pembinaan;', 'mendampingi serta menjaga keselamatan murid selama lomba;', 'menyampaikan laporan hasil lomba.'],
    lampiran: { judul: 'DAFTAR PEMBINA DAN PENDAMPING LOMBA', kolom: ['Lomba', 'Cabang', 'Nama Pembina'], lebar: [7, 27, 28, 38], label: 'Pembina', isi: () => ['O2SN', 'FLS3N', 'OSN', 'Lomba keagamaan'].map(l => `${l}|....|${TITIK}`) },
  },
  {
    id: 'sk-7-kebiasaan', judul: 'SK Tim Gerakan 7 Kebiasaan Anak Indonesia Hebat', bidang: 'Kesiswaan',
    deskripsi: 'Tim penggerak pembiasaan: bangun pagi, beribadah, berolahraga, makan sehat, gemar belajar, bermasyarakat, tidur cepat.',
    tentang: 'Pembentukan Tim Gerakan 7 Kebiasaan Anak Indonesia Hebat {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menumbuhkan karakter dan kebiasaan baik murid di sekolah dan di rumah, perlu membentuk tim penggerak 7 Kebiasaan Anak Indonesia Hebat',
    dasar: [KURIKULUM],
    kesatu: 'Membentuk Tim Gerakan 7 Kebiasaan Anak Indonesia Hebat {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program pembiasaan harian, mingguan, dan bulanan;', 'menyosialisasikan program kepada murid dan orang tua;', 'menyiapkan jurnal atau lembar pemantauan kebiasaan murid;', 'memantau pelaksanaan bersama guru kelas dan orang tua;', 'melakukan refleksi dan menyampaikan laporan setiap semester.'],
    lampiran: { judul: 'SUSUNAN TIM GERAKAN 7 KEBIASAAN ANAK INDONESIA HEBAT', ...TIM, isi: timStandar },
  },

  /* Kepanitiaan */
  {
    id: 'sk-panitia-tka', judul: 'SK Panitia Tes Kemampuan Akademik (TKA)', bidang: 'Kepanitiaan',
    deskripsi: 'Panitia TKA kelas 6 lengkap dengan proktor, teknisi, dan pengelola data peserta.',
    tentang: 'Pembentukan Panitia Pelaksana Tes Kemampuan Akademik (TKA) {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menjamin kelancaran, ketertiban, dan akuntabilitas pelaksanaan TKA bagi murid kelas 6, perlu membentuk panitia pelaksana',
    dasar: [permen('9 Tahun 2025', 'Tes Kemampuan Akademik'), 'Keputusan Menteri Pendidikan Dasar dan Menengah Nomor 95/M/2025 tentang Pedoman Penyelenggaraan Tes Kemampuan Akademik', 'Keputusan Kepala Badan Kebijakan Pendidikan Dasar dan Menengah Nomor 017/F/AN/2026 tentang Petunjuk Teknis Penyelenggaraan Tes Kemampuan Akademik dan Asesmen Nasional'],
    kesatu: 'Membentuk Panitia Pelaksana TKA {S} Tahun Pelajaran {tp}',
    tugas: ['memutakhirkan dan memverifikasi data calon peserta, termasuk NISN, DNS, dan DNT;', 'menyosialisasikan jadwal dan tata tertib kepada murid dan orang tua;', 'menyiapkan ruang, komputer, listrik, dan jaringan internet;', 'proktor dan teknisi mengikuti pelatihan, melaksanakan simulasi dan gladi bersih, serta menangani kendala teknis;', 'melaksanakan TKA sesuai petunjuk teknis dan menjaga kerahasiaan soal;', 'menyusun berita acara, daftar hadir, dan laporan pelaksanaan.'],
    lampiran: { judul: 'SUSUNAN PANITIA PELAKSANA TKA TAHUN PELAJARAN {tp}', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Kedudukan dalam Panitia'], isi: tim('Ketua|Guru Kelas 6', 'Sekretaris', 'Bendahara', 'Pengelola data peserta|Operator sekolah', 'Proktor', 'Teknisi', 'Anggota') },
    petunjuk: 'Pengawas TKA SD ditetapkan oleh pemerintah daerah (Permendikdasmen 9/2025), jadi tidak dicantumkan di SK ini. Cocokkan nomor petunjuk teknis dengan yang berlaku pada tahun pelaksanaan.',
  },
  {
    id: 'sk-panitia-spmb', judul: 'SK Panitia SPMB (Penerimaan Murid Baru)', bidang: 'Kepanitiaan',
    deskripsi: 'Panitia tingkat sekolah dari unsur pendidik dan tenaga kependidikan.',
    tentang: 'Pembentukan Panitia Penerimaan Murid Baru {S} Tahun Pelajaran {tp}',
    alasan: 'untuk melaksanakan penerimaan murid baru secara objektif, transparan, akuntabel, berkeadilan, dan tanpa diskriminasi, perlu membentuk panitia tingkat satuan pendidikan',
    dasar: [SPMB],
    kesatu: 'Membentuk Panitia Penerimaan Murid Baru {S} Tahun Pelajaran {tp}',
    tugas: ['mengumumkan jadwal, persyaratan, jalur, dan daya tampung;', 'menerima pendaftaran serta memverifikasi dan memvalidasi dokumen persyaratan;', 'melaksanakan seleksi sesuai ketentuan tanpa tes membaca, menulis, dan berhitung;', 'menyiapkan bahan rapat dewan guru untuk penetapan murid baru;', 'mengumumkan hasil dan melayani daftar ulang;', 'melayani pengaduan, tidak memungut biaya, dan menyampaikan laporan.'],
    lampiran: { judul: 'SUSUNAN PANITIA PENERIMAAN MURID BARU TAHUN PELAJARAN {tp}', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Kedudukan dalam Panitia'], isi: tim('Ketua', 'Sekretaris', 'Pendaftaran dan verifikasi dokumen', 'Pengelola data|Operator sekolah', 'Informasi dan pengaduan') },
    petunjuk: 'Panitia ditetapkan paling lambat 3 bulan sebelum pengumuman pendaftaran, dan hanya dari unsur pendidik dan tenaga kependidikan (Permendikdasmen 3/2025 Pasal 34).',
  },
  {
    id: 'sk-panitia-mpls', judul: 'SK Panitia MPLS Ramah', bidang: 'Kepanitiaan',
    deskripsi: 'Panitia Masa Pengenalan Lingkungan Sekolah untuk murid kelas 1.',
    tentang: 'Pembentukan Panitia Masa Pengenalan Lingkungan Sekolah (MPLS) {S} Tahun Pelajaran {tp}',
    alasan: 'untuk membantu murid baru mengenal lingkungan sekolah dalam suasana yang ramah, aman, dan menyenangkan, perlu membentuk panitia MPLS',
    dasar: [permen('12 Tahun 2026', 'Masa Pengenalan Lingkungan Sekolah'), BSAN],
    kesatu: 'Membentuk Panitia MPLS {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program, materi, dan jadwal MPLS;', 'menyosialisasikan program kepada murid baru dan orang tua;', 'melaksanakan MPLS tanpa perpeloncoan, kekerasan, dan pungutan;', 'memperhatikan kebutuhan khusus dan kondisi kesehatan murid;', 'melakukan evaluasi dan menyampaikan laporan.'],
    lampiran: { judul: 'SUSUNAN PANITIA MPLS TAHUN PELAJARAN {tp}', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Kedudukan dalam Panitia'], isi: tim('Ketua', 'Sekretaris', 'Acara dan materi|Guru Kelas 1', 'Perlengkapan dan dokumentasi', 'Kesehatan dan keamanan') },
    petunjuk: 'SK panitia dan program MPLS disampaikan ke Dinas Pendidikan (Permendikdasmen 12/2026 Pasal 10).',
  },
  {
    id: 'sk-panitia-asesmen', judul: 'SK Panitia Asesmen / Ujian Sekolah', bidang: 'Kepanitiaan',
    deskripsi: 'Untuk asesmen sumatif akhir semester, akhir tahun, atau ujian sekolah kelas 6.',
    tentang: 'Pembentukan Panitia {kegiatan} {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menjamin {kegiatan} berlangsung tertib, adil, dan objektif, perlu membentuk panitia pelaksana',
    dasar: [PENILAIAN, KURIKULUM],
    kesatu: 'Membentuk Panitia {kegiatan} {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun jadwal, tata tertib, dan pembagian ruang;', 'mengoordinasikan penyusunan kisi-kisi, soal, dan pedoman penskoran;', 'menggandakan serta menjaga kerahasiaan soal;', 'melaksanakan dan mengawasi asesmen;', 'mengoordinasikan pemeriksaan dan pengolahan nilai;', 'menyusun berita acara dan laporan.'],
    lampiran: { judul: 'SUSUNAN PANITIA {kegiatan}', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Kedudukan dalam Panitia'], isi: tim('Ketua', 'Sekretaris', 'Bendahara', 'Penyusunan dan penggandaan soal', 'Pengawas ruang', 'Pengolahan nilai') },
    isian: [{ key: 'kegiatan', label: 'Nama asesmen', default: 'Asesmen Sumatif Akhir Semester', hint: 'Contoh: Asesmen Sumatif Akhir Tahun, Ujian Sekolah' }],
  },
  {
    id: 'sk-panitia-kegiatan', judul: 'SK Panitia Kegiatan Sekolah', bidang: 'Kepanitiaan',
    deskripsi: 'Serbaguna: HUT RI, hari besar keagamaan, pentas seni, perkemahan, atau pelepasan kelas 6.',
    tentang: 'Pembentukan Panitia {kegiatan} {S} Tahun Pelajaran {tp}',
    alasan: 'untuk kelancaran pelaksanaan {kegiatan}, perlu membentuk panitia pelaksana',
    dasar: [PENGELOLAAN],
    kesatu: 'Membentuk Panitia {kegiatan} {S}',
    tugas: ['menyusun rencana kegiatan, jadwal, dan anggaran;', 'menyiapkan tempat, perlengkapan, dan acara;', 'menjaga keamanan dan keselamatan murid;', 'mendokumentasikan kegiatan;', 'menyusun laporan kegiatan dan pertanggungjawaban keuangan.'],
    lampiran: { judul: 'SUSUNAN PANITIA {kegiatan}', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Kedudukan dalam Panitia'], isi: tim('Ketua', 'Sekretaris', 'Bendahara', 'Seksi acara', 'Seksi perlengkapan', 'Seksi konsumsi', 'Seksi keamanan dan kesehatan', 'Seksi dokumentasi') },
    isian: [{ key: 'kegiatan', label: 'Nama kegiatan', default: 'Peringatan Hari Ulang Tahun Kemerdekaan Republik Indonesia' }],
  },

  /* Kurikulum */
  {
    id: 'sk-tim-kurikulum', judul: 'SK Tim Pengembang Kurikulum', bidang: 'Kurikulum', pkks: '9.2',
    deskripsi: 'Tim penyusun dan peninjau Kurikulum Satuan Pendidikan (KSP).',
    tentang: 'Pembentukan Tim Pengembang Kurikulum {S} Tahun Pelajaran {tp}',
    alasan: 'kurikulum satuan pendidikan perlu disusun, dilaksanakan, dan dievaluasi sesuai karakteristik murid dan sekolah sehingga perlu membentuk Tim Pengembang Kurikulum',
    dasar: [KURIKULUM, permen('10 Tahun 2025', 'Standar Kompetensi Lulusan pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah'), permen('1 Tahun 2026', 'Standar Proses pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah'), PENILAIAN],
    kesatu: 'Membentuk Tim Pengembang Kurikulum {S} Tahun Pelajaran {tp}',
    tugas: ['menganalisis karakteristik sekolah, murid, dan hasil Rapor Pendidikan;', 'menyusun dan menyempurnakan dokumen Kurikulum Satuan Pendidikan;', 'mengoordinasikan perencanaan intrakurikuler, kokurikuler, dan ekstrakurikuler;', 'menyusun kalender pendidikan sekolah;', 'melakukan evaluasi pelaksanaan kurikulum dan menyampaikan laporan.'],
    lampiran: { judul: 'SUSUNAN TIM PENGEMBANG KURIKULUM TAHUN PELAJARAN {tp}', ...TIM, isi: tim('Ketua', 'Sekretaris', 'Anggota', 'Anggota', 'Anggota|Komite Sekolah', 'Narasumber|Pengawas Sekolah') },
  },
  {
    id: 'sk-tim-kokurikuler', judul: 'SK Koordinator dan Fasilitator Kokurikuler', bidang: 'Kurikulum',
    deskripsi: 'Penanggung jawab kegiatan kokurikuler per kelas atau fase.',
    tentang: 'Penunjukan Koordinator dan Fasilitator Kokurikuler {S} Tahun Pelajaran {tp}',
    alasan: 'kegiatan kokurikuler perlu direncanakan dan dilaksanakan secara kolaboratif untuk menguatkan kompetensi dan karakter murid sehingga perlu menunjuk koordinator dan fasilitator',
    dasar: [KURIKULUM, BEBAN_KERJA],
    kesatu: 'Menunjuk koordinator dan fasilitator kokurikuler {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun rencana, tema, dan alokasi waktu kegiatan kokurikuler;', 'mendampingi murid selama kegiatan;', 'melakukan asesmen dan menyiapkan deskripsi untuk laporan hasil belajar;', 'melakukan refleksi dan menyampaikan laporan.'],
    lampiran: { judul: 'SUSUNAN KOORDINATOR DAN FASILITATOR KOKURIKULER', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Tugas'], isi: tim('Koordinator', 'Fasilitator Fase A (kelas 1-2)', 'Fasilitator Fase B (kelas 3-4)', 'Fasilitator Fase C (kelas 5-6)') },
  },
  {
    id: 'sk-tim-literasi', judul: 'SK Tim Literasi dan Numerasi Sekolah', bidang: 'Kurikulum',
    deskripsi: 'Tim penggerak pojok baca, jadwal membaca, dan penguatan numerasi.',
    tentang: 'Pembentukan Tim Literasi dan Numerasi {S} Tahun Pelajaran {tp}',
    alasan: 'untuk meningkatkan kemampuan literasi dan numerasi murid sesuai hasil Rapor Pendidikan, perlu membentuk tim penggerak di sekolah',
    dasar: [UU_PERPUS, KURIKULUM],
    kesatu: 'Membentuk Tim Literasi dan Numerasi {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program literasi dan numerasi berdasarkan Rapor Pendidikan;', 'mengoordinasikan kegiatan membaca dan pojok baca kelas;', 'mendampingi murid yang memerlukan penguatan;', 'bekerja sama dengan pengelola perpustakaan dan orang tua;', 'melakukan evaluasi dan menyampaikan laporan setiap semester.'],
    lampiran: { judul: 'SUSUNAN TIM LITERASI DAN NUMERASI', ...TIM, isi: tim('Ketua', 'Sekretaris', 'Koordinator literasi', 'Koordinator numerasi', 'Anggota|Pengelola perpustakaan', 'Anggota|Perwakilan orang tua') },
  },
  {
    id: 'sk-komunitas-belajar', judul: 'SK Komunitas Belajar Guru', bidang: 'Kurikulum',
    deskripsi: 'Koordinator pengembangan kompetensi dan pengurus komunitas belajar (kombel) sekolah.',
    tentang: 'Penetapan Koordinator Pengembangan Kompetensi dan Pengurus Komunitas Belajar {S} Tahun Pelajaran {tp}',
    alasan: 'untuk meningkatkan kompetensi guru melalui belajar bersama, berbagi praktik baik, dan refleksi, perlu menetapkan koordinator dan pengurus komunitas belajar',
    dasar: [BEBAN_KERJA, PENGELOLAAN],
    kesatu: 'Menetapkan Koordinator Pengembangan Kompetensi dan Pengurus Komunitas Belajar {S} Tahun Pelajaran {tp}',
    tugas: ['memetakan kebutuhan belajar guru;', 'menyusun jadwal dan materi pertemuan;', 'memfasilitasi pertemuan, diskusi, dan berbagi praktik baik;', 'mendokumentasikan kegiatan dan daftar hadir;', 'menyampaikan laporan setiap semester.'],
    lampiran: { judul: 'SUSUNAN PENGURUS KOMUNITAS BELAJAR', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Kedudukan'], isi: tim('Koordinator pengembangan kompetensi', 'Sekretaris', 'Anggota', 'Anggota') },
  },
  {
    id: 'sk-tim-supervisi', judul: 'SK Tim Supervisi Pembelajaran', bidang: 'Kurikulum',
    deskripsi: 'Guru yang membantu kepala sekolah melakukan observasi kelas dan tindak lanjut kinerja.',
    tentang: 'Pembentukan Tim Supervisi Pembelajaran {S} Tahun Pelajaran {tp}',
    alasan: 'untuk meningkatkan mutu pembelajaran dan mendukung pengelolaan kinerja guru, perlu membentuk tim supervisi yang membantu kepala sekolah',
    dasar: [permen('1 Tahun 2026', 'Standar Proses pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah'), BEBAN_KERJA, PENGELOLAAN],
    kesatu: 'Membentuk Tim Supervisi Pembelajaran {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun jadwal dan instrumen supervisi;', 'melaksanakan diskusi persiapan, observasi kelas, dan diskusi tindak lanjut;', 'menjaga kerahasiaan hasil supervisi;', 'menyampaikan hasil dan rekomendasi kepada kepala sekolah.'],
    lampiran: { judul: 'SUSUNAN TIM SUPERVISI DAN GURU YANG DISUPERVISI', kolom: ['Supervisor', 'Guru yang Disupervisi', 'Rencana Waktu'], lebar: [7, 36, 36, 21], label: 'Jadwal', isi: p => orang(p).guru.filter(g => !/kepala/i.test(g.jabatan ?? '')).map(g => `${p.kepsek}|${g.nama}|....`) },
  },
  {
    id: 'sk-inklusi', judul: 'SK Koordinator Pembelajaran Inklusi', bidang: 'Kurikulum', perorangan: true,
    deskripsi: 'Guru pendamping bagi murid berkebutuhan khusus.',
    tentang: 'Penunjukan Koordinator Pembelajaran Pendidikan Inklusi {S} Tahun Pelajaran {tp}',
    alasan: 'setiap murid, termasuk murid penyandang disabilitas, berhak memperoleh layanan pendidikan dan akomodasi yang layak sehingga perlu menunjuk koordinator pembelajaran inklusi',
    dasar: ['Undang-Undang Nomor 8 Tahun 2016 tentang Penyandang Disabilitas', permenLama('48 Tahun 2023', 'Akomodasi yang Layak untuk Peserta Didik Penyandang Disabilitas pada Satuan Pendidikan Anak Usia Dini Formal, Pendidikan Dasar, Pendidikan Menengah, dan Pendidikan Tinggi'), BEBAN_KERJA],
    kesatu: 'sebagai Koordinator Pembelajaran Pendidikan Inklusi {S} Tahun Pelajaran {tp}',
    tugas: ['melakukan identifikasi awal kebutuhan belajar murid bersama guru kelas dan orang tua;', 'membantu guru menyusun program pembelajaran individual dan penyesuaian pembelajaran;', 'berkoordinasi dengan unit layanan disabilitas, puskesmas, atau tenaga ahli;', 'menjaga kerahasiaan data murid;', 'menyampaikan laporan perkembangan setiap semester.'],
  },

  /* Tenaga & tugas */
  {
    id: 'sk-wali-kelas', judul: 'SK Wali Kelas / Guru Kelas', bidang: 'Tenaga & Tugas',
    deskripsi: 'Penetapan guru kelas 1 sampai 6 beserta tugasnya.',
    tentang: 'Penetapan Wali Kelas {S} Tahun Pelajaran {tp}',
    alasan: 'untuk kelancaran pembelajaran, pembinaan murid, dan administrasi kelas, perlu menetapkan wali kelas',
    dasar: [BEBAN_KERJA, KURIKULUM],
    kesatu: 'Menetapkan wali kelas {S} Tahun Pelajaran {tp}',
    tugas: ['mengelola kelas dan administrasi kelas;', 'memantau kehadiran, perkembangan belajar, dan karakter murid;', 'menyusun laporan hasil belajar;', 'berkomunikasi dengan orang tua/wali;', 'melakukan deteksi dini masalah murid dan menindaklanjutinya bersama kepala sekolah.'],
    lampiran: { judul: 'DAFTAR WALI KELAS TAHUN PELAJARAN {tp}', kolom: ['Nama', 'Jabatan', 'Wali Kelas'], lebar: [7, 45, 25, 23], label: 'Wali kelas', isi: guruKelas },
  },
  {
    id: 'sk-guru-piket', judul: 'SK Guru Piket', bidang: 'Tenaga & Tugas',
    deskripsi: 'Jadwal piket harian guru.',
    tentang: 'Penetapan Guru Piket {S} Semester {semester} Tahun Pelajaran {tp}',
    alasan: 'untuk menjaga ketertiban dan kelancaran kegiatan sekolah setiap hari, perlu menetapkan guru piket',
    dasar: [BEBAN_KERJA],
    kesatu: 'Menetapkan guru piket {S} Semester {semester} Tahun Pelajaran {tp}',
    tugas: ['hadir lebih awal dan menyambut murid;', 'mencatat kehadiran guru, tamu, dan kejadian penting;', 'mengoordinasikan kelas yang gurunya berhalangan hadir;', 'mengawasi murid saat istirahat dan pulang;', 'mengisi buku piket dan melaporkan kejadian kepada kepala sekolah.'],
    lampiran: { judul: 'JADWAL GURU PIKET SEMESTER {semester}', kolom: ['Hari', 'Nama Guru Piket', 'Keterangan'], lebar: [7, 20, 48, 25], label: 'Jadwal piket', isi: () => ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map(h => `${h}|${TITIK}|....`) },
    isian: [{ key: 'semester', label: 'Semester', default: 'Ganjil' }],
  },
  {
    id: 'sk-tugas-tendik', judul: 'SK Pembagian Tugas Tenaga Kependidikan', bidang: 'Tenaga & Tugas',
    deskripsi: 'Tugas tenaga administrasi, operator, penjaga, dan petugas kebersihan yang sudah bertugas di sekolah.',
    tentang: 'Pembagian Tugas Tenaga Kependidikan {S} Tahun Pelajaran {tp}',
    alasan: 'untuk tertib administrasi, kebersihan, dan keamanan sekolah, perlu menetapkan pembagian tugas tenaga kependidikan',
    dasar: [PENGELOLAAN],
    kesatu: 'Menetapkan pembagian tugas tenaga kependidikan {S} Tahun Pelajaran {tp}',
    tugas: ['melaksanakan tugas sesuai lampiran dengan penuh tanggung jawab;', 'menjaga sarana, dokumen, dan kerahasiaan data sekolah;', 'berkoordinasi dengan guru dan kepala sekolah.'],
    lampiran: { judul: 'PEMBAGIAN TUGAS TENAGA KEPENDIDIKAN', kolom: ['Nama', 'Jabatan', 'Uraian Tugas'], lebar: [7, 33, 23, 37], label: 'Pembagian tugas', isi: tenagaKependidikan },
    petunjuk: 'SK ini hanya membagi tugas pegawai yang sudah ada, bukan untuk mengangkat tenaga honorer baru.',
  },
  {
    id: 'sk-tim-rks', judul: 'SK Tim Penyusun RKJM, RKT, dan RKAS', bidang: 'Tenaga & Tugas',
    deskripsi: 'Tim perencanaan sekolah dan evaluasi diri berbasis Rapor Pendidikan.',
    tentang: 'Pembentukan Tim Penyusun Rencana Kerja Sekolah {S} Tahun {tahun}',
    alasan: 'perencanaan sekolah perlu disusun berdasarkan data dan evaluasi diri bersama komite sekolah sehingga perlu membentuk tim penyusun',
    dasar: [PENGELOLAAN, permen('8 Tahun 2026', 'Petunjuk Teknis Pengelolaan Dana Bantuan Operasional Satuan Pendidikan')],
    kesatu: 'Membentuk Tim Penyusun Rencana Kerja Jangka Menengah, Rencana Kerja Tahunan, dan RKAS {S} Tahun {tahun}',
    tugas: ['menganalisis Rapor Pendidikan dan evaluasi diri sekolah;', 'menetapkan prioritas program bersama dewan guru dan komite sekolah;', 'menyusun rancangan RKJM, RKT, dan RKAS;', 'menyosialisasikan rencana kerja kepada warga sekolah;', 'memantau pelaksanaan dan menyusun laporan.'],
    lampiran: { judul: 'SUSUNAN TIM PENYUSUN RENCANA KERJA SEKOLAH', ...TIM, isi: tim('Ketua', 'Sekretaris', 'Anggota|Bendahara BOSP', 'Anggota|Guru', 'Anggota|Operator sekolah', 'Anggota|Komite Sekolah') },
    isian: [{ key: 'tahun', label: 'Tahun rencana', default: () => String(Number(tahun(hariIni())) + 1) }],
  },
  {
    id: 'sk-tim-akreditasi', judul: 'SK Tim Persiapan Akreditasi', bidang: 'Tenaga & Tugas',
    deskripsi: 'Pembagian tugas pengumpulan bukti kinerja untuk akreditasi.',
    tentang: 'Pembentukan Tim Persiapan Akreditasi {S} Tahun {tahun}',
    alasan: 'untuk menyiapkan akreditasi sekolah secara terencana, perlu membentuk tim persiapan akreditasi',
    dasar: [permenLama('38 Tahun 2023', 'Akreditasi Pendidikan Anak Usia Dini, Pendidikan Dasar, dan Pendidikan Menengah'), PENGELOLAAN],
    kesatu: 'Membentuk Tim Persiapan Akreditasi {S} Tahun {tahun}',
    tugas: ['mempelajari instrumen akreditasi yang berlaku;', 'mengumpulkan dan menata bukti kinerja;', 'mengisi data pada aplikasi akreditasi secara jujur dan benar;', 'menyiapkan warga sekolah untuk visitasi;', 'menyusun rencana tindak lanjut.'],
    lampiran: { judul: 'SUSUNAN TIM PERSIAPAN AKREDITASI', ...TIM, isi: tim('Ketua', 'Sekretaris', 'Kinerja pendidik', 'Kepemimpinan dan pengelolaan', 'Iklim lingkungan belajar', 'Pengelola data|Operator sekolah') },
    isian: [{ key: 'tahun', label: 'Tahun akreditasi', default: () => String(tahun(hariIni())) }],
  },
  {
    id: 'sk-tim-pip', judul: 'SK Tim Pengelola PIP', bidang: 'Tenaga & Tugas',
    deskripsi: 'Petugas pendataan dan pengusulan Program Indonesia Pintar.',
    tentang: 'Pembentukan Tim Pengelola Program Indonesia Pintar (PIP) {S} Tahun {tahun}',
    alasan: 'penyaluran PIP perlu tepat sasaran, tepat waktu, dan tanpa pemotongan sehingga perlu membentuk tim pengelola di sekolah',
    dasar: ['Peraturan perundang-undangan dan petunjuk pelaksanaan Program Indonesia Pintar yang berlaku'],
    kesatu: 'Membentuk Tim Pengelola PIP {S} Tahun {tahun}',
    tugas: ['memverifikasi data murid dari keluarga miskin atau rentan miskin;', 'menandai dan mengusulkan calon penerima melalui Dapodik;', 'memberi informasi dan mendampingi orang tua dalam aktivasi rekening dan pencairan;', 'memastikan tidak ada pemotongan dana;', 'menyimpan bukti dan menyampaikan laporan.'],
    lampiran: { judul: 'SUSUNAN TIM PENGELOLA PIP', ...TIM, isi: tim('Ketua', 'Pengelola data|Operator sekolah', 'Anggota|Guru kelas', 'Anggota|Komite Sekolah') },
    isian: [{ key: 'tahun', label: 'Tahun', default: () => String(tahun(hariIni())) }],
  },
  {
    id: 'sk-tim-informasi', judul: 'SK Tim Pengelola Informasi dan Media Sosial', bidang: 'Tenaga & Tugas',
    deskripsi: 'Admin website, media sosial, papan informasi, dan layanan pengaduan sekolah.',
    tentang: 'Pembentukan Tim Pengelola Informasi dan Media Sosial {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menyediakan informasi sekolah yang benar dan terbuka dengan tetap melindungi data pribadi murid, perlu membentuk tim pengelola informasi',
    dasar: ['Undang-Undang Nomor 14 Tahun 2008 tentang Keterbukaan Informasi Publik', 'Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi', UU_ANAK],
    kesatu: 'Membentuk Tim Pengelola Informasi dan Media Sosial {S} Tahun Pelajaran {tp}',
    tugas: ['mengelola website, media sosial, dan papan informasi sekolah;', 'memeriksa kebenaran isi sebelum diterbitkan;', 'meminta persetujuan orang tua sebelum menampilkan foto atau data murid;', 'menjaga keamanan akun sekolah;', 'menanggapi pertanyaan dan pengaduan masyarakat.'],
    lampiran: { judul: 'SUSUNAN TIM PENGELOLA INFORMASI DAN MEDIA SOSIAL', ...TIM, isi: tim('Ketua', 'Admin website dan media sosial', 'Dokumentasi', 'Layanan informasi dan pengaduan') },
  },

  /* Sarana & layanan */
  {
    id: 'sk-perpustakaan', judul: 'SK Kepala / Pengelola Perpustakaan', bidang: 'Sarana & Layanan',
    deskripsi: 'Penetapan pengelola perpustakaan sekolah dan petugas layanannya.',
    tentang: 'Penetapan {sebutan} Perpustakaan {S} Tahun Pelajaran {tp}',
    alasan: 'untuk mendukung pembelajaran dan budaya baca murid, perpustakaan sekolah perlu dikelola oleh petugas yang ditetapkan kepala sekolah',
    dasar: [UU_PERPUS, 'Peraturan Pemerintah Nomor 24 Tahun 2014 tentang Pelaksanaan Undang-Undang Nomor 43 Tahun 2007 tentang Perpustakaan', 'Peraturan Perpustakaan Nasional Nomor 4 Tahun 2024 tentang Standar Nasional Perpustakaan Sekolah/Madrasah', BEBAN_KERJA],
    kesatu: 'Menetapkan {sebutan} Perpustakaan {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun program kerja, tata tertib, dan jadwal layanan perpustakaan;', 'mengelola koleksi: inventaris, klasifikasi, katalog, dan perawatan buku;', 'melayani peminjaman dan pengembalian buku;', 'mendukung kegiatan literasi kelas;', 'mengusulkan pengadaan buku;', 'menyusun laporan kunjungan, peminjaman, dan keadaan koleksi setiap semester.'],
    lampiran: { judul: 'SUSUNAN PENGELOLA PERPUSTAKAAN', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Tugas di Perpustakaan'], isi: tim('Kepala / pengelola perpustakaan', 'Layanan teknis dan koleksi', 'Layanan pembaca dan literasi') },
    isian: [{ key: 'sebutan', label: 'Sebutan jabatan', default: 'Pengelola', hint: 'Isi "Kepala" bila rombel lebih dari 6, petugas lebih dari 1 orang, dan koleksi minimal 1.000 judul (Peraturan Perpusnas 4/2024). Sekolah dengan 6 rombel atau kurang cukup "Pengelola".' }],
  },
  {
    id: 'sk-pengelola-sarpras', judul: 'SK Pengelola Sarana Prasarana dan Inventaris', bidang: 'Sarana & Layanan',
    deskripsi: 'Petugas pencatatan, pelabelan, dan perawatan barang sekolah.',
    tentang: 'Penunjukan Pengelola Sarana Prasarana dan Inventaris {S} Tahun Pelajaran {tp}',
    alasan: 'sarana prasarana sekolah perlu dicatat, dirawat, dan dimanfaatkan dengan tertib sehingga perlu menunjuk pengelola',
    dasar: [SARPRAS, 'Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah sebagaimana telah diubah dengan Peraturan Menteri Dalam Negeri Nomor 7 Tahun 2024'],
    kesatu: 'Menunjuk Pengelola Sarana Prasarana dan Inventaris {S} Tahun Pelajaran {tp}',
    tugas: ['mencatat barang masuk dan keluar serta memperbarui buku inventaris;', 'memberi label dan menyusun kartu inventaris ruangan;', 'memeriksa kondisi barang secara berkala;', 'mengusulkan perbaikan, pengadaan, dan penghapusan;', 'mencocokkan data inventaris dengan Dapodik dan data barang milik daerah;', 'menyampaikan laporan setiap semester.'],
    lampiran: { judul: 'SUSUNAN PENGELOLA SARANA PRASARANA DAN INVENTARIS', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Tugas'], isi: tim('Koordinator', 'Pencatatan inventaris', 'Perawatan dan kebersihan|Penjaga sekolah') },
    petunjuk: 'SK ini untuk tugas internal sekolah. Pengurus barang milik daerah ditetapkan oleh pejabat pemerintah daerah.',
  },
  {
    id: 'sk-tim-mbg', judul: 'SK Penanggung Jawab Makan Bergizi Gratis (MBG)', bidang: 'Sarana & Layanan',
    deskripsi: 'Petugas penerimaan, pengecekan, pembagian, dan pelaporan MBG di sekolah.',
    tentang: 'Penunjukan Penanggung Jawab Program Makan Bergizi Gratis (MBG) {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menjamin pembagian makanan berlangsung tertib, higienis, dan aman bagi murid, perlu menunjuk penanggung jawab di sekolah',
    dasar: ['Peraturan Presiden Nomor 115 Tahun 2025 tentang Tata Kelola Penyelenggaraan Program Makan Bergizi Gratis', 'Petunjuk teknis Badan Gizi Nasional tentang tata kelola Program Makan Bergizi Gratis yang berlaku'],
    kesatu: 'Menunjuk Penanggung Jawab Program MBG {S} Tahun Pelajaran {tp}',
    tugas: ['berkoordinasi dengan Satuan Pelayanan Pemenuhan Gizi tentang jumlah penerima dan waktu pengiriman;', 'memeriksa jumlah dan kondisi makanan sebelum dibagikan;', 'mendata murid yang memiliki alergi atau kebutuhan khusus;', 'mengatur pembagian, cuci tangan, dan kebersihan;', 'menghentikan pembagian serta segera melapor bila makanan diduga tidak layak;', 'mengisi laporan harian.'],
    lampiran: { judul: 'DAFTAR PENANGGUNG JAWAB PROGRAM MBG', ...TIM, kolom: ['Nama', 'Jabatan / Unsur', 'Tugas'], isi: tim('Koordinator', 'Penerimaan dan pengecekan|Tenaga kependidikan', 'Pembagian dan kebersihan') },
    petunjuk: 'Jumlah dan unsur petugas mengikuti petunjuk teknis Badan Gizi Nasional terbaru.',
  },
  {
    id: 'sk-tim-kantin', judul: 'SK Tim Pembina Kantin Sehat', bidang: 'Sarana & Layanan',
    deskripsi: 'Pengawasan kebersihan dan keamanan jajanan di kantin sekolah.',
    tentang: 'Pembentukan Tim Pembina Kantin Sehat {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menyediakan makanan jajanan yang aman, sehat, dan bergizi bagi murid, perlu membentuk tim pembina kantin sehat',
    dasar: [UU_KESEHATAN, UKS],
    kesatu: 'Membentuk Tim Pembina Kantin Sehat {S} Tahun Pelajaran {tp}',
    tugas: ['membina pengelola kantin tentang kebersihan dan keamanan pangan;', 'memeriksa kebersihan kantin dan jenis makanan secara berkala;', 'mengurangi kemasan plastik sekali pakai;', 'berkoordinasi dengan puskesmas;', 'menyampaikan laporan setiap semester.'],
    lampiran: { judul: 'SUSUNAN TIM PEMBINA KANTIN SEHAT', ...TIM, isi: tim('Ketua|Guru pembina UKS', 'Anggota', 'Anggota|Pengelola kantin', 'Anggota|Komite Sekolah') },
  },
  {
    id: 'sk-tim-adiwiyata', judul: 'SK Tim Sekolah Adiwiyata', bidang: 'Sarana & Layanan',
    deskripsi: 'Syarat registrasi sekolah Adiwiyata di SIDIA.',
    tentang: 'Pembentukan Tim Sekolah Adiwiyata {S} Tahun Pelajaran {tp}',
    alasan: 'untuk mewujudkan perilaku peduli dan berbudaya lingkungan hidup di sekolah, perlu membentuk Tim Sekolah Adiwiyata',
    dasar: ['Undang-Undang Nomor 32 Tahun 2009 tentang Perlindungan dan Pengelolaan Lingkungan Hidup', 'Peraturan Menteri Lingkungan Hidup/Kepala Badan Pengendalian Lingkungan Hidup Nomor 5 Tahun 2025 tentang Penyelenggaraan Program Adiwiyata'],
    kesatu: 'Membentuk Tim Sekolah Adiwiyata {S} Tahun Pelajaran {tp}',
    tugas: ['menyusun evaluasi diri dan rencana aksi lingkungan;', 'melaksanakan kegiatan kebersihan, pengelolaan sampah, penanaman, serta hemat air dan energi;', 'mengintegrasikan pendidikan lingkungan dalam pembelajaran;', 'mendokumentasikan dan melaporkan kegiatan melalui SIDIA;', 'melakukan pemantauan dan evaluasi.'],
    lampiran: { judul: 'SUSUNAN TIM SEKOLAH ADIWIYATA', ...TIM, isi: tim('Ketua', 'Sekretaris', 'Pokja sampah dan kebersihan', 'Pokja penghijauan', 'Pokja hemat air dan energi', 'Anggota|Tenaga kependidikan', 'Anggota|Komite Sekolah', 'Anggota|Perwakilan murid') },
  },
  {
    id: 'sk-tim-spab', judul: 'SK Tim Siaga Bencana Sekolah', bidang: 'Sarana & Layanan',
    deskripsi: 'Tim Satuan Pendidikan Aman Bencana (SPAB): evakuasi, P3K, dan simulasi.',
    tentang: 'Pembentukan Tim Siaga Bencana {S} Tahun Pelajaran {tp}',
    alasan: 'untuk melindungi warga sekolah dari risiko bencana, perlu membentuk tim yang merencanakan pencegahan, kesiapsiagaan, dan evakuasi',
    dasar: ['Undang-Undang Nomor 24 Tahun 2007 tentang Penanggulangan Bencana', 'Peraturan Menteri Pendidikan dan Kebudayaan Nomor 33 Tahun 2019 tentang Penyelenggaraan Program Satuan Pendidikan Aman Bencana'],
    kesatu: 'Membentuk Tim Siaga Bencana {S} Tahun Pelajaran {tp}',
    tugas: ['memetakan risiko bencana di lingkungan sekolah;', 'menyusun prosedur kedaruratan, jalur evakuasi, dan titik kumpul;', 'melaksanakan simulasi secara berkala;', 'menyiapkan perlengkapan P3K dan nomor darurat;', 'mendata dan menyerahkan murid kepada orang tua saat keadaan darurat;', 'berkoordinasi dengan BPBD dan menyampaikan laporan.'],
    lampiran: { judul: 'SUSUNAN TIM SIAGA BENCANA SEKOLAH', ...TIM, isi: tim('Ketua', 'Peringatan dini', 'Evakuasi dan keamanan', 'Pertolongan pertama|Guru pembina UKS', 'Data dan komunikasi orang tua', 'Anggota|Komite Sekolah') },
  },

  /* Penetapan */
  {
    id: 'sk-ksp', judul: 'SK Penetapan Kurikulum Satuan Pendidikan (KSP)', bidang: 'Penetapan', pkks: '9.2',
    deskripsi: 'Pemberlakuan dokumen kurikulum sekolah (KSP/KOSP) untuk satu tahun pelajaran.',
    tentang: 'Penetapan Kurikulum Satuan Pendidikan {S} Tahun Pelajaran {tp}',
    alasan: 'dokumen Kurikulum Satuan Pendidikan telah disusun oleh Tim Pengembang Kurikulum bersama komite sekolah dan menjadi pedoman pembelajaran sehingga perlu ditetapkan',
    dasar: [KURIKULUM, PENGELOLAAN],
    kesatu: 'Menetapkan dan memberlakukan Kurikulum Satuan Pendidikan {S} Tahun Pelajaran {tp} sebagai pedoman penyelenggaraan pembelajaran.',
    diktum: ['Seluruh pendidik dan tenaga kependidikan melaksanakan kurikulum sebagaimana dimaksud pada diktum KESATU sesuai tugas masing-masing.', 'Kurikulum dievaluasi paling sedikit satu kali dalam satu tahun pelajaran dan dapat disempurnakan sesuai kebutuhan.'],
  },
  {
    id: 'sk-kalender', judul: 'SK Penetapan Kalender Pendidikan Sekolah', bidang: 'Penetapan',
    deskripsi: 'Kegiatan dan hari penting sekolah, mengacu kalender pendidikan dinas.',
    tentang: 'Penetapan Kalender Pendidikan {S} Tahun Pelajaran {tp}',
    alasan: 'kegiatan pembelajaran perlu berlangsung teratur sesuai kalender pendidikan yang ditetapkan pemerintah daerah sehingga perlu menetapkan kalender pendidikan sekolah',
    dasar: [KURIKULUM, 'Keputusan Kepala Dinas Pendidikan tentang Kalender Pendidikan yang berlaku'],
    kesatu: 'Menetapkan Kalender Pendidikan {S} Tahun Pelajaran {tp} sebagaimana tercantum dalam lampiran yang merupakan bagian tidak terpisahkan dari keputusan ini.',
    diktum: ['Kalender pendidikan menjadi pedoman penyusunan program dan jadwal kegiatan sekolah.', 'Perubahan jadwal disesuaikan dengan ketentuan pemerintah dan pemerintah daerah.'],
    lampiran: { judul: 'KALENDER PENDIDIKAN TAHUN PELAJARAN {tp}', kolom: ['Kegiatan', 'Tanggal', 'Keterangan'], lebar: [7, 48, 25, 20], label: 'Kegiatan', isi: () => ['Hari pertama masuk sekolah dan MPLS', 'Asesmen sumatif akhir semester ganjil', 'Pembagian rapor semester ganjil', 'Libur semester ganjil', 'Hari pertama semester genap', 'Tes Kemampuan Akademik kelas 6', 'Asesmen sumatif akhir tahun', 'Pengumuman kelulusan kelas 6', 'Pembagian rapor semester genap', 'Libur akhir tahun pelajaran'].map(k => `${k}|....|`) },
  },
  {
    id: 'sk-tata-tertib', judul: 'SK Penetapan Tata Tertib Sekolah', bidang: 'Penetapan',
    deskripsi: 'Tata tertib murid yang mendidik, tanpa hukuman fisik.',
    tentang: 'Penetapan Tata Tertib Murid {S} Tahun Pelajaran {tp}',
    alasan: 'untuk menciptakan sekolah yang tertib, aman, dan nyaman, perlu menetapkan tata tertib yang disusun bersama warga sekolah',
    dasar: [UU_ANAK, BSAN],
    kesatu: 'Menetapkan Tata Tertib Murid {S} Tahun Pelajaran {tp} sebagaimana tercantum dalam lampiran yang merupakan bagian tidak terpisahkan dari keputusan ini.',
    diktum: ['Tata tertib disosialisasikan kepada murid, orang tua/wali, pendidik, dan tenaga kependidikan.', 'Penanganan pelanggaran dilakukan secara mendidik, menghormati martabat murid, dan tanpa kekerasan fisik maupun verbal.'],
    lampiran: { judul: 'TATA TERTIB MURID', kolom: ['Bidang', 'Ketentuan'], lebar: [7, 25, 68], label: 'Ketentuan', isi: () => ['Kehadiran|Murid hadir sebelum pelajaran dimulai dan memberi kabar melalui orang tua bila berhalangan.', 'Pakaian|Murid berpakaian rapi dan bersih sesuai jadwal seragam sekolah.', 'Pembelajaran|Murid mengikuti pelajaran dengan tertib dan mengerjakan tugas dengan jujur.', 'Sikap|Murid bersikap santun serta tidak mengejek, merundung, atau menyakiti orang lain.', 'Kebersihan|Murid menjaga kebersihan kelas, toilet, dan halaman serta membuang sampah pada tempatnya.', 'Barang bawaan|Murid tidak membawa benda berbahaya; penggunaan gawai mengikuti aturan sekolah.', 'Keselamatan|Murid tidak meninggalkan sekolah pada jam belajar tanpa izin guru.', 'Tindak lanjut|Pelanggaran ditangani dengan nasihat, refleksi, dan komunikasi dengan orang tua.'] },
  },
  {
    id: 'sk-komite', judul: 'SK Penetapan Komite Sekolah', bidang: 'Penetapan',
    deskripsi: 'Pengurus dan anggota komite (5 sampai 15 orang).',
    tentang: 'Penetapan Komite {S} Masa Bakti {masa}',
    alasan: 'untuk meningkatkan mutu layanan pendidikan melalui peran serta orang tua dan masyarakat, perlu menetapkan Komite Sekolah hasil pemilihan',
    dasar: ['Peraturan Menteri Pendidikan dan Kebudayaan Nomor 75 Tahun 2016 tentang Komite Sekolah'],
    kesatu: 'Menetapkan Komite {S} Masa Bakti {masa}',
    tugas: ['memberikan pertimbangan dalam penentuan dan pelaksanaan kebijakan pendidikan;', 'menggalang dana dan sumber daya pendidikan dalam bentuk bantuan atau sumbangan, bukan pungutan;', 'mengawasi pelayanan pendidikan di sekolah;', 'menindaklanjuti keluhan, saran, dan aspirasi murid, orang tua, dan masyarakat;', 'menyampaikan laporan kepada orang tua, masyarakat, dan kepala sekolah paling sedikit satu kali dalam satu semester.'],
    lampiran: { judul: 'SUSUNAN KOMITE SEKOLAH MASA BAKTI {masa}', ...TIM, kolom: ['Nama', 'Unsur', 'Kedudukan'], orang: 'ketik', isi: p => [`${isi(p.komite)}|Orang tua/wali murid|Ketua`, `${TITIK}|Orang tua/wali murid|Sekretaris`, `${TITIK}|Orang tua/wali murid|Bendahara`, `${TITIK}|Tokoh masyarakat|Anggota`, `${TITIK}|Pakar pendidikan|Anggota`] },
    isian: [{ key: 'masa', label: 'Masa bakti', default: () => `${tahun(hariIni())}-${Number(tahun(hariIni())) + 3}` }],
    petunjuk: 'Masa jabatan paling lama 3 tahun dan dapat dipilih kembali satu kali. Guru dan tenaga kependidikan sekolah ini tidak boleh menjadi anggota.',
  },
  {
    id: 'sk-murid-baru', judul: 'SK Penetapan Murid Baru', bidang: 'Penetapan',
    deskripsi: 'Daftar murid baru hasil SPMB yang diputuskan rapat dewan guru.',
    tentang: 'Penetapan Murid Baru {S} Tahun Pelajaran {tp}',
    alasan: 'berdasarkan hasil seleksi penerimaan murid baru dan rapat dewan guru tanggal {tglRapat}, perlu menetapkan murid baru yang diterima',
    dasar: [SPMB],
    kesatu: 'Menetapkan murid baru {S} Tahun Pelajaran {tp} sebagaimana tercantum dalam lampiran yang merupakan bagian tidak terpisahkan dari keputusan ini.',
    diktum: ['Murid yang ditetapkan wajib melakukan daftar ulang sesuai jadwal dan tidak dipungut biaya.', 'Data murid baru dicatat dalam buku induk dan Dapodik.'],
    lampiran: { judul: 'DAFTAR MURID BARU TAHUN PELAJARAN {tp}', kolom: ['Nama Murid', 'L/P', 'Tanggal Lahir', 'Jalur'], lebar: [7, 43, 9, 21, 20], label: 'Murid', orang: 'murid', isi: () => kosong(10, 3) },
    isian: [{ key: 'tglRapat', label: 'Tanggal rapat dewan guru', type: 'date', default: () => hariIni() }],
  },
  {
    id: 'sk-kenaikan-kelas', judul: 'SK Penetapan Kenaikan Kelas', bidang: 'Penetapan',
    deskripsi: 'Rekap murid naik dan tinggal kelas untuk kelas 1 sampai 5.',
    tentang: 'Penetapan Kenaikan Kelas Murid {S} Tahun Pelajaran {tp}',
    alasan: 'berdasarkan laporan kemajuan belajar murid dan rapat dewan guru tanggal {tglRapat}, perlu menetapkan kenaikan kelas',
    dasar: [PENILAIAN, KURIKULUM],
    kesatu: 'Menetapkan kenaikan kelas murid {S} Tahun Pelajaran {tp} dengan rekapitulasi sebagaimana tercantum dalam lampiran yang merupakan bagian tidak terpisahkan dari keputusan ini.',
    diktum: ['Hasil kenaikan kelas dicantumkan dalam laporan hasil belajar dan disampaikan kepada orang tua/wali.', 'Murid yang memerlukan pendampingan memperoleh program tindak lanjut dari sekolah.'],
    lampiran: {
      judul: 'REKAPITULASI KENAIKAN KELAS TAHUN PELAJARAN {tp}', kolom: ['Kelas', 'Jumlah Murid', 'Naik Kelas', 'Tinggal Kelas', 'Keterangan'], lebar: [7, 17, 18, 18, 18, 22], label: 'Rekapitulasi',
      isi: p => TINGKAT_LIST.filter(t => t !== '6').map(t => `Kelas ${t}|${orang(p).murid.filter(m => m.tingkat === t).length || '....'}|....|....|`),
    },
    isian: [{ key: 'tglRapat', label: 'Tanggal rapat dewan guru', type: 'date', default: () => hariIni() }],
  },
  {
    id: 'sk-kelulusan', judul: 'SK Penetapan Kelulusan Kelas 6', bidang: 'Penetapan',
    deskripsi: 'Daftar kelulusan; nama dan NISN murid kelas 6 terisi dari data SPTJM.',
    tentang: 'Penetapan Kelulusan Murid {S} Tahun Pelajaran {tp}',
    alasan: 'berdasarkan laporan kemajuan belajar murid dan rapat dewan guru tanggal {tglRapat}, perlu menetapkan kelulusan murid kelas 6',
    dasar: [PENILAIAN, permen('10 Tahun 2025', 'Standar Kompetensi Lulusan pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah')],
    kesatu: 'Menetapkan kelulusan murid kelas 6 {S} Tahun Pelajaran {tp} sebagaimana tercantum dalam lampiran yang merupakan bagian tidak terpisahkan dari keputusan ini.',
    diktum: ['Murid yang dinyatakan lulus berhak memperoleh ijazah sesuai ketentuan.', 'Kelulusan diumumkan sesuai jadwal yang ditetapkan Dinas Pendidikan.'],
    lampiran: {
      judul: 'DAFTAR KELULUSAN MURID KELAS 6 TAHUN PELAJARAN {tp}', kolom: ['Nama Murid', 'NISN', 'Keterangan'], lebar: [7, 48, 20, 25], label: 'Murid', orang: 'murid',
      isi: (p) => {
        const kelas6 = orang(p).murid.filter(m => m.tingkat === '6').map(m => `${m.nama}|${m.nisn || '....'}|....`)
        return kelas6.length ? kelas6 : kosong(10, 2)
      },
    },
    isian: [{ key: 'tglRapat', label: 'Tanggal rapat dewan guru', type: 'date', default: () => hariIni() }],
    petunjuk: 'Isi "Lulus" atau "Tidak Lulus" pada kolom keterangan sesuai hasil rapat dewan guru. Aplikasi tidak mengisinya otomatis.',
  },
]

/* ───────────── pembentuk template ───────────── */
/** Nama guru dilengkapi NIP bila ada di data guru. */
function denganNip(p: Profil, teks: string): string {
  const nip = orang(p).guru.find(g => g.nama === teks)?.nip || (teks === p.kepsek ? p.nipKepsek : '')
  return nip ? `${teks}\nNIP. ${nip}` : teks
}

function buatSk(d: DefinisiSk): Template {
  const pakaiTp = /\{tp\}/.test(d.tentang)
  const fields: Field[] = [
    { key: 'nomor', label: 'Nomor SK', default: p => `421.2/___/${p.kodeSurat}/${bulanRomawi(hariIni())}/${tahun(hariIni())}` },
    { key: 'tgl', label: 'Tanggal penetapan', type: 'date', default: () => hariIni() },
    ...(pakaiTp ? [{ key: 'tp', label: 'Tahun pelajaran', default: () => tahunAjaranSekarang() }] : []),
    ...(d.isian ?? []),
    ...(d.perorangan
      ? [
          { key: 'nama', label: 'Nama yang ditunjuk', default: TITIK, orang: 'guru' as const },
          { key: 'jabatan', label: 'Jabatan pokok', default: 'Guru' },
        ]
      : []),
    ...(d.lampiran
      ? [{ key: 'susunan', label: d.lampiran.label ?? 'Susunan', type: 'textarea' as const, kolom: d.lampiran.kolom, orang: d.lampiran.orang === 'ketik' ? undefined : d.lampiran.orang ?? 'guru' as const, hint: d.petunjuk, default: (p: Profil) => d.lampiran!.isi(p).join('\n') }]
      : []),
    ...(d.tugas ? [{ key: 'tugas', label: 'Tugas (satu per baris)', type: 'textarea' as const, default: d.tugas.join('\n') }] : []),
    { key: 'dasar', label: 'Dasar hukum (satu per baris)', type: 'textarea', hint: 'Diperiksa 19 Desember 2026. Sesuaikan bila ada aturan baru atau peraturan daerah.', default: [...mengingatUmum, ...d.dasar].join('\n') },
  ]

  const build = (p: Profil, v: Values): Block[] => {
    const t = (teks: string) => teks.replace(/\{(\w+)\}/g, (_, k: string) => {
      if (k === 'S') return S(p)
      return k.startsWith('tgl') ? tglPanjang(v[k]!) : isi(v[k])
    })
    const tentang = t(d.tentang)
    const terlampir = 'sebagaimana tercantum dalam lampiran yang merupakan bagian tidak terpisahkan dari keputusan ini.'
    const nip = orang(p).guru.find(g => g.nama === v.nama)?.nip
    const kesatu = d.perorangan
      ? `Menunjuk Saudara ${isi(v.nama)}${nip ? ` (NIP ${nip})` : ''}, ${isi(v.jabatan)}, ${t(d.kesatu)}.`
      : d.tugas ? `${t(d.kesatu)} ${terlampir}` : t(d.kesatu)
    const masa = pakaiTp ? `untuk Tahun Pelajaran ${isi(v.tp)}` : 'sampai dengan berakhirnya masa tugas'
    const isiDiktum = [
      kesatu,
      ...(d.tugas
        ? [
            `${d.perorangan ? 'Yang bersangkutan' : 'Nama-nama sebagaimana dimaksud pada diktum KESATU'} bertugas:\n${baris(v.tugas).map((x, i) => `${i + 1}. ${t(x)}`).join('\n')}`,
            'Dalam melaksanakan tugasnya bertanggung jawab dan menyampaikan laporan kepada Kepala Sekolah.',
            'Biaya yang timbul akibat keputusan ini dibebankan pada anggaran yang sesuai dengan ketentuan peraturan perundang-undangan.',
          ]
        : (d.diktum ?? []).map(t)),
      `Keputusan ini berlaku sejak tanggal ditetapkan${d.tugas ? ` ${masa}` : ''}, dengan ketentuan apabila terdapat kekeliruan akan diperbaiki sebagaimana mestinya.`,
    ]
    const urutan = ['KESATU', 'KEDUA', 'KETIGA', 'KEEMPAT', 'KELIMA', 'KEENAM']
    const l = d.lampiran
    return sk(p, {
      nomor: isi(v.nomor), tgl: v.tgl!, tentang,
      menimbang: [`bahwa ${t(d.alasan)};`, `bahwa berdasarkan pertimbangan sebagaimana dimaksud pada huruf a, perlu menetapkan Keputusan Kepala ${S(p)} tentang ${tentang}.`],
      mengingat: baris(v.dasar),
      diktum: isiDiktum.map((x, i) => [urutan[i]!, x]),
      lampiran: l && [
        { t: 'p', text: `**LAMPIRAN KEPUTUSAN KEPALA ${p.sekolah}**\nNomor : ${isi(v.nomor)}\nTanggal : ${tglPanjang(v.tgl!)}` },
        { t: 'title', text: t(l.judul).toUpperCase() },
        { t: 'table', head: ['No', ...l.kolom], widths: l.lebar, rows: kolom(v.susunan).map((r, i) => [String(i + 1), ...l.kolom.map((_, k) => denganNip(p, r[k] ?? ''))]) },
        { t: 'sign', right: kepsek(p) },
      ],
    })
  }

  return {
    id: d.id, judul: d.judul, kategori: 'SK', bidang: d.bidang, pkks: d.pkks, peran: ['kepsek', 'operator'],
    deskripsi: d.deskripsi, fields, build,
  }
}

export const skSekolah: Template[] = daftar.map(buatSk)
