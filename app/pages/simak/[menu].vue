<script setup lang="ts">
import type { EntriSimak, IdDaftarSimak, KolomSimak } from '~/utils/simak'
import { BULAN_DAFTAR1, TAHUN_DAFTAR1, saranTahunPelajaran, tanggalLaporanDaftar1 } from '~/utils/daftar1'
import { tglPanjang } from '~/utils/tanggal'
import { MENU_SIMAK, belumTerisi, halamanSimak, isianAkhir, kolomMenu, ringkas } from '~/utils/simak'

const route = useRoute()
const { profil } = useProfil()
const { daftar1 } = useDaftar1()
const { simak } = useSimak()

const menu = MENU_SIMAK.find(m => m.id === route.params.menu)!
if (!menu) throw createError({ statusCode: 404, statusMessage: 'Menu SIMAK tidak ditemukan', fatal: true })

const semua = computed(() => halamanSimak(profil.value, daftar1.value, simak.value))
const halaman = computed(() => semua.value?.[menu.id])
const guru = computed(() => semua.value?.guru.entri.map(g => g.nama) ?? [])

const kunci = ref('')
const entri = computed(() => halaman.value?.entri.find(e => e.kunci === kunci.value) ?? halaman.value?.entri[0])

const belum = computed(() => (entri.value && !menu.banyak ? belumTerisi(menu, entri.value, simak.value) : []))

const bagian = ref('0')
const tab = menu.sek.map((s, i) => ({ label: s.judul, value: String(i) }))
const sekTampil = computed(() => (menu.perBagian ? [menu.sek[Number(bagian.value)]!] : menu.sek))
const kolom = kolomMenu(menu)

const bukaEdit = ref(false)
function edit(k: string) {
  kunci.value = k
  bukaEdit.value = true
}
/** Teks sel di tabel daftar; tanggal dan pilihan ditulis seperti yang dibaca orang. */
function teksSel(e: EntriSimak, k: KolomSimak) {
  const v = isianAkhir(e, simak.value)[k.n]
  if (!v) return '-'
  if (k.t === 'tanggal') return tglPanjang(v)
  return Array.isArray(k.o) ? k.o.find(([x]) => x === v)?.[1] ?? v : v
}

const bisaTambah = menu.id === 'kegiatan' || menu.id === 'komite'
const akanHapus = ref(false)
const tahunItems = TAHUN_DAFTAR1.map(t => ({ label: String(t), value: t }))
// Sama seperti di Daftar 1: tahun pelajaran dan tanggal laporan mengikuti bulan yang dipilih.
watch(() => [daftar1.value.bulan, daftar1.value.tahun] as const, ([bulan, tahun]) => {
  daftar1.value.tahunPelajaran = saranTahunPelajaran(bulan, tahun)
  daftar1.value.tanggalLaporan = tanggalLaporanDaftar1({ bulan, tahun })
})

function tambah() {
  const id = menu.id as IdDaftarSimak
  const k = `${id}:${crypto.randomUUID()}`
  // Ketua komite sudah ada di Profil Sekolah, jadi entri pertama langsung memakainya.
  simak.value.isian[k] = id === 'komite' && !simak.value.daftar.komite.length && profil.value.komite
    ? { nama: profil.value.komite, jabatan: 'Ketua Komite', urutan: '1' }
    : {}
  simak.value.daftar[id].push(k)
  edit(k)
}

function hapus() {
  const id = menu.id as IdDaftarSimak
  const k = entri.value!.kunci
  simak.value.daftar[id] = simak.value.daftar[id].filter(x => x !== k)
  simak.value.isian = Object.fromEntries(Object.entries(simak.value.isian).filter(([x]) => x !== k))
  akanHapus.value = false
}
</script>

