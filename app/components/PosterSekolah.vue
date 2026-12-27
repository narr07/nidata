<script setup lang="ts">
import type { Block } from '~/utils/blocks'
import { parseBold } from '~/utils/blocks'
import { IKON_POSTER } from '~/data/poster'
import { namaSekolahPendek, type Profil } from '~/utils/profil'

/** Poster A3. Semua ukuran memakai em yang ikut lebar kertas, jadi pratinjau sama dengan PDF. */
defineProps<{ blok: Extract<Block, { t: 'poster' }>, profil: Profil }>()
</script>

<template>
  <div class="lembar">
    <div class="isi" :style="{ '--a': blok.isi.warna, '--b': blok.isi.aksen, '--l': blok.isi.latar }">
      <div class="kepala">
        <div class="sekolah">
          <img v-if="profil.logoKiri" :src="profil.logoKiri" alt="">
          <div class="nama"><b>{{ namaSekolahPendek(profil) }}</b><br>Kecamatan {{ profil.kecamatan }}, Kabupaten {{ profil.kabupaten }}</div>
          <img v-if="profil.logoKanan" :src="profil.logoKanan" alt="">
        </div>
        <p class="judul">{{ blok.isi.judul }}</p>
        <p class="sub">{{ blok.isi.sub }}</p>
      </div>
      <div class="badan" :style="{ '--s': blok.isi.skala ?? 1 }">
        <div v-for="g in blok.isi.bagian" :key="g.judul">
          <p class="h2">{{ g.judul }}</p>
          <p v-if="g.teks" class="pita"><template v-for="(s, i) in parseBold(g.teks)" :key="i"><b v-if="s.bold">{{ s.text }}</b><template v-else>{{ s.text }}</template></template></p>
          <div v-if="g.kartu" class="kisi" :style="{ gridTemplateColumns: `repeat(${g.kolom ?? 2}, 1fr)` }">
            <div v-for="[ikon, judul, teks] in g.kartu" :key="judul" class="kartu" :class="{ mendatar: g.mendatar }">
              <!-- eslint-disable-next-line vue/no-v-html -- ikon berasal dari konstanta di app/data/poster.ts -->
              <svg viewBox="0 0 24 24" :class="{ besar: (g.kolom ?? 2) > 4 }" aria-hidden="true" v-html="IKON_POSTER[ikon]" />
              <div><b>{{ judul }}</b><span v-if="teks">{{ teks }}</span></div>
            </div>
          </div>
          <p v-if="g.catatan" class="catatan">{{ g.catatan }}</p>
        </div>
        <p v-if="blok.isi.pesan" class="pita"><template v-for="(s, i) in parseBold(blok.isi.pesan)" :key="i"><b v-if="s.bold">{{ s.text }}</b><template v-else>{{ s.text }}</template></template></p>
      </div>
      <div class="kaki"><p>{{ blok.bantuan }}</p><strong>{{ blok.kontak }}</strong></div>
    </div>
  </div>
</template>

<style scoped>
.lembar { container-type: inline-size; aspect-ratio: 297 / 419.5; overflow: hidden; }
/* 1em = 1/112 lebar kertas */
.isi { font-size: calc(100cqw / 112); height: 100%; display: flex; flex-direction: column; background: var(--l); color: #22263a; font-family: var(--font-sans); line-height: 1.35; }
.kepala { background: var(--a); color: #fff; border-radius: 0 0 5em 5em; padding: 2.6em 5.5em 3.4em; }
.sekolah { display: flex; align-items: center; gap: 1.6em; }
.sekolah img { height: 6em; }
.nama { flex: 1; font-size: 1.9em; line-height: 1.3; }
.judul { font-size: 6.6em; font-weight: 800; line-height: 1.05; letter-spacing: -0.02em; margin-top: 0.35em; text-wrap: balance; }
.sub { font-size: 2.5em; line-height: 1.4; margin-top: 0.45em; }
.badan { font-size: calc(1em * var(--s)); flex: 1; min-height: 0; padding: 2.4em calc(5.5em / var(--s)); display: flex; flex-direction: column; justify-content: space-between; }
.h2 { font-size: 3em; font-weight: 800; color: var(--a); margin-bottom: 0.35em; }
.kisi { display: grid; gap: 1.5em; }
.kartu { background: #fff; border-radius: 2.2em; padding: 1.7em; text-align: center; }
.kartu svg { width: 5.6em; height: 5.6em; margin: 0 auto 0.6em; color: var(--a); display: block; }
.kartu svg.besar { width: 9.4em; height: 9.4em; }
.kartu b { display: block; font-size: 2.3em; line-height: 1.25; }
.kartu span { display: block; font-size: 2em; line-height: 1.32; margin-top: 0.15em; }
.kartu.mendatar { display: flex; align-items: center; gap: 1.6em; text-align: left; }
.kartu.mendatar svg { flex: none; margin: 0; }
.pita { background: var(--b); border-radius: 0.9em; padding: 0.75em 1.1em; font-size: 2.4em; line-height: 1.38; }
.catatan { font-size: 2.1em; margin-top: 0.5em; }
.kaki { background: var(--a); color: #fff; padding: 2em 5.5em; display: flex; justify-content: space-between; align-items: center; gap: 3em; }
.kaki p { font-size: 2.1em; }
.kaki strong { font-size: 2.8em; font-weight: 800; white-space: nowrap; }
</style>
