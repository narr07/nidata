import type { Daftar1GuruMeta, Daftar1SiswaBase, Daftar1State } from './daftar1'
import { formatTanggalIso, gabungGuruDaftar1, gabungSiswaDaftar1, normalisasiKunciGuru, normalisasiKunciSiswa } from './daftar1'
import type { ParsedDaftar1XlsxSummary } from './daftar1Xlsx'
import type { Profil } from './profil'

/** Perbedaan daftar siswa yang sedang dipakai dengan isi file Excel. */
export interface BandingSiswa {
  lama: number
  baru: number
  masuk: string[]
  keluar: string[]
  pindahKelas: string[]
}

const terisi = (v: unknown) => v !== undefined && v !== null && v !== '' && v !== '-' && v !== 0

/** Pencari siswa berdasarkan NISN, lalu nama (hanya bila namanya tidak kembar). */
function pencari<T extends Pick<Daftar1SiswaBase, 'nama' | 'nisn'>>(daftar: T[]) {
  const nisn = new Map<string, T>()
  const nama = new Map<string, T | null>()
  for (const s of daftar) {
    if (terisi(s.nisn)) nisn.set(s.nisn!, s)
    const k = normalisasiKunciSiswa(s.nama)
    nama.set(k, nama.has(k) ? null : s)
  }
  return (s: Pick<Daftar1SiswaBase, 'nama' | 'nisn'>): T | undefined => {
    const dariNisn = terisi(s.nisn) ? nisn.get(s.nisn!) : undefined
    if (dariNisn) return dariNisn
    const dariNama = nama.get(normalisasiKunciSiswa(s.nama)) ?? undefined
    // Nama sama tetapi NISN berbeda berarti dua anak yang berbeda.
    return dariNama && terisi(s.nisn) && terisi(dariNama.nisn) ? undefined : dariNama
  }
}

export function bandingkanSiswaExcel(profil: Profil, state: Daftar1State, hasil: ParsedDaftar1XlsxSummary): BandingSiswa {
  const lama = gabungSiswaDaftar1(profil, state).rows
  const baru = hasil.patch.siswaLokal ?? []
  const cariLama = pencari(lama)
  const cariBaru = pencari(baru)
  const label = (s: Daftar1SiswaBase) => `${s.nama} (kelas ${s.tingkat})`
  return {
    lama: lama.length,
    baru: baru.length,
    masuk: baru.filter(s => !cariLama(s)).map(label),
    keluar: lama.filter(s => !cariBaru(s)).map(label),
    pindahKelas: baru.flatMap((s) => {
      const l = cariLama(s)
      return l && l.tingkat !== s.tingkat ? [`${s.nama}: kelas ${l.tingkat} → ${s.tingkat}`] : []
    }),
  }
}

const namaSekolahBaku = (v: string) =>
  v.toUpperCase().replace(/SEKOLAH DASAR/g, 'SD').replace(/\bSDN\b/g, 'SD NEGERI').replace(/[^A-Z0-9]+/g, ' ').trim()

/** True bila file Dapodik menyebut sekolah yang berbeda dari Profil. */
export function sekolahBerbeda(profil: Profil, hasil: ParsedDaftar1XlsxSummary): boolean {
  if (!hasil.sekolah || !profil.npsn.trim() || !profil.sekolah.trim()) return false
  return namaSekolahBaku(hasil.sekolah) !== namaSekolahBaku(profil.sekolah)
}

const angkaSaja = (v: string | undefined) => (terisi(v) ? v!.replace(/\s+/g, '') : '')
const kataPertama = (v: string) => v.split(' ')[0]

/**
 * Cocokkan guru di Excel dengan SPTJM/Profil: nama, lalu NIP, lalu tanggal lahir + nama depan (untuk nama salah ketik).
 * Bila isinya berbeda, nama, NIP, dan tanggal lahir SPTJM/Profil yang dipakai.
 */
