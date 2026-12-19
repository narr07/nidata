<script setup lang="ts">
import { TITIK } from '~/data/skKerangka'
import { isianOtomatis, type OrangPilihan } from '~/utils/pilihanOrang'

/** Editor baris untuk isian "A|B|C": kolom nama dipilih dari data guru/murid, kolom lain diketik. */
const props = defineProps<{ kolom: string[], orang?: OrangPilihan[] }>()
const nilai = defineModel<string>({ required: true })

const baris = computed(() => nilai.value.split('\n').filter(b => b.trim()).map((b) => {
  const sel = b.split('|') // tanpa trim: spasi yang sedang diketik tidak boleh hilang
  return props.kolom.map((_, i) => sel[i] ?? '')
}))
const kolomOrang = (k: string) => Boolean(props.orang) && /^(nama|supervisor|guru)/i.test(k)
/** Kolom nama di baris pertama, kolom lain di bawahnya. */
const urutan = computed(() => props.kolom.map((k, i) => ({ k, i })).sort((a, b) => Number(kolomOrang(b.k)) - Number(kolomOrang(a.k))))
const tampil = (v: string) => (/^\.+$/.test(v) ? '' : v)

function simpan(isi: string[][]) {
  nilai.value = isi.map(b => b.map(s => s.replace(/[|\n]/g, ' ')).join('|')).join('\n')
}
function ubah(r: number, k: number, v: string) {
  simpan(baris.value.map((b, i) => (i === r ? b.map((s, j) => (j === k ? v : s)) : b)))
}
function lengkapi(r: number, o: OrangPilihan) {
  simpan(baris.value.map((b, i) => (i === r ? b.map((s, j) => isianOtomatis(props.kolom[j]!, o) ?? s) : b)))
}
const hapus = (r: number) => simpan(baris.value.filter((_, i) => i !== r))
const tambah = () => simpan([...baris.value, props.kolom.map(k => (/^(nama|supervisor|guru)/i.test(k) ? TITIK : '....'))])
</script>

<template>
  <div class="space-y-2">
    <div v-for="(b, r) in baris" :key="r" class="flex items-start gap-2 rounded-lg border border-default bg-elevated/30 p-2">
      <span class="w-5 shrink-0 pt-1.5 text-center text-xs text-muted tabular-nums">{{ r + 1 }}</span>
      <div class="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
        <div v-for="{ k, i } in urutan" :key="k" :class="kolomOrang(k) || kolom.length <= 2 ? 'col-span-2' : ''" class="min-w-0">
          <TemplatePilihOrang
            v-if="kolomOrang(k)"
            :model-value="b[i]!"
            :orang="orang!"
            :label="`${k} baris ${r + 1}`"
            @update:model-value="v => ubah(r, i, v)"
            @pilih="o => lengkapi(r, o)"
          />
          <!-- Judul kolom selalu terlihat: placeholder hilang begitu kolom terisi. -->
          <UFormField v-else :label="k" size="xs">
            <UInput
              :model-value="tampil(b[i]!)"
              :aria-label="`${k} baris ${r + 1}`"
              size="sm"
              class="w-full"
              @update:model-value="v => ubah(r, i, String(v))"
            />
          </UFormField>
        </div>
      </div>
      <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-x" :aria-label="`Hapus baris ${r + 1}`" @click="hapus(r)" />
    </div>
    <UButton size="xs" color="neutral" variant="outline" icon="i-lucide-plus" label="Tambah baris" @click="tambah" />
  </div>
</template>
