/** Butir perubahan dari catatan rilis (markdown), tanpa petunjuk unduh setelah garis "---". */
export function butirCatatanRilis(isi: string): string[] {
  return isi.split(/\r?\n---/)[0]!
    .split(/\r?\n/)
    .filter(b => /^\s*[-*] /.test(b))
    .map(b => b.replace(/^\s*[-*] /, '').replace(/\*\*|`/g, '').trim())
}
