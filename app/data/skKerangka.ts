/** Pembantu bersama untuk template naskah dinas dan kerangka Surat Keputusan. */
import type { Block, Sign } from '~/utils/blocks'
import type { Profil } from '~/utils/profil'
import { namaSekolahPendek } from '~/utils/profil'
import { tglPanjang } from '~/utils/tanggal'

export const TITIK = '..............................'
export const isi = (s?: string) => (s && s.trim()) ? s.trim() : TITIK
export const baris = (s?: string) => (s || '').split('\n').map(x => x.trim()).filter(Boolean)
export const kolom = (s?: string) => baris(s).map(r => r.split('|').map(c => c.trim()))
export const angka = (s?: string) => Number(String(s || '0').replace(/[^\d-]/g, '')) || 0
export const S = (p: Profil) => namaSekolahPendek(p)

export function kepsek(p: Profil, atas?: string, pre = ''): Sign {
  return { atas, jabatan: `${pre}Kepala ${S(p)}`, nama: p.kepsek, nip: p.nipKepsek }
}
export function bendahara(p: Profil, atas?: string, pre = ''): Sign {
  return { atas, jabatan: `${pre}Bendahara BOSP`, nama: isi(p.bendahara), nip: p.nipBendahara || TITIK }
}
export function komite(p: Profil, nama?: string, pre = ''): Sign {
  return { jabatan: `${pre}Ketua Komite Sekolah`, nama: isi(nama || p.komite) }
}
export const tempatTgl = (p: Profil, iso: string) => `${p.kota}, ${tglPanjang(iso)}`

/** Kerangka Surat Keputusan */
export function sk(p: Profil, o: { nomor: string, tentang: string, menimbang: string[], mengingat: string[], diktum: [string, string][], tgl: string, lampiran?: Block[] }): Block[] {
  const abc = (xs: string[]) => xs.map((x, i) => `${String.fromCharCode(97 + i)}. ${x}`).join('\n')
  const num = (xs: string[]) => xs.map((x, i) => `${i + 1}. ${x}`).join('\n')
  const out: Block[] = [
    { t: 'kop' },
    { t: 'title', text: `KEPUTUSAN KEPALA ${p.sekolah}`, sub: `NOMOR: ${o.nomor}` },
    { t: 'p', text: 'TENTANG', align: 'center', bold: true },
    { t: 'p', text: o.tentang.toUpperCase(), align: 'center', bold: true },
    { t: 'p', text: `KEPALA ${p.sekolah},`, align: 'center', bold: true },
    { t: 'meta', rows: [['Menimbang', abc(o.menimbang)], ['Mengingat', num(o.mengingat)]] },
    { t: 'p', text: 'MEMUTUSKAN:', align: 'center', bold: true },
    { t: 'meta', rows: [['Menetapkan', o.tentang.toUpperCase()], ...o.diktum], bold: [0] },
    { t: 'sign', right: { atas: `Ditetapkan di ${p.kota}\npada tanggal ${tglPanjang(o.tgl)}`, jabatan: `Kepala ${S(p)},`, nama: p.kepsek, nip: p.nipKepsek } },
    { t: 'p', text: 'Tembusan:\n1. Kepala Dinas Pendidikan Kabupaten ' + p.kabupaten + '\n2. Pengawas Sekolah\n3. Arsip', italic: true },
  ]
  if (o.lampiran) out.push({ t: 'break' }, ...o.lampiran)
  return out
}

export const mengingatUmum = [
  'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional',
  'Peraturan Pemerintah Nomor 57 Tahun 2021 tentang Standar Nasional Pendidikan sebagaimana telah diubah dengan Peraturan Pemerintah Nomor 4 Tahun 2022',
]
