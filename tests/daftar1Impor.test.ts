import { describe, expect, it } from 'vitest'
import { cariTingkat, cloneDaftar1DefaultState, hitungRekapDaftar1, normalisasiTingkat } from '~/utils/daftar1'
import { bandingkanSiswaExcel, guruBerbeda, sekolahBerbeda, terapkanImporExcel } from '~/utils/daftar1Impor'
import { parseDaftar1Xlsx } from '~/utils/daftar1Xlsx'
import type { Profil } from '~/utils/profil'
import { profilAwal, profilKosong } from '~/utils/profil'
import { buildZip } from '~/utils/xlsx/zip'

type Sel = string | number | null
const huruf = (i: number): string => (i >= 26 ? huruf(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))

function selXml(v: Sel, ref: string): string {
  if (v === null) return ''
  return typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`
}

/** Workbook karangan; baris `null` ditulis sebagai <row/> kosong seperti keluaran Excel. */
function workbook(sheets: Record<string, Array<Sel[] | null>>): ArrayBuffer {
  const e = new TextEncoder()
  const nama = Object.keys(sheets)
  const barisXml = (baris: Sel[] | null, r: number) => baris === null
    ? `<row r="${r}" ht="20"/>`
    : `<row r="${r}">${baris.map((v, c) => selXml(v, `${huruf(c)}${r}`)).join('')}</row>`
  const bytes = buildZip([
    { name: 'xl/workbook.xml', data: e.encode(`<workbook><sheets>${nama.map((n, i) => `<sheet name="${n}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`) },
    { name: 'xl/_rels/workbook.xml.rels', data: e.encode(`<Relationships>${nama.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`) },
    ...nama.map((n, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: e.encode(`<worksheet><sheetData>${sheets[n]!.map((b, r) => barisXml(b, r + 1)).join('')}</sheetData></worksheet>`),
    })),
  ])
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

const JUDUL_PD = ['No', 'Nama', 'NIPD', 'JK', 'NISN', 'Tempat Lahir', 'Tanggal Lahir', 'NIK', 'Agama', 'Rombel Saat Ini', 'Berat Badan', 'Tinggi Badan']
const daftarPd = (...siswa: Sel[][]) => workbook({
  'Daftar Peserta Didik': [
    ['Daftar Peserta Didik'], ['SD NEGERI CONTOH 1'], ['Kecamatan Contoh'], ['Tanggal Unduh: 2026-12-18 08:00:00'],
    JUDUL_PD, null, ...siswa,
  ],
})
const SATU: Sel[] = [1, 'Siswa Contoh Satu', '1', 'L', '0000000001', 'Contoh', '2019-03-14', '', 'Islam', 'Kelas 1', 20, 115]
const DUA: Sel[] = [2, 'Siswa Contoh Dua', '2', 'P', '0000000002', 'Contoh', '2017-08-22', '', 'Kristen', '3A', 1, 120]

const file1 = () => workbook({
  'Siswa 2024': [
    ['LAPORAN BULANAN'], null, null,
    ['SEKOLAH', null, 'A. TANAH', 'Luasnya (m2)', 'No. Pensil'],
    ['Tahun Pendirian', '1980'],
    ['NSS/NPSN', '101000000001/10000001', null, 1439, 32],
    [null, null, 'F. PEKAKAS / MEBELER', 'Baik', 'Sedang', 'Rusak'],
    [null, null, 'Meja Murid', 50, 5, 20],
    [null, null, 'G. Jumlah Guru', 'Kepala Sekolah'],
  ],
  'Guru 2024': [
    ['GURU'], [1, 2, 3],
    [1, 'GURU CONTOH SATU, S.Pd.', '111', 'P', 'ISLAM', 'K', 1, 'S1 2010', 'Guru Kelas', null, '01-06-2014', 'I'], ['', 'Contoh,01 -01- 1990'],
    [2, 'GURU CONTOH DUA, S.Pd.', '-', 'L', 'ISLAM', 'K', 1, 'S1 2012', 'Guru PAI', null, '01-06-2020', 'I-VI'], ['', 'Contoh, 02-02-1992'],
  ],
  'DATA USIA SISWA': [['NAMA', 'TANGGAL LAHIR', 'JK', 'KELAS'], null, ['SISWA CONTOH SATU', 43538, 'L', 1], ['SISWA CONTOH DUA', 42969, 'P', 3]],
  'BB TB': [['NAMA', 'TANGGAL LAHIR', 'JK', 'KELAS', 'USIA', 'BB', 'TB'], ['SISWA CONTOH SATU', 43538, 'L', 1, 7, 22, 118]],
})

