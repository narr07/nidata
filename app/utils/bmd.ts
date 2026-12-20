import type { InvoiceSiplah } from './siplah'

/** Status dari ekstensi bmdinput; kosong = belum diinput. */
export type StatusBmd = '' | 'ok' | 'exists' | 'error' | 'unknown'

export interface BarangBmd {
  id: string
  judul: string
  /** Angka kelas atau nama ruangan di asetdisdik.id. */
  ruang: string
  jumlah: number
  harga: number
  /** Diinput ke KIB-E. Barang habis pakai dan jasa tidak dipilih. */
  pilih: boolean
  status: StatusBmd
  pesan: string
}

export interface PembelianBmd {
  id: string
  nama: string
  nomor: string
  tanggal: string
  triwulan: number
  tahun: number
  asal: string
  totalDokumen: number
  barang: BarangBmd[]
}

export interface BmdState { pembelian: PembelianBmd[] }

export const ASAL_BMD = ['BOS', 'DAK', 'APBD PROVINSI', 'APBD KABUPATEN', 'BLOCKGRANT', 'KOMITE', 'HIBAH', 'MUTASI ANTAR SKPD']
export const LABEL_STATUS_BMD: Record<StatusBmd, string> = { '': 'Belum', 'ok': 'Tersimpan', 'exists': 'Sudah ada', 'error': 'Gagal', 'unknown': 'Cek manual' }
const STATUS = Object.keys(LABEL_STATUS_BMD)

export const selesaiBmd = (b: BarangBmd) => b.status === 'ok' || b.status === 'exists'
/** Barang yang dikirim ke ekstensi: dipilih, belum selesai, dan isiannya lengkap. */
export const siapBmd = (b: BarangBmd) => b.pilih && !selesaiBmd(b) && Boolean(b.judul.trim()) && b.jumlah > 0 && b.harga > 0

const BUKU = /\bkelas\b|pendamping|\bbuku (teks|pelajaran|bacaan|cerita)|\bTKA\b|kamus|ensiklopedi|\batlas\b|qur'?an|\biqro/i
const HABIS_PAKAI = /buku (tulis|gambar|kegiatan|agenda|daftar)|\b(jurnal|jasa|daftar|absen|nilai|soal|penggandaan|fotoco?py|cetak|spanduk|nasi|konsumsi|snack|makan|minum)/i
/** Tebakan awal apakah barang masuk KIB-E; pengguna bisa mengubahnya. */
export const tebakAsetBuku = (judul: string, kelas = '') => !HABIS_PAKAI.test(judul) && (Boolean(kelas) || BUKU.test(judul))

const idBaru = () => crypto.randomUUID()

export const barangKosong = (): BarangBmd => ({ id: idBaru(), judul: '', ruang: '', jumlah: 1, harga: 0, pilih: true, status: '', pesan: '' })

export function pembelianBaru(nama: string, tanggal: string, kini = new Date()): PembelianBmd {
  const [tahun, bulan] = tanggal ? tanggal.split('-').map(Number) : [kini.getFullYear(), kini.getMonth() + 1]
  return { id: idBaru(), nama, nomor: '', tanggal, triwulan: Math.ceil(bulan! / 3), tahun: tahun!, asal: 'BOS', totalDokumen: 0, barang: [] }
}

export function pembelianDariInvoice(inv: InvoiceSiplah, namaBerkas: string): PembelianBmd {
  return {
    ...pembelianBaru(inv.penyedia || namaBerkas, inv.tanggal),
    nomor: inv.nomor,
    totalDokumen: inv.totalDokumen,
    barang: inv.barang.map(b => ({
      ...barangKosong(), judul: b.judul, ruang: b.kelas, jumlah: b.jumlah, harga: b.harga, pilih: tebakAsetBuku(b.judul, b.kelas),
    })),
  }
}

/** Rapikan data tersimpan/impor yang kolomnya belum lengkap. */
export function mergeBmd(partial?: Partial<BmdState> | null): BmdState {
  const daftar = Array.isArray(partial?.pembelian) ? partial.pembelian : []
  return {
    pembelian: daftar.filter(p => p && typeof p === 'object').map(p => ({
      ...pembelianBaru(String(p.nama ?? ''), String(p.tanggal ?? '')),
      ...p,
      barang: (Array.isArray(p.barang) ? p.barang : []).map(b => ({
        ...barangKosong(),
        ...b,
        jumlah: Number(b.jumlah) || 0,
        harga: Number(b.harga) || 0,
        status: STATUS.includes(b.status) ? b.status : '',
      })),
    })),
  }
}

/** Isi yang diambil ekstensi. Nama kolom sama dengan template Excel ekstensi supaya terpetakan otomatis. */
export interface DataEkstensi { headers: string[], rows: Record<string, string>[], ids: string[] }

export function dataEkstensi(state: BmdState): DataEkstensi {
  const pasangan = state.pembelian.flatMap(p => p.barang.filter(siapBmd).map(b => ({ p, b })))
  return {
    headers: ['Judul Buku', 'Kelas / Ruangan', 'Jumlah', 'Harga Satuan', 'Tahun Pembelian', 'Triwulan', 'Asal Cara Perolehan'],
    rows: pasangan.map(({ p, b }) => ({
      'Judul Buku': b.judul.trim(),
      'Kelas / Ruangan': b.ruang.trim(),
      'Jumlah': String(b.jumlah),
      'Harga Satuan': String(b.harga),
      'Tahun Pembelian': String(p.tahun),
      'Triwulan': `Triwulan ${p.triwulan}`,
      'Asal Cara Perolehan': p.asal,
    })),
    ids: pasangan.map(({ b }) => b.id),
  }
}

/** Catat hasil input dari ekstensi. Kiriman yang tidak dikenal diabaikan; mengembalikan jumlah yang berubah. */
export function catatHasilBmd(state: BmdState, kiriman: unknown): number {
  const hasil = (kiriman as { hasil?: unknown } | null)?.hasil
  if (!Array.isArray(hasil)) return 0
  const perId = new Map(state.pembelian.flatMap(p => p.barang.map(b => [b.id, b] as const)))
  let berubah = 0
  for (const h of hasil as { id?: unknown, state?: unknown, msg?: unknown }[]) {
    const b = perId.get(String(h?.id))
    if (!b || !STATUS.includes(String(h.state))) continue
    b.status = h.state as StatusBmd
    b.pesan = String(h.msg ?? '').slice(0, 300)
    berubah++
  }
  return berubah
}