function cocokkanGuru(profil: Profil, metas: Record<string, Daftar1GuruMeta>) {
  const resmi = [
    ...(profil.dapodik?.gtkDetail ?? []),
    ...profil.gtk.map(g => ({ nama: g.nama, nip: g.nip, tglLahir: '' })),
  ].map(g => ({ kunci: normalisasiKunciGuru(g.nama), nip: angkaSaja(g.nip), lahir: formatTanggalIso(g.tglLahir || '') }))
  const berbeda: string[] = []
  const bersih: Record<string, Daftar1GuruMeta> = {}
  for (const [k, m] of Object.entries(metas)) {
    const nip = angkaSaja(m.nip)
    const lahir = formatTanggalIso(m.tglLahir || '')
    const g = resmi.find(r => r.kunci === k)
      ?? resmi.find(r => nip && r.nip === nip)
      ?? resmi.find(r => lahir && r.lahir === lahir && kataPertama(r.kunci) === kataPertama(k))
    if (!g) {
      bersih[k] = m
      continue
    }
    const nipBeda = Boolean(nip && g.nip && nip !== g.nip)
    const beda = [
      g.kunci !== k && 'nama',
      nipBeda && 'NIP',
      lahir && g.lahir && lahir !== g.lahir && 'tanggal lahir',
    ].filter(Boolean)
    if (beda.length) berbeda.push(`${g.kunci} (${beda.join(', ')})`)
    const gelar = (m.nama ?? '').split(',').slice(1)
    bersih[g.kunci] = {
      ...m,
      nama: g.kunci === k ? m.nama : [g.kunci, ...gelar].join(','),
      nip: nipBeda ? undefined : m.nip,
    }
  }
  return { berbeda, bersih }
}

/** Guru yang nama, NIP, atau tanggal lahirnya di Excel berbeda dengan SPTJM/Profil. */
export function guruBerbeda(profil: Profil, hasil: ParsedDaftar1XlsxSummary): string[] {
  return cocokkanGuru(profil, hasil.patch.guruMetaByKey ?? {}).berbeda
}

/**
 * Terapkan isi Excel ke Daftar 1.
 * - Siswa: daftar Excel menjadi sumber; NISN, NIK, dan agama yang tidak ada di file dilengkapi dari data sebelumnya.
 * - BB/TB: ukuran di file Daftar 1 menggantikan isian lama; BB/TB Dapodik hanya mengisi yang kosong.
 * - Guru dan sarpras: hanya kolom yang terisi yang mengganti isian lama.
 */
export function terapkanImporExcel(profil: Profil, state: Daftar1State, hasil: ParsedDaftar1XlsxSummary) {
  const { patch, jenis } = hasil
  const ukuran = patch.bbTbByKey ?? {}

  if (patch.siswaLokal?.length) {
    const cariLama = pencari(gabungSiswaDaftar1(profil, state).rows)
    const cariBaru = pencari(patch.siswaLokal)
    state.siswaLokal = patch.siswaLokal.map((s) => {
      const l = cariLama(s)
      return {
        ...s,
        nisn: s.nisn || l?.nisn,
        nik: s.nik || l?.nik,
        agama: s.agama ?? (l?.agamaDiketahui ? l.agama : undefined),
      }
    })
    state.customSiswa = state.customSiswa.filter(s => !cariBaru(s))
    state.sumberSiswa = 'excel'
    state.labelExcel = jenis === 'daftar-pd' ? `Dapodik ${hasil.tanggalUnduh ?? ''}`.trim() : 'File Daftar 1'

    for (const row of gabungSiswaDaftar1(profil, state).rows) {
      const dariFile = ukuran[row.key] ?? ukuran[normalisasiKunciSiswa(row.nama)]
      const sebelum = cariLama(row)
      const lama = { bb: row.bb ?? sebelum?.bb ?? null, tb: row.tb ?? sebelum?.tb ?? null }
      const bb = jenis === 'daftar-1' ? dariFile?.bb ?? lama.bb : lama.bb ?? dariFile?.bb ?? null
      const tb = jenis === 'daftar-1' ? dariFile?.tb ?? lama.tb : lama.tb ?? dariFile?.tb ?? null
      if (bb !== null || tb !== null) state.bbTbByKey[row.key] = { bb, tb }
    }
  }

  if (patch.guruMetaByKey) {
    const { bersih } = cocokkanGuru(profil, patch.guruMetaByKey)
    for (const [k, m] of Object.entries(bersih)) {
      const isi = Object.fromEntries(Object.entries(m).filter(([, v]) => terisi(v)))
      state.guruMetaByKey[k] = { ...state.guruMetaByKey[k], ...isi }
    }
    state.guruExcel = Object.keys(bersih)
  }
  if (patch.hariEfektif) state.hariEfektif = { ...state.hariEfektif, ...patch.hariEfektif }
  if (hasil.sarpras) state.sarpras = { ...state.sarpras, ...hasil.sarpras }

  const rows = gabungSiswaDaftar1(profil, state).rows
  return {
    siswa: rows.length,
    bbTb: rows.filter(r => r.bb !== null && r.tb !== null).length,
    guru: gabungGuruDaftar1(profil, state).rows.length,
  }
}
