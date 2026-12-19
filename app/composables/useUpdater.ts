import type { Update } from '@tauri-apps/plugin-updater'
import { getVersion } from '@tauri-apps/api/app'
import { check } from '@tauri-apps/plugin-updater'

// Dibagi antara menu samping dan dialog pembaruan.
const update = shallowRef<Update | null>(null)
const versi = ref('')
const buka = ref(false)
const tahap = ref<'diam' | 'memeriksa' | 'mengunduh' | 'memasang'>('diam')
const progres = ref(0)
const galat = ref('')

function pesanGalat(err: unknown): string {
  const teks = err instanceof Error ? err.message : String(err)
  if (/signature/i.test(teks)) return 'Tanda tangan file pembaruan tidak cocok, jadi pembaruan dibatalkan. Unduh installer dari nidata.permadi.dev.'
  if (/network|connect|dns|timed? ?out|request|fetch|release json/i.test(teks)) return 'Server pembaruan tidak bisa dihubungi. Periksa internet, lalu coba lagi.'
  return teks
}

/**
 * Pembaruan aplikasi desktop dari GitHub Releases. File pembaruan diverifikasi plugin updater
 * dengan kunci publik di tauri.conf.json. Tidak ada yang diunduh sebelum pengguna menyetujui.
 */
export function useUpdater() {
  const { isDesktop, saveDatabase, createBackup } = useDesktopBackend()
  const sibuk = computed(() => tahap.value === 'mengunduh' || tahap.value === 'memasang')

  /** `diam`: saat aplikasi dibuka, dialog hanya muncul bila ada versi baru. */
  async function cek(diam = false) {
    if (!isDesktop.value || tahap.value !== 'diam') return
    if (!diam) buka.value = true
    tahap.value = 'memeriksa'
    galat.value = ''
    try {
      update.value = await check({ timeout: 15_000 })
      if (update.value) buka.value = true
    }
    catch (err) {
      if (!diam) galat.value = pesanGalat(err)
    }
    finally { tahap.value = 'diam' }
  }

  async function pasang() {
    const u = update.value
    if (!u || sibuk.value) return
    galat.value = ''
    progres.value = 0
    tahap.value = 'mengunduh'
    let total = 0
    let selesai = 0
    try {
      await u.download((ev) => {
        if (ev.event === 'Started') total = ev.data.contentLength ?? 0
        if (ev.event === 'Progress') selesai += ev.data.chunkLength
        progres.value = total ? Math.min(100, Math.round(selesai / total * 100)) : 0
      })
      tahap.value = 'memasang'
      // Installer Windows langsung menutup aplikasi, jadi data disimpan dan dicadangkan dulu.
      await saveDatabase(kumpulkanDatabaseSnapshot() as unknown as Record<string, unknown>)
      await createBackup()
      await u.install()
    }
    catch (err) {
      galat.value = pesanGalat(err)
      tahap.value = 'diam'
    }
  }

  async function siapkan() {
    if (!isDesktop.value) return
    versi.value = await getVersion()
    // Mode pengembangan tidak punya installer untuk diganti.
    if (!import.meta.dev) await cek(true)
  }

  return { update, versi, buka, tahap, sibuk, progres, galat, cek, pasang, siapkan }
}
