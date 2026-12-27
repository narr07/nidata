<script setup lang="ts">
import { aturSimak, butirPkks } from '~/utils/simak'
import type { EntriSimak } from '~/utils/simak'

/** Buat folder bukti PKKS di Google Drive sekolah, lalu isikan tautannya ke butir yang masih kosong. */
const { entri, tahun } = defineProps<{ entri: EntriSimak, tahun: number }>()
const { isDesktop, driveSiapkanPkks, driveBukaFolder } = useDesktopBackend()
const { siap, status, muatStatus } = useGoogleDrive()
const { simak } = useSimak()
const toast = useToast()

const buka = ref(false)
const bagikan = ref(false)
const bekerja = ref(false)

onMounted(() => { if (!status.value) muatStatus() })

async function buat() {
  bekerja.value = true
  try {
    const h = await driveSiapkanPkks(tahun, butirPkks(), bagikan.value)
    const kosong = Object.entries(h.tautan).filter(([n]) => !simak.value.isian[entri.kunci]?.[n])
    for (const [n, v] of kosong) aturSimak(simak.value, entri, { n, t: 'tautan' }, v)
    buka.value = false
    toast.add({
      title: h.baru ? `${h.baru} folder dibuat di Google Drive` : 'Semua folder sudah ada',
      description: `${kosong.length} tautan diisikan. Tautan yang sudah Anda isi tidak diganti.`,
      color: 'success',
    })
    if (h.galat_bagikan) toast.add({ title: 'Folder belum bisa dibuka orang lain', description: h.galat_bagikan, color: 'warning', duration: 15000 })
  }
  catch (e) {
    toast.add({ title: 'Folder PKKS belum selesai dibuat', description: `${e}. Coba lagi, folder yang sudah jadi akan dipakai.`, color: 'error' })
    await muatStatus()
  }
  finally { bekerja.value = false }
}

async function bukaDrive() {
  try { await driveBukaFolder() }
  catch (e) { toast.add({ title: 'Google Drive belum terbuka', description: String(e), color: 'error' }) }
}
</script>

<template>
  <UCard v-if="isDesktop" :ui="{ body: 'p-4 sm:p-4 flex flex-wrap items-center justify-between gap-3' }">
    <div class="min-w-0 flex-1 text-sm">
      <p class="font-semibold">Folder bukti di Google Drive</p>
      <p class="text-muted">
        {{ siap ? `NIDATA membuat folder PKKS ${tahun} berisi satu folder per butir, lalu mengisikan tautannya di bawah.` : 'Hubungkan Google Drive sekolah dulu di Profil Sekolah, supaya folder dan tautannya bisa dibuat otomatis.' }}
      </p>
    </div>
    <div class="flex flex-wrap gap-2">
      <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-file-pen" label="Buat dokumen bukti" to="/template?kategori=PKKS" />
      <template v-if="siap">
        <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-external-link" label="Buka Google Drive" @click="bukaDrive" />
        <UButton size="sm" icon="i-lucide-folder-plus" label="Buat folder dan tautan" @click="buka = true" />
      </template>
      <UButton v-else color="neutral" variant="outline" size="sm" label="Buka Profil Sekolah" to="/profil" />
    </div>

    <UModal v-model:open="buka" :title="`Buat folder PKKS ${tahun}`" :description="`Folder dibuat di akun ${status?.email ?? 'Google sekolah'}, di dalam folder NIDATA.`">
      <template #body>
        <UCheckbox
          v-model="bagikan"
          label="Siapa pun yang punya tautan boleh melihat isinya"
          :description="`Pengawas butuh ini agar bisa membuka bukti dari SIMAK. Yang terbuka hanya folder PKKS ${tahun}. Jangan taruh data pribadi siswa di sana.`"
        />
      </template>
      <template #footer>
        <UButton color="neutral" variant="ghost" label="Batal" :disabled="bekerja" @click="buka = false" />
        <UButton label="Buat folder" :loading="bekerja" @click="buat" />
      </template>
    </UModal>
  </UCard>
</template>
