<script setup lang="ts">
import { cariDokumen, nilaiAwal, type Values } from '~/data/templates'
import { pilihanOrang, isianOtomatis, type OrangPilihan } from '~/utils/pilihanOrang'
import { buildDocx } from '~/utils/docx'

const route = useRoute()
const id = route.params.id as string
const found = cariDokumen(id)
if (!found) throw createError({ statusCode: 404, statusMessage: 'Template tidak ditemukan' })
const dok = found

const { profil } = useProfil()
const { daftar1 } = useDaftar1()
/** Profil ditambah daftar guru dan murid dari sumber data Daftar 1. */
const profilDok = computed(() => ({ ...profil.value, pilihan: pilihanOrang(profil.value, daftar1.value) }))
const storeKey = `ceklis:isian:${id}`
const awal = () => nilaiAwal(dok.fields, profilDok.value)
const nilai = ref<Values>(awal())
let siapSimpan = false

onMounted(() => {
  try {
    const raw = localStorage.getItem(storeKey)
    if (raw) nilai.value = { ...nilai.value, ...JSON.parse(raw) }
  }
  catch { /* abaikan */ }
  nextTick(() => {
    siapSimpan = true
  })
})

watch(nilai, (v) => {
  if (!siapSimpan || !import.meta.client) return
  simpanLokal(storeKey, v)
  tandaiPerubahanDb()
}, { deep: true })

/** Pejabat yang dipakai dokumen ini tetapi belum diisi di Profil. */
const pejabatKosong = computed(() => {
  const isi = JSON.stringify(dok.build({ ...profilDok.value, bendahara: '\u0001b', komite: '\u0001k' }, nilai.value))
  return [
    !profil.value.bendahara && isi.includes('\\u0001b') && 'bendahara',
    !profil.value.komite && isi.includes('\\u0001k') && 'ketua komite',
  ].filter(Boolean).join(' dan ')
})

const blocks = computed(() => dok.build(profilDok.value, nilai.value))
const poster = computed(() => blocks.value[0]?.t === 'poster')

/** Isian lain (NIP, jabatan) mengikuti guru yang dipilih. */
function lengkapiIsian(o: OrangPilihan) {
  for (const f of dok.fields) {
    const v = f.orang ? undefined : isianOtomatis(f.key, o)
    if (v) nilai.value[f.key] = v
  }
}
const toast = useToast()
const loading = ref(false)
const editKop = ref(false)
const mobileView = ref<'form' | 'preview'>('form')
const resetModalOpen = ref(false)

const mobileTabs = [
  { label: 'Isian Dokumen', value: 'form', icon: 'i-lucide-file-pen' },
  { label: 'Pratinjau Kertas', value: 'preview', icon: 'i-lucide-eye' },
]

