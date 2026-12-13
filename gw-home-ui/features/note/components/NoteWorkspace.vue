<script setup lang="ts">
import { useNotes } from '../composables/use-notes'
import NoteNavigation from './NoteNavigation.vue'
import NoteList from './NoteList.vue'
import NoteEditor from './NoteEditor.vue'
import NoteIcon from './NoteIcon.vue'

const fullscreen = useState<boolean>('page-fullscreen')
const screenLabel = computed(() => fullscreen.value ? '전체 화면 종료 · 사이트 메뉴 보기' : '메모 전체 화면')

const {
  notes, folders, work, workError, filter, order, keyword, visible, loading, loadError, quick,
  busy, mobileEditor, expanded, searching, searchError, selectionError, load, loadWork, search, select,
  choose, create, changeTrash, addFolder, back, note, saving, dirty, saveError, conflict, edit, flush, saveCopy, editorKey
} = useNotes()
</script>

<template>
  <main class="notes" :class="fullscreen ? 'notes-fullscreen' : 'page-container'">
    <button type="button" class="screen-toggle" :title="screenLabel" :aria-label="screenLabel" @click="fullscreen = !fullscreen">
      <NoteIcon :name="fullscreen ? 'minimize' : 'maximize'" />
      <span>{{ fullscreen ? '메뉴 보기' : '전체 화면' }}</span>
    </button>
    <CommonBaseState v-if="loading" state="loading" message="메모를 불러오는 중입니다." />
    <CommonBaseState v-else-if="loadError" state="error" message="메모를 불러오지 못했습니다." action-label="다시 시도" @action="load" />
    <div v-else class="content-panel workspace" :class="{ expanded, editing: mobileEditor }" :inert="busy" :aria-busy="busy"
      @keydown.ctrl.s.prevent="flush()" @keydown.meta.s.prevent="flush()">
      <NoteNavigation :notes="notes" :folders="folders" :selected="filter" :add-folder="addFolder"
        @choose="choose" @toggle="expanded = !expanded" />
      <NoteList v-model:keyword="keyword" v-model:quick="quick" v-model:order="order" :selected="note?.uuid" :rows="visible"
        :filter="filter" :folders="folders" :searching="searching" :search-error="searchError"
        @toggle="expanded = !expanded" @open="select" @create="create()" @retry="search" />
      <div v-if="selectionError || !note" class="placeholder">
        <button v-if="mobileEditor" class="note-action back" aria-label="목록으로" @click="back"><NoteIcon name="back" /></button>
        <CommonBaseState v-if="selectionError" state="error" message="메모를 열지 못했습니다." action-label="다시 시도" @action="select(selectionError)" />
        <CommonBaseState v-else-if="filter.kind !== 'trash'" state="empty" message="한 줄로 시작해도 좋아요." action-label="새 메모" @action="create()" />
        <CommonBaseState v-else state="empty" message="휴지통이 비어 있습니다." />
      </div>
      <NoteEditor v-else :key="editorKey" :note="note" :folders="folders" :work="work" :work-error="workError"
        :saving="saving" :dirty="dirty" :save-error="saveError" :conflict="conflict" @edit="edit" @back="back"
        @retry="flush" @reload-work="loadWork" @duplicate="create(true)" @trash="changeTrash" @recover="saveCopy" />
    </div>
  </main>
</template>

<style scoped>
.notes {
  container: notes / inline-size;
  position: relative;
  --screen-button-width: 100px;
  --screen-top: var(--page-padding-block);
}
.notes-fullscreen {
  --screen-top: env(safe-area-inset-top, 0px);
  width: 100%;
  min-width: 0;
  height: 100vh;
  height: 100dvh;
  padding: var(--screen-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  background: var(--color-surface);
}
:global(html:has(.notes-fullscreen)) { scrollbar-gutter: auto; }
.notes-fullscreen .workspace { height: 100%; border: none; }
.screen-toggle {
  position: absolute;
  z-index: 2;
  top: calc(var(--screen-top) + 29px);
  right: var(--space-3);
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: var(--screen-button-width);
  height: var(--button-height);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-small);
  color: var(--color-text-muted);
  font-size: .83rem;
}
.notes-fullscreen .screen-toggle { right: calc(var(--space-3) + env(safe-area-inset-right)); }
.screen-toggle:hover { color: var(--color-primary); border-color: var(--color-primary); }
.notes > .base-state { margin-top: 58px; }
.workspace :deep(.note-editor .note-bar) { padding-right: calc(var(--screen-button-width) + 20px); }
.workspace .placeholder { padding-top: 58px; overflow: auto; }
@container notes (max-width: 355px) {
  .workspace :deep(.note-editor .folder-icon) { display: none; }
}
.workspace { display: grid; grid-template-columns: clamp(172px, 18%, 218px) clamp(260px, 29%, 346px) minmax(0, 1fr); height: max(290px, calc(100dvh - var(--header-height) - var(--page-padding-block) * 2 - 4px)); }
.workspace > * { min-width: 0; min-height: 0; }
.workspace :is(.note-navigation, .note-list) { border-right: 1px solid var(--color-border); overflow-y: auto; }
.workspace :deep(.note-bar) { padding-inline: var(--space-3); min-height: 58px; gap: var(--space-2); display: flex; align-items: center; }
.workspace :deep(.note-list .note-bar) { padding-inline: 0; }
.workspace :deep(.note-action) { flex: none; min-height: var(--button-height-small); min-width: var(--button-height-small); padding: 0; display: inline-grid; place-items: center; background: none; border: none; color: var(--color-text-muted); border-radius: var(--radius-small); }
.workspace :deep(.note-action:hover) { background: var(--color-surface-strong); }
.workspace :deep(.note-action[aria-pressed=true]) { color: var(--color-primary); }
.workspace :deep(.back), .workspace :deep(.open-nav) { display: none; }
.placeholder { display: grid; place-content: center; padding: var(--panel-padding); }
.workspace.expanded { grid-template-columns: 32% minmax(0, 1fr); }
.workspace.expanded .note-navigation { display: none; }
.workspace.expanded :deep(.open-nav) { display: inline-grid; }
@container notes (max-width: 959px) {
  .screen-toggle { width: var(--button-height); }
  .screen-toggle span { display: none; }
  .workspace :deep(.note-editor .note-bar) { padding-right: calc(var(--button-height) + 20px); }
}
@container notes (max-width: 879px) {
  .workspace, .workspace.expanded { grid-template-columns: minmax(275px, 38%) minmax(0, 1fr); }
  .workspace .note-navigation, .workspace.expanded .note-list { display: none; }
  .workspace.expanded .note-navigation { display: block; }
  .workspace :deep(.open-nav) { display: inline-grid; }
}
@container notes (max-width: 679px) {
  .workspace, .workspace.expanded { grid-template-columns: minmax(0, 1fr); }
  .workspace :deep(.back) { display: inline-grid; }
  .workspace :deep(.note-list .note-bar), .workspace :deep(.note-navigation .note-bar) {
    position: sticky;
    z-index: 1;
    top: 0;
    background: inherit;
    padding-right: calc(var(--button-height) + 20px);
  }
  .workspace .note-list { background: var(--color-surface); }
  .workspace :deep(.note-list .note-bar) { padding-right: calc(var(--button-height) + 8px); }
  .workspace:not(.editing) :is(.note-editor,.placeholder), .workspace.editing :is(.note-list,.note-navigation) { display: none; }
  .workspace :is(.note-list,.note-navigation) { border: none; }
}
</style>
