import { expect, it } from 'vitest'
import { butirCatatanRilis } from '~/utils/catatanRilis'

it('catatan rilis menjadi butir polos tanpa petunjuk unduh', () => {
  const isi = '- **Menu** lebih `ringkas`.\r\n\r\n- Kedua.\r\n\r\n---\r\n- Unduh installer'
  expect(butirCatatanRilis(isi)).toEqual(['Menu lebih ringkas.', 'Kedua.'])
  expect(butirCatatanRilis('')).toEqual([])
})
