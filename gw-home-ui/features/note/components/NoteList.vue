<script setup lang="ts">
import { noteTitle } from '../composables/use-notes'
import type { NoteFilter, NoteSummary, NoteOrder, NoteFolder } from '../types/note'
import NoteIcon from './NoteIcon.vue'

const props = defineProps<{
  rows: NoteSummary[]
  filter: NoteFilter
  folders: NoteFolder[]
  selected?: string
  searching: boolean
  searchError: boolean
}>()
const emit = defineEmits<{ toggle: []; open: [uuid: string]; create: []; retry: [] }>()
const order = defineModel<NoteOrder>('order', { required: true })
const keyword = defineModel<string>('keyword', { required: true })
const quick = defineModel<string>('quick', { required: true })
const searchingMode = ref(false)
const field = ref<HTMLInputElement>()
const sections = computed(() => [
  { name: '고정됨', pinned: true, items: props.rows.filter(n => n.pinned) },
  { name: keyword.value ? '검색 결과' : order.value === 'recent' ? '최근 메모' : '메모', pinned: false, items: props.rows.filter(n => !n.pinned) }
])

function toggleSearch() {
  searchingMode.value = !searchingMode.value
  keyword.value = ''
  nextTick(() => field.value?.focus())
}

function date(value: string) {
  const time = new Date(value)
  return time.toDateString() === new Date().toDateString()
    ? time.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
    : time.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })
}

function paste(event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text/plain')
  if (!text || !text.includes('\n') || quick.value || text.length > 100000) return
  event.preventDefault()
  quick.value = text
  emit('create')
}
</script>

<template>
  <section class="note-list" aria-label="메모 목록">
    <div class="note-bar">
      <button aria-label="분류 열기" class="note-action open-nav" @click="emit('toggle')"><NoteIcon name="panel" /></button>
      <strong :title="filter.label">{{ filter.label }}</strong><small>{{ rows.length }}</small>
      <button class="note-action search" aria-label="메모 검색" title="메모 검색" :aria-pressed="searchingMode" @click="toggleSearch"><NoteIcon name="search" /></button>
      <select v-model="order" aria-label="메모 정렬">
        <option value="recent">최근순</option><option value="oldest">과거순</option><option value="title">제목순</option>
      </select>
    </div>
    <div v-if="searchingMode" class="capture">
      <input ref="field" v-model="keyword" type="search" aria-label="검색어" maxlength="200" placeholder="본문, 코드, 태그 검색" @keydown.esc="toggleSearch">
      <button class="note-action" aria-label="검색 닫기" @click="toggleSearch"><NoteIcon name="close" /></button>
    </div>
    <form v-else-if="filter.kind !== 'trash'" class="capture" @submit.prevent="emit('create')">
      <button class="note-action" aria-label="새 메모" title="새 메모"><NoteIcon name="plus" /></button>
      <input ref="field" v-model="quick" aria-label="빠른 메모 입력" maxlength="100000" placeholder="빠른 메모 입력" @paste="paste">
      <button class="note-action" aria-label="메모 추가" title="메모 추가"><NoteIcon name="enter" /></button>
    </form>
    <CommonBaseState v-if="searching" state="loading" message="검색 중입니다." />
    <CommonBaseState v-else-if="searchError" state="error" message="검색할 수 없습니다." action-label="다시 시도" @action="emit('retry')" />
    <CommonBaseState v-else-if="!rows.length" state="empty" :message="keyword ? '검색 결과가 없습니다.' : '메모가 없습니다.'" />
    <template v-else>
      <section v-for="section in sections" v-show="section.items.length" :key="section.name">
        <h2><NoteIcon v-if="section.pinned" name="pin" />{{ section.name }}</h2>
        <button v-for="item in section.items" :key="item.uuid" class="row" :aria-current="item.uuid === selected" @click="emit('open', item.uuid)">
          <span><strong>{{ noteTitle(item) }}</strong><NoteIcon v-if="item.starred" name="star" class="favorite" /></span>
          <span class="snippet">{{ item.title.trim() ? item.preview : item.preview.trim().split('\n').slice(1).join(' ') }}</span>
          <small><NoteIcon :name="item.folderUuid ? 'folder' : 'inbox'" />
            <span>{{ folders.find(f => f.uuid === item.folderUuid)?.name || '미분류' }}</span>
            <NoteIcon v-if="item.workUnitUuid" name="link" /><time>{{ date(item.updatedAt) }}</time>
          </small>
        </button>
      </section>
    </template>
  </section>
</template>

<style scoped>
.note-list { padding: 0 var(--space-3) var(--space-3); }
.note-list .note-bar { padding-inline: 0; }
.search, time { margin-left: auto; }
select { border: none; color: var(--color-text-muted); font-size: .78rem; background: var(--color-surface); min-height: var(--control-height); }
.capture { display: flex; align-items: center; gap: 8px; background: var(--color-surface-muted); border: 1px solid var(--color-border); border-radius: var(--radius-small); padding: 3px; margin-bottom: 14px; }
.capture:focus-within { border-color: var(--color-focus); }
.capture input { flex: 1; min-width: 0; border: none; background: none; color: inherit; font-size: 1rem; min-height: var(--control-height); }
.capture button:first-child { color: var(--color-primary); }
h2, .row > span:first-child, .row small { display: flex; align-items: center; gap: 6px; }
h2, small { font-size: .8rem; color: var(--color-text-muted); }
h2 { margin: 16px 8px 6px; font-weight: 500; }
.row { width: 100%; padding: 10px; color: inherit; display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; text-align: left; background: none; border: 0; border-radius: var(--radius-small); }
.row + .row { border-top: 1px solid var(--color-border); }
.row:hover { background: var(--color-surface-muted); }
.row[aria-current=true] { background: var(--color-primary-soft); }
.row strong { font-size: .94rem; }
strong, .snippet, small span { min-width: 0; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.snippet { font-size: .85rem; color: var(--color-text-muted); }
.snippet:empty { display: none; }
time { flex: none; }
section section svg { width: 15px; }
.favorite { margin-left: auto; fill: var(--color-warning); color: var(--color-warning); }
</style>
