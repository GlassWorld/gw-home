<script setup lang="ts">
import NoteWorkspace from '~/features/note/components/NoteWorkspace.vue'

definePageMeta({ middleware: 'auth' })
</script>

<template>
  <NoteWorkspace />
</template>
