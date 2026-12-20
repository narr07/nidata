<script setup lang="ts">
import type { PembelianBmd, StatusBmd } from '~/utils/bmd'
import { ASAL_BMD, LABEL_STATUS_BMD, barangKosong, dataEkstensi, pembelianBaru, pembelianDariInvoice, selesaiBmd } from '~/utils/bmd'
import { barisPdf } from '~/utils/pdfTeks'
import { bacaInvoiceSiplah } from '~/utils/siplah'
import { rupiah, tglPanjang } from '~/utils/tanggal'

const { bmd } = useBmd()
const { isDesktop } = useDesktopBackend()
const { versiEkstensi, galat: galatJembatan } = useBmdJembatan()
const toast = useToast()

const pemilih = ref<HTMLInputElement>()
const membaca = ref(false)
const gagalBaca = ref<string[]>([])
const akanDihapus = ref<PembelianBmd | null>(null)

const siap = computed(() => dataEkstensi(bmd.value).ids.length)
const tersimpan = computed(() => bmd.value.pembelian.flatMap(p => p.barang).filter(selesaiBmd).length)

const WARNA: Record<StatusBmd, 'neutral' | 'success' | 'error' | 'warning'> = { '': 'neutral', 'ok': 'success', 'exists': 'success', 'error': 'error', 'unknown': 'warning' }
const TRIWULAN = [1, 2, 3, 4].map(n => ({ label: `Triwulan ${n}`, value: n }))
const total = (p: PembelianBmd) => p.barang.reduce((a, b) => a + b.jumlah * b.harga, 0)

async function pilihPdf(ev: Event) {
  const input = ev.target as HTMLInputElement
  const berkas = [...(input.files ?? [])]
  input.value = ''
  membaca.value = true
  gagalBaca.value = []
  let masuk = 0
  for (const f of berkas) {
    try {
      const p = pembelianDariInvoice(bacaInvoiceSiplah(await barisPdf(await f.arrayBuffer())), f.name)
      if (p.nomor && bmd.value.pembelian.some(x => x.nomor === p.nomor)) {
        gagalBaca.value.push(`${f.name}: pesanan ${p.nomor} sudah ada di daftar.`)
        continue
      }
      bmd.value.pembelian.unshift(p)
      masuk++
    }
    catch (e) { gagalBaca.value.push(`${f.name}: ${e instanceof Error ? e.message : String(e)}`) }
  }
  membaca.value = false
  if (masuk) toast.add({ title: `${masuk} invoice dibaca`, description: 'Periksa barang yang dicentang sebelum diinput.', color: 'success' })
}

function tambahManual() {
  bmd.value.pembelian.unshift({ ...pembelianBaru('Pembelian tanpa SIPLah', ''), barang: [barangKosong()] })
}

function hapus() {
  bmd.value.pembelian = bmd.value.pembelian.filter(p => p.id !== akanDihapus.value?.id)
  akanDihapus.value = null
}

