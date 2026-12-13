<script setup lang="ts">
import { allNotes, matches } from '../composables/use-notes'
import type { NoteFilter, NoteSummary, NoteFolder } from '../types/note'
import NoteIcon from './NoteIcon.vue'

const props = defineProps<{
  notes: NoteSummary[]
  folders: NoteFolder[]
  selected: NoteFilter
  addFolder: (name: string) => Promise<boolean>
}>()
defineEmits<{ choose: [filter: NoteFilter]; toggle: [] }>()
const name = ref('')
const adding = ref(false)
const pending = ref(false)
const groups = computed<{ name: string; items: NoteFilter[] }[]>(() => [
  { name: '', items: [allNotes, { kind: 'star', label: '즐겨찾기' }, { kind: 'work', label: '업무 연결' }, { kind: 'inbox', label: '미분류' }] },
  { name: '폴더', items: props.folders.map(f => ({ kind: 'folder', label: f.name, value: f.uuid })) },
  { name: '태그', items: Array.from(new Set(props.notes.filter(n => !n.trashed).flatMap(n => n.tags))).sort()
    .map(tag => ({ kind: 'tag', label: tag, value: tag })) },
  { name: '', items: [{ kind: 'trash', label: '휴지통' }] }
])

async function submit() {
  if (!name.value.trim() || pending.value) return
  pending.value = true
  if (await props.addFolder(name.value)) {
    adding.value = false
    name.value = ''
  }
  pending.value = false
}
</script>

<template>
  <nav aria-label="메모 분류" class="note-navigation">
    <div class="note-bar">
      <CommonBasePageHeader title="메모" />
      <button class="note-action" aria-label="분류 닫기" title="분류 닫기" @click="$emit('toggle')"><NoteIcon name="panel" /></button>
    </div>
    <section v-for="(group, index) in groups" :key="index">
      <div v-if="group.name" class="group-label">
        {{ group.name }}
        <button v-if="group.name === '폴더'" class="note-action" aria-label="폴더 추가" @click="adding = !adding">
          <NoteIcon :name="adding ? 'close' : 'plus'" />
        </button>
      </div>
      <form v-if="group.name === '폴더' && adding" @submit.prevent="submit">
        <input v-model="name" class="input-field" aria-label="폴더 이름" placeholder="폴더 이름" maxlength="50" @keydown.esc="adding = false">
        <button class="note-action" aria-label="폴더 저장" :disabled="pending || !name.trim()"><NoteIcon name="enter" /></button>
      </form>
      <button v-for="item in group.items" :key="item.kind + item.value" type="button" class="filter"
        :aria-pressed="item.kind === selected.kind && selected.value === item.value" :title="item.label" @click="$emit('choose', item)">
        <NoteIcon :name="item.kind" :class="item.kind" />
        <span>{{ item.label }}</span><small>{{ notes.filter(n => matches(n, item)).length }}</small>
      </button>
    </section>
  </nav>
</template>

<style scoped>
.note-navigation { display: flex; flex-direction: column; background: color-mix(in srgb, var(--color-surface-muted) 54%, var(--color-surface)); }
.note-bar, .group-label, form { justify-content: space-between; }
section { padding: var(--space-3) var(--space-2); }
section + section { border-top: 1px solid var(--color-border); }
section:last-child { margin-top: auto; }
form, .group-label, .filter { display: flex; align-items: center; gap: var(--space-2); }
.group-label { color: var(--color-text-muted); font-size: .81rem; padding-left: 10px; margin-bottom: 6px; min-height: 30px; }
form input { min-width: 0; width: 100%; }
.filter { min-height: var(--control-height); width: 100%; padding: 0 10px; border: none; border-radius: var(--radius-small); background: none; text-align: left; color: inherit; font-size: .9rem; }
.filter span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.filter small { margin-left: auto; color: var(--color-text-muted); }
.filter svg { color: var(--color-text-muted); }
.filter .star { color: var(--color-warning); }
.filter .folder, .filter .tag { color: var(--color-primary); }
.filter:nth-of-type(3n+2) :is(.folder,.tag) { color: var(--color-success); }
.filter:nth-of-type(3n) :is(.folder,.tag) { color: #bfa6ff; }
.filter:hover { background: var(--color-surface-strong); }
.filter[aria-pressed=true] { background: var(--color-primary-soft); color: var(--color-primary-strong); font-weight: 650; }
.filter[aria-pressed=true] svg { color: inherit; }
</style>
