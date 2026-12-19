<script setup lang="ts">
import type { OrangPilihan } from '~/utils/pilihanOrang'

/** Pilih satu nama dari data guru/murid; nama yang tidak ada di daftar bisa diketik. */
const props = defineProps<{ orang: OrangPilihan[], label?: string }>()
const nama = defineModel<string>({ required: true })
const emit = defineEmits<{ pilih: [orang: OrangPilihan] }>()

// Titik-titik di dokumen berarti belum diisi.
const terpilih = computed(() => (/^\.*$/.test(nama.value) ? undefined : nama.value))
const items = computed(() => {
  const daftar = [...new Map(props.orang.map(o => [o.nama, { label: o.nama, description: [o.jabatan, o.kelas].filter(Boolean).join(' · ') }])).values()]
  if (terpilih.value && !daftar.some(i => i.label === terpilih.value)) daftar.unshift({ label: terpilih.value, description: 'Diketik manual' })
  return daftar
})

function pilih(v: string | undefined) {
  if (!v) return
  nama.value = v.replace(/[|\n]/g, ' ').trim()
  // Nama kembar tidak dilengkapi otomatis supaya NIP/NISN tidak tertukar.
  const cocok = props.orang.filter(o => o.nama === v)
  if (cocok.length === 1) emit('pilih', cocok[0]!)
}
</script>

<template>
  <USelectMenu
    :model-value="terpilih"
    :items="items"
    value-key="label"
    :filter-fields="['label', 'description']"
    :search-input="{ placeholder: 'Cari atau ketik nama...' }"
    create-item
    placeholder="Pilih nama"
    size="sm"
    class="w-full"
    :aria-label="label ?? 'Pilih nama'"
    @update:model-value="pilih"
    @create="pilih"
  >
    <template #create-item-label="{ item }">
      Pakai "{{ item }}"
    </template>
  </USelectMenu>
</template>