/** Cadangan bila ekstensi tidak bisa tersambung: tempel di panel ekstensi ("Tempel dari Excel"). */
async function salin() {
  const { headers, rows } = dataEkstensi(bmd.value)
  const sel = (s: string) => s.replace(/[\t\r\n"]+/g, ' ')
  try {
    await navigator.clipboard.writeText([headers, ...rows.map(r => headers.map(h => r[h] ?? ''))].map(b => b.map(sel).join('\t')).join('\n'))
    toast.add({ title: `${rows.length} barang disalin`, description: 'Di panel ekstensi, pilih Tempel dari Excel.', color: 'success' })
  }
  catch { toast.add({ title: 'Gagal menyalin', description: 'Izin papan klip ditolak.', color: 'error' }) }
}
</script>

<template>
  <UDashboardPanel id="bmd">
    <template #header>
      <UDashboardNavbar title="Input BMD" :ui="{ right: 'gap-1.5 flex-wrap' }">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <!-- Input file native: Nuxt UI tidak punya pemilih file yang memberi akses byte PDF. -->
          <input ref="pemilih" type="file" accept="application/pdf,.pdf" multiple class="hidden" @change="pilihPdf">
          <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-plus" label="Tambah manual" @click="tambahManual" />
          <UButton size="sm" icon="i-lucide-file-up" label="Baca invoice SIPLah" :loading="membaca" @click="pemilih?.click()" />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="space-y-4 pb-8">
        <p class="text-sm text-muted">
          Siapkan barang KIB-E (buku dan aset tetap lainnya) di sini, lalu input ke asetdisdik.id lewat ekstensi browser bmdinput.
        </p>

        <UAlert v-if="galatJembatan" color="error" variant="subtle" icon="i-lucide-unplug" title="Ekstensi belum bisa tersambung" :description="galatJembatan" />
        <UAlert
          v-if="gagalBaca.length"
          color="warning"
          variant="subtle"
          icon="i-lucide-file-warning"
          :title="`${gagalBaca.length} file tidak dimasukkan`"
          close
          @update:open="gagalBaca = []"
        >
          <template #description>
            <ul class="list-disc pl-4 text-default">
              <li v-for="g in gagalBaca" :key="g">{{ g }}</li>
            </ul>
          </template>
        </UAlert>

        <EkstensiPasang
          nama="bmdinput"
          judul="Input lewat ekstensi"
          :status="!isDesktop ? undefined : versiEkstensi ? `Ekstensi versi ${versiEkstensi} sudah tersambung.` : 'Ekstensi belum mengambil data sejak NIDATA dibuka.'"
        >
          <template #aksi>
            <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-copy" label="Salin data" :disabled="!siap" @click="salin" />
          </template>
          <li>Login ke asetdisdik.id, lalu buka halaman KIB-E.{{ isDesktop ? ' Biarkan NIDATA tetap terbuka.' : '' }}</li>
          <li>{{ isDesktop ? 'Klik ikon bmdinput, lalu Ambil dari NIDATA.' : 'Klik Salin data di sini, lalu Tempel dari Excel di panel bmdinput.' }}</li>
          <li>Pilih kode barang, coba Simpan 1 entri, baru jalankan semuanya.</li>
        </EkstensiPasang>

        <UEmpty
          v-if="!bmd.pembelian.length"
          icon="i-lucide-package-open"
          title="Belum ada pembelian"
          description="Pilih satu atau beberapa PDF invoice SIPLah sekaligus. File dibaca di perangkat ini dan tidak dikirim ke mana pun."
        />
        <p v-else class="text-sm">
          <strong>{{ siap }}</strong> barang siap diinput, <strong>{{ tersimpan }}</strong> sudah ada di asetdisdik.id.
        </p>

        <UCard v-for="p in bmd.pembelian" :key="p.id" :ui="{ body: 'p-0 sm:p-0' }">
          <template #header>
            <div class="flex flex-wrap items-end gap-3">
              <UFormField label="Pembelian" class="min-w-56 flex-1">
                <UInput v-model="p.nama" class="w-full" />
              </UFormField>
              <UFormField label="Triwulan">
                <USelect v-model="p.triwulan" :items="TRIWULAN" class="w-32" />
              </UFormField>
              <UFormField label="Tahun">
                <UInputNumber v-model="p.tahun" :min="1990" :max="2100" :format-options="{ useGrouping: false }" class="w-32" />
              </UFormField>
              <UFormField label="Asal perolehan">
                <USelect v-model="p.asal" :items="ASAL_BMD" class="w-48" />
              </UFormField>
              <UButton color="error" variant="ghost" icon="i-lucide-trash-2" :aria-label="`Hapus ${p.nama}`" @click="akanDihapus = p" />
            </div>
            <p class="mt-2 text-xs text-muted">
              <template v-if="p.nomor">Pesanan {{ p.nomor }}. </template>
              <template v-if="p.tanggal">Tanggal {{ tglPanjang(p.tanggal) }}. </template>
              Total {{ rupiah(total(p)) }}.
              <span v-if="p.totalDokumen && Math.abs(p.totalDokumen - total(p)) > 100" class="text-warning">Di invoice tertulis {{ rupiah(p.totalDokumen) }}. Periksa harga, jumlah, atau ongkos kirim.</span>
            </p>
          </template>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[52rem] text-sm">
              <thead class="bg-elevated/50 text-left text-xs text-muted">
                <tr>
                  <th class="w-14 px-4 py-2 font-medium">Input</th>
                  <th class="px-2 py-2 font-medium">Judul atau nama barang</th>
                  <th class="w-32 px-2 py-2 font-medium">Kelas / ruangan</th>
                  <th class="w-24 px-2 py-2 font-medium">Jumlah</th>
                  <th class="w-32 px-2 py-2 font-medium">Harga satuan</th>
                  <th class="w-44 px-2 py-2 font-medium">Status</th>
                  <th class="w-10 px-2 py-2"><span class="sr-only">Hapus</span></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default">
                <tr v-for="(b, i) in p.barang" :key="b.id">
                  <td class="px-4 py-1.5"><UCheckbox v-model="b.pilih" :aria-label="`Input ${b.judul || 'barang'}`" /></td>
                  <td class="px-2 py-1.5"><UInput v-model="b.judul" size="sm" class="w-full" aria-label="Judul" /></td>
                  <td class="px-2 py-1.5"><UInput v-model="b.ruang" size="sm" class="w-full" aria-label="Kelas atau ruangan" /></td>
                  <td class="px-2 py-1.5"><UInput v-model.number="b.jumlah" type="number" min="1" size="sm" class="w-full" aria-label="Jumlah" /></td>
                  <td class="px-2 py-1.5"><UInput v-model.number="b.harga" type="number" min="0" size="sm" class="w-full" aria-label="Harga satuan" /></td>
                  <td class="px-2 py-1.5">
                    <span class="flex items-center gap-1">
                      <UBadge :color="WARNA[b.status]" variant="subtle" :label="b.pilih || b.status ? LABEL_STATUS_BMD[b.status] : 'Tidak diinput'" />
                      <UButton v-if="b.status" variant="link" size="xs" color="neutral" label="Ulangi" :aria-label="`Tandai ${b.judul} belum diinput`" @click="b.status = ''; b.pesan = ''" />
                    </span>
                    <p v-if="b.pesan && !selesaiBmd(b)" class="mt-1 text-xs text-muted">{{ b.pesan }}</p>
                  </td>
                  <td class="px-2 py-1.5"><UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-x" :aria-label="`Hapus ${b.judul || 'barang'}`" @click="p.barang.splice(i, 1)" /></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="px-4 py-2">
            <UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-plus" label="Tambah barang" @click="p.barang.push(barangKosong())" />
          </div>
        </UCard>
      </div>

      <UModal :open="!!akanDihapus" title="Hapus pembelian ini?" @update:open="akanDihapus = null">
        <template #body>
          <p class="text-sm">{{ akanDihapus?.nama }} beserta {{ akanDihapus?.barang.length }} barang dihapus dari NIDATA. Data yang sudah masuk ke asetdisdik.id tidak ikut terhapus.</p>
        </template>
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton color="neutral" variant="outline" label="Batal" @click="akanDihapus = null" />
            <UButton color="error" label="Hapus" @click="hapus" />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
