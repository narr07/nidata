<script setup lang="ts">
/** Pengaturan arsip dokumen: folder root di laptop dan unggah ke Google Drive ("Arsip Sekolah"). */
const backend = useDesktopBackend()
const toast = useToast()
const { arsip, simpanPengaturan, status, pakaiDrive, muatStatus } = useGoogleDrive()

onMounted(() => {
  if (!status.value) muatStatus()
})

const contoh = computed(() => `NIDATA/${segmenArsip(periodeSekarang().ta, 'SK', 'Kesiswaan').join('/')}/SK_Tim_UKS.pdf`)

async function coba(kerja: () => Promise<unknown>, judul: string) {
  try {
    await kerja()
  }
  catch (e) {
    toast.add({ title: judul, description: e instanceof Error ? e.message : String(e), color: 'error' })
  }
}

const pilihFolder = () => coba(async () => {
  const folder = await backend.arsipPilihFolder()
  if (folder) simpanPengaturan({ folderLokal: folder })
}, 'Gagal memilih folder')
</script>

<template>
  <UCard v-if="backend.isDesktop.value">
    <template #header>
      <div class="flex items-center gap-2">
        <UIcon name="i-lucide-archive" class="size-5 text-primary" />
        <p class="font-semibold">Arsip Dokumen</p>
      </div>
    </template>

    <div class="space-y-5 text-sm">
      <p class="text-muted">
        Tombol <strong class="text-highlighted">Simpan ke Arsip</strong> di halaman dokumen menyusun berkas otomatis per tahun pelajaran dan jenis,
        mis. <code>{{ contoh }}</code>. Susunan yang sama dipakai di laptop dan Google Drive.
      </p>

      <div class="space-y-2">
        <p class="font-medium">Folder di laptop</p>
        <div class="flex flex-wrap items-center gap-2">
          <UInput :model-value="arsip.folderLokal" placeholder="Belum dipilih (tidak disimpan di laptop)" readonly class="min-w-64 flex-1" />
          <UButton icon="i-lucide-folder-open" :label="arsip.folderLokal ? 'Ganti' : 'Pilih folder'" @click="pilihFolder" />
          <template v-if="arsip.folderLokal">
            <UButton color="neutral" variant="outline" icon="i-lucide-external-link" label="Buka" @click="coba(() => backend.arsipBukaLokal(arsip.folderLokal), 'Gagal membuka folder')" />
            <UButton color="neutral" variant="ghost" icon="i-lucide-x" aria-label="Kosongkan folder arsip" @click="simpanPengaturan({ folderLokal: '' })" />
          </template>
        </div>
      </div>

      <div class="space-y-2 border-t border-default pt-4">
        <USwitch
          :model-value="arsip.unggahDrive"
          label="Unggah juga ke Google Drive"
          description="Disimpan di folder Arsip Sekolah, folder yang sama dengan arsip SiLajur. Bagikan folder itu ke bendahara agar arsipnya ikut tersusun di sana."
          @update:model-value="simpanPengaturan({ unggahDrive: $event })"
        />
        <div v-if="arsip.unggahDrive" class="flex flex-wrap items-center gap-2">
          <UButton v-if="pakaiDrive" color="neutral" variant="outline" icon="i-lucide-external-link" label="Buka Arsip Sekolah di Drive" @click="coba(backend.arsipBukaDrive, 'Gagal membuka Google Drive')" />
          <p v-else class="text-muted">
            Hubungkan Google Drive di atas agar dokumen ikut diunggah.
          </p>
        </div>
      </div>
    </div>
  </UCard>
</template>
