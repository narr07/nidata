import { AGAMA_LIST, BULAN_DAFTAR1, ROMAWI_MAP, TINGKAT_LIST, formatTanggalIso, hitungRekapDaftar1 } from '~/utils/daftar1'
import type { Daftar1GuruRow, Daftar1State } from '~/utils/daftar1'
import { namaSekolahPendek, profilMasihContoh, type Profil } from '~/utils/profil'
import skema from '~/data/simakSkema.json'

/**
 * Isian formulir SIMAK SD (simak.bidangsdmjl.id). Susunannya di `data/simakSkema.json`, dibaca dari
 * formulir aslinya. Kunci isian sama persis dengan atribut `name` di SIMAK, jadi ekstensi simakinput
 * tinggal mengisi tanpa tahu arti datanya.
 */
export type IsianSimak = Record<string, string>

export interface KolomSimak { n: string, t?: 'angka' | 'tanggal' | 'panjang' | 'tautan' | 'pilih', l?: string, o?: string[][] | 'GURU' }
export interface BlokSimak { isian?: KolomSimak[], kolom?: string[], baris?: Array<{ l: string, k: KolomSimak[] }> }
export interface MenuSimak {
  id: IdSimak
  label: string
  /** Bisa punya banyak entri (guru, kegiatan, komite). */
  banyak?: boolean
  /** Formulir panjang: tampilkan satu bagian sekali lihat. */
  perBagian?: boolean
  sek: Array<{ judul: string, blok: BlokSimak[] }>
  /** Kolom tersembunyi berisi nama baris; ekstensi mencocokkannya agar tidak salah baris. */
  tetap: IsianSimak
}
export type IdSimak = 'kegiatan' | 'rapor' | 'pkks' | 'guru' | 'siswa' | 'lulusan' | 'inklusif' | 'ats' | 'profil' | 'komite' | 'ksp' | 'eds' | 'angket'
export type IdDaftarSimak = 'kegiatan' | 'komite'

export const MENU_SIMAK = skema as unknown as MenuSimak[]

/** Yang disimpan hanya isian yang diketik pengguna; nilai otomatis selalu dihitung ulang. */
export interface SimakState {
  isian: Record<string, IsianSimak>
  daftar: Record<IdDaftarSimak, string[]>
}

export interface EntriSimak { kunci: string, nama: string, otomatis: IsianSimak }
export interface HalamanSimak { judul: string, ket: string, catatan: string[], entri: EntriSimak[] }

export function mergeSimak(partial?: Partial<SimakState> | null): SimakState {
  const isian: SimakState['isian'] = {}
  for (const [k, v] of Object.entries(partial?.isian ?? {})) {
    if (v && typeof v === 'object') isian[k] = Object.fromEntries(Object.entries(v).map(([n, x]) => [n, String(x ?? '')]))
  }
  const daftar = (id: IdDaftarSimak) => (Array.isArray(partial?.daftar?.[id]) ? partial.daftar[id].map(String) : [])
  return { isian, daftar: { kegiatan: daftar('kegiatan'), komite: daftar('komite') } }
}

export const kolomMenu = (m: MenuSimak): KolomSimak[] =>
  m.sek.flatMap(s => s.blok.flatMap(b => [...(b.isian ?? []), ...(b.baris ?? []).flatMap(r => r.k)]))

/** Nilai yang akan diisikan: ketikan pengguna mengalahkan nilai otomatis; kosong tidak dikirim. */
export const isianAkhir = (e: EntriSimak, state: SimakState): IsianSimak =>
  buangKosong({ ...e.otomatis, ...state.isian[e.kunci] })

const MEBELER_SIMAK = ['Bangku', 'Meja Murid', 'Kursi Murid', 'Lemari', 'Meja Guru', 'Kursi Guru', 'Papan Tulis', 'Kursi Tamu', 'Rak Buku']

const isi = (v: unknown) => { const s = String(v ?? '').trim(); return s === '-' ? '' : s }
const digit = (v: unknown) => isi(v).replace(/\D/g, '')
/** Hanya tanggal yang utuh; input date menolak format lain. */
const tanggal = (v: unknown) => { const t = isi(v) && formatTanggalIso(isi(v)); return /^\d{4}-\d\d-\d\d$/.test(t) ? t : '' }
/** Kolom tanpa data tidak dikirim, supaya isian lama di SIMAK tidak pernah dikosongkan. */
const buangKosong = (o: Record<string, unknown>): IsianSimak =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, isi(v)]).filter(([, v]) => v !== ''))

