import type { Daftar1GuruMeta, Daftar1State } from './daftar1'
import { formatTanggalIso, gabungGuruDaftar1, gabungSiswaDaftar1, kunciSiswaRow, normalisasiKunciGuru } from './daftar1'
import { AGAMA_DAPODIK, bbTbWajar } from './daftar1Xlsx'
import type { Profil } from './profil'
import { profilMasihContoh } from './profil'
import type { DataDapodikSptjm, SptjmGtk, SptjmPesertaDidik } from './sptjm'
import { gtkProfilDari, titleCase } from './sptjm'

type Baris = Record<string, unknown>

/** Balasan command `dapodik_tarik`: baris mentah Web Service Dapodik. */
export interface DataWebService { sekolah: Baris[], gtk: Baris[], rombel: Baris[], siswa: Baris[] }

/** Data yang tidak ada di SPTJM; hanya mengisi kolom Daftar 1 yang masih kosong. */
export interface TambahanDapodik {
  siswa: { nama: string, nisn: string, agama: string, bb: number, tb: number }[]
  guru: Record<string, Daftar1GuruMeta>
}

const teks = (b: Baris, k: string) => String(b[k] ?? '').replace(/\s+/g, ' ').trim()
const jk = (b: Baris) => (teks(b, 'jenis_kelamin').toUpperCase() === 'P' ? 'P' : 'L')
const daftarDari = (v: unknown): Baris[] => (Array.isArray(v) ? v : [])

/** Jenis kebutuhan khusus di Dapodik ("A - Tuna netra") menjadi baris formulir Siswa Inklusif. */
const KEBUTUHAN: Array<[RegExp, string]> = [
  [/netra/i, 'Tunanetra'], [/rungu|wicara/i, 'Tunarungu'], [/grahita|down/i, 'Tunagrahita'], [/daksa/i, 'Tunadaksa'],
  [/laras/i, 'Tunalaras'], [/autis/i, 'Autis'], [/h[iy]per|adhd/i, 'ADHD'], [/lamban/i, 'Lamban Belajar'],
  [/kesulitan/i, 'Kesulitan Belajar'], [/cerdas|bakat/i, 'Cerdas Istimewa/Bakat Istimewa'],
]

function hitungInklusif(siswa: Baris[]): DataDapodikSptjm['inklusif'] {
  // Versi Dapodik tanpa kolom ini tidak boleh dianggap "tidak ada siswa inklusif".
  if (!siswa.some(p => teks(p, 'kebutuhan_khusus'))) return undefined
  const hasil = Object.fromEntries(KEBUTUHAN.map(([, n]) => [n, { l: 0, p: 0 }]))
  for (const p of siswa) {
    const jenis = KEBUTUHAN.find(([re]) => re.test(teks(p, 'kebutuhan_khusus')))?.[1]
    if (jenis) hasil[jenis]![jk(p) === 'L' ? 'l' : 'p']++
  }
  return hasil
}

