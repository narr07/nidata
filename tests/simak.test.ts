import { describe, expect, it } from 'vitest'
import { cloneDaftar1DefaultState } from '~/utils/daftar1'
import type { Daftar1SiswaBase } from '~/utils/daftar1'
import { profilAwal } from '~/utils/profil'
import { MENU_SIMAK, aturSimak, belumTerisi, butirPkks, dataSimak, halamanSimak, isianAkhir, jumlahBaris, kolomMenu, mergeSimak, statusSimak } from '~/utils/simak'
import type { BlokSimak, IdSimak } from '~/utils/simak'

const siswa = (nama: string, jk: 'L' | 'P', tglLahir: string, tingkat: '1' | '6', agama?: 'islam' | 'hindu'): Daftar1SiswaBase =>
  ({ nama, jk, tglLahir, tingkat, rombel: `Kelas ${tingkat}`, agama })

function contoh() {
  const state = cloneDaftar1DefaultState()
  Object.assign(state, {
    bulan: 'Desember', tahun: 2026, tahunPelajaran: '2026/2027', sumberSiswa: 'excel', customSiswa: [],
    siswaLokal: [siswa('A', 'L', '2019-06-01', '1', 'islam'), siswa('B', 'P', '2019-06-01', '1', 'hindu'), siswa('C', 'L', '2012-01-05', '6'), siswa('D', 'L', '2013-01-05', '6', 'islam')],
    guruMetaByKey: {
      budi: { nama: 'Budi, S.Pd.', nip: '1990 0101 2020 01 1 001', jk: 'L', tglLahir: '1990-01-01', agama: 'ISLAM', kawin: 'K', ijazahTahun: 'S1 PGSD / 2012', jabatanDaftar1: 'Guru Kelas', mengajarKelas: 'VI', keterangan: 'PPPK PW' },
      cici: { nama: 'Cici', jk: 'P', jabatanDaftar1: 'Guru PAI', mengajarKelas: 'I-VI', keterangan: 'PNS' },
      dedi: { nama: 'Dedi', jk: 'L', jabatanDaftar1: 'Penjaga Sekolah', keterangan: 'Honor' },
    },
    guruExcel: ['budi', 'cici', 'dedi'],
  })
  state.mutasiPerKelas['1'].masukL = 1
  return { profil: { ...profilAwal, npsn: '00000000', gtk: [] }, state }
}

/** Isian yang diterima ekstensi untuk satu menu. */
const ambil = (id: IdSimak, simak = mergeSimak()) => { const { profil, state } = contoh(); return dataSimak(profil, state, simak)!.halaman[id]! }

