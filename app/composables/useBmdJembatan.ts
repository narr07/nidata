import { listen } from '@tauri-apps/api/event'
import { catatHasilBmd, dataEkstensi } from '~/utils/bmd'
import { dataSimak } from '~/utils/simak'

// Dibagi antara app.vue (menyalakan) dan halaman Input BMD serta Isi SIMAK (menampilkan).
const versiEkstensi = ref('')
const versiSimak = ref('')
const galat = ref('')
let menyala = false

/**
 * Jembatan ke ekstensi browser (desktop saja) lewat alamat lokal 127.0.0.1. bmdinput mengambil barang
 * yang siap diinput lalu mengirim balik statusnya; simakinput mengambil isian formulir SIMAK.
 */
export function useBmdJembatan() {
  const { isDesktop, bmdSajikan } = useDesktopBackend()
  const { bmd } = useBmd()
  const { profil } = useProfil()
  const { daftar1 } = useDaftar1()
  const { simak } = useSimak()

  async function nyalakan() {
    if (!isDesktop.value || menyala) return
    menyala = true
    await listen<{ versi?: unknown }>('bmd-terhubung', (e) => { versiEkstensi.value = String(e.payload?.versi ?? '') })
    await listen<{ versi?: unknown }>('simak-terhubung', (e) => { versiSimak.value = String(e.payload?.versi ?? '') })
    await listen('bmd-hasil', (e) => { catatHasilBmd(bmd.value, e.payload) })
    watch([bmd, profil, daftar1, simak], async () => {
      try {
        await bmdSajikan(dataEkstensi(bmd.value), dataSimak(profil.value, daftar1.value, simak.value))
        galat.value = ''
      }
      catch (err) { galat.value = String(err) }
    }, { deep: true, immediate: true })
  }

  return { versiEkstensi, versiSimak, galat, nyalakan }
}
