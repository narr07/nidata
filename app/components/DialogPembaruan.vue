<script setup lang="ts">
import { butirCatatanRilis } from '~/utils/catatanRilis'

const { update, versi, buka, tahap, sibuk, progres, galat, cek, pasang, siapkan } = useUpdater()
const siapData = useState<boolean>('storage-siap', () => false)
const catatan = computed(() => butirCatatanRilis(update.value?.body ?? ''))
const judul = computed(() => update.value ? `NIDATA ${update.value.version} tersedia` : 'Pembaruan NIDATA')

// Tunggu data sekolah selesai dimuat supaya pembaruan tidak mencadangkan data kosong.
watch(siapData, (siap) => {
  if (siap) siapkan()
}, { immediate: true })
</script>

<template>
  <UModal v-model:open="buka" :title="judul" :description="`Versi terpasang ${versi}`" :dismissible="!sibuk" :close="!sibuk">
    <template #body>
      <div class="space-y-3 text-sm" aria-live="polite">
        <UAlert v-if="galat" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Pembaruan gagal" :description="galat" />
        <p v-if="tahap === 'memeriksa'">Memeriksa versi terbaru...</p>
        <template v-else-if="update">
          <ul v-if="catatan.length" class="max-h-64 list-disc space-y-1.5 overflow-auto pl-5">
            <li v-for="(c, i) in catatan" :key="i">{{ c }}</li>
          </ul>
          <template v-if="sibuk">
            <UProgress :model-value="tahap === 'mengunduh' ? progres : null" />
            <p>{{ tahap === 'mengunduh' ? `Mengunduh ${progres}%` : 'Memasang. NIDATA akan tertutup sebentar lalu terbuka lagi.' }}</p>
          </template>
          <p v-else class="text-muted">Data sekolah tidak berubah. Backup dibuat sebelum versi baru dipasang.</p>
        </template>
        <p v-else-if="!galat">NIDATA sudah versi terbaru.</p>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="outline" :label="update ? 'Nanti' : 'Tutup'" :disabled="sibuk" @click="buka = false" />
        <UButton v-if="update" icon="i-lucide-download" label="Perbarui sekarang" :loading="sibuk" @click="pasang" />
        <UButton v-else-if="galat" label="Coba lagi" :loading="tahap === 'memeriksa'" @click="cek()" />
      </div>
    </template>
  </UModal>
</template>