<template>
  <UDashboardPanel id="simak-menu">
    <template #header>
      <UDashboardNavbar :title="menu.label" :ui="{ right: 'gap-1.5 flex-wrap' }">
        <template #leading>
          <UDashboardSidebarCollapse />
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-arrow-left" label="Menu SIMAK" to="/simak" />
        </template>
        <template v-if="bisaTambah && halaman" #right>
          <UButton size="sm" icon="i-lucide-plus" label="Tambah" @click="tambah" />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar v-if="halaman && menu.perBagian" class="overflow-x-auto">
        <UTabs v-model="bagian" :items="tab" :content="false" size="xs" class="w-max" :ui="{ list: 'w-max', trigger: 'shrink-0' }" />
      </UDashboardToolbar>
    </template>

    <template #body>
      <UEmpty
        v-if="!halaman"
        icon="i-lucide-school"
        title="Data sekolah belum ada"
        description="Isi Profil Sekolah atau impor data Dapodik dulu."
        :actions="[{ label: 'Buka Profil Sekolah', to: '/profil' }]"
      />
      <div v-else class="space-y-4 pb-8">
        <div class="text-sm">
          <p class="font-semibold">{{ halaman.judul }}</p>
          <p class="text-muted">{{ halaman.ket }}</p>
          <ul v-if="halaman.catatan.length" class="mt-1 list-disc space-y-0.5 pl-5">
            <li v-for="c in halaman.catatan" :key="c">{{ c }}</li>
          </ul>
        </div>

        <UAlert v-if="belum.length" color="warning" variant="subtle" icon="i-lucide-triangle-alert" title="Belum terisi" :ui="{ title: 'text-highlighted' }">
          <template #description>
            <span class="text-default">{{ ringkas(belum, 12) }}</span>
          </template>
        </UAlert>

        <UCard v-if="menu.id !== 'profil' && !bisaTambah" :ui="{ body: 'p-3 sm:p-3 flex flex-wrap items-end gap-3' }">
          <UFormField label="Bulan Laporan" class="w-36">
            <USelect v-model="daftar1.bulan" :items="[...BULAN_DAFTAR1]" size="sm" class="w-full" />
          </UFormField>
          <UFormField label="Tahun" class="w-28">
            <USelect v-model="daftar1.tahun" :items="tahunItems" size="sm" class="w-full" />
          </UFormField>
          <p class="text-xs text-muted">Sama dengan bulan di Daftar 1. Tahun pelajaran {{ daftar1.tahunPelajaran }}.</p>
        </UCard>

        <UEmpty v-if="!entri" icon="i-lucide-file-plus" title="Belum ada entri" description="Klik Tambah untuk membuat yang pertama." />

        <!-- Guru, kegiatan, komite: satu tabel lebar seperti Keadaan Guru di Daftar 1 -->
        <UCard v-else-if="menu.banyak" :ui="{ body: 'p-0 sm:p-0 overflow-x-auto' }">
          <table class="w-full border-collapse text-xs">
            <thead>
              <tr class="bg-elevated/60 text-center">
                <th scope="col" class="border border-default px-2 py-1.5">No</th>
                <th scope="col" class="border border-default px-2 py-1.5">Aksi</th>
                <th v-for="k in kolom" :key="k.n" scope="col" class="border border-default px-2 py-1.5 font-semibold">{{ k.l }}</th>
              </tr>
            </thead>
            <tbody class="tabular-nums">
              <tr v-for="(e, i) in halaman.entri" :key="e.kunci" class="hover:bg-elevated/25">
                <td class="border border-default px-2 py-1 text-center">{{ i + 1 }}</td>
                <td class="border border-default px-1 py-0.5 text-center whitespace-nowrap">
                  <UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-pencil" label="Edit" :aria-label="`Edit ${e.nama}`" @click="edit(e.kunci)" />
                  <UButton v-if="bisaTambah" color="error" variant="ghost" size="xs" icon="i-lucide-trash-2" :aria-label="`Hapus ${e.nama}`" @click="kunci = e.kunci; akanHapus = true" />
                </td>
                <td
                  v-for="(k, ki) in kolom"
                  :key="k.n"
                  class="border border-default px-2 py-1"
                  :class="[ki === 0 ? 'min-w-44 font-semibold' : 'text-center', { 'bg-warning/10': teksSel(e, k) === '-' }]"
                >
                  {{ teksSel(e, k) }}
                </td>
              </tr>
            </tbody>
          </table>
        </UCard>

        <template v-else>
          <SimakPkksDrive v-if="menu.id === 'pkks'" :entri="entri" :tahun="daftar1.tahun" />
          <UCard v-for="s in sekTampil" :key="s.judul" :ui="{ body: 'p-0 sm:p-0' }">
            <template v-if="s.judul" #header>
              <p class="text-sm font-semibold">{{ s.judul }}</p>
            </template>
            <template v-for="(b, bi) in s.blok" :key="bi">
              <div v-if="b.isian" class="grid gap-3 p-4 sm:grid-cols-2" :class="menu.id === 'pkks' ? '' : 'xl:grid-cols-4'">
                <UFormField v-for="k in b.isian" :key="k.n" :label="k.l" size="sm" :class="{ 'sm:col-span-full': k.t === 'panjang' }">
                  <SimakKolom :kolom="k" :entri="entri" :label="k.l!" :guru="guru" />
                </UFormField>
              </div>
              <SimakTabel v-else :blok="b" :entri="entri" :guru="guru" />
            </template>
          </UCard>
        </template>
      </div>

      <UModal v-if="entri && menu.banyak" v-model:open="bukaEdit" :title="`Edit ${menu.label}`" :description="entri.nama" :ui="{ content: 'sm:max-w-3xl' }">
        <template #body>
          <div class="grid gap-3 sm:grid-cols-2">
            <UFormField v-for="k in kolom" :key="k.n" :label="k.l" size="sm" :class="{ 'sm:col-span-full': k.t === 'panjang' }">
              <SimakKolom :kolom="k" :entri="entri" :label="k.l!" :guru="guru" />
            </UFormField>
          </div>
        </template>
        <template #footer>
          <UButton label="Selesai" @click="bukaEdit = false" />
        </template>
      </UModal>

      <UModal v-model:open="akanHapus" title="Hapus entri ini?" :description="entri?.nama">
        <template #footer>
          <UButton color="neutral" variant="ghost" label="Batal" @click="akanHapus = false" />
          <UButton color="error" label="Hapus" @click="hapus" />
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
