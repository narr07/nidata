import type { Daftar1State } from './daftar1'
import { ROMAWI_MAP, TINGKAT_LIST, cloneDaftar1DefaultState, formatTanggalIndo, gabungGuruDaftar1, gabungSiswaDaftar1 } from './daftar1'
import type { Profil } from './profil'

/** Guru atau murid yang bisa dipilih saat mengisi dokumen. */
export interface OrangPilihan {
  nama: string
  nip?: string
  jabatan?: string
  /** "Kelas 4" atau "Kelas I-VI"; kosong bila tidak diketahui. */
  kelas?: string
  /** Tingkat murid, "1" sampai "6". */
  tingkat?: string
  nisn?: string
  jk?: string
  tglLahir?: string
}
export interface PilihanOrang { guru: OrangPilihan[], murid: OrangPilihan[] }

const ada = (v?: string) => (v && v !== '-' ? v : undefined)

/** Daftar guru dan murid dari sumber yang sama dengan Daftar 1 (SPTJM, Profil, dan Excel). */
export function pilihanOrang(profil: Profil, daftar1: Daftar1State): PilihanOrang {
  return {
    guru: gabungGuruDaftar1(profil, daftar1).rows.map((g) => {
      const tingkat = TINGKAT_LIST.find(t => ROMAWI_MAP[t] === g.mengajarKelas)
      const kelas = tingkat ?? ada(g.mengajarKelas)
      return { nama: g.nama, nip: ada(g.nip), jabatan: g.jabatanDaftar1, kelas: kelas && `Kelas ${kelas}` }
    }),
    murid: gabungSiswaDaftar1(profil, daftar1).rows.map(s => ({
      nama: s.nama, nisn: ada(s.nisn), jk: s.jk, tingkat: s.tingkat, kelas: `Kelas ${s.tingkat}`, tglLahir: formatTanggalIndo(s.tglLahir),
    })),
  }
}

/** Pilihan yang dibawa profil dokumen, atau dihitung dari Profil saja. */
export const orang = (p: Profil): PilihanOrang => p.pilihan ?? pilihanOrang(p, cloneDaftar1DefaultState())

/** Isi kolom lain yang mengikuti orang yang dipilih; undefined = biarkan. */
export function isianOtomatis(kolom: string, o: OrangPilihan): string | undefined {
  if (/^nip/i.test(kolom)) return o.nip
  if (/^nisn/i.test(kolom)) return o.nisn
  if (/^(jabatan|unsur)/i.test(kolom)) return o.jabatan
  if (/^(wali kelas|kelas|mengajar)/i.test(kolom)) return o.kelas
  if (/^l\/p/i.test(kolom)) return o.jk
  if (/^tanggal lahir/i.test(kolom)) return o.tglLahir
}
