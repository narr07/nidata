<script setup lang="ts">
/** Konfirmasi impor Excel Daftar 1: tampilkan isi file dan perubahannya sebelum data diganti. */
const { imporTertunda, terapkanImpor } = pakaiDaftar1Halaman()

const menerapkan = ref(false)
const t = computed(() => imporTertunda.value)
const dapodik = computed(() => t.value?.hasil.jenis === 'daftar-pd')

const rincian = computed(() => {
  const b = t.value?.banding
  if (!b || !t.value?.hasil.jumlahSiswa) return []
  return [
    { label: `Siswa yang belum ada di NIDATA (${b.masuk.length})`, isi: b.masuk },
    { label: `Siswa yang tidak ada di file ini (${b.keluar.length})`, isi: b.keluar },
    { label: `Kelasnya berubah (${b.pindahKelas.length})`, isi: b.pindahKelas },
  ].filter(d => d.isi.length)
})

const peringatan = computed(() => {
  const x = t.value
  if (!x) return []
  return [
    ...(x.sekolahLain ? [`File ini milik ${x.hasil.sekolah}, berbeda dengan sekolah di Profil.`] : []),
    ...x.hasil.peringatan,
    ...(x.guruBeda.length ? [`Data guru di Excel berbeda dengan SPTJM/Profil: ${x.guruBeda.join('; ')}. Yang dipakai adalah data SPTJM/Profil.`] : []),
  ]
})

async function terapkan() {
  menerapkan.value = true
  try {
    await terapkanImpor()
  }
  finally {
    menerapkan.value = false
  }
}
</script>

<template>
  <UModal
    :open="!!t"
    :title="dapodik ? 'Impor Daftar Peserta Didik Dapodik' : 'Impor file Daftar 1'"
    :description="t?.namaFile"
    :ui="{ content: 'sm:max-w-2xl' }"
    @update:open="v => { if (!v) imporTertunda = null }"
  >
    <template #body>
      <div v-if="t" class="space-y-4 text-sm">
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div class="rounded-lg border border-default p-3">
            <p class="text-xs text-muted">Siswa</p>
            <p class="text-xl font-bold tabular-nums">{{ t.hasil.jumlahSiswa }}</p>
            <p class="text-[11px] text-muted">Sekarang: {{ t.banding.lama }}</p>
          </div>
          <div class="rounded-lg border border-default p-3">
            <p class="text-xs text-muted">Masuk / keluar</p>
            <p class="text-xl font-bold tabular-nums">+{{ t.banding.masuk.length }} / −{{ t.banding.keluar.length }}</p>
            <p class="text-[11px] text-muted">Pindah kelas: {{ t.banding.pindahKelas.length }}</p>
          </div>
          <div class="rounded-lg border border-default p-3">
            <p class="text-xs text-muted">BB/TB</p>
            <p class="text-xl font-bold tabular-nums">{{ t.hasil.jumlahBbTb }}</p>
            <p class="text-[11px] text-muted">{{ dapodik ? 'Hanya mengisi yang kosong' : 'Mengganti isian lama' }}</p>
          </div>
          <div class="rounded-lg border border-default p-3">
            <p class="text-xs text-muted">Guru</p>
            <p class="text-xl font-bold tabular-nums">{{ dapodik ? '-' : t.hasil.jumlahGuru }}</p>
            <p class="text-[11px] text-muted">{{ dapodik ? 'Tidak ada di file ini' : 'Termasuk hari efektif & sarpras' }}</p>
          </div>
        </div>

        <UAlert
          v-for="p in peringatan"
          :key="p"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :description="p"
        />

        <UAccordion
          v-if="rincian.length"
          type="multiple"
          :items="rincian.map((d, i) => ({ label: d.label, value: String(i), slot: 'rinci' as const, isi: d.isi }))"
        >
          <template #rinci="{ item }">
            <ul class="max-h-48 list-disc space-y-0.5 overflow-y-auto pb-2 pl-5 text-xs">
              <li v-for="n in item.isi" :key="n">{{ n }}</li>
            </ul>
          </template>
        </UAccordion>
        <p v-else-if="t.hasil.jumlahSiswa" class="text-muted">Daftar siswanya sama dengan yang sedang dipakai.</p>

        <p class="text-xs text-muted">
          Data SPTJM tidak dihapus. Anda bisa kembali memakainya lewat pilihan Sumber Data Siswa. Mutasi dan absensi bulan ini tidak berubah.
        </p>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="outline" label="Batal" @click="imporTertunda = null" />
        <UButton
          :color="t?.sekolahLain ? 'warning' : 'primary'"
          icon="i-lucide-check"
          :label="t?.sekolahLain ? 'Tetap pakai file ini' : 'Pakai data ini'"
          :loading="menerapkan"
          @click="terapkan"
        />
      </div>
    </template>
  </UModal>
</template>
