import { describe, expect, it } from 'vitest'
import { cloneDaftar1DefaultState, gabungGuruDaftar1, gabungSiswaDaftar1 } from '~/utils/daftar1'
import { petakanDapodik, terapkanTambahanDapodik, type DataWebService } from '~/utils/dapodikWs'
import type { Profil } from '~/utils/profil'
import { profilAwal } from '~/utils/profil'

const ws: DataWebService = {
  sekolah: [{ npsn: '10000001', nama: 'SD NEGERI UJI', bentuk_pendidikan_id_str: 'SD', status_sekolah_str: 'Negeri', alamat_jalan: 'Jl. Uji', desa_kelurahan: 'Uji', kecamatan: 'Kec. Uji', kabupaten_kota: 'Kab. Uji', provinsi: 'Prov. Uji', website: 'http://uji.sch.id/' }],
  gtk: [
    { ptk_id: 'a', nama: 'Kepala Uji', jenis_kelamin: 'P', nip: '11', jenis_ptk_id_str: 'Kepala Sekolah', jabatan_ptk_id_str: 'Kepala Sekolah', tanggal_lahir: '1980-01-02', ptk_induk: '1' },
    {
      ptk_id: 'b', nama: 'Guru Uji', jenis_kelamin: 'L', nip: null, jenis_ptk_id_str: 'Guru', jabatan_ptk_id_str: 'Guru Kelas', tempat_lahir: 'Uji', agama_id_str: 'Islam', tanggal_lahir: '1990-01-02', ptk_induk: '1',
      pendidikan_terakhir: 'S1', pangkat_golongan_terakhir: 'IX',
      rwy_pend_formal: [{ jenjang_pendidikan_id_str: 'S1', tahun_lulus: '2012' }, { jenjang_pendidikan_id_str: 'SMA / sederajat', tahun_lulus: '2008' }],
      rwy_kepangkatan: [{ tmt_pangkat: '2024-01-01', tanggal_sk: '2023-12-01', nomor_sk: 'SK/2' }, { tmt_pangkat: '2020-01-01', tanggal_sk: '2019-12-01', nomor_sk: 'SK/1' }],
    },
  ],
  rombel: [
    { nama: 'Pramuka', jenis_rombel: '51', tingkat_pendidikan_id: '0', ptk_id: 'b' },
    { nama: 'Kelas 4', jenis_rombel: '1', tingkat_pendidikan_id: '4', ptk_id: 'b', id_ruang_str: 'Ruang Kelas 4     ' },
  ],
  siswa: [
    { nama: 'MURID SATU', nisn: '0000000001', jenis_kelamin: 'L', tanggal_lahir: '2016-01-01', tingkat_pendidikan_id: '4', nama_rombel: 'Kelas 4', agama_id_str: 'Islam', berat_badan: '30', tinggi_badan: '130' },
    { nama: 'MURID DUA', nisn: '0000000002', jenis_kelamin: 'P', tanggal_lahir: '2016-02-01', tingkat_pendidikan_id: '4', nama_rombel: 'Kelas 4', agama_id_str: 'Kristen', berat_badan: '6', tinggi_badan: '121' },
  ],
}

