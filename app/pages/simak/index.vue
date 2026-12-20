<script setup lang="ts">
import { MENU_SIMAK, belumTerisi, halamanSimak, isianAkhir, kolomMenu, ringkas } from '~/utils/simak'

const { profil } = useProfil()
const { daftar1 } = useDaftar1()
const { isDesktop } = useDesktopBackend()
const { versiSimak, galat } = useBmdJembatan()

const { simak } = useSimak()

const dariDapodik = computed(() => profil.value.dapodik?.sumber === 'web-service')
const halaman = computed(() => halamanSimak(profil.value, daftar1.value, simak.value))
/** Urutan dan nama menunya sama dengan menu di SIMAK. */
const daftar = computed(() => MENU_SIMAK.map((m) => {
  const h = halaman.value![m.id]
  const kolom = kolomMenu(m)
  const isian = h.entri[0] ? isianAkhir(h.entri[0], simak.value) : {}
  return {
    ...h,
    id: m.id,
    label: m.label,
    belum: m.banyak
      ? h.entri.flatMap((e) => { const b = belumTerisi(m, e, simak.value); return b.length ? [`${e.nama} (${ringkas(b, 2)})`] : [] })
      : belumTerisi(m, h.entri[0]!, simak.value),
    isi: m.banyak ? `${h.entri.length} entri` : `${kolom.filter(k => isian[k.n]).length} dari ${kolom.length} kolom terisi`,
  }
}))
</script>

<template>
  <UDashboardPanel id="simak">
    <template #header>
      <UDashboardNavbar title="Isi SIMAK">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="space-y-4 pb-8">
        <p class="text-sm text-muted">
          Periksa dan lengkapi isi setiap menu SIMAK SD (simak.bidangsdmjl.id) di sini, lalu isikan ke formulirnya lewat ekstensi browser simakinput.
        </p>

        <UAlert v-if="!isDesktop" color="warning" variant="subtle" icon="i-lucide-monitor" title="Perlu aplikasi Windows" description="Ekstensi mengambil data dari aplikasi NIDATA versi Windows. Versi web tidak bisa dihubungi ekstensi." />
        <UAlert v-if="galat" color="error" variant="subtle" icon="i-lucide-unplug" title="Ekstensi belum bisa tersambung" :description="galat" />

        <EkstensiPasang
          nama="simakinput"
          judul="Isi lewat ekstensi"
          :status="!isDesktop ? undefined : versiSimak ? `Ekstensi versi ${versiSimak} sudah tersambung.` : 'Ekstensi belum mengambil data sejak NIDATA dibuka.'"
        >
          <li>Periksa menunya di bawah ini. Biarkan NIDATA tetap terbuka.</li>
          <li>Login ke SIMAK, buka formulir yang sama, klik ikon simakinput, lalu Isi formulir.</li>
          <li>Tekan Simpan di SIMAK. Ekstensi tidak pernah menyimpan sendiri.</li>
        </EkstensiPasang>

        <UAlert
          v-if="halaman"
          :color="dariDapodik ? 'neutral' : 'warning'"
          variant="subtle"
          icon="i-lucide-database"
          :ui="{ title: 'text-highlighted' }"
          :title="dariDapodik ? `Data Dapodik ditarik ${profil.dapodik?.tanggalSptjm}` : 'Data belum ditarik dari Web Service Dapodik'"
          :actions="[{ label: dariDapodik ? 'Perbarui dari Dapodik' : 'Tarik dari Dapodik', to: '/profil', color: 'neutral', variant: 'outline' }]"
        >
          <template #description>
            <span class="text-default">Siswa, guru, dan identitas sekolah di bawah ini mengikuti Dapodik. Yang tidak ada di Dapodik ditandai belum terisi.</span>
          </template>
        </UAlert>

        <UEmpty
          v-if="!halaman"
          icon="i-lucide-school"
          title="Data sekolah belum ada"
          description="Isi Profil Sekolah atau impor data Dapodik dulu."
          :actions="[{ label: 'Buka Profil Sekolah', to: '/profil' }]"
        />

        <UCard v-else :ui="{ body: 'p-0 sm:p-0 divide-y divide-default' }">
          <template #header>
            <p class="font-semibold">Menu SIMAK</p>
          </template>
          <ULink
            v-for="m in daftar"
            :key="m.id"
            :to="`/simak/${m.id}`"
            class="flex items-center gap-3 px-4 py-3 text-sm hover:bg-elevated/50 sm:px-6"
          >
            <span class="min-w-0 flex-1">
              <span class="block font-medium text-highlighted">{{ m.label }}</span>
              <span class="block text-muted">{{ m.isi }}</span>
              <span v-if="m.belum.length" class="mt-0.5 flex items-start gap-1.5 text-default">
                <UIcon name="i-lucide-triangle-alert" class="mt-0.5 size-4 shrink-0 text-warning" />
                <span>Belum terisi: {{ ringkas(m.belum) }}</span>
              </span>
            </span>
            <UIcon name="i-lucide-chevron-right" class="size-5 shrink-0 text-dimmed" />
          </ULink>
        </UCard>
      </div>
    </template>
  </UDashboardPanel>
</template>