export function statusSimak(teks: string): 'PNS' | 'PPPK' | 'PPPK_PARUH_WAKTU' | 'HONOR' | '' {
  const t = teks.toUpperCase()
  if (/PARUH|\bPW\b/.test(t)) return 'PPPK_PARUH_WAKTU'
  if (/PPPK|P3K/.test(t)) return 'PPPK'
  if (/HONOR|GTT|GTY|PTT|TKS|NON ?ASN|NON ?PNS/.test(t)) return 'HONOR'
  return /\bC?PNS/.test(t) ? 'PNS' : ''
}

function kelasAngka(teks: string): string {
  const roman = Object.fromEntries(Object.entries(ROMAWI_MAP).map(([a, r]) => [r, a]))
  return isi(teks).toUpperCase().replace(/\b(?:VI|IV|V|I{1,3})\b/g, r => roman[r] ?? r).replace(/\s*-\s*/g, '-')
}

function guruSimak(g: Daftar1GuruRow): IsianSimak {
  const ijazah = isi(g.ijazahTahun)
  const lulus = ijazah.match(/\b(?:19|20)\d{2}\b/)?.[0] ?? ''
  const kawin = isi(g.kawin).toUpperCase()
  const agama = isi(g.agama).toLowerCase()
  return buangKosong({
    name: g.nama,
    birth_place: g.tempatLahir,
    birth_date: tanggal(g.tglLahir),
    nip: digit(g.nip),
    nuptk: digit(g.nuptk),
    gender: g.jk,
    religion: agama.charAt(0).toUpperCase() + agama.slice(1),
    marital_status: !kawin ? '' : /^(BK|TK|B|T)\b|BELUM|TIDAK/.test(kawin) ? 'BK' : /^K\b|^KAWIN|^MENIKAH/.test(kawin) ? 'K' : '',
    children_count: digit(g.anakDibawah18),
    last_education: ijazah.replace(lulus, '').replace(/[\s/,()-]+$/, ''),
    graduation_year: lulus,
    position: g.jabatanDaftar1,
    years_of_service: g.masaKerjaTahun || g.masaKerjaBulan ? `${g.masaKerjaTahun} Tahun ${g.masaKerjaBulan} Bulan` : '',
    start_date_at_school: tanggal(g.tmtSekolahIni),
    teaching_class: kelasAngka(g.mengajarKelas),
    last_sk_date: tanggal(g.tglSkTerakhir),
    last_sk_number: g.noSkTerakhir,
    rank_group: g.golongan,
    base_salary: g.gajiPokok || '',
    status: statusSimak(g.keterangan),
  })
}

