<script setup lang="ts">
import type { BlokSimak, EntriSimak } from '~/utils/simak'

/** Tabel isian SIMAK dengan bentuk seperti tabel Daftar 1, lengkap dengan kolom dan baris Jumlah. */
const { blok, entri, guru } = defineProps<{ blok: BlokSimak, entri: EntriSimak, guru: string[] }>()
const { simak } = useSimak()

const kolom = computed(() => blok.kolom!)
const baris = computed(() => blok.baris!)
/** "Kelas I L", "Kelas I P" menjadi kepala dua baris seperti di Daftar 1. */
const grup = computed(() => {
  const g = kolom.value.map(k => k.match(/^(.+) ([LP])$/)?.[1])
  return g.every(Boolean) ? g.filter((x, i) => i % 2 === 0) as string[] : null
})
const angka = computed(() => baris.value.map(r => r.k.map(k => Number({ ...entri.otomatis, ...simak.value.isian[entri.kunci] }[k.n]) || 0)))
const kanan = computed(() => angka.value.map(v => jumlahBaris(blok, v)))
const bawah = computed(() => {
  if (!kanan.value[0]?.length || baris.value[0]!.k[0]!.n.includes('[counts]')) return null
  const jumlah = (d: number[][]) => d[0]!.map((_, i) => d.reduce((a, v) => a + v[i]!, 0))
  return [...jumlah(angka.value), ...jumlah(kanan.value.map(r => r.map(x => Number(x[1]))))]
})

/** Tempel beberapa sel dari Excel: mulai dari sel yang sedang dipilih, ke kanan dan ke bawah. */
function tempel(ev: ClipboardEvent) {
  const teks = ev.clipboardData?.getData('text/plain').replace(/\r/g, '').replace(/\n$/, '') ?? ''
  const sel = (ev.target as HTMLElement).closest<HTMLElement>('[data-sel]')
  if (!sel || !/[\t\n]/.test(teks)) return
  ev.preventDefault()
  const [b0, k0] = sel.dataset.sel!.split(',').map(Number) as [number, number]
  teks.split('\n').forEach((isi, i) => isi.split('\t').forEach((v, j) => {
    const k = baris.value[b0 + i]?.k[k0 + j]
    if (k) aturSimak(simak.value, entri, k, v.trim())
  }))
}
</script>

<template>
  <div class="overflow-x-auto" @paste="tempel">
    <!-- Tabel native seperti Daftar 1: selnya kolom isian dan menerima tempelan dari Excel. -->
    <table class="w-full border-collapse text-xs">
      <thead>
        <tr class="bg-elevated/60 text-center">
          <th scope="col" :rowspan="grup ? 2 : 1" class="border border-default px-2 py-1.5 text-left font-semibold">Uraian</th>
          <template v-if="grup">
            <th v-for="g in grup" :key="g" scope="colgroup" colspan="2" class="border border-default px-1 py-1 font-semibold">{{ g }}</th>
          </template>
          <template v-else>
            <th v-for="k in kolom" :key="k" scope="col" class="border border-default px-1.5 py-1.5 font-semibold">{{ k }}</th>
          </template>
          <th v-for="[j] in kanan[0]" :key="j" scope="col" :rowspan="grup ? 2 : 1" class="border border-default px-1.5 py-1.5 font-semibold">{{ j }}</th>
        </tr>
        <tr v-if="grup" class="bg-elevated/40 text-center">
          <th v-for="k in kolom" :key="k" scope="col" class="border border-default px-1 py-1">{{ k.slice(-1) }}</th>
        </tr>
      </thead>
      <tbody class="tabular-nums">
        <tr v-for="(r, ri) in baris" :key="ri" class="hover:bg-elevated/25">
          <th scope="row" class="border border-default px-2 py-1 text-left font-normal" :class="r.l.length > 30 ? 'min-w-64' : 'min-w-24'">{{ r.l }}</th>
          <td
            v-for="(k, ki) in r.k"
            :key="k.n"
            class="border border-default p-0.5"
            :class="k.t === 'angka' ? 'min-w-11' : k.t === 'pilih' ? 'min-w-24' : 'min-w-44'"
            :data-sel="`${ri},${ki}`"
          >
            <SimakKolom padat :kolom="k" :entri="entri" :label="`${r.l}, ${kolom[ki]}`" :guru="guru" />
          </td>
          <td v-for="[j, v] in kanan[ri]" :key="j" class="border border-default bg-elevated/30 px-1.5 py-1 text-center font-semibold">{{ v }}</td>
        </tr>
      </tbody>
      <tfoot v-if="bawah" class="tabular-nums">
        <tr class="bg-elevated/60 text-center font-semibold">
          <th scope="row" class="border border-default px-2 py-1.5 text-left">Jumlah</th>
          <td v-for="(v, i) in bawah" :key="i" class="border border-default px-1.5 py-1.5">{{ v }}</td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