/** Ubah balasan Web Service Dapodik menjadi bentuk yang sama dengan hasil baca PDF SPTJM. */
export function petakanDapodik(ws: DataWebService, profil: Profil, kini = new Date()): {
  profilPatch: Partial<Profil>
  dapodik: DataDapodikSptjm
  tambahan: TambahanDapodik
} {
  const s = ws.sekolah[0]
  if (!s || !teks(s, 'npsn')) throw new Error('Dapodik tidak mengirim data sekolah.')
  if (!ws.siswa.length) throw new Error('Dapodik tidak mengirim data siswa untuk semester ini. Periksa tahun ajaran dan semester di Beranda.')

  // Rombel jenis 1 = kelas; 51 = ekstrakurikuler.
  const kelas = ws.rombel.filter(r => teks(r, 'jenis_rombel') === '1')
  const namaPtk = new Map(ws.gtk.map(g => [teks(g, 'ptk_id'), teks(g, 'nama')]))

  const pesertaDidik: SptjmPesertaDidik[] = ws.siswa.map((p, i) => ({
    no: i + 1,
    nama: teks(p, 'nama'),
    jk: jk(p),
    tglLahir: teks(p, 'tanggal_lahir'),
    namaIbu: teks(p, 'nama_ibu'),
    nik: teks(p, 'nik'),
    nisn: teks(p, 'nisn'),
    tingkat: teks(p, 'tingkat_pendidikan_id') && `Kelas ${teks(p, 'tingkat_pendidikan_id')}`,
    rombel: teks(p, 'nama_rombel'),
  }))

  const rombel = kelas.map((r, i) => {
    const nama = teks(r, 'nama')
    const anggota = pesertaDidik.filter(p => p.rombel.toLowerCase() === nama.toLowerCase())
    const jumlahL = anggota.filter(p => p.jk === 'L').length
    return {
      no: i + 1,
      nama,
      tingkat: `Kelas ${teks(r, 'tingkat_pendidikan_id')}`,
      prasarana: teks(r, 'id_ruang_str'),
      wali: namaPtk.get(teks(r, 'ptk_id')) ?? teks(r, 'ptk_id_str'),
      kurikulum: teks(r, 'kurikulum_id_str'),
      jumlahL,
      jumlahP: anggota.length - jumlahL,
      jumlahTotal: anggota.length,
    }
  }).sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true }))

  const gtkDetail: SptjmGtk[] = ws.gtk.map((g, i) => {
    const wali = kelas.find(r => teks(r, 'ptk_id') && teks(r, 'ptk_id') === teks(g, 'ptk_id'))
    return {
      no: i + 1,
      nama: teks(g, 'nama'),
      jk: jk(g),
      nik: teks(g, 'nik'),
      nip: teks(g, 'nip') || '-',
      nuptk: teks(g, 'nuptk'),
      jenis: teks(g, 'jabatan_ptk_id_str') || teks(g, 'jenis_ptk_id_str'),
      status: teks(g, 'status_kepegawaian_id_str'),
      tglLahir: teks(g, 'tanggal_lahir'),
      sekolahInduk: teks(g, 'ptk_induk') === '1' ? 'Ya' : 'Tidak',
      ...(wali ? { waliKelas: teks(wali, 'nama') } : {}),
    }
  })

  const npsn = teks(s, 'npsn')
  const samaSekolah = profil.npsn.trim() === npsn && !profilMasihContoh(profil)
  const lama = samaSekolah ? profil.dapodik : undefined
  const tgl = [kini.getDate(), kini.getMonth() + 1].map(n => String(n).padStart(2, '0')).join('-')
  const dapodik: DataDapodikSptjm = {
    // Tidak ada di Web Service, jadi dipertahankan dari SPTJM sebelumnya.
    statusKepemilikan: '', skIzinOperasional: '-', tanggalSkIzin: '', layananKhusus: '', skPendirian: '', tanggalSkPendirian: '',
    rekeningBos: '', namaBank: '', namaKcp: '', atasNamaRekening: '', mbs: '', sarpras: [],
    ...lama,
    sumber: 'web-service',
    tanggalSptjm: `${tgl}-${kini.getFullYear()}`,
    importedAt: kini.toISOString(),
    bentukPendidikan: teks(s, 'bentuk_pendidikan_id_str') || 'SD',
    statusSekolah: teks(s, 'status_sekolah_str'),
    rt: teks(s, 'rt'),
    rw: teks(s, 'rw'),
    dusun: teks(s, 'dusun'),
    propinsi: teks(s, 'provinsi').replace(/^Prov\.\s*/i, ''),
    lintang: teks(s, 'lintang').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''),
    bujur: teks(s, 'bujur').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''),
    telepon: teks(s, 'nomor_telepon'),
    inklusif: hitungInklusif(ws.siswa),
    gtkDetail,
    rombel,
    pesertaDidik,
  }

  const kabKota = teks(s, 'kabupaten_kota')
  const kabupaten = kabKota.replace(/^(Kab\.|Kota)\s*/i, '')
  const identitas: Partial<Profil> = {
    pemda: `PEMERINTAH ${/^Kota\b/i.test(kabKota) ? 'KOTA' : 'KABUPATEN'} ${kabupaten.toUpperCase()}`,
    dinas: 'DINAS PENDIDIKAN',
    sekolah: teks(s, 'nama').toUpperCase().replace(/^SD\s+NEGERI\b/, 'SEKOLAH DASAR NEGERI'),
    alamat: teks(s, 'alamat_jalan'),
    desa: titleCase(teks(s, 'desa_kelurahan')),
    kecamatan: teks(s, 'kecamatan').replace(/^Kec\.\s*/i, ''),
    kabupaten,
    kota: kabupaten,
    kodepos: teks(s, 'kode_pos'),
    email: teks(s, 'email'),
    website: teks(s, 'website').replace(/^https?:\/\//i, '').replace(/\/+$/, ''),
  }
  // Penarikan bisa sering dilakukan, jadi kop surat yang sudah disunting tidak ditimpa.
  const dipakai = Object.entries(identitas).filter(([k, v]) => v && !(samaSekolah && profil[k as keyof Profil]))
  const kepsek = gtkDetail.find(g => /kepala sekolah/i.test(g.jenis))
  const gtk = gtkProfilDari(gtkDetail)

  return {
    profilPatch: {
      ...Object.fromEntries(dipakai),
      npsn,
      ...(kepsek ? { kepsek: kepsek.nama, nipKepsek: kepsek.nip } : {}),
      ...(gtk.length ? { gtk } : {}),
    },
    dapodik,
    tambahan: {
      siswa: ws.siswa.map(p => ({
        nama: teks(p, 'nama'), nisn: teks(p, 'nisn'), agama: teks(p, 'agama_id_str'), bb: Number(teks(p, 'berat_badan')) || 0, tb: Number(teks(p, 'tinggi_badan')) || 0,
      })),
      guru: Object.fromEntries(ws.gtk.map((g) => {
        const jenjang = teks(g, 'pendidikan_terakhir')
        const tahun = daftarDari(g.rwy_pend_formal).filter(r => teks(r, 'jenjang_pendidikan_id_str') === jenjang).map(r => teks(r, 'tahun_lulus')).sort().at(-1)
        const pangkat = [...daftarDari(g.rwy_kepangkatan)].sort((a, b) => teks(a, 'tmt_pangkat').localeCompare(teks(b, 'tmt_pangkat'))).at(-1)
        return [normalisasiKunciGuru(teks(g, 'nama')), {
          tempatLahir: teks(g, 'tempat_lahir'),
          tmtSekolahIni: formatTanggalIso(teks(g, 'tanggal_surat_tugas')),
          agama: teks(g, 'agama_id_str'),
          ijazahTahun: [jenjang, tahun].filter(Boolean).join(' / '),
          golongan: teks(g, 'pangkat_golongan_terakhir'),
          tglSkTerakhir: pangkat ? formatTanggalIso(teks(pangkat, 'tanggal_sk')) : '',
          noSkTerakhir: pangkat ? teks(pangkat, 'nomor_sk') : '',
        }]
      })),
    },
  }
}