const profilSptjm = (): Profil => ({
  ...profilKosong(),
  sekolah: 'SEKOLAH DASAR NEGERI CONTOH 1',
  npsn: '10000001',
  dapodik: {
    tanggalSptjm: '15-11-2026',
    rombel: [],
    sarpras: [],
    pesertaDidik: [
      { no: 1, nama: 'SISWA CONTOH SATU', jk: 'L', tglLahir: '14-03-2019', namaIbu: '', nik: '', nisn: '0000000001', tingkat: '1', rombel: 'Kelas 1' },
      { no: 2, nama: 'SISWA CONTOH TIGA', jk: 'L', tglLahir: '14-03-2015', namaIbu: '', nik: '', nisn: '0000000003', tingkat: '6', rombel: 'Kelas 6' },
    ],
    gtkDetail: [{ no: 1, nama: 'GURU CONTOH SATU', jk: 'P', nik: '', nip: '222', nuptk: '', jenis: 'Guru Kelas', status: 'PNS', tglLahir: '01-01-1990', sekolahInduk: '' }],
  } as unknown as Profil['dapodik'],
})

describe('tingkat dari nama rombel', () => {
  it('mengenali angka berhuruf dan romawi, dan tidak menebak yang tidak dikenal', () => {
    expect(['Kelas 3', '3A', 'Kelas VI', 'I'].map(cariTingkat)).toEqual(['3', '3', '6', '1'])
    expect(cariTingkat('Pramuka')).toBeNull()
    expect(normalisasiTingkat('', '')).toBe('1')
  })
})

describe('impor Daftar Peserta Didik Dapodik', () => {
  it('membaca siswa dan agama, melewati BB/TB yang tidak wajar dan siswa tanpa rombel', async () => {
    const h = await parseDaftar1Xlsx(daftarPd(SATU, DUA, [3, 'Siswa Tanpa Rombel', '3', 'L', '', '', '2018-01-01', '', 'Islam', '', 20, 115]))
    expect(h).toMatchObject({ jenis: 'daftar-pd', sekolah: 'SD NEGERI CONTOH 1', tanggalUnduh: '2026-12-18', jumlahSiswa: 2, jumlahBbTb: 1 })
    expect(h.patch.siswaLokal?.[1]).toMatchObject({ nama: 'SISWA CONTOH DUA', tingkat: '3', agama: 'protestan', tglLahir: '2017-08-22' })
    expect(h.peringatan).toHaveLength(2)
  })

  it('menggantikan SPTJM sebagai sumber tanpa menimpa BB/TB ukuran sekolah', async () => {
    const profil = profilSptjm()
    const state = cloneDaftar1DefaultState()
    state.bbTbByKey = { 'NISN:0000000001': { bb: 25, tb: 121 } }
    expect(hitungRekapDaftar1(profil, state).tanpaAgama).toHaveLength(2)

    const h = await parseDaftar1Xlsx(daftarPd(SATU, DUA))
    expect(sekolahBerbeda(profil, h)).toBe(false)
    const b = bandingkanSiswaExcel(profil, state, h)
    expect([b.masuk, b.keluar]).toEqual([['SISWA CONTOH DUA (kelas 3)'], ['SISWA CONTOH TIGA (kelas 6)']])

    terapkanImporExcel(profil, state, h)
    const r = hitungRekapDaftar1(profil, state)
    expect(r.sumberSiswa).toBe('excel-awal')
    expect(r.siswa.map(s => [s.nama, s.bb])).toEqual([['SISWA CONTOH SATU', 25], ['SISWA CONTOH DUA', null]])
    expect(r.tanpaAgama).toHaveLength(0)
    expect(r.perAgama.protestan.total).toBe(1)

    state.sumberSiswa = 'sptjm'
    expect(hitungRekapDaftar1(profil, state).siswa.map(s => s.nama)).toContain('SISWA CONTOH TIGA')
  })

  it('memberi tahu bila file milik sekolah lain atau tidak dikenali', async () => {
    const h = await parseDaftar1Xlsx(daftarPd(SATU))
    expect(sekolahBerbeda({ ...profilSptjm(), sekolah: 'SD NEGERI CONTOH 2' }, h)).toBe(true)
    await expect(parseDaftar1Xlsx(workbook({ Lain: [['Judul'], ['isi']] }))).rejects.toThrow('tidak dikenali')
  })
})

