<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { kelompokUntuk, type Peran } from '~/data/checklists'
import { bacaProgresTerhidrasi } from '~/composables/useStore'

const { isDesktop } = useDesktopBackend()
const { initStorage } = useDatabaseSync()
const { profil } = useProfil()
const { periode } = usePeriode()

const { nyalakan } = useBmdJembatan()

onMounted(async () => {
  await initStorage()
  await nyalakan()
})

// Jangan biarkan gagal simpan terjadi diam-diam: tampilkan peringatan yang tidak hilang sendiri.
const toastGalat = useToast()
watch(galatPenyimpanan, (pesan) => {
  if (!pesan) return
  toastGalat.add({
    id: 'galat-penyimpanan',
    title: 'Data tidak tersimpan',
    description: pesan,
    color: 'error',
    icon: 'i-lucide-triangle-alert',
    duration: Number.POSITIVE_INFINITY,
    progress: false,
    'onUpdate:open': (open: boolean) => {
      if (!open) galatPenyimpanan.value = null
    },
  })
})

const open = ref(false)

function hitungPeran(peran: Peran) {
  const items = kelompokUntuk(peran, periode.value.semester).flatMap(k => k.items)
  const st = bacaProgresTerhidrasi(peran, periode.value.ta, periode.value.semester)
  const done = items.filter(i => st.done[i.id]).length
  return { done, total: items.length }
}

const progresPeran = computed(() => ({
  kepsek: hitungPeran('kepsek'),
  operator: hitungPeran('operator'),
  bendahara: hitungPeran('bendahara'),
}))

const { update, versi, cek } = useUpdater()

/** Menu disusun menurut pekerjaan. Angka hanya dipakai untuk progres checklist. */
const menu = computed<NavigationMenuItem[][]>(() => {
  const p = progresPeran.value
  const progres = (x: { done: number, total: number }) => `${x.done}/${x.total}`
  return [
    [
      { label: 'Beranda', to: '/', icon: 'i-lucide-house' },
      { label: 'Profil Sekolah', to: '/profil', icon: 'i-lucide-school' },
    ],
    [
      { label: 'Checklist', type: 'label' },
      { label: 'Kepala Sekolah', to: '/checklist/kepsek', icon: 'i-lucide-user-round-check', badge: progres(p.kepsek) },
      { label: 'Operator', to: '/checklist/operator', icon: 'i-lucide-monitor-cog', badge: progres(p.operator) },
      { label: 'Bendahara', to: '/checklist/bendahara', icon: 'i-lucide-wallet', badge: progres(p.bendahara) },
    ],
    [
      { label: 'Dokumen & data', type: 'label' },
      { label: 'Daftar 1', to: '/daftar-1', icon: 'i-lucide-table-properties' },
      { label: 'Jadwal & SK Mengajar', to: '/skbm', icon: 'i-lucide-calendar-range' },
      { label: 'Template Dokumen', to: '/template', icon: 'i-lucide-file-text' },
      { label: 'Input BMD', to: '/bmd', icon: 'i-lucide-package-plus' },
      { label: 'Isi SIMAK', to: '/simak', icon: 'i-lucide-clipboard-pen' },
    ],
  ]
})

const menuBawah = computed<NavigationMenuItem[]>(() => [
  { label: 'Dasar Aturan', to: '/regulasi', icon: 'i-lucide-scale' },
  ...(isDesktop.value && versi.value
    ? [{
        label: update.value ? `Perbarui ke ${update.value.version}` : `Versi ${versi.value}`,
        icon: update.value ? 'i-lucide-download' : 'i-lucide-refresh-cw',
        tooltip: { text: 'Periksa pembaruan' },
        onSelect: () => cek(),
      }]
    : []),
])

const route = useRoute()
watch(() => route.fullPath, () => {
  open.value = false
})
</script>

<template>
  <UApp :toaster="{ position: 'top-right' }">
    <UDashboardGroup unit="rem" storage="local" storage-key="ceklis-dashboard">
      <UDashboardSidebar
        id="default"
        v-model:open="open"
        collapsible
        resizable
        class="no-print bg-elevated/25"
        :ui="{ footer: 'lg:border-t lg:border-default' }"
      >
        <template #header="{ collapsed }">
          <NuxtLink to="/" class="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md" @click="open = false">
            <AppLogo :mark="collapsed" />
          </NuxtLink>
        </template>

        <template #default="{ collapsed }">
          <UNavigationMenu
            :collapsed="collapsed"
            :items="menu"
            orientation="vertical"
            tooltip
          />

          <UNavigationMenu
            :collapsed="collapsed"
            :items="menuBawah"
            orientation="vertical"
            tooltip
            class="mt-auto"
          />
        </template>

        <template #footer="{ collapsed }">
          <div class="flex w-full items-center justify-between gap-2">
            <NuxtLink
              v-if="!collapsed"
              to="/profil"
              class="min-w-0 flex-1 rounded-md px-1.5 py-1 transition hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              @click="open = false"
            >
              <p class="truncate text-xs font-semibold text-highlighted">{{ profil.sekolah }}</p>
              <p class="truncate font-mono text-[11px] text-muted">NPSN {{ profil.npsn || '-' }}</p>
            </NuxtLink>
            <UColorModeButton :class="collapsed ? 'mx-auto' : 'shrink-0'" />
          </div>
        </template>
      </UDashboardSidebar>

      <NuxtPage />
    </UDashboardGroup>

    <SambutanAwal />
    <DialogPembaruan />
    <SptjmPembaruanModal />
    <AreaCetak />
  </UApp>
</template>
