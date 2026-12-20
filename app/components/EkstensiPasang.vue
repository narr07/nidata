<script setup lang="ts">
/** Kartu unduh dan cara pasang ekstensi browser; langkah pemakaiannya diisi lewat slot. */
const { nama, status = '' } = defineProps<{ nama: 'bmdinput' | 'simakinput', judul: string, status?: string }>()
const { unduhEkstensi } = useDesktopBackend()
const toast = useToast()

async function unduh() {
  try { await unduhEkstensi(nama) }
  catch (e) { toast.add({ title: 'Ekstensi belum terunduh', description: String(e), color: 'error' }) }
}
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p class="font-semibold">{{ judul }}</p>
          <p v-if="status" class="text-xs text-muted">{{ status }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <slot name="aksi" />
          <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-download" label="Unduh ekstensi" @click="unduh" />
        </div>
      </div>
    </template>
    <div class="grid gap-6 text-sm md:grid-cols-2">
      <div>
        <p class="mb-1 font-medium">Pasang sekali di Edge atau Chrome</p>
        <ol class="list-decimal space-y-1 pl-5 text-muted">
          <li>Unduh ekstensi, lalu ekstrak ZIP-nya ke folder yang tidak akan dihapus.</li>
          <li>Buka edge://extensions atau chrome://extensions, lalu nyalakan Developer mode.</li>
          <li>Pilih Load unpacked, lalu pilih folder hasil ekstrak tadi.</li>
        </ol>
      </div>
      <div>
        <p class="mb-1 font-medium">Setiap kali input</p>
        <ol class="list-decimal space-y-1 pl-5 text-muted">
          <slot />
        </ol>
      </div>
    </div>
  </UCard>
</template>
