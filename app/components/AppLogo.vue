<script setup lang="ts">
/** Logo NIDATA, lihat DESIGN.md §2. variant: 'color' | 'reverse' | 'mono' */
withDefaults(defineProps<{ variant?: 'color' | 'reverse' | 'mono', mark?: boolean }>(), { variant: 'color', mark: false })
</script>

<template>
  <span class="inline-flex items-center gap-2" aria-label="NIDATA">
    <svg viewBox="0 0 256 256" class="size-8 shrink-0" aria-hidden="true">
      <rect width="256" height="256" rx="56" :fill="variant === 'reverse' ? '#fff' : variant === 'mono' ? 'currentColor' : 'var(--color-papan-700)'" />
      <path
        d="M54.5 70V186M54.5 70L121.5 186M201.5 70V186"
        fill="none"
        :stroke="variant === 'reverse' ? 'var(--color-papan-700)' : variant === 'mono' ? 'var(--ui-bg)' : '#fff'"
        stroke-width="28"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <g :fill="variant === 'reverse' ? 'var(--color-papan-400)' : variant === 'mono' ? 'var(--ui-bg)' : 'var(--color-papan-200)'">
        <circle v-for="y in [70, 109, 148]" :key="y" cx="161.5" :cy="y" r="13" />
      </g>
    </svg>
    <span v-if="!mark" class="text-xl font-extrabold tracking-tight" :class="variant === 'reverse' ? 'text-white' : 'text-highlighted'">NIDATA</span>
  </span>
</template>
