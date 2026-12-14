<script setup lang="ts">
const props = defineProps<{ icon?: string }>()
const failed = ref(false)
watch(() => props.icon, () => { failed.value = false })
</script>

<template>
  <span class="exercise-icon" aria-hidden="true">
    <img v-if="icon && /^[a-z][a-z0-9-]*$/.test(icon) && !failed" :src="'/icons/exercises/' + icon + '.webp'"
      alt="" decoding="async" @error="failed = true">
    <span v-else>🏋️</span>
  </span>
</template>

<style scoped>
.exercise-icon { display:grid; place-items:center; flex:none; width:72px; height:60px; overflow:hidden; background:#0a0b0d; border-radius:6px; font-size:24px; }
.exercise-icon img { display:block; width:100%; height:100%; min-height:0; object-fit:contain; }
</style>