describe('Web Service Dapodik', () => {
  it('dipetakan ke bentuk SPTJM: ekskul bukan rombel, wali kelas dan kepala sekolah dikenali', () => {
    const { profilPatch, dapodik } = petakanDapodik(ws, profilAwal, new Date(2026, 11, 9))
    expect(profilPatch).toMatchObject({ npsn: '10000001', sekolah: 'SEKOLAH DASAR NEGERI UJI', pemda: 'PEMERINTAH KABUPATEN UJI', kecamatan: 'Uji', website: 'uji.sch.id', kepsek: 'Kepala Uji', nipKepsek: '11' })
    expect(dapodik.rombel).toEqual([expect.objectContaining({ nama: 'Kelas 4', prasarana: 'Ruang Kelas 4', wali: 'Guru Uji', jumlahL: 1, jumlahP: 1, jumlahTotal: 2 })])
    expect(dapodik.gtkDetail[1]).toMatchObject({ nip: '-', waliKelas: 'Kelas 4', jenis: 'Guru Kelas' })
    expect(dapodik.tanggalSptjm).toBe('09-12-2026')
  })

  it('sekolah yang sama: kop surat, sarpras, dan rekening tidak hilang', () => {
    const profil = { ...structuredClone(profilAwal), npsn: '10000001', sekolah: 'SDN UJI SUNTINGAN', kepsek: 'Lama', dapodik: { rekeningBos: 'REK', sarpras: [{ no: 1 }] } } as unknown as Profil
    const hasil = petakanDapodik(ws, profil)
    expect(hasil.profilPatch.sekolah).toBeUndefined()
    expect(hasil.profilPatch.kepsek).toBe('Kepala Uji')
    expect(hasil.dapodik).toMatchObject({ rekeningBos: 'REK', sarpras: [{ no: 1 }] })
  })

  it('agama, BB/TB, dan biodata guru hanya mengisi yang kosong; BB/TB janggal dilewati', () => {
    const { profilPatch, dapodik, tambahan } = petakanDapodik(ws, profilAwal)
    const profil = { ...structuredClone(profilAwal), ...profilPatch, dapodik }
    const state = cloneDaftar1DefaultState()
    state.agamaByKey['NISN:0000000001'] = 'hindu'
    expect(terapkanTambahanDapodik(profil, state, tambahan)).toEqual({ bbTbDilewati: 1 })
    const siswa = gabungSiswaDaftar1(profil, state).rows
    expect(siswa.find(s => s.nama === 'MURID SATU')).toMatchObject({ agama: 'hindu', bb: 30, tb: 130 })
    expect(siswa.find(s => s.nama === 'MURID DUA')).toMatchObject({ agama: 'protestan', bb: null })
    expect(gabungGuruDaftar1(profil, state).rows.find(g => /guru uji/i.test(g.nama))).toMatchObject({ tempatLahir: 'Uji', ijazahTahun: 'S1 / 2012', golongan: 'IX', noSkTerakhir: 'SK/2' })
  })

  it('kebutuhan khusus dihitung bila kolomnya ada, dan penjaga dikenali', () => {
    expect(petakanDapodik(ws, profilAwal).dapodik.inklusif).toBeUndefined()
    const isi = { ...ws, siswa: ws.siswa.map((p, i) => ({ ...p, kebutuhan_khusus: i ? 'Q - Autis' : 'Tidak ada' })), gtk: [...ws.gtk, { ptk_id: 'c', nama: 'Penjaga Uji', jenis_kelamin: 'L', jabatan_ptk_id_str: 'Penjaga Sekolah', tanggal_surat_tugas: '2020-07-01' }] }
    const { profilPatch, dapodik, tambahan } = petakanDapodik(isi, profilAwal)
    expect(dapodik.inklusif).toMatchObject({ Autis: { l: 0, p: 1 }, Tunanetra: { l: 0, p: 0 } })
    const profil = { ...structuredClone(profilAwal), ...profilPatch, dapodik }
    const state = cloneDaftar1DefaultState()
    terapkanTambahanDapodik(profil, state, tambahan)
    expect(gabungGuruDaftar1(profil, state).rows.find(g => /penjaga uji/i.test(g.nama))).toMatchObject({ jabatanDaftar1: 'Penjaga Sekolah', tmtSekolahIni: expect.stringContaining('2020') })
  })

  it('balasan tanpa siswa ditolak supaya data lama tidak terhapus', () => {
    expect(() => petakanDapodik({ ...ws, siswa: [] }, profilAwal)).toThrow('siswa')
    expect(() => petakanDapodik({ ...ws, sekolah: [] }, profilAwal)).toThrow('sekolah')
  })
})
