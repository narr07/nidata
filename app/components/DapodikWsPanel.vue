<script setup lang="ts">
/** Tarik data sekolah dari Web Service Dapodik. Khusus desktop: browser diblokir Dapodik (CORS). */
const KUNCI = 'ceklis:dapodik-ws'

const { profil } = useProfil()
const { periode } = usePeriode()
const { isDesktop, dapodikTarik, dapodikAdaToken, dapodikLupakanToken } = useDesktopBackend()
const { imporDapodik } = useSptjmImport()

const form = reactive({ host: 'localhost', port: 5774, npsn: '' })
const token = ref('')
const adaToken = ref(false)
const menarik = ref(false)
const galat = ref('')

const semesterId = computed(() => `${periode.value.ta.split('/')[0]}${periode.value.semester === 'ganjil' ? 1 : 2}`)
const bisaTarik = computed(() => Boolean(form.host.trim() && form.port && form.npsn.trim() && (token.value.trim() || adaToken.value)))

onMounted(async () => {
  try { Object.assign(form, JSON.parse(localStorage.getItem(KUNCI) ?? '{}')) }
  catch { /* pakai nilai bawaan */ }
  form.npsn ||= profil.value.npsn
  if (isDesktop.value) adaToken.value = await dapodikAdaToken().catch(() => false)
})

async function tarik() {
  menarik.value = true
  galat.value = ''
  try {
    const data = await dapodikTarik({ ...form, port: Number(form.port), semesterId: semesterId.value, token: token.value })
    simpanLokal(KUNCI, form)
    adaToken.value = true
    token.value = ''
    imporDapodik(data)
  }
  catch (e) { galat.value = e instanceof Error ? e.message : String(e) }
  finally { menarik.value = false }
}

async function lupakan() {
  try {
    await dapodikLupakanToken()
    adaToken.value = false
  }
  catch (e) { galat.value = String(e) }
}
</script>

<template>
  <UCard>
    <template #header>
      <p class="font-semibold">Tarik dari aplikasi Dapodik</p>
      <p class="text-xs text-muted">Profil, guru, rombel, siswa, agama, dan BB/TB lewat Web Service. Isi SIMAK ikut terisi. NIDATA hanya membaca, tidak mengubah Dapodik.</p>
    </template>

    <UAlert
      v-if="!isDesktop"
      color="neutral"
      variant="subtle"
      icon="i-lucide-monitor"
      title="Hanya di aplikasi Windows"
      description="Browser tidak diizinkan membaca Web Service Dapodik. Di sini, pakai PDF SPTJM di bawah."
    />

    <form v-else class="space-y-4" @submit.prevent="tarik">
      <p class="text-sm">
        Di Dapodik, buka <strong>Pengaturan → Web Service</strong>, tambahkan aplikasi bernama NIDATA, lalu salin tokennya ke sini.
      </p>
      <div class="grid gap-3 sm:grid-cols-4">
        <UFormField label="Alamat komputer Dapodik" help="localhost bila Dapodik ada di laptop ini." class="sm:col-span-2">
          <UInput v-model="form.host" placeholder="192.168.1.10" class="w-full" />
        </UFormField>
        <UFormField label="Port">
          <UInput v-model="form.port" type="number" class="w-full" />
        </UFormField>
        <UFormField label="NPSN">
          <UInput v-model="form.npsn" inputmode="numeric" class="w-full" />
        </UFormField>
      </div>
      <UFormField label="Token Web Service" :help="adaToken ? 'Token sudah tersimpan di komputer ini. Isi hanya bila ingin menggantinya.' : 'Disimpan di Credential Manager Windows, tidak ikut backup atau ekspor.'">
        <UInput v-model="token" type="password" autocomplete="off" :placeholder="adaToken ? 'Tersimpan' : 'Tempel token'" class="w-full" />
      </UFormField>

      <UAlert v-if="galat" color="error" variant="subtle" icon="i-lucide-triangle-alert" title="Data belum ditarik" :description="galat" />

      <div class="flex flex-wrap items-center gap-2">
        <UButton type="submit" icon="i-lucide-download" :label="menarik ? 'Menarik data...' : 'Tarik data'" :loading="menarik" :disabled="!bisaTarik" />
        <UButton v-if="adaToken" color="neutral" variant="ghost" label="Hapus token" :disabled="menarik" @click="lupakan" />
        <span class="text-xs text-muted">Semester {{ periode.semester }} {{ periode.ta }}, sesuai pilihan di Beranda.</span>
      </div>
    </form>
  </UCard>
</template>
