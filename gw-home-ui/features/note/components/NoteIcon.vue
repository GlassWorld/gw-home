<script setup lang="ts">
const paths = {
  all: 'M6 3h12q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V5q0-2 2-2Zm3 0v18m3-13h5m-5 4h3',
  folder: 'M3 19V5q0-1 1-1h6l3 3h7q1 0 1 1v11q0 1-1 1H4q-1 0-1-1Z',
  work: 'M3 7h18v13H3ZM9 7V4h6v3M3 12q9 4 18 0m-9 0v3',
  inbox: 'M3 13 6 5h12l3 8v6H3Zm0 0h6l1 2h4l1-2h6',
  star: 'm12 2 3 6.4 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1Z',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  pin: 'M8 3h8m-7 0-1 8-3 3v1h14v-1l-3-3-1-8m-3 12v7',
  tag: 'M4 9h17M3 15h17M10 3 6 21M18 3l-4 18',
  link: 'm9 15 6-6m-4-2 2-2a4.3 4.3 0 0 1 6 6l-2 2m-4 4-2 2a4.3 4.3 0 0 1-6-6l2-2',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  copy: 'M9 8h11v13H9Zm-5 8V3h11',
  check: 'm3 6 2 2 4-4m-6 12 2 2 4-4m3-8h9m-9 10h9',
  plus: 'M4 12h16M12 4v16',
  back: 'M21 12H3m8-8-8 8 8 8',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  close: 'm5 5 14 14M5 19 19 5',
  panel: 'M3 4h18v16H3Zm6 0v16',
  maximize: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  minimize: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  enter: 'M20 5v9H4m5-5-5 5 5 5',
  more: 'M5 12a.7.7 0 1 0 0 .1M12 12a.7.7 0 1 0 0 .1M19 12a.7.7 0 1 0 0 .1'
}
defineProps<{ name: keyof typeof paths }>()
</script>
<template>
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path :d="paths[name]" />
  </svg>
</template>
<style scoped>
svg { flex: none; }
</style>
