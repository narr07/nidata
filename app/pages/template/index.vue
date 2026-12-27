<script setup lang="ts">
import { paket, templates } from '~/data/templates'
import { BIDANG_SK } from '~/data/skSekolah'
import { peranInfo, type Peran } from '~/data/checklists'

const peran = ref<'semua' | Peran>('semua')
const kategoriItems = ['Semua', 'RKAS', 'SK', 'Dapodik', 'Keuangan', 'Pengadaan', 'PKKS']
/** Dibuka langsung ke satu kategori, mis. /template?kategori=PKKS. */
const kategori = ref(kategoriItems.find(k => k === useRoute().query.kategori) ?? 'Semua')
const bidang = ref('Semua bidang')
const bidangItems = ['Semua bidang', ...BIDANG_SK]
const cari = ref('')
const peranItems = [{ label: 'Semua peran', value: 'semua' }, ...(Object.keys(peranInfo) as Peran[]).map(k => ({ label: peranInfo[k].nama, value: k }))]
const icon: Record<string, string> = { RKAS: 'i-lucide-clipboard-list', SK: 'i-lucide-stamp', Dapodik: 'i-lucide-database', Keuangan: 'i-lucide-banknote', Pengadaan: 'i-lucide-shopping-cart', PKKS: 'i-lucide-folder-check' }

const hasil = computed(() => templates.filter(t =>
  (peran.value === 'semua' || t.peran.includes(peran.value))
  && (kategori.value === 'Semua' || t.kategori === kategori.value || (kategori.value === 'PKKS' && t.pkks))
  && (kategori.value !== 'SK' || bidang.value === 'Semua bidang' || t.bidang === bidang.value)
  && (`${t.judul} ${t.deskripsi} ${t.bidang ?? ''} ${t.pkks ? `PKKS ${t.pkks}` : ''}`.toLowerCase().includes(cari.value.toLowerCase())),
).sort((a, b) => kategori.value === 'PKKS' ? parseFloat(a.pkks!) - parseFloat(b.pkks!) : 0))

function resetFilter() {
  cari.value = ''
  peran.value = 'semua'
  kategori.value = 'Semua'
  bidang.value = 'Semua bidang'
}
</script>

<template>
  <UDashboardPanel id="templates">
    <template #header>
      <UDashboardNavbar title="Template Dokumen">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>

        <template #trailing>
          <UBadge color="neutral" variant="subtle">
            {{ hasil.length }} template
          </UBadge>
        </template>

        <template #right>
          <UButton to="/profil" color="neutral" variant="outline" size="sm" icon="i-lucide-school" label="Profil & kop surat" />
        </template>
      </UDashboardNavbar>

      <UDashboardToolbar class="overflow-x-auto">
        <template #left>
          <div class="flex flex-wrap items-center gap-2">
            <UInput v-model="cari" icon="i-lucide-search" placeholder="Cari template..." size="sm" class="w-56" />
            <USelect v-model="peran" :items="peranItems" size="sm" class="w-44" />
            <USelect v-if="kategori === 'SK'" v-model="bidang" :items="bidangItems" size="sm" class="w-44" aria-label="Bidang SK" />
          </div>
        </template>
        <template #right>
          <UTabs v-model="kategori" :items="kategoriItems.map(k => ({ label: k, value: k }))" :content="false" size="xs" class="w-max" :ui="{ list: 'w-max', trigger: 'shrink-0' }" />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <div class="space-y-6">
        <p class="text-sm text-muted">
          Kop surat dan pejabat terisi otomatis dari <NuxtLink to="/profil" class="text-primary underline">profil sekolah</NuxtLink>. Pratinjau naskah dinas di layar, lalu unduh sebagai Word (.docx).
        </p>

        <UCard v-for="k in kategori === 'Semua' || kategori === 'RKAS' ? paket : []" :key="k.id" class="ring-primary/40">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-start gap-3">
              <UIcon name="i-lucide-package" class="mt-1 size-7 text-primary" />
              <div>
                <p class="font-semibold text-highlighted">{{ k.judul }}</p>
                <p class="text-sm text-muted">{{ k.deskripsi }}</p>
              </div>
            </div>
            <UButton :to="`/template/${k.id}`" icon="i-lucide-arrow-right" trailing label="Buka paket" />
          </div>
        </UCard>

        <div v-if="hasil.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NuxtLink
            v-for="t in hasil"
            :key="t.id"
            :to="`/template/${t.id}`"
            class="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <UCard class="h-full transition hover:ring-primary">
              <div class="space-y-2">
                <div class="flex items-center gap-2">
                  <UIcon :name="icon[t.kategori]" class="size-5 text-primary" />
                  <UBadge v-if="t.kategori !== 'PKKS'" color="neutral" variant="subtle" size="sm">{{ t.kategori }}</UBadge>
                  <UBadge v-if="t.bidang" color="neutral" variant="outline" size="sm">{{ t.bidang }}</UBadge>
                  <UBadge v-if="t.pkks" color="primary" variant="subtle" size="sm">PKKS {{ t.pkks }}</UBadge>
                </div>
                <p class="font-semibold text-highlighted">{{ t.judul }}</p>
                <p class="text-sm text-muted">{{ t.deskripsi }}</p>
                <div class="flex flex-wrap gap-1">
                  <UBadge v-for="p in t.peran" :key="p" variant="outline" size="sm">{{ peranInfo[p].nama }}</UBadge>
                </div>
              </div>
            </UCard>
          </NuxtLink>
        </div>

        <UEmpty
          v-else
          icon="i-lucide-file-search"
          title="Tidak ada template yang cocok"
          description="Coba ubah kata kunci pencarian, peran, atau kategori yang dipilih."
          :actions="[{ label: 'Reset Filter', color: 'primary', variant: 'outline', onClick: resetFilter }]"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