describe('impor file Daftar 1 sekolah', () => {
  it('membaca BB/TB dari judul kolom, guru, dan sarpras', async () => {
    const h = await parseDaftar1Xlsx(file1())
    expect(h).toMatchObject({ jenis: 'daftar-1', jumlahSiswa: 2, jumlahGuru: 2 })
    expect(h.patch.bbTbByKey).toEqual({ 'SISWA CONTOH SATU': { bb: 22, tb: 118 } })
    expect(h.sarpras).toEqual({
      tahunPendirian: '1980',
      nss: '101000000001',
      tanahLuasM2: 1439,
      tanahNoPersil: '32',
      mebeler: [{ nama: 'Meja Murid', baik: 50, sedang: 5, rusak: 20 }],
    })
  })

  it('mempertahankan NISN dan NIP resmi, serta menampilkan guru yang tidak ada di SPTJM', async () => {
    const profil = profilSptjm()
    const state = cloneDaftar1DefaultState()
    state.bbTbByKey = { 'NISN:0000000001': { bb: 19, tb: 110 } }
    const h = await parseDaftar1Xlsx(file1())
    expect(guruBerbeda(profil, h)).toEqual(['GURU CONTOH SATU (NIP)'])

    expect(terapkanImporExcel(profil, state, h)).toEqual({ siswa: 2, bbTb: 1, guru: 2 })
    const r = hitungRekapDaftar1(profil, state)
    expect(r.siswa[0]).toMatchObject({ nisn: '0000000001', bb: 22, tb: 118 })
    expect(r.guru.map(g => [g.nama, g.nip, g.sumber])).toEqual([['GURU CONTOH SATU, S.Pd.', '222', 'sptjm'], ['GURU CONTOH DUA, S.Pd.', '-', 'manual']])
    expect(r.jumlahGuru.guruAgama).toBe(1)
  })

  it('mengenali guru yang namanya salah ketik dari tanggal lahirnya', async () => {
    const profil = profilSptjm()
    profil.dapodik!.gtkDetail[0]!.nama = 'GURU CONTOHAN SATU'
    const h = await parseDaftar1Xlsx(file1())
    expect(guruBerbeda(profil, h)).toEqual(['GURU CONTOHAN SATU (nama, NIP)'])
    const state = cloneDaftar1DefaultState()
    expect(terapkanImporExcel(profil, state, h).guru).toBe(2)
    expect(hitungRekapDaftar1(profil, state).guru[0]!.nama).toBe('GURU CONTOHAN SATU, S.Pd.')
  })

  it('tanpa SPTJM memakai guru Excel, bukan nama contoh di Profil', async () => {
    const state = cloneDaftar1DefaultState()
    terapkanImporExcel(profilAwal, state, await parseDaftar1Xlsx(file1()))
    expect(hitungRekapDaftar1(profilAwal, state).guru).toHaveLength(2)
  })
})