describe('isian SIMAK', () => {
  it('laporan bulanan mengikuti rekap Daftar 1', () => {
    const { entri, catatan } = ambil('siswa')
    const { isian } = entri[0]!
    expect(isian).toMatchObject({
      'month': '12', 'year': '2026', 'class_teacher_count': '1', 'pai_teacher_count': '1', 'guard_count': '1', 'education_staff': '0', 'honor_teacher_count': '0',
      'details[1][male_previous]': '0', 'details[1][male_in]': '1', 'details[1][female_previous]': '1', 'details[6][male_previous]': '2',
      'age_details[2][age_label]': '7 Tahun', 'age_details[2][class_1_male]': '1',
      'age_details[8][age_label]': '13 Tahun ≥', 'age_details[8][class_6_male]': '2', // umur 13 dan 14 disatukan
      'religion_details[3][religion_name]': 'Hindu', 'religion_details[3][female]': '1',
    })
    expect(isian).not.toHaveProperty('infrastructures[0][good]') // belum diisi = tidak dikirim sebagai nol
    expect(catatan.join(' ')).toContain('1 siswa belum diketahui agamanya')
  })

  it('biodata guru memakai format pilihan SIMAK', () => {
    const budi = ambil('guru').entri[0]!.isian
    expect(budi).toMatchObject({ nip: '199001012020011001', birth_date: '1990-01-01', religion: 'Islam', marital_status: 'K', last_education: 'S1 PGSD', graduation_year: '2012', teaching_class: '6', status: 'PPPK_PARUH_WAKTU' })
    expect(budi).not.toHaveProperty('nuptk')
    expect(['PNS', 'PPPK', 'PPPK Paruh Waktu', 'Guru Honor Sekolah', 'Non ASN', '-'].map(statusSimak)).toEqual(['PNS', 'PPPK', 'PPPK_PARUH_WAKTU', 'HONOR', 'HONOR', ''])
  })

  it('EDS menghitung siswa dan PTK, dan profil contoh tidak dikirim', () => {
    expect(ambil('eds').entri[0]!.isian).toMatchObject({ 'profile[siswa][VI][l]': '2', 'profile[ptk][Guru Kelas][pppk]': '1', 'profile[ptk][Guru PAI][pns]': '1' })
    expect(dataSimak(profilAwal, contoh().state, mergeSimak())).toBeNull()
  })

  it('setiap nilai otomatis punya kolom di formulir SIMAK', () => {
    const { profil, state } = contoh()
    Object.assign(state.sarpras, { tanahLuasM2: 100, tanahHarga: 1 })
    state.sarpras.mebeler[0]!.baik = 5
    const h = halamanSimak(profil, state, mergeSimak())!
    for (const m of MENU_SIMAK) {
      const ada = new Set([...kolomMenu(m).map(k => k.n), ...(m.id === 'pkks' ? ['tahun'] : [])])
      expect(h[m.id].entri.flatMap(e => Object.keys(e.otomatis)).filter(n => !ada.has(n)), m.id).toEqual([])
    }
    expect(h.siswa.entri[0]!.otomatis['infrastructures[0][good]']).toBe('5')
  })

  it('ketikan pengguna menang, dan kembali otomatis bila nilainya sama lagi', () => {
    const { profil, state } = contoh()
    const simak = mergeSimak()
    const e = halamanSimak(profil, state, simak)!.siswa.entri[0]!
    const kolom = kolomMenu(MENU_SIMAK.find(m => m.id === 'siswa')!).find(k => k.n === 'class_teacher_count')!
    aturSimak(simak, e, kolom, '6 orang')
    expect(isianAkhir(e, simak).class_teacher_count).toBe('6')
    aturSimak(simak, e, kolom, '')
    expect(isianAkhir(e, simak)).not.toHaveProperty('class_teacher_count')
    aturSimak(simak, e, kolom, e.otomatis.class_teacher_count)
    expect(simak.isian[e.kunci]).toEqual({})
  })

  it('kolom jumlah mengikuti arti tabelnya', () => {
    const blok = (id: IdSimak, awal: string): BlokSimak => MENU_SIMAK.find(m => m.id === id)!.sek.flatMap(s => s.blok).find(b => b.baris?.[0]!.k[0]!.n.startsWith(awal))!
    const j = (id: IdSimak, awal: string, v: number[]) => Object.fromEntries(jumlahBaris(blok(id, awal), v))
    expect(j('siswa', 'details', [10, 8, 1, 0, 2, 1])).toEqual({ 'Akhir L': '9', 'Akhir P': '7', 'Jumlah': '16' })
    expect(j('siswa', 'age_details', [1, 2, 3, 4, 0, 0, 0, 0, 0, 0, 0, 0])).toEqual({ 'Jumlah L': '4', 'Jumlah P': '6', 'Jumlah': '10' })
    expect(j('siswa', 'religion', [5, 6])).toEqual({ Jumlah: '11' })
    expect(j('siswa', 'infra', [5, 1, 1])).toEqual({ Jumlah: '7' })
    expect(j('eds', 'profile[siswa]', [1, 13, 9])).toEqual({ Jumlah: '22' }) // rombel tidak ikut dijumlah
    expect(j('angket', 'groups', [0, 0, 1, 3])).toEqual({ 'Σ': '4', 'Rata-rata': '3.75' })
    expect(jumlahBaris(blok('eds', 'answers'), [0, 0, 0])).toEqual([])
  })

  it('folder PKKS satu per butir, pendek, dan urut', () => {
    const b = butirPkks()
    expect(b).toHaveLength(14)
    expect(new Set(b.map(x => x.nama)).size).toBe(14)
    expect(b.every(x => x.nama.length <= 80)).toBe(true)
    expect(b[0]).toMatchObject({ kolom: 'bukti[1]', nama: expect.stringMatching(/^Butir 01\. Pendidik/) })
    expect(b[7]!.nama).toMatch(/^Butir 08 dan 9\./)
  })

  it('yang kosong disebutkan, yang nol dianggap terisi', () => {
    const { profil, state } = contoh()
    const simak = mergeSimak()
    const menu = (id: IdSimak) => MENU_SIMAK.find(m => m.id === id)!
    const belum = (id: IdSimak) => belumTerisi(menu(id), halamanSimak(profil, state, simak)![id].entri[0]!, simak)
    expect(belum('siswa')).toEqual(expect.arrayContaining(['Luas Tanah', 'Perkakas / Mebeler (27 kolom)']))
    expect(belum('siswa').join()).not.toMatch(/Umur|Agama|Catatan|per Kelas/)
    expect(belum('inklusif')).toEqual(['Data Siswa Inklusif (20 kolom)'])
    expect(belum('pkks')).toEqual(expect.arrayContaining(['Butir 1', 'Butir 8 dan 9', 'Butir 14', 'Bagian D']))
    const jenis = Object.values(menu('inklusif').tetap)
    Object.assign(profil, { dapodik: { pesertaDidik: [], gtkDetail: [], inklusif: Object.fromEntries(jenis.map(j => [j, { l: 0, p: j === 'Autis' ? 1 : 0 }])) } })
    expect(belum('inklusif')).toEqual([])
    expect(dataSimak(profil, state, simak)!.halaman.inklusif!.entri[0]!.isian['items[5][female]']).toBe('1')
  })
})
