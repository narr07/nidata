import type { TextItem } from 'pdfjs-dist/types/src/display/api'

/** Teks PDF per baris (atas ke bawah, kiri ke kanan). Pustakanya baru dimuat saat dipakai. */
export async function barisPdf(isi: ArrayBuffer): Promise<string[]> {
  const [pdfjs, pekerja] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = pekerja.default
  const tugas = pdfjs.getDocument({ data: new Uint8Array(isi), isEvalSupported: false })
  try {
    const doc = await tugas.promise
    const hasil: string[] = []
    for (let n = 1; n <= doc.numPages; n++) {
      const { items } = await (await doc.getPage(n)).getTextContent()
      const baris: { y: number, isi: { x: number, s: string }[] }[] = []
      for (const it of items as TextItem[]) {
        if (!it.str?.trim()) continue
        const y = it.transform[5] as number
        let b = baris.find(x => Math.abs(x.y - y) < 3)
        if (!b) baris.push(b = { y, isi: [] })
        b.isi.push({ x: it.transform[4] as number, s: it.str })
      }
      baris.sort((a, b) => b.y - a.y)
      for (const b of baris) hasil.push(b.isi.sort((p, q) => p.x - q.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim())
    }
    return hasil
  }
  finally { await tugas.destroy() }
}
