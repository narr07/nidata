<script setup lang="ts">
import pkg from '../../../package.json'
import type { Layar } from '~/components/content/LayarContoh.vue'

const { data: page } = await useAsyncData('index', () => queryCollection('index').first())

const langkah = computed(() => (page.value?.langkah.items ?? []).map(l => ({ ...l, layar: l.layar as unknown as Layar })))

useSeoMeta({
  title: '',
  ogTitle: 'NIDATA: Checklist & template administrasi SD',
  description: page.value?.seo.description,
  ogDescription: page.value?.seo.description
})

// Data terstruktur aplikasi untuk mesin pencari. Tanpa rating karena memang belum ada datanya.
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      'name': 'NIDATA',
      'description': page.value?.seo.description,
      'url': `${URL_SITUS}/`,
      'image': `${URL_SITUS}/og-image.png`,
      'applicationCategory': 'BusinessApplication',
      'operatingSystem': 'Windows',
      'softwareVersion': pkg.version,
      'inLanguage': 'id-ID',
      'isAccessibleForFree': true,
      'license': 'https://opensource.org/licenses/MIT',
      'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'IDR' },
      'author': { '@type': 'Person', 'name': 'Dinar Permadi Yusup', 'url': 'https://permadi.dev' }
    })
  }]
})
</script>

<template>
  <div v-if="page">
    <UPageHero
      :headline="page.hero.headline"
      :description="page.description"
      :links="page.hero.links"
    >
      <template #top>
        <HeroBackground />
      </template>

      <template #title>
        <MDC
          :value="page.title"
          unwrap="p"
        />
      </template>

      <!-- Tangkapan layar aplikasi (aset gambar statis). -->
      <img
        v-if="page.hero.image"
        :src="page.hero.image.src"
        :alt="page.hero.image.alt"
        class="w-full rounded-lg shadow-2xl ring ring-default"
        loading="eager"
      >
    </UPageHero>

    <UPageSection>
      <VersiBaru
        nama="NIDATA"
        catatan="/rilis"
      />
    </UPageSection>

    <UPageSection
      v-for="section in page.sections"
      :id="section.id"
      :key="section.id"
      :headline="section.headline"
      :title="section.title"
      :description="section.description"
      :orientation="section.orientation"
      :reverse="section.reverse"
      :features="section.features"
    >
      <img
        v-if="section.image"
        :src="section.image.src"
        :alt="section.image.alt"
        class="w-full rounded-lg shadow-xl ring ring-default"
        loading="lazy"
      >
    </UPageSection>

    <UPageSection
      :title="page.features.title"
      :description="page.features.description"
    >
      <UPageGrid>
        <UPageCard
          v-for="(item, i) in page.features.items"
          :key="i"
          v-bind="item"
          spotlight
        />
      </UPageGrid>
    </UPageSection>

    <UPageSection
      :title="page.langkah.title"
      :description="page.langkah.description"
    >
      <CaraKerja :langkah="langkah" />
    </UPageSection>

    <UPageSection
      id="unduh"
      :title="page.unduh.title"
      :description="page.unduh.description"
    >
      <DownloadCard />
    </UPageSection>

    <UPageSection
      :title="page.faq.title"
      :description="page.faq.description"
    >
      <UAccordion
        :items="page.faq.items"
        type="multiple"
        class="mx-auto w-full max-w-3xl"
        :ui="{ trigger: 'text-base', body: 'text-muted' }"
      />
    </UPageSection>

    <UPageSection
      title="Satu keluarga aplikasi sekolah"
      description="Masing-masing gratis dan bisa dipakai sendiri-sendiri."
    >
      <KeluargaAplikasi ini="NIDATA" />
    </UPageSection>

    <USeparator />

    <UPageCTA
      v-bind="page.cta"
      variant="naked"
    />
  </div>
</template>
