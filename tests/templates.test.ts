import { describe, expect, it } from 'vitest'
import { checklists } from '~/data/checklists'
import { cariDokumen, nilaiAwal, paket, templates } from '~/data/templates'
import { buildDocx } from '~/utils/docx'
import { isianOtomatis, orang } from '~/utils/pilihanOrang'
import { profilAwal } from '~/utils/profil'

const semuaId = [...templates.map(t => t.id), ...paket.map(p => p.id)]

describe('pustaka template', () => {
  it('setiap id unik', () => {
    expect(new Set(semuaId).size).toBe(semuaId.length)
  })

  it.each(semuaId)('%s: blok tersusun dari nilai awal tanpa error', (id) => {
    const dok = cariDokumen(id)
    expect(dok).not.toBeNull()
    const blocks = dok!.build(profilAwal, nilaiAwal(dok!.fields, profilAwal))
    expect(blocks.length).toBeGreaterThan(0)
    // Tidak boleh ada teks "undefined"/"NaN" yang bocor ke dokumen.
    const teks = JSON.stringify(blocks)
    expect(teks).not.toMatch(/\bundefined\b|\bNaN\b/)
  })

  it('SK tidak mengutip peraturan yang sudah dicabut dan tidak menyisakan penanda isian', () => {
    const dicabut = /46 Tahun 2023|62 Tahun 2014|63 Tahun 2014|82 Tahun 2015|Nomor 18 Tahun 2016|1 Tahun 2021|36 Tahun 2009|16 Tahun 2022|47 Tahun 2023|52 Tahun 2019|53 Tahun 2019/
    for (const t of templates.filter(x => x.kategori === 'SK')) {
      const blocks = t.build(profilAwal, nilaiAwal(t.fields, profilAwal))
      const teks = JSON.stringify(blocks)
      expect(teks, t.id).not.toMatch(dicabut)
      expect(teks.match(/\{\w+\}/), t.id).toBeNull()
      expect(t.bidang, t.id).toBeTruthy()
      for (const b of blocks) {
        if (b.t !== 'table') continue
        expect(b.widths, t.id).toHaveLength(b.head.length)
        expect(b.rows.every(r => r.length === b.head.length), t.id).toBe(true)
        expect(b.widths!.reduce((a, c) => a + c, 0), t.id).toBe(100)
      }
    }
  })

  it('SK memakai data Profil: NIP guru dan nama murid kelas 6', () => {
    const profil = {
      ...profilAwal,
      gtk: [{ nama: 'Guru Contoh, S.Pd.', nip: '111', nuptk: '', jk: 'P' as const, jabatan: 'Guru Kelas' }],
      dapodik: { gtkDetail: [], pesertaDidik: [{ nama: 'MURID CONTOH', nisn: '222', tingkat: '6', rombel: 'Kelas 6' }, { nama: 'MURID LAIN', nisn: '333', tingkat: '5', rombel: 'Kelas 5' }] },
    } as unknown as typeof profilAwal
    const teks = (id: string, isian = {}) => JSON.stringify(cariDokumen(id)!.build(profil, { ...nilaiAwal(cariDokumen(id)!.fields, profil), ...isian }))
    expect(teks('sk-pembina-uks', { nama: 'Guru Contoh, S.Pd.' })).toContain('Guru Contoh, S.Pd. (NIP 111)')
    expect(teks('sk-kelulusan')).toContain('MURID CONTOH')
    const guru = orang(profil).guru[0]!
    expect(['NIP', 'Jabatan / Unsur', 'Kedudukan dalam Tim'].map(k => isianOtomatis(k, guru))).toEqual(['111', 'Guru Kelas', undefined])
    expect(teks('sk-kelulusan')).not.toContain('MURID LAIN')
  })

  it('template yang dirujuk checklist benar-benar ada', () => {
    const rujukan = [...JSON.stringify(checklists).matchAll(/"template":"([^"]+)"/g)].map(m => m[1])
    expect(rujukan.length).toBeGreaterThan(0)
    expect(rujukan.filter(id => !cariDokumen(id!))).toEqual([])
  })

  it('paket RKAS menyisipkan pemisah halaman antardokumen', () => {
    const v = nilaiAwal(cariDokumen('paket-rkas')!.fields, profilAwal)
    const isi = paket[0]!.isi
    // Pemisah bawaan tiap dokumen (mis. lampiran undangan) + satu pemisah di antara dokumen.
    const bawaan = isi.reduce((n, id) => n + cariDokumen(id)!.build(profilAwal, v).filter(b => b.t === 'break').length, 0)
    const blocks = cariDokumen('paket-rkas')!.build(profilAwal, v)
    expect(blocks.filter(b => b.t === 'break').length).toBe(bawaan + isi.length - 1)
  })
})

describe('generator .docx', () => {
  it.each(semuaId)('%s: menghasilkan file Word (zip) yang valid', async (id) => {
    const dok = cariDokumen(id)!
    const blob = await buildDocx(dok.build(profilAwal, nilaiAwal(dok.fields, profilAwal)), profilAwal)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(bytes.length).toBeGreaterThan(1000)
    // Berkas .docx adalah arsip zip: diawali tanda "PK".
    expect(String.fromCharCode(bytes[0]!, bytes[1]!)).toBe('PK')
  })
})
