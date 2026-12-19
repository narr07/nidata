// Pembaca isi sel .xlsx (nilai saja, tanpa format) untuk impor Daftar 1 dan Daftar Peserta Didik.
import { unzipEntries } from './zip'
import { colIndexFromRef, unescXml } from './sheet'

const decoder = new TextDecoder('utf-8')

/** Isi satu sheet: nomor baris -> nomor kolom (mulai 1) -> teks sel. */
export type GridExcel = Map<number, Map<number, string>>

function excelSerialToIso(serial: number): string {
  if (!Number.isFinite(serial) || serial < 10000 || serial > 80000) return String(serial)
  const epochMs = Date.UTC(1899, 11, 30)
  const d = new Date(epochMs + Math.round(serial) * 86_400_000)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseSharedStrings(xml: string): string[] {
  const out: string[] = []
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g
  let m: RegExpExecArray | null
  while ((m = siRe.exec(xml)) !== null) {
    const inner = m[1] || ''
    const tParts: string[] = []
    const tRe = /<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g
    let tm: RegExpExecArray | null
    while ((tm = tRe.exec(inner)) !== null) {
      tParts.push(unescXml(tm[1] || ''))
    }
    out.push(tParts.join(''))
  }
  return out
}

function parseSheetCells(xml: string, sharedStrings: string[]): GridExcel {
  const grid: GridExcel = new Map()
  // Baris kosong ditulis Excel sebagai <row .../> tanpa penutup; jangan sampai menelan baris berikutnya.
  const rowRe = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g
  let rm: RegExpExecArray | null
  while ((rm = rowRe.exec(xml)) !== null) {
    const rowAttrs = rm[1] || ''
    const rNumMatch = rowAttrs.match(/\br="(\d+)"/)
    if (!rNumMatch?.[1]) continue
    const rowNum = Number(rNumMatch[1])
    const rowMap = new Map<number, string>()

    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g
    let cm: RegExpExecArray | null
    while ((cm = cellRe.exec(rm[2] || '')) !== null) {
      const cAttrs = cm[1] || ''
      const cBody = cm[2] || ''
      const refMatch = cAttrs.match(/\br="([A-Z]+\d+)"/i)
      if (!refMatch?.[1]) continue
      const col = colIndexFromRef(refMatch[1])
      if (!col) continue

      const typeMatch = cAttrs.match(/\bt="([^"]+)"/)
      const cellType = typeMatch?.[1] || ''

      let value: string
      if (cellType === 'inlineStr') {
        const tParts: string[] = []
        const tRe = /<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g
        let tm: RegExpExecArray | null
        while ((tm = tRe.exec(cBody)) !== null) {
          tParts.push(unescXml(tm[1] || ''))
        }
        value = tParts.join('')
      }
      else {
        const vMatch = cBody.match(/<v[^>]*>([\s\S]*?)<\/v>/)
        const rawV = vMatch?.[1] ?? ''
        if (cellType === 's') {
          value = sharedStrings[Number(rawV)] ?? ''
        }
        else if (cellType === 'str' || cellType === 'b') {
          value = unescXml(rawV)
        }
        else {
          value = rawV
        }
      }
      rowMap.set(col, value.replace(/\u00a0/g, ' ').trim())
    }
    if (rowMap.size > 0) grid.set(rowNum, rowMap)
  }
  return grid
}

/** Tanggal sel Excel (serial atau teks) menjadi yyyy-mm-dd bila bisa; selain itu teks apa adanya. */
export function normalizeDateCell(raw: string): string {
  const s = (raw || '').trim().replace(/\s*([-/])\s*/g, '$1') // "29 -08- 1989" ditulis tangan di Excel
  if (!s || s === '-') return ''
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    return excelSerialToIso(Number(s))
  }
  return s.split(/\s+/)[0] || s
}

/** Baca semua sheet; kunci = nama sheet huruf besar, berurutan seperti di workbook. */
export async function bacaWorkbook(buffer: ArrayBuffer): Promise<Map<string, GridExcel>> {
  const entries = await unzipEntries(buffer)
  const wbData = entries.get('xl/workbook.xml')
  const relsData = entries.get('xl/_rels/workbook.xml.rels')
  if (!wbData || !relsData) {
    throw new Error('Struktur workbook .xlsx tidak lengkap.')
  }

  const ssData = entries.get('xl/sharedStrings.xml')
  const sharedStrings = ssData ? parseSharedStrings(decoder.decode(ssData)) : []

  const relMap = new Map<string, string>()
  const relRe = /<Relationship\b([^>]*)\/?>/g
  const relXml = decoder.decode(relsData)
  let relM: RegExpExecArray | null
  while ((relM = relRe.exec(relXml)) !== null) {
    const attrs = relM[1] || ''
    const id = attrs.match(/\bId="([^"]+)"/)?.[1]
    const target = attrs.match(/\bTarget="([^"]+)"/)?.[1]
    if (id && target) {
      const normalized = target.startsWith('xl/') ? target : `xl/${target.replace(/^\/+/, '')}`
      relMap.set(id, normalized)
    }
  }

  const sheetsByName = new Map<string, GridExcel>()
  const wbXml = decoder.decode(wbData)
  const sheetRe = /<sheet\b([^>]*)\/?>/g
  let sm: RegExpExecArray | null
  while ((sm = sheetRe.exec(wbXml)) !== null) {
    const attrs = sm[1] || ''
    const name = unescXml(attrs.match(/\bname="([^"]+)"/)?.[1] || '')
    const rId = attrs.match(/\br:id="([^"]+)"/)?.[1] || ''
    const targetPath = relMap.get(rId)
    const bytes = targetPath ? entries.get(targetPath) : undefined
    if (name && bytes) {
      sheetsByName.set(name.toUpperCase(), parseSheetCells(decoder.decode(bytes), sharedStrings))
    }
  }
  return sheetsByName
}
