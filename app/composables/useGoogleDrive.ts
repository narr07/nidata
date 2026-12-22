import type { Block } from '~/utils/blocks'
import type { HasilArsip, StatusGoogle } from '~/composables/useDesktopBackend'

/** Folder arsip `<tahun pelajaran>/<jenis...>`, mis. ["2026-2027", "SK", "Kesiswaan"]. */
export function segmenArsip(ta: string, ...jenis: string[]) {
  return [ta.replace('/', '-'), ...jenis.filter(Boolean)]
}

export interface PengaturanArsip {
  /** Folder root arsip di laptop; kosong = tidak disimpan di laptop. */
  folderLokal: string
  /** Unggah juga ke Google Drive (folder "Arsip Sekolah"), bila akun terhubung. */
  unggahDrive: boolean
}

const KUNCI_ARSIP = 'ceklis:arsip'

function bacaArsip(): PengaturanArsip {
  const awal = { folderLokal: '', unggahDrive: true }
  if (import.meta.server) return awal
  try {
    return { ...awal, ...JSON.parse(localStorage.getItem(KUNCI_ARSIP) || '{}') }
  }
  catch { return awal }
}

/**
 * Google Drive milik sekolah dan arsip dokumen (khusus aplikasi desktop). Dokumen disimpan ke
 * `<folder laptop>/NIDATA/<tahun>/<jenis>/` dan/atau `Arsip Sekolah/NIDATA/<tahun>/<jenis>/` di Drive.
 */
export function useGoogleDrive() {
  const backend = useDesktopBackend()
  const toast = useToast()
  const status = useState<StatusGoogle | null>('google-drive-status', () => null)
  const menyimpan = useState<string | null>('google-drive-menyimpan', () => null)
  const arsip = useState<PengaturanArsip>('arsip-pengaturan', bacaArsip)
  const { siapkan, selesai } = useCetakDokumen()

  /** Drive ikut dipakai: diaktifkan di pengaturan dan akun Google terhubung. */
  const pakaiDrive = computed(() => arsip.value.unggahDrive && !!status.value?.terhubung)
  /** Siap menyimpan arsip: aplikasi desktop dengan folder laptop atau Drive yang aktif. */
  const siap = computed(() => backend.isDesktop.value && (!!arsip.value.folderLokal || pakaiDrive.value))

  function simpanPengaturan(baru: Partial<PengaturanArsip>) {
    arsip.value = { ...arsip.value, ...baru }
    simpanLokal(KUNCI_ARSIP, arsip.value)
  }

  async function muatStatus() {
    if (!backend.isDesktop.value) return
    try {
      status.value = await backend.googleStatus()
    }
    catch (e) {
      toast.add({ title: 'Gagal membaca status Google Drive', description: String(e), color: 'error' })
    }
  }

  function beritahu(h: HasilArsip, segmen: string[]) {
    const jalur = `NIDATA/${segmen.join('/')}/${h.nama}`
    toast.add({
      title: 'Tersimpan di arsip',
      description: [h.lokal && 'laptop', h.tautan && 'Google Drive'].filter(Boolean).join(' dan ') + `: ${jalur}`,
      color: 'success',
      icon: 'i-lucide-archive',
      actions: arsip.value.folderLokal
        ? [{ label: 'Buka folder', onClick: () => { backend.arsipBukaLokal(arsip.value.folderLokal).catch(() => {}) } }]
        : undefined,
    })
    if (h.galatDrive) toast.add({ title: 'Gagal mengunggah ke Google Drive', description: `Berkas tetap tersimpan di laptop. ${h.galatDrive}`, color: 'warning' })
  }

  async function jalankan(kunci: string, kerja: () => Promise<HasilArsip>, segmen: string[]) {
    menyimpan.value = kunci
    try {
      beritahu(await kerja(), segmen)
    }
    catch (e) {
      toast.add({ title: 'Gagal menyimpan ke arsip', description: e instanceof Error ? e.message : String(e), color: 'error' })
      // Sambungan dicabut/kedaluwarsa: segarkan status agar UI menampilkan tombol hubungkan.
      await muatStatus()
    }
    finally {
      menyimpan.value = null
    }
  }

  const tujuan = () => ({ rootLokal: arsip.value.folderLokal || null, unggahDrive: pakaiDrive.value })

  /**
   * Simpan dokumen sebagai PDF ke arsip. Tanpa `blocks`, halaman yang sedang tampil yang dicetak
   * (mis. lembar Daftar 1).
   */
  async function simpanPdf(namaBerkas: string, segmen: string[], blocks?: Block[]) {
    await jalankan(`pdf:${namaBerkas}`, async () => {
      if (blocks) await siapkan(blocks)
      try {
        return await backend.arsipSimpanPdf({ namaBerkas, segmen, ...tujuan() })
      }
      finally {
        if (blocks) selesai()
      }
    }, segmen)
  }

  /** Simpan berkas buatan aplikasi (.docx/.xlsx) ke arsip. */
  async function simpanBerkas(buat: () => Blob | Promise<Blob>, namaBerkas: string, ekstensi: 'docx' | 'xlsx', segmen: string[]) {
    await jalankan(`${ekstensi}:${namaBerkas}`, async () => backend.arsipSimpanBerkas(await buat(), namaBerkas, ekstensi, segmen, tujuan()), segmen)
  }

  return { status, siap, pakaiDrive, arsip, simpanPengaturan, menyimpan, muatStatus, simpanPdf, simpanBerkas }
}
