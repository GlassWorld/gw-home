<script setup lang="ts">
import NoteWorkspace from '~/features/note/components/NoteWorkspace.vue'

definePageMeta({ middleware: 'auth', fullscreen: true })
</script>

<template>
  <NoteWorkspace />
</template>
