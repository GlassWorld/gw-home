<script setup lang="ts">
const paths = {
  key: 'M14.5 13a5.5 5.5 0 1 0-3.6-3.5L2.5 18V22H7v-3h3v-3h2l2.5-3Z M17 7h.01',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z M15 15l6 6',
  tags: 'M3 3h8l10 10-8 8L3 11V3Z M7.5 7.5h.01 M15 3l6 6',
  check: 'M5 12l4.5 4.5L19 7',
  copy: 'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1',
  star: 'M12 2.5l2.96 6 6.62.96-4.79 4.67 1.13 6.59L12 17.61l-5.92 3.11 1.13-6.59-4.79-4.67 6.62-.96Z',
  plus: 'M12 5v14 M5 12h14',
  close: 'M6 6l12 12 M6 18L18 6',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  list: 'M4 5h1 M9 5h11 M4 12h1 M9 12h11 M4 19h1 M9 19h11',
  down: 'M6 9l6 6 6-6'
}
defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>

<style scoped>
svg { display: block; flex-shrink: 0; }
</style>