/** Semua halaman SIMAK beserta nilai yang bisa dihitung dari data NIDATA. */
export function halamanSimak(profil: Profil, state: Daftar1State, simak: SimakState): Record<IdSimak, HalamanSimak> | null {
  if (profilMasihContoh(profil)) return null
  const r = hitungRekapDaftar1(profil, state)
  const d = profil.dapodik

  // Laporan bulanan
  const lap: Record<string, unknown> = { month: BULAN_DAFTAR1.indexOf(state.bulan) + 1, year: state.tahun }
  const jabatan = (g: Daftar1GuruRow) => g.jabatanDaftar1.toUpperCase()
  const penjaga = r.guru.filter(g => jabatan(g).includes('PENJAGA')).length
  // Di SIMAK wali kelas dihitung apa pun statusnya; "honor tambahan" hanya honorer tanpa kelas.
  const honorTanpaKelas = r.guru.filter(g => !/KEPALA|PAI|AGAMA|PJOK|PENJAS|OLAHRAGA|TENDIK|ADMINISTRASI|PENJAGA/.test(jabatan(g))
    && !isi(g.mengajarKelas) && statusSimak(g.keterangan) === 'HONOR').length
  lap.principal_count = r.jumlahGuru.kepalaSekolah
  lap.class_teacher_count = r.jumlahGuru.guruKelas + r.jumlahGuru.guruKelasTks - honorTanpaKelas
  lap.pai_teacher_count = r.jumlahGuru.guruAgama
  lap.honor_teacher_count = honorTanpaKelas
  lap.sports_teacher_count = r.jumlahGuru.guruPenjas
  lap.guard_count = penjaga
  lap.education_staff = r.jumlahGuru.tendik - penjaga
  if (r.hariEfektifBulanIni) lap.effective_days = r.hariEfektifBulanIni
  for (const t of TINGKAT_LIST) {
    const k = r.perKelas[t]
    Object.assign(lap, {
      [`details[${t}][male_previous]`]: k.bulanLaluL,
      [`details[${t}][female_previous]`]: k.bulanLaluP,
      [`details[${t}][male_in]`]: k.masukL,
      [`details[${t}][female_in]`]: k.masukP,
      [`details[${t}][male_out]`]: k.keluarL,
      [`details[${t}][female_out]`]: k.keluarP,
    })
  }
  for (let i = 0; i < 9; i++) {
    // Daftar 1 punya baris 13 dan 14+, SIMAK menyatukannya menjadi "13 Tahun ≥".
    const baris = r.umurRows.filter(u => Math.min(u.umur, 13) === i + 5)
    for (const t of TINGKAT_LIST) {
      lap[`age_details[${i}][class_${t}_male]`] = baris.reduce((a, u) => a + u.perKelas[t].l, 0)
      lap[`age_details[${i}][class_${t}_female]`] = baris.reduce((a, u) => a + u.perKelas[t].p, 0)
    }
  }
  AGAMA_LIST.forEach(({ key }, i) => {
    lap[`religion_details[${i}][male]`] = r.perAgama[key].penghabisanL
    lap[`religion_details[${i}][female]`] = r.perAgama[key].penghabisanP
  })
  const s = state.sarpras
  if (s.tanahLuasM2) lap.land_area = s.tanahLuasM2
  lap.land_certificate_number = s.tanahNoPersil
  lap.land_purchase_year = s.tanahTahun
  if (s.tanahHarga) lap.land_price = s.tanahHarga
  const adaMebeler = r.mebelerTotal.some(m => m.jumlah > 0)
  if (adaMebeler) {
    MEBELER_SIMAK.forEach((nama, i) => {
      const m = r.mebelerTotal.find(x => x.nama.trim().toLowerCase() === nama.toLowerCase())
      if (!m) return
      lap[`infrastructures[${i}][good]`] = m.baik || 0
      lap[`infrastructures[${i}][damaged_light]`] = m.sedang || 0
      lap[`infrastructures[${i}][damaged_heavy]`] = m.rusak || 0
    })
  }
  const adaMutasi = Object.values(state.mutasiPerKelas).some(m => m.masukL || m.masukP || m.keluarL || m.keluarP)
  const catatanLaporan = [
    adaMutasi ? '' : 'Murid masuk dan keluar masih nol. Dapodik hanya mengirim murid aktif, jadi mutasi diisi di Daftar 1.',
    r.tanpaTglLahir ? `${r.tanpaTglLahir} siswa tanpa tanggal lahir tidak masuk tabel umur.` : '',
    r.tanpaAgama.length ? `${r.tanpaAgama.length} siswa belum diketahui agamanya dan dihitung Islam. Lengkapi di Daftar 1.` : '',
  ].filter(Boolean)

  // Guru
  const daftar = r.guru.map(guruSimak)
  const nipAneh = daftar.filter(g => g.nip && g.nip.length !== 18).map(g => g.name)
  const tanpaStatus = daftar.filter(g => !g.status).map(g => g.name)

  // EDS: hanya identitas dan jumlah, bukan skor
  const eds: Record<string, unknown> = {
    status_sekolah: d?.statusSekolah, tahun_berdiri: s.tahunPendirian, alamat: profil.alamat, desa: profil.desa,
    kecamatan: profil.kecamatan, kabupaten: profil.kabupaten, provinsi: d?.propinsi, kode_pos: profil.kodepos,
    kontak: [d?.telepon, profil.email].map(isi).filter(Boolean).join(' / '), kepala_sekolah: profil.kepsek,
    nip_kepala_sekolah: digit(profil.nipKepsek), ketua_komite: profil.komite, kota_ttd: profil.kota,
  }
  const edsIsian: Record<string, unknown> = Object.fromEntries(Object.entries(eds).map(([k, v]) => [`profile[${k}]`, v]))
  for (const t of TINGKAT_LIST) {
    const k = `profile[siswa][${ROMAWI_MAP[t]}]`
    const rombel = new Set(r.siswa.filter(x => x.tingkat === t).map(x => x.rombel)).size
    if (rombel) edsIsian[`${k}[rombel]`] = rombel
    edsIsian[`${k}[l]`] = r.perKelas[t].penghabisanL
    edsIsian[`${k}[p]`] = r.perKelas[t].penghabisanP
  }
  const KELOMPOK: Array<[string, RegExp]> = [['Kepala Sekolah', /KEPALA/], ['Guru PAI', /PAI|AGAMA/], ['Guru PJOK', /PJOK|PENJAS|OLAHRAGA/], ['Tenaga Administrasi', /TENDIK|ADMINISTRASI/], ['Guru Kelas', /GURU/]]
  const ptk: Record<string, number> = {}
  for (const g of r.guru) {
    const kel = KELOMPOK.find(([, re]) => re.test(jabatan(g)))?.[0]
    const st = { PNS: 'pns', PPPK: 'pppk', PPPK_PARUH_WAKTU: 'pppk', HONOR: 'honorer', '': '' }[statusSimak(g.keterangan)]
    if (!kel || !st || jabatan(g).includes('PENJAGA')) continue
    const k = `profile[ptk][${kel}][${st}]`
    ptk[k] = (ptk[k] ?? 0) + 1
  }

  const isianProfil = {
    name: profil.sekolah, npsn: profil.npsn, education_form: d?.bentukPendidikan, school_status: d?.statusSekolah,
    ownership_status: d?.statusKepemilikan, establishment_decree: d?.skPendirian,
    establishment_decree_date: tanggal(d?.tanggalSkPendirian), operational_decree: d?.skIzinOperasional,
    operational_decree_date: tanggal(d?.tanggalSkIzin), principal_name: profil.kepsek, bos_treasurer: profil.bendahara,
    address: profil.alamat, village: profil.desa, district_name: profil.kecamatan, city: profil.kabupaten,
    province: d?.propinsi, rt: d?.rt, rw: d?.rw, hamlet: d?.dusun, postal_code: profil.kodepos,
    map_link: isi(d?.lintang) && isi(d?.bujur) ? `https://www.google.com/maps?q=${isi(d?.lintang)},${isi(d?.bujur)}` : '',
    bank_name: d?.namaBank, bank_branch: d?.namaKcp, account_name: d?.atasNamaRekening, account_number: d?.rekeningBos,
    phone: d?.telepon, email: profil.email, website: profil.website,
  }

  const inklusif: Record<string, unknown> = { academic_year: state.tahunPelajaran }
  for (const [n, jenis] of Object.entries(MENU_SIMAK.find(m => m.id === 'inklusif')!.tetap)) {
    const j = d?.inklusif?.[jenis]
    if (!j) continue
    inklusif[n.replace('[item_name]', '[male]')] = j.l
    inklusif[n.replace('[item_name]', '[female]')] = j.p
  }
  const ta = state.tahunPelajaran
  const tahunTa = Number(ta.slice(0, 4))
  // Lulusan dilaporkan setelah Juni, jadi tahun ajarannya yang baru selesai.
  const taLulus = state.bulan === 'Juni' ? ta : `${tahunTa - 1}/${tahunTa}`
  const satu = (id: IdSimak, periode: string | number, otomatis: Record<string, unknown> = {}): EntriSimak[] =>
    [{ kunci: periode ? `${id}:${periode}` : id, nama: '', otomatis: buangKosong(otomatis) }]
  const banyak = (id: IdDaftarSimak, kolom: string): EntriSimak[] =>
    simak.daftar[id].map((k, i) => ({ kunci: k, nama: simak.isian[k]?.[kolom] || `Entri ${i + 1}`, otomatis: {} }))
  const manual = 'Diisi di sini karena datanya tidak ada di menu NIDATA lain.'

  return {
    kegiatan: { judul: 'Laporan kegiatan', ket: manual, catatan: ['File laporan dan foto dipilih langsung di SIMAK, karena browser tidak mengizinkan ekstensi memilih file.'], entri: banyak('kegiatan', 'title') },
    rapor: { judul: `Rapor Pendidikan ${state.tahun}`, ket: 'Program kerja kepala sekolah dan analisis 8 standar.', catatan: ['File Rapor Pendidikan tetap diunggah langsung di SIMAK.'], entri: satu('rapor', state.tahun) },
    pkks: { judul: `PKKS ${state.tahun}`, ket: 'Tautan Google Drive bukti dukung setiap butir.', catatan: [], entri: satu('pkks', state.tahun, { tahun: state.tahun }) },
    guru: {
      judul: 'Data guru',
      ket: 'Biodata dari Daftar 1 bagian guru.',
      catatan: [
        nipAneh.length ? `NIP tidak 18 angka: ${nipAneh.join(', ')}.` : '',
        tanpaStatus.length ? `Status kepegawaian belum jelas, pilih sendiri: ${tanpaStatus.join(', ')}.` : '',
      ].filter(Boolean),
      entri: r.guru.map((g, i) => ({ kunci: `guru:${g.key}`, nama: g.nama, otomatis: daftar[i]! })),
    },
    siswa: {
      judul: `Laporan Bulanan ${state.bulan} ${state.tahun}`,
      ket: `${r.totalKelas.total} siswa dan ${r.guru.length} guru/tendik dari Daftar 1.`,
      catatan: catatanLaporan,
      entri: satu('siswa', `${state.tahun}-${lap.month}`, lap),
    },
    lulusan: { judul: `Lulusan ${taLulus}`, ket: manual, catatan: [], entri: satu('lulusan', taLulus, { academic_year: taLulus }) },
    inklusif: { judul: `Siswa inklusif ${ta}`, ket: d?.inklusif ? 'Dari kolom kebutuhan khusus di Dapodik.' : manual, catatan: [], entri: satu('inklusif', ta, inklusif) },
    ats: { judul: `Siswa ATS ${ta}`, ket: manual, catatan: [], entri: satu('ats', ta, { academic_year: ta }) },
    profil: { judul: 'Profil sekolah', ket: 'Dari Profil Sekolah dan data Dapodik.', catatan: [], entri: satu('profil', '', isianProfil) },
    komite: { judul: 'Komite sekolah', ket: manual, catatan: [], entri: banyak('komite', 'nama') },
    ksp: {
      judul: `KSP ${ta}`,
      ket: 'Pengaturan umum dan tim pengembang kurikulum.',
      catatan: ['Di SIMAK, halaman KSP punya dua tombol Simpan. Simpan bagian pertama, lalu isi lagi untuk bagian kedua.', 'Anggota tim dicentang langsung di SIMAK.'],
      entri: satu('ksp', ta, { tahun_ajaran: ta, nip_kepala_sekolah: digit(profil.nipKepsek), nama_pengawas_bina: profil.pengawas, nip_pengawas_bina: digit(profil.nipPengawas), ditetapkan_di: profil.kecamatan }),
    },
    eds: {
      judul: `EDS ${ta}`,
      ket: 'Identitas, jumlah siswa, dan jumlah PTK terisi otomatis. Skor, kondisi, dan bukti diisi menurut penilaian sekolah.',
      catatan: tanpaStatus.length ? [`Belum masuk jumlah PTK karena statusnya belum jelas: ${tanpaStatus.join(', ')}.`] : [],
      entri: satu('eds', ta, { ...edsIsian, ...ptk }),
    },
    angket: { judul: `Rekap angket ${ta}`, ket: 'Banyaknya responden yang memilih setiap skor (1 sampai 4).', catatan: [], entri: satu('angket', ta) },
  }
}

