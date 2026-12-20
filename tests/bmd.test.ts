import { describe, expect, it } from 'vitest'
import { catatHasilBmd, dataEkstensi, mergeBmd, pembelianDariInvoice, tebakAsetBuku } from '~/utils/bmd'
import { bacaInvoiceSiplah, judulTanpaKelas, kelasDariNama } from '~/utils/siplah'

const TOKO = `NO: 1/INV/PO6A000000000F/PROFORMA
Tanggal Dokumen : 01/10/2026
Nama Penyedia: PT CONTOH BUKU Nama Perwakilan Satdik: Nama Contoh
No Barang/jasa Harga PPN Kuantitas Total Harga
1 Buku Teks Pendamping Rp. 49,500 Rp. 0 15 15 Rp. 742,500
Bahasa Daerah 1
15 X Rp. 49,500
= Rp. 742,500
2 Pendamping Belajar Rp. 10,000 Rp. 1,100 3 2 Rp. 20,000
PJOK Kelas VI SD/MI
2 X Rp. 10,000
GRAND TOTAL Rp. 764,700`.split('\n')

const BLIBLI = `Proforma Invoice No. INV/X
NPWP Mitra 00 Tanggal Dokumen 23 April 2026
Nomor rekening diatas hanya berlaku untuk pembayaran pesanan dengan nomor order S10000000001
No. Nama Barang / Jasa Sebelum
Item Dipesan Diterima Sebelum PPN
PPN
Kertas Jilid
Rp44.400
1 Rp40.000 Rp4.400 2 2 Rp80.000
Barang > Alat Tulis Kantor > Kertas
Barang Kena PPN
Pendamping Belajar IPAS
Halaman 2 dari 2
Kelas III Fase B
2 Rp49.500 Rp49.500 Rp0 4 3 Rp148.500
Barang > Alat Tulis Kantor > Buku Tulis
> Notebook & Notepad
Barang Tidak Kena PPN
Jasa Pengiriman
3 Rp0 Rp0 - - Rp0
Rp0
Total sebelum PPN Rp228.500
GRAND TOTAL Rp237.300`.split('\n')

describe('invoice SIPLah', () => {
  it('tata letak toko: nama bersambung, kelas dari nama, jumlah diterima, harga termasuk PPN', () => {
    const inv = bacaInvoiceSiplah(TOKO)
    expect(inv).toMatchObject({ nomor: 'PO6A000000000F', tanggal: '2026-10-01', penyedia: 'PT CONTOH BUKU', totalDokumen: 764700 })
    expect(inv.barang).toEqual([
      { judul: 'Buku Teks Pendamping Bahasa Daerah', kelas: '1', jumlah: 15, harga: 49500 },
      { judul: 'Pendamping Belajar PJOK', kelas: '6', jumlah: 2, harga: 11100 },
    ])
  })

  it('tata letak Blibli: kategori dan ongkos kirim tidak ikut, judul boleh terpotong halaman', () => {
    const inv = bacaInvoiceSiplah(BLIBLI)
    expect(inv).toMatchObject({ nomor: 'S10000000001', tanggal: '2026-04-23', totalDokumen: 237300 })
    expect(inv.barang).toEqual([
      { judul: 'Kertas Jilid', kelas: '', jumlah: 2, harga: 44400 },
      { judul: 'Pendamping Belajar IPAS', kelas: '3', jumlah: 3, harga: 49500 },
    ])
  })

  it('kelas yang salah ketik tetap terbaca', () => {
    expect(['Seni Rupa Kels VI Fase C', 'IPAS Kls. 4', 'PJOK Kelas III SD/MI', 'Kelasi Kapal'].map(n => [judulTanpaKelas(n), kelasDariNama(n)]))
      .toEqual([['Seni Rupa', '6'], ['IPAS', '4'], ['PJOK', '3'], ['Kelasi Kapal', '']])
  })

  it('dokumen lain ditolak', () => {
    expect(() => bacaInvoiceSiplah(['Surat biasa'])).toThrow('tidak dikenali')
  })
})

describe('Input BMD', () => {
  it('hanya barang aset yang dipilih dan belum selesai dikirim ke ekstensi, hasilnya dicatat per barang', () => {
    const state = { pembelian: [pembelianDariInvoice(bacaInvoiceSiplah(BLIBLI), 'x.pdf'), pembelianDariInvoice(bacaInvoiceSiplah(TOKO), 'y.pdf')] }
    const data = dataEkstensi(state)
    expect(data.rows).toHaveLength(3)
    expect(data.rows[0]).toEqual({ 'Judul Buku': 'Pendamping Belajar IPAS', 'Kelas / Ruangan': '3', 'Jumlah': '3', 'Harga Satuan': '49500', 'Tahun Pembelian': '2026', 'Triwulan': 'Triwulan 2', 'Asal Cara Perolehan': 'BOS' })
    expect(data.rows[1]!.Triwulan).toBe('Triwulan 4')

    expect(catatHasilBmd(state, { hasil: [
      { id: data.ids[0], state: 'ok', msg: 'Tersimpan' },
      { id: data.ids[1], state: 'error', msg: 'x' },
      { id: 'asing', state: 'ok' },
      { id: data.ids[2], state: 'aneh' },
    ] })).toBe(2)
    expect(dataEkstensi(state).ids).toEqual([data.ids[1], data.ids[2]])
    expect(catatHasilBmd(state, null)).toBe(0)
  })

  it('tebakan aset dan data lama yang rusak', () => {
    expect(['Buku Tulis Sekolah', 'BUKU JURNAL 7 KEBIASAAN', 'Kain kasa', 'Spidol', 'DAFTAR NILAI KELAS', 'PENGGANDAAN SOAL STS KELAS 5'].some(j => tebakAsetBuku(j))).toBe(false)
    expect(['Kamus Bahasa', 'TES TKA SD'].every(j => tebakAsetBuku(j))).toBe(true)
    expect(mergeBmd({ pembelian: [{ nama: 'A', barang: [{ judul: 'B', status: 'aneh' }] }, null] } as never).pembelian)
      .toMatchObject([{ nama: 'A', asal: 'BOS', barang: [{ judul: 'B', status: '' }] }])
    expect(mergeBmd(null)).toEqual({ pembelian: [] })
  })
})