/** Lengkapi Daftar 1 dari Dapodik. Isian yang sudah ada tidak diubah; mengembalikan jumlah BB/TB yang dilewati. */
export function terapkanTambahanDapodik(profil: Profil, state: Daftar1State, t: TambahanDapodik): { bbTbDilewati: number } {
  const perKunci = new Map(t.siswa.map(s => [kunciSiswaRow(s), s]))
  let bbTbDilewati = 0
  for (const row of gabungSiswaDaftar1(profil, state).rows) {
    const s = perKunci.get(row.key)
    if (!s) continue
    const agama = AGAMA_DAPODIK[s.agama.toLowerCase()]
    if (agama && !row.agamaDiketahui) state.agamaByKey[row.key] = agama
    if (row.bb !== null && row.tb !== null) continue
    if (bbTbWajar(s.bb, s.tb)) state.bbTbByKey[row.key] = { bb: row.bb ?? s.bb, tb: row.tb ?? s.tb }
    else if (s.bb || s.tb) bbTbDilewati++
  }
  for (const g of gabungGuruDaftar1(profil, state).rows) {
    const baru = t.guru[normalisasiKunciGuru(g.nama)]
    if (!baru) continue
    const kosong = Object.entries(baru).filter(([k, v]) => v && v !== '-' && ['', '-'].includes(String(g[k as keyof typeof g] ?? '')))
    if (kosong.length) state.guruMetaByKey[g.key] = { ...state.guruMetaByKey[g.key], ...Object.fromEntries(kosong) }
  }
  return { bbTbDilewati }
}