/** Simpan ketikan pengguna. Nilai yang sama dengan nilai otomatis tidak disimpan, supaya tetap mengikuti data NIDATA. */
export function aturSimak(state: SimakState, entri: EntriSimak, kolom: KolomSimak, mentah: string | number | undefined) {
  let v = String(mentah ?? '')
  if (kolom.t === 'angka') v = v.replace(/[^\d]/g, '')
  if (Array.isArray(kolom.o) && v && !kolom.o.some(([x]) => x === v)) return
  const isian = (state.isian[entri.kunci] ??= {})
  if (v === (entri.otomatis[kolom.n] ?? '')) Reflect.deleteProperty(isian, kolom.n)
  else isian[kolom.n] = v
}

/** Kolom jumlah di kanan tabel angka, untuk memeriksa isian sebelum dikirim. Kosong bila tabelnya bukan angka. */
export function jumlahBaris(b: BlokSimak, nilai: number[]): Array<[string, string]> {
  const k = b.baris![0]!.k
  if (!k.every(x => x.t === 'angka')) return []
  const total = nilai.reduce((x, y) => x + y, 0)
  if (k[0]!.n.startsWith('details[')) {
    // Murid akhir bulan = bulan lalu + masuk - keluar.
    const [l, p] = [0, 1].map(i => nilai[i]! + nilai[i + 2]! - nilai[i + 4]!) as [number, number]
    return [['Akhir L', String(l)], ['Akhir P', String(p)], ['Jumlah', String(l + p)]]
  }
  if (k[0]!.n.includes('[counts]')) {
    return [['Σ', String(total)], ['Rata-rata', total ? (nilai.reduce((x, y, i) => x + y * (i + 1), 0) / total).toFixed(2) : '-']]
  }
  const jml = (akhir: RegExp) => b.kolom!.reduce((x, n, i) => x + (akhir.test(n) ? nilai[i]! : 0), 0)
  const l = jml(/(^|\s)L(aki-laki)?$/)
  const p = jml(/(^|\s)P(erempuan)?$/)
  if (b.kolom!.length > 3) return [['Jumlah L', String(l)], ['Jumlah P', String(p)], ['Jumlah', String(l + p)]]
  return [['Jumlah', String(b.kolom!.some(n => /^(L|Laki-laki)$/.test(n)) ? l + p : total)]]
}

