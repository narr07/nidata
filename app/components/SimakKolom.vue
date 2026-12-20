<script setup lang="ts">
import type { EntriSimak, KolomSimak } from '~/utils/simak'

/** Satu kolom formulir SIMAK. Ketikan disimpan terpisah, jadi nilai otomatis selalu bisa dikembalikan. */
const { kolom, entri, label, guru, padat = false } = defineProps<{ kolom: KolomSimak, entri: EntriSimak, label: string, guru: string[], padat?: boolean }>()
const { simak } = useSimak()

const otomatis = computed(() => entri.otomatis[kolom.n] ?? '')
const ketikan = computed(() => simak.value.isian[entri.kunci]?.[kolom.n])
const nilai = computed({
  get: () => ketikan.value ?? otomatis.value,
  set: v => aturSimak(simak.value, entri, kolom, v),
})
const diubah = computed(() => ketikan.value !== undefined && otomatis.value !== '')
const pilihan = computed(() => (kolom.o === 'GURU' ? guru : (kolom.o ?? []).map(([value, l]) => ({ value: value!, label: l! }))))
const tipe = computed(() => (kolom.t === 'tanggal' ? 'date' : kolom.t === 'tautan' ? 'url' : 'text'))
/** Di dalam tabel, kolomnya tanpa bingkai seperti sel Daftar 1. */
const gaya = computed(() => (padat ? { size: 'xs', variant: 'none' } as const : { size: 'sm', variant: 'outline' } as const))
const ui = computed(() => (padat ? { base: kolom.t === 'angka' ? 'text-center px-1 tabular-nums focus:ring-1 focus:ring-primary' : 'px-1.5 focus:ring-1 focus:ring-primary' } : {}))
</script>

<template>
  <div class="flex items-center" :class="{ 'bg-warning/10': diubah && padat }">
    <UTextarea v-if="kolom.t === 'panjang'" v-model="nilai" v-bind="gaya" :ui="ui" :aria-label="label" :rows="padat ? 1 : 2" autoresize class="w-full" />
    <USelect v-else-if="kolom.t === 'pilih'" v-model="nilai" v-bind="gaya" :items="pilihan" :aria-label="label" :placeholder="padat ? '-' : 'Pilih'" class="w-full" />
    <UInput v-else v-model="nilai" v-bind="gaya" :ui="ui" :type="tipe" :inputmode="kolom.t === 'angka' ? 'numeric' : undefined" :aria-label="label" class="w-full" />
    <UTooltip v-if="diubah" :text="`Kembalikan ke data NIDATA: ${otomatis}`">
      <UButton color="warning" variant="ghost" size="xs" icon="i-lucide-undo-2" :aria-label="`Kembalikan ${label} ke data NIDATA`" :class="{ 'p-0.5': padat }" @click="nilai = otomatis" />
    </UTooltip>
    <UButton v-else-if="kolom.t === 'pilih' && nilai" color="neutral" variant="ghost" size="xs" icon="i-lucide-x" :aria-label="`Kosongkan ${label}`" @click="nilai = ''" />
  </div>
</template>
