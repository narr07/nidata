// Pembaca proforma/invoice SIPLah. Dua tata letak: "Rp. 49,500" (mis. Toko Ladang) dan SIPLah Blibli.
// Fungsi di sini bekerja pada baris teks; pembacaan PDF-nya ada di pdfTeks.ts.

export interface BarangSiplah {
  judul: string
  /** Angka kelas 1-12, atau kosong bila tidak disebut. */
  kelas: string
  jumlah: number
  /** Harga per barang termasuk PPN. */
  harga: number
}

export interface InvoiceSiplah {
  /** Nomor pesanan; sama untuk proforma dan invoice dari pesanan yang sama. */
  nomor: string
  /** ISO yyyy-mm-dd, atau kosong. */
  tanggal: string
  penyedia: string
  /** Grand total yang tertulis di dokumen; 0 bila tidak terbaca. */
  totalDokumen: number
  barang: BarangSiplah[]
}

const rapikan = (s: string) => s.replace(/\s+/g, ' ').trim()
const angka = (s: string) => Number(s.replace(/\D/g, '')) || 0

const ROMAWI: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 }
const KLS = '(XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I|1[0-2]|[1-9])'
// Penjual kadang menulis "Kels VI" atau "Kls. 6".
const KATA_KELAS = '\\bK(?:elas|els|ls)(?:\\.\\s*|\\s+)'
const KELAS = new RegExp(`${KATA_KELAS}${KLS}\\b`, 'i')
const KELAS_AKHIR = new RegExp(`\\s${KLS}$`)
const JENJANG = /\s*\b(SD\/MI|SMP\/MTs|SMA\/MA|SMK\/MAK|SD|MI|SMP|MTs)\s*$/i

/** "... Kelas VI SD/MI", "... Matematika I", atau buku TKA SD (dipakai kelas 6). */
export function kelasDariNama(nama: string): string {
  const m = nama.match(KELAS) ?? nama.replace(JENJANG, '').match(KELAS_AKHIR)
  if (m) return String(ROMAWI[m[1]!.toUpperCase()] ?? Number(m[1]))
  return /\bTKA\b|tes kemampuan akademik/i.test(nama) && /\b(SD|MI)\b/i.test(nama) ? '6' : ''
}

export const judulTanpaKelas = (nama: string) =>
  rapikan(nama.replace(new RegExp(`\\s*${KATA_KELAS}${KLS}\\b.*$`, 'i'), '').replace(JENJANG, '').replace(KELAS_AKHIR, ''))

const barangDari = (nama: string, jumlah: number, harga: number): BarangSiplah =>
  ({ judul: judulTanpaKelas(nama), kelas: kelasDariNama(nama), jumlah, harga })

/** `1 Buku Teks Pendamping Rp. 49,500 Rp. 0 15 15 Rp. 742,500`, nama berlanjut di baris berikutnya. */
function bacaToko(baris: string[]): BarangSiplah[] {
  const BARANG = /^\d{1,4}\s+(.+?)\s+Rp\.?\s*([\d.,]+)(?:\s+Rp\.?\s*([\d.,]+))?\s+(\d+)(?:\s+(\d+))?\s+Rp\.?\s*[\d.,]+$/i
  const SELESAI = /^(\d+\s*X\s*Rp|=\s*Rp|https?:\/\/|Halaman\b|No\s+Barang|sebelum PPN|Pesan\s+Terima|Sub\s*Total|Total\b|GRAND|Ongkos|PPN\b|Biaya)/i
  const hasil: { nama: string[], jumlah: number, harga: number }[] = []
  let lanjut = false
  for (const b of baris) {
    const m = b.match(BARANG)
    if (m) {
      hasil.push({ nama: [m[1]!], harga: angka(m[2]!) + angka(m[3] ?? ''), jumlah: Number(m[5] ?? m[4]) })
      lanjut = true
    }
    else if (SELESAI.test(b)) lanjut = false
    else if (lanjut) hasil.at(-1)!.nama.push(b)
  }
  return hasil.map(h => barangDari(rapikan(h.nama.join(' ')), h.jumlah, h.harga))
}

/**
 * SIPLah Blibli: satu barang ditulis urut sebagai judul, harga termasuk PPN, kategori, lalu
 * "Barang (Tidak) Kena PPN". Baris angkanya berada di tengah sel, jadi bisa menyela di mana saja.
 */
function bacaBlibli(baris: string[]): BarangSiplah[] {
  const ANGKA = /^\d{1,4}\s+(?:(.+?)\s+)?Rp[\d.]+\s+Rp[\d.]+\s+(\d+|-)\s+(\d+|-)\s+Rp[\d.]+$/
  const hasil: BarangSiplah[] = []
  const kosong = () => ({ judul: [] as string[], harga: -1, jumlah: 0 })
  let kini = kosong()
  const teks = (b: string) => {
    if (/Barang (Tidak )?Kena PPN$/i.test(b)) {
      if (kini.judul.length && kini.jumlah) hasil.push(barangDari(rapikan(kini.judul.join(' ')), kini.jumlah, Math.max(kini.harga, 0)))
      kini = kosong()
    }
    else if (/^Rp[\d.]+$/.test(b)) kini.harga = angka(b)
    else if (kini.harga < 0) kini.judul.push(b) // sesudah harga = kategori, tidak dipakai
  }
  const awal = baris.findIndex(b => /^Item Dipesan/i.test(b))
  for (const b of baris.slice(awal + 1)) {
    if (/^Total sebelum PPN/i.test(b)) break
    if (/^PPN$|^Halaman \d+ dari \d+$/i.test(b)) continue
    const m = b.match(ANGKA)
    if (!m) {
      teks(b)
      continue
    }
    if (m[3] === '-') break // ongkos kirim
    kini.jumlah = Number(m[3])
    if (m[1]) teks(m[1])
  }
  return hasil
}

const BULAN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember']
function tanggalIso(s: string): string {
  const m = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/) ?? s.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/i)
  if (!m) return ''
  const bulan = /^\d/.test(m[2]!) ? Number(m[2]) : BULAN.indexOf(m[2]!.toLowerCase()) + 1
  return bulan >= 1 && bulan <= 12 ? `${m[3]}-${String(bulan).padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : ''
}

export function bacaInvoiceSiplah(baris: string[]): InvoiceSiplah {
  const blibli = baris.some(b => /^Item Dipesan Diterima/i.test(b))
  const barang = blibli ? bacaBlibli(baris) : bacaToko(baris)
  if (!barang.length) throw new Error('Daftar barang tidak dikenali. Yang didukung adalah proforma atau invoice dari SIPLah.')
  const cari = (re: RegExp) => baris.map(b => b.match(re)?.[1]).find(Boolean) ?? ''
  return {
    nomor: cari(/\b(PO[0-9A-F]{10,}|S\d{10,})\b/),
    tanggal: tanggalIso(cari(/Tanggal Dokumen\s*:?\s*(.+)$/i)),
    penyedia: blibli ? 'SIPLah Blibli' : rapikan(cari(/Nama Penyedia:\s*(.+?)(?:\s+Nama Perwakilan|$)/i)),
    totalDokumen: angka(cari(/^GRAND TOTAL\s+(Rp.+)$/i)),
    barang,
  }
}