/** Boleh kosong, jadi tidak ikut diperingatkan. */
const OPSIONAL = new Set(['note', 'urutan', 'fax', 'website'])

/** Yang masih kosong, per kolom atau per tabel: "Hari Efektif", "Perkakas / Mebeler (27 kolom)". */
export function belumTerisi(m: MenuSimak, e: EntriSimak, state: SimakState): string[] {
  const ada = isianAkhir(e, state)
  const kosong = (k: KolomSimak) => !ada[k.n] && !OPSIONAL.has(k.n)
  return m.sek.flatMap(s => s.blok.flatMap((b) => {
    // Butir PKKS berupa kalimat panjang; nomornya saja sudah cukup.
    if (b.isian) return b.isian.filter(kosong).map(k => k.l!.replace(/^(Butir [\d dan]+|Bagian D)\. .*/, '$1'))
    const n = b.baris!.flatMap(r => r.k).filter(kosong).length
    return n ? [`${s.judul} (${n} kolom)`] : []
  }))
}

/** Daftar pendek untuk dibaca sekilas. */
export const ringkas = (d: string[], maks = 4) =>
  d.length > maks + 1 ? `${d.slice(0, maks).join(', ')}, dan ${d.length - maks} lainnya` : d.join(', ')

/** Nama folder Drive per butir PKKS; nomor dua angka supaya urut di Drive. */
export const butirPkks = () => kolomMenu(MENU_SIMAK.find(m => m.id === 'pkks')!).map((k) => {
  const nama = k.l!.replace(/^Butir (\d)\b/, 'Butir 0$1')
  return { kolom: k.n, nama: nama.length > 75 ? `${nama.slice(0, 75).replace(/\s+\S*$/, '')}...` : nama }
})

/** Isi yang diambil ekstensi simakinput. */
export interface DataSimak {
  sekolah: string
  halaman: Record<string, { judul: string, ket: string, catatan: string[], entri: Array<{ nama: string, isian: IsianSimak }> }>
}

export function dataSimak(profil: Profil, state: Daftar1State, simak: SimakState): DataSimak | null {
  const h = halamanSimak(profil, state, simak)
  if (!h) return null
  return {
    sekolah: namaSekolahPendek(profil),
    halaman: Object.fromEntries(MENU_SIMAK.map(m => [m.id, {
      ...h[m.id],
      entri: h[m.id].entri.map(e => ({ nama: e.nama, isian: { ...isianAkhir(e, simak), ...m.tetap } })),
    }])),
  }
}