async function unduh() {
  loading.value = true
  try {
    const blob = await buildDocx(blocks.value, profil.value)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${dok.judul.replace(/[^\w\s-]/g, '').replace(/\s+/g, '_')}.docx`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    toast.add({ title: 'Dokumen diunduh', description: 'Buka di Word/LibreOffice untuk disunting.', color: 'success', icon: 'i-lucide-check' })
  }
  catch (e) {
    toast.add({ title: 'Gagal membuat dokumen', description: String(e), color: 'error' })
  }
  finally { loading.value = false }
}

const { isDesktop, simpanPdf } = useCetakDokumen()
const membuatPdf = ref(false)
async function simpanSebagaiPdf() {
  membuatPdf.value = true
  try {
    const path = await simpanPdf(dok.judul.replace(/[^\w\s-]/g, '').replace(/\s+/g, '_'), blocks.value)
    if (path) toast.add({ title: 'PDF tersimpan', description: path, color: 'success', icon: 'i-lucide-check' })
  }
  catch (e) {
    toast.add({ title: 'Gagal membuat PDF', description: String(e), color: 'error' })
  }
  finally { membuatPdf.value = false }
}

const drive = useGoogleDrive()
const { periode } = usePeriode()
const namaDok = computed(() => dok.judul.replace(/[^\w\s-]/g, '').replace(/\s+/g, '_'))
const folderDrive = computed(() => segmenArsip(periode.value.ta, dok.kategori, dok.bidang ?? ''))
const menuDrive = computed(() => [[
  { label: 'PDF', icon: 'i-lucide-file-type', onSelect: () => drive.simpanPdf(namaDok.value, folderDrive.value, blocks.value) },
  { label: 'Word (.docx)', icon: 'i-lucide-file-text', onSelect: () => drive.simpanBerkas(() => buildDocx(blocks.value, profil.value), namaDok.value, 'docx', folderDrive.value) },
]])

function jalankanKembalikan() {
  nilai.value = awal()
  resetModalOpen.value = false
  toast.add({ title: 'Isian dikembalikan ke nilai bawaan', color: 'neutral' })
}
</script>

<template>
  <UDashboardPanel
    id="template-form"
    :default-size="25"
    :min-size="20"
    :max-size="32"
    resizable
    :class="mobileView === 'preview' ? 'hidden lg:flex' : 'flex'"
  >
    <template #header>
      <UDashboardNavbar :title="dok.judul" :ui="{ right: 'gap-1.5' }">
        <template #leading>
          <UDashboardSidebarCollapse />
          <UButton to="/template" color="neutral" variant="ghost" size="sm" icon="i-lucide-arrow-left" aria-label="Kembali ke daftar template" />
        </template>

        <template #right>
          <UButton
            size="xs"
            :color="editKop ? 'primary' : 'neutral'"
            :variant="editKop ? 'soft' : 'outline'"
            icon="i-lucide-stamp"
            :label="editKop ? 'Tutup kop' : 'Kop surat'"
            @click="editKop = !editKop"
          />
          <UTooltip text="Kembalikan nilai bawaan">
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-rotate-ccw"
              aria-label="Nilai bawaan"
              @click="resetModalOpen = true"
            />
          </UTooltip>
        </template>
      </UDashboardNavbar>

      <UDashboardToolbar class="lg:hidden">
        <UTabs v-model="mobileView" :items="mobileTabs" :content="false" size="xs" class="w-full" />
      </UDashboardToolbar>
    </template>

    <template #body>
      <div class="space-y-4">
        <p class="text-sm text-muted">{{ dok.deskripsi }}</p>

        <UAlert
          v-if="pejabatKosong"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          title="Profil belum lengkap"
          :description="`Nama ${pejabatKosong} masih kosong, sehingga akan tercetak titik-titik.`"
          :actions="[{ label: 'Lengkapi profil', to: '/profil', color: 'warning', variant: 'outline' }]"
        />

        <div v-if="editKop" class="rounded-lg border border-default bg-elevated/40 p-3">
          <KopSuratEditor compact />
        </div>

        <UFormField v-for="f in dok.fields" :key="f.key" :label="f.label" :help="f.hint">
          <TemplateSusunanEditor v-if="f.kolom" v-model="nilai[f.key]!" :kolom="f.kolom" :orang="f.orang && profilDok.pilihan[f.orang]" />
          <TemplatePilihOrang v-else-if="f.orang" v-model="nilai[f.key]!" :orang="profilDok.pilihan[f.orang]" :label="f.label" @pilih="lengkapiIsian" />
          <UTextarea v-else-if="f.type === 'textarea'" v-model="nilai[f.key]" :rows="4" autoresize class="w-full" />
          <UInput v-else v-model="nilai[f.key]" :type="f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text'" class="w-full" />
        </UFormField>

        <p v-if="dok.fields.some(f => f.label.includes('|'))" class="text-xs text-muted">
          Kolom bertanda "|" dipisah per baris, misalnya <code>Nama|Jumlah</code>.
        </p>

        <UModal v-model:open="resetModalOpen" title="Kembalikan nilai bawaan?">
          <template #body>
            <p class="text-sm text-default">
              Semua kolom isian untuk <span class="font-semibold">{{ dok.judul }}</span> akan dikembalikan ke nilai bawaan dari profil sekolah.
            </p>
          </template>
          <template #footer>
            <div class="flex justify-end gap-2">
              <UButton color="neutral" variant="outline" label="Batal" @click="resetModalOpen = false" />
              <UButton color="error" label="Kembalikan" @click="jalankanKembalikan" />
            </div>
          </template>
        </UModal>
      </div>
    </template>

    <template #footer>
      <div class="grid gap-2 border-t border-default p-3 sm:grid-cols-2">
        <UButton block icon="i-lucide-file-down" :loading="loading" label="Unduh .docx" @click="unduh" />
        <UButton
          block
          color="neutral"
          variant="outline"
          icon="i-lucide-file-type"
          :loading="membuatPdf"
          :label="isDesktop ? 'Simpan PDF' : 'Cetak / PDF'"
          @click="simpanSebagaiPdf"
        />
        <SimpanKeDrive :items="menuDrive" size="md" block class="sm:col-span-2" />
      </div>
    </template>
  </UDashboardPanel>

  <UDashboardPanel
    id="template-preview"
    class="flex-1"
    :class="mobileView === 'form' ? 'hidden lg:flex' : 'flex'"
  >
    <template #header>
      <UDashboardNavbar :title="poster ? 'Pratinjau Poster (A3)' : 'Pratinjau Naskah Dinas (A4)'" :toggle="false" :ui="{ right: 'gap-2' }">
        <template #trailing>
          <UBadge v-if="!poster" color="neutral" variant="subtle" class="hidden sm:inline-flex">
            Times New Roman 12pt
          </UBadge>
        </template>

        <template #right>
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-file-pen"
            label="Isian"
            class="lg:hidden"
            @click="mobileView = 'form'"
          />
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            icon="i-lucide-file-type"
            :loading="membuatPdf"
            :label="isDesktop ? 'Simpan PDF' : 'Cetak / PDF'"
            @click="simpanSebagaiPdf"
          />
          <SimpanKeDrive :items="menuDrive" class="hidden sm:inline-flex" />
          <UButton size="sm" icon="i-lucide-file-down" :loading="loading" label="Unduh .docx" @click="unduh" />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="min-w-0 overflow-x-auto rounded-lg bg-elevated p-3 md:p-6">
        <DocPreview :blocks="blocks" :profil="profil" />
      </div>
    </template>
  </UDashboardPanel>
</template>
