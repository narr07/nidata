import {
  BULAN_TAHUN_AJARAN,
  cariTingkat,
  kunciSiswaRow,
  normalisasiKunciGuru,
  normalisasiKunciSiswa,
  normalisasiTingkat,
} from './daftar1'
import type {
  AgamaKey,
  BulanDaftar1,
  Daftar1BbTb,
  Daftar1GuruMeta,
  Daftar1Sarpras,
  Daftar1SiswaBase,
  Daftar1State,
} from './daftar1'
import type { Profil } from './profil'
import { bacaWorkbook, normalizeDateCell } from './xlsx/baca'
import type { GridExcel } from './xlsx/baca'
import { buildZip } from './xlsx/zip'
import { escXml, buildWorksheetXml, stylesXml } from './xlsx/sheet'
import type { SheetSpec } from './xlsx/sheet'
import { buildSiswaSheet, buildGuruSheet, buildUsiaSheet, buildBbTbSheet, buildAbsenSheet } from './xlsx/daftar1Sheets'

const encoder = new TextEncoder()

export function buildDaftar1Xlsx(profil: Profil, state: Daftar1State): Uint8Array {
  const sheets: SheetSpec[] = [
    buildSiswaSheet(profil, state),
    buildGuruSheet(profil, state),
    buildUsiaSheet(profil, state),
    buildBbTbSheet(profil, state),
    buildAbsenSheet(profil, state),
  ]

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n  ')}
</Types>`

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/package/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets.map((s, i) => `<sheet name="${escXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('\n    ')}
  </sheets>
</workbook>`

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n  ')}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const zipFiles: Array<{ name: string, data: Uint8Array }> = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rootRels) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRels) },
    { name: 'xl/styles.xml', data: encoder.encode(stylesXml()) },
    ...sheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: encoder.encode(buildWorksheetXml(s)),
    })),
  ]

  return buildZip(zipFiles)
}

export function buildDaftar1XlsxBlob(profil: Profil, state: Daftar1State): Blob {
  const bytes = buildDaftar1Xlsx(profil, state)
  const copy = new Uint8Array(bytes.length)
  copy.set(bytes)
  return new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

export interface ParsedDaftar1XlsxSummary {
  /** `daftar-pd` = unduhan Daftar Peserta Didik dari Dapodik; `daftar-1` = file Laporan Bulanan. */
  jenis: 'daftar-pd' | 'daftar-1'
  /** Nama sekolah dan tanggal unduh yang tertulis di file Dapodik. */
  sekolah?: string
  tanggalUnduh?: string
  /** Hal yang perlu dilihat pengguna sebelum data diterapkan. */
  peringatan: string[]
  sarpras?: Partial<Daftar1Sarpras>
  patch: Partial<Daftar1State>
  jumlahSiswa: number
  jumlahBbTb: number
  jumlahGuru: number
}

export const AGAMA_DAPODIK: Record<string, AgamaKey> = {
  islam: 'islam',
  katolik: 'katolik',
  katholik: 'katolik',
  kristen: 'protestan',
  protestan: 'protestan',
  hindu: 'hindu',
  budha: 'budha',
  buddha: 'budha',
}

const daftarNama = (nama: string[]) =>
  nama.length > 5 ? `${nama.slice(0, 5).join(', ')}, dan ${nama.length - 5} lainnya` : nama.join(', ')

/** BB/TB yang masih masuk akal untuk anak SD; salah ketik seperti 1 kg atau 13 cm ditolak. */
export function bbTbWajar(bb: number, tb: number): boolean {
  const imt = bb / (tb / 100) ** 2
  return bb >= 10 && bb <= 100 && tb >= 85 && tb <= 185 && imt >= 9 && imt <= 35
}

/** Cari baris judul tabel Daftar Peserta Didik; kolom dicari dari namanya, bukan posisinya. */
function cariJudulDaftarPd(grid: GridExcel): { baris: number, kolom: Map<string, number> } | null {
  for (const [baris, sel] of grid) {
    const kolom = new Map<string, number>()
    for (const [k, v] of sel) {
      const judul = v.replace(/\s+/g, ' ').trim().toLowerCase()
      if (judul && !kolom.has(judul)) kolom.set(judul, k)
    }
    if (['nama', 'jk', 'nisn', 'tanggal lahir', 'rombel saat ini'].every(j => kolom.has(j))) return { baris, kolom }
  }
  return null
}

function bacaDaftarPd(grid: GridExcel, judul: { baris: number, kolom: Map<string, number> }): ParsedDaftar1XlsxSummary {
  const siswaLokal: Daftar1SiswaBase[] = []
  const bbTbByKey: Record<string, Daftar1BbTb> = {}
  const tanpaRombel: string[] = []
  const agamaLain: string[] = []
  const bbTbJanggal: string[] = []

  for (const [baris, sel] of grid) {
    if (baris <= judul.baris) continue
    const ambil = (nama: string) => sel.get(judul.kolom.get(nama) ?? -1) ?? ''
    const nama = normalisasiKunciSiswa(ambil('nama'))
    const jk = ambil('jk').toUpperCase()
    if (!nama || (jk !== 'L' && jk !== 'P')) continue

    const rombel = ambil('rombel saat ini')
    const tingkat = cariTingkat(rombel)
    if (!tingkat) {
      tanpaRombel.push(nama)
      continue
    }
    const agamaTeks = ambil('agama')
    const agama = AGAMA_DAPODIK[agamaTeks.toLowerCase()]
    if (agamaTeks && !agama) agamaLain.push(`${nama} (${agamaTeks})`)

    const siswa: Daftar1SiswaBase = {
      nama,
      jk,
      tglLahir: normalizeDateCell(ambil('tanggal lahir')),
      tingkat,
      rombel,
      nisn: ambil('nisn') || undefined,
      nik: ambil('nik') || undefined,
      ...(agama ? { agama } : {}),
    }
    siswaLokal.push(siswa)

    const bb = Number(ambil('berat badan')) || 0
    const tb = Number(ambil('tinggi badan')) || 0
    if (bb && tb && bbTbWajar(bb, tb)) bbTbByKey[kunciSiswaRow(siswa)] = { bb, tb }
    else if (bb || tb) bbTbJanggal.push(`${nama} (${bb} kg / ${tb} cm)`)
  }
  if (!siswaLokal.length) throw new Error('Tidak ada siswa yang terbaca di file Daftar Peserta Didik ini.')

  const kepala = [...grid].filter(([b]) => b < judul.baris).map(([, sel]) => sel.get(1) ?? '')
  const peringatan: string[] = []
  if (tanpaRombel.length) peringatan.push(`${tanpaRombel.length} siswa tidak dimasukkan karena rombelnya kosong atau tidak dikenali: ${daftarNama(tanpaRombel)}.`)
  if (bbTbJanggal.length) peringatan.push(`BB/TB ${bbTbJanggal.length} siswa di Dapodik tidak wajar dan dilewati: ${daftarNama(bbTbJanggal)}.`)
  if (agamaLain.length) peringatan.push(`Format Daftar 1 tidak punya kolom untuk agama ${agamaLain.length} siswa: ${daftarNama(agamaLain)}.`)

  return {
    jenis: 'daftar-pd',
    sekolah: kepala[1] || undefined,
    tanggalUnduh: kepala.join(' ').match(/Tanggal Unduh:\s*(\d{4}-\d{2}-\d{2})/i)?.[1],
    peringatan,
    patch: { siswaLokal, bbTbByKey },
    jumlahSiswa: siswaLokal.length,
    jumlahBbTb: Object.keys(bbTbByKey).length,
    jumlahGuru: 0,
  }
}

/** Sarpras dari sheet laporan Daftar 1; hanya kolom yang benar-benar terisi yang dikembalikan. */
function bacaSarpras(grid: GridExcel): Partial<Daftar1Sarpras> {
  const hasil: Partial<Daftar1Sarpras> = {}
  const angka = (v?: string) => Number(v) || 0
  const cari = (pola: RegExp) => {
    for (const [b, sel] of grid) {
      for (const [k, v] of sel) if (pola.test(v)) return { b, k }
    }
    return null
  }
  /** Nilai pertama di kanan sebuah label pada baris yang sama. */
  const diKanan = (pola: RegExp) => {
    const l = cari(pola)
    if (!l) return ''
    const isi = [...grid.get(l.b)!].filter(([k, v]) => k > l.k && v && v !== ':' && v !== '-').sort(([a], [b]) => a - b)
    return isi[0]?.[1].replace(/^:\s*/, '') ?? ''
  }

  const tahun = diKanan(/^Tahun Pendirian\s*$/i)
  if (/^\d{4}$/.test(tahun)) hasil.tahunPendirian = tahun
  const nss = diKanan(/^NSS/i).split('/')[0]?.trim() ?? ''
  if (/^\d{6,}$/.test(nss)) hasil.nss = nss
  const air = diKanan(/PEKAKAS AIR BERSIH/i).replace(/\s*\)\*\s*$/, '')
  if (air) hasil.airBersih = air

  /** Nilai satu atau dua baris di bawah judul kolom. */
  const diBawah = (pola: RegExp) => {
    const l = cari(pola)
    return l ? [1, 2].map(d => grid.get(l.b + d)?.get(l.k) ?? '').find(v => v && v !== '-' && v !== '0') ?? '' : ''
  }
  const luas = angka(diBawah(/^Luasnya/i))
  if (luas) hasil.tanahLuasM2 = luas
  const persil = diBawah(/^No\. ?(Pensil|Persil)/i)
  if (persil) hasil.tanahNoPersil = persil

  const mebeler = cari(/PEKAKAS\s*\/\s*MEBELER/i)
  if (mebeler) {
    const judul = [...grid.get(mebeler.b)!]
    const kolom = (nama: string) => judul.find(([k, v]) => k > mebeler.k && v.toLowerCase() === nama)?.[0] ?? -1
    const [baik, sedang, rusak] = [kolom('baik'), kolom('sedang'), kolom('rusak')]
    const isi: Daftar1Sarpras['mebeler'] = []
    for (let b = mebeler.b + 1; baik > 0 && b <= mebeler.b + 20; b++) {
      const sel = grid.get(b)
      const nama = sel?.get(mebeler.k) ?? ''
      if (!nama || /^[A-Z]\.\s/.test(nama)) break
      isi.push({ nama, baik: angka(sel!.get(baik)), sedang: angka(sel!.get(sedang)), rusak: angka(sel!.get(rusak)) })
    }
    if (isi.some(m => m.baik || m.sedang || m.rusak)) hasil.mebeler = isi
  }
  return hasil
}

/**
 * Baca file Excel sumber Daftar 1. Jenisnya dikenali dari isinya:
 * unduhan Daftar Peserta Didik (Dapodik) atau file Laporan Bulanan Daftar 1.
 */
export async function parseDaftar1Xlsx(buffer: ArrayBuffer): Promise<ParsedDaftar1XlsxSummary> {
  const sheetsByName = await bacaWorkbook(buffer)

  for (const grid of sheetsByName.values()) {
    const judul = cariJudulDaftarPd(grid)
    if (judul) return bacaDaftarPd(grid, judul)
  }

  const findSheet = (prefix: string) => {
    for (const [k, v] of sheetsByName.entries()) {
      if (k === prefix || k.startsWith(prefix)) return v
    }
    return undefined
  }

  const siswaLokal: Daftar1SiswaBase[] = []
  const hariEfektifPatch: Partial<Record<BulanDaftar1, number>> = {}
  const sertifikasiByNama = new Map<string, { status?: string, tersertifikasi?: 'Sudah' | 'Belum' }>()

  const usiaSheet = findSheet('DATA USIA SISWA')
  if (usiaSheet) {
    for (const [rowNum, cols] of usiaSheet.entries()) {
      if (rowNum <= 1) continue
      const nama = cols.get(1) || ''
      const tglRaw = cols.get(2) || ''
      const jkRaw = (cols.get(3) || '').toUpperCase()
      const klsRaw = cols.get(4) || ''
      if (nama && (jkRaw === 'L' || jkRaw === 'P')) {
        const tingkat = normalisasiTingkat(klsRaw)
        siswaLokal.push({
          nama: nama.toUpperCase(),
          jk: jkRaw,
          tglLahir: normalizeDateCell(tglRaw),
          tingkat,
          rombel: `Kelas ${tingkat}`,
        })
      }

      const bulanCell = cols.get(8)
      const efCell = cols.get(9)
      if (bulanCell && efCell && BULAN_TAHUN_AJARAN.includes(bulanCell as BulanDaftar1)) {
        const n = Number(efCell)
        if (Number.isFinite(n)) hariEfektifPatch[bulanCell as BulanDaftar1] = Math.round(n)
      }

      const gtkNama = cols.get(17) || ''
      const gtkStatus = cols.get(19) || ''
      const gtkSert = cols.get(20) || ''
      if (gtkNama && !/^NAMA(\s|$)/i.test(gtkNama)) {
        sertifikasiByNama.set(normalisasiKunciGuru(gtkNama), {
          status: gtkStatus,
          tersertifikasi: /SUDAH/i.test(gtkSert) ? 'Sudah' : 'Belum',
        })
      }
    }
  }

  const bbTbByKey: Record<string, Daftar1BbTb> = {}
  const bbSheet = findSheet('BB TB')
  if (bbSheet) {
    // Letak kolom berbeda antara file sekolah (A, F, G) dan unduhan aplikasi (B, G, H), jadi dibaca dari judulnya.
    const judul = [...(bbSheet.get(1) ?? [])]
    const kolom = (pola: RegExp, bawaan: number) => judul.find(([, v]) => pola.test(v))?.[0] ?? bawaan
    const [kNama, kBb, kTb] = [kolom(/^NAMA/i, 2), kolom(/^(BB|BERAT)/i, 7), kolom(/^(TB|TINGGI)/i, 8)]
    for (const [rowNum, cols] of bbSheet.entries()) {
      if (rowNum <= 1) continue
      const nama = cols.get(kNama) || ''
      if (!nama || /^NAMA(\s+SISWA)?$/i.test(nama)) continue
      const bb = cols.get(kBb) ? Number(cols.get(kBb)) : null
      const tb = cols.get(kTb) ? Number(cols.get(kTb)) : null
      if ((bb !== null && Number.isFinite(bb)) || (tb !== null && Number.isFinite(tb))) {
        bbTbByKey[normalisasiKunciSiswa(nama)] = {
          bb: bb !== null && Number.isFinite(bb) ? bb : null,
          tb: tb !== null && Number.isFinite(tb) ? tb : null,
        }
      }
    }
  }

  const guruMetaByKey: Record<string, Daftar1GuruMeta> = {}
  const guruSheet = findSheet('GURU')
  if (guruSheet) {
    const rowNums = Array.from(guruSheet.keys()).sort((a, b) => a - b)
    for (const r of rowNums) {
      const cols = guruSheet.get(r)
      if (!cols) continue
      const no = Number(cols.get(1))
      const nama = cols.get(2) || ''
      if (!Number.isInteger(no) || no < 1 || !nama || /^\d+$/.test(nama)) continue

      const row2 = guruSheet.get(r + 1)
      const ttlRaw = row2?.get(2) || ''
      const [tempatLahirRaw, tglLahirRaw] = ttlRaw.includes(',')
        ? ttlRaw.split(',').map(s => s.trim())
        : ['', ttlRaw]

      const jabPart1 = cols.get(9) || ''
      const jabPart2 = row2?.get(9) || ''
      const jabatanGabung = `${jabPart1} ${jabPart2}`.replace(/\s+/g, ' ').trim()

      const key = normalisasiKunciGuru(nama)
      const certInfo = sertifikasiByNama.get(key)
      const gajiNum = Number((cols.get(15) || '').replace(/[^\d.]/g, ''))

      guruMetaByKey[key] = {
        nama,
        nip: cols.get(3) || '-',
        jk: (cols.get(4) || '').toUpperCase() === 'P' ? 'P' : 'L',
        tempatLahir: tempatLahirRaw || '',
        tglLahir: normalizeDateCell(tglLahirRaw || ''),
        agama: cols.get(5) || 'ISLAM',
        kawin: cols.get(6) || '-',
        anakDibawah18: cols.get(7) || '-',
        ijazahTahun: cols.get(8) || '-',
        jabatanDaftar1: jabatanGabung || 'Guru Kelas',
        tmtDiangkat: normalizeDateCell(cols.get(11) || '') || '-',
        tmtSekolahIni: normalizeDateCell(row2?.get(11) || '') || '-',
        mengajarKelas: cols.get(12) || '-',
        tglSkTerakhir: normalizeDateCell(cols.get(13) || '') || '-',
        noSkTerakhir: row2?.get(13) || '-',
        golongan: cols.get(14) || '-',
        gajiPokok: Number.isFinite(gajiNum) ? gajiNum : 0,
        absenSakit: Number(cols.get(16)) || 0,
        absenIzin: Number(cols.get(17)) || 0,
        absenLain: Number(cols.get(18)) || 0,
        keterangan: cols.get(19) || certInfo?.status || '-',
        tersertifikasi: certInfo?.tersertifikasi || (/SUDAH/i.test(row2?.get(19) || '') ? 'Sudah' : 'Belum'),
      }
    }
  }

  const patch: Partial<Daftar1State> = {}
  if (siswaLokal.length > 0) patch.siswaLokal = siswaLokal
  if (Object.keys(bbTbByKey).length > 0) patch.bbTbByKey = bbTbByKey
  if (Object.keys(guruMetaByKey).length > 0) patch.guruMetaByKey = guruMetaByKey
  if (Object.keys(hariEfektifPatch).length > 0) {
    patch.hariEfektif = hariEfektifPatch as Record<BulanDaftar1, number>
  }

  if (!siswaLokal.length && !Object.keys(guruMetaByKey).length) {
    throw new Error('Isi file tidak dikenali. Pilih unduhan Daftar Peserta Didik dari Dapodik atau file Daftar 1 (.xlsx).')
  }
  const siswaSheet = findSheet('SISWA')

  return {
    jenis: 'daftar-1',
    peringatan: [],
    sarpras: siswaSheet ? bacaSarpras(siswaSheet) : undefined,
    patch,
    jumlahSiswa: siswaLokal.length,
    jumlahBbTb: Object.keys(bbTbByKey).length,
    jumlahGuru: Object.keys(guruMetaByKey).length,
  }
}
