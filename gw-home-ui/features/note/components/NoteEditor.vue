<script setup lang="ts">
import type { Note, NoteFolder, NoteCheck } from '../types/note'
import type { WorkUnitOption } from '~/features/work/types/work.types'
import NoteIcon from './NoteIcon.vue'

const props = defineProps<{
  note: Note
  folders: NoteFolder[]
  work: WorkUnitOption[]
  workError: boolean
  saving: boolean
  dirty: boolean
  saveError: string
  conflict: boolean
}>()
const emit = defineEmits<{
  edit: [patch: Partial<Note>]
  back: []
  retry: []
  reloadWork: []
  duplicate: []
  trash: []
  recover: []
}>()
const { showToast } = useToast()
const more = ref(false)
const linking = ref(false)
const linkArea = ref<HTMLElement>()
watch(linking, async visible => {
  if (!visible) return
  await nextTick()
  linkArea.value?.scrollIntoView({ block: 'nearest' })
})
const addingTag = ref(false)
const tag = ref('')
const tagInput = ref<HTMLInputElement>()
const codeInput = ref<HTMLTextAreaElement>()
const editingCode = ref(false)
const checks = ref<HTMLElement>()
const workOptions = computed(() => [
  { value: '', label: '연결 안 함' },
  ...props.work.map(unit => ({ value: unit.workUnitUuid, label: unit.title }))
])
const unit = computed(() => props.work.find(item => item.workUnitUuid === props.note.workUnitUuid))
const parts = computed(() => (props.note.code?.length ?? 0) > 16000 ? [props.note.code ?? ''] : (props.note.code ?? '').split(/(\b(?:select|as|from|insert|update|set|where|join|left|on|and|or|limit|group|order|by|asc|desc|distinct|count|null|case|when|end|true|false|[0-9]+)\b|\b\w+(?=\())/gi))
const sql = computed(() => /\b(select|update|insert|delete|create)\b/i.test(props.note.code ?? ''))
const complete = computed(() => [props.note.title, props.note.body, props.note.code,
  ...props.note.checks.map(item => (item.done ? '[x] ' : '[ ] ') + item.text)].filter(Boolean).join('\n'))

function value(event: Event) {
  return (event.target as HTMLInputElement).value
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    showToast('복사했습니다.', { variant: 'success' })
  } catch { showToast('복사할 수 없습니다. 내용을 직접 선택해 주세요.', { variant: 'error' }) }
}

function editCode() {
  if (props.note.trashed) return
  if (props.note.code === null) emit('edit', { code: '' })
  editingCode.value = true
  nextTick(() => codeInput.value?.focus())
}

function submitTag() {
  const name = tag.value.trim().replace(/^#+/, '').trim()
  if (name && !props.note.tags.includes(name)) emit('edit', { tags: [...props.note.tags, name] })
  tag.value = ''
  addingTag.value = false
}

function updateCheck(index: number, patch: Partial<NoteCheck> | null) {
  const items = props.note.checks.map(item => ({ ...item }))
  if (patch) Object.assign(items[index], patch)
  else items.splice(index, 1)
  emit('edit', { checks: items })
}

function addCheck() {
  if (props.note.checks.length >= 200) return
  emit('edit', { checks: [...props.note.checks.map(item => ({ ...item })), { text: '', done: false }] })
  nextTick(() => checks.value?.querySelector<HTMLInputElement>('.check:last-child input[type=text]')?.focus())
}
</script>

<template>
  <article class="note-editor" aria-label="메모 편집기" @keydown.esc="more = false">
    <div class="note-bar">
      <button class="note-action back" aria-label="목록으로" @click="emit('back')"><NoteIcon name="back" /></button>
      <NoteIcon name="folder" class="folder-icon" />
      <select :value="note.folderUuid ?? ''" aria-label="메모 폴더" :disabled="note.trashed" @change="emit('edit', { folderUuid: value($event) || null })">
        <option value="">미분류</option>
        <option v-for="folder in folders" :key="folder.uuid" :value="folder.uuid">{{ folder.name }}</option>
      </select>
      <span class="spacer" />
      <CommonBaseButton v-if="note.trashed" size="small" @click="emit('trash')">복원</CommonBaseButton>
      <template v-else>
        <button class="note-action" aria-label="상단 고정" title="상단 고정" :aria-pressed="note.pinned" @click="emit('edit', { pinned: !note.pinned })"><NoteIcon name="pin" /></button>
        <button class="note-action star" aria-label="즐겨찾기" title="즐겨찾기" :aria-pressed="note.starred" @click="emit('edit', { starred: !note.starred })"><NoteIcon name="star" /></button>
        <div class="actions" @focusout="!($event.currentTarget as HTMLElement).contains($event.relatedTarget as Node) && (more = false)">
          <button class="note-action" aria-label="더보기" :aria-expanded="more" @click="more = !more"><NoteIcon name="more" /></button>
          <div v-if="more" class="popup">
            <button @click="more = false; emit('duplicate')">메모 복제</button>
            <button @click="more = false; emit('trash')">{{ note.uuid || dirty ? '휴지통으로 이동' : '작성 취소' }}</button>
          </div>
        </div>
      </template>
    </div>
    <div class="paper">
      <input class="title" aria-label="메모 제목" placeholder="제목" maxlength="200" :value="note.title" :readonly="note.trashed" @input="emit('edit', { title: value($event) })">
      <div class="meta">
        <time>{{ note.updatedAt ? new Date(note.updatedAt).toLocaleString('ko-KR', { month:'long', day:'numeric', hour:'numeric', minute:'2-digit' }) : '새 메모' }}</time>
        <button v-for="name in note.tags" :key="name" class="tag" :aria-label="name + ' 태그 삭제'" :disabled="note.trashed"
          @click="emit('edit', { tags: note.tags.filter(t => t !== name) })">#{{ name }} <span v-if="!note.trashed">×</span></button>
        <form v-if="addingTag" @submit.prevent="submitTag">
          <input ref="tagInput" v-model="tag" class="input-field" maxlength="40" placeholder="태그 이름" aria-label="태그 이름"
            @blur="submitTag" @keydown.esc="tag = ''; addingTag = false">
        </form>
        <button v-else-if="!note.trashed && note.tags.length < 30" class="note-action" aria-label="태그 추가" title="태그 추가"
          @click="addingTag = true; nextTick(() => tagInput?.focus())"><NoteIcon name="plus" /></button>
      </div>
      <textarea class="note-body" aria-label="메모 본문" rows="2" placeholder="내용을 입력하세요" maxlength="100000"
        :readonly="note.trashed" :value="note.body" @input="emit('edit', { body: value($event) })" />
      <div v-if="note.code !== null" class="code">
        <header><NoteIcon name="code" />{{ sql ? 'SQL' : '코드' }}<span class="spacer" />
          <button v-if="!note.trashed" @click="editingCode ? editingCode = false : editCode()">{{ editingCode ? '완료' : '편집' }}</button>
          <button @click="copy(note.code)"><NoteIcon name="copy" />복사</button>
          <button v-if="!note.trashed && !note.code" aria-label="빈 코드 블록 삭제" @click="emit('edit', { code: null })"><NoteIcon name="close" /></button>
        </header>
        <textarea v-if="editingCode" ref="codeInput" rows="5" aria-label="코드 입력" maxlength="100000" spellcheck="false"
          :value="note.code" @input="emit('edit', { code: value($event) })" @keydown.esc="editingCode = false" />
        <pre v-else @dblclick="editCode"><span v-for="(part, index) in parts" :key="index" :class="{ token: index % 2, fn: parts[index + 1]?.startsWith('(') }">{{ part }}</span></pre>
      </div>
      <div ref="checks">
        <div v-for="(check, index) in note.checks" :key="index" class="check">
          <input type="checkbox" :disabled="note.trashed" :aria-label="check.text || '항목 완료'" :checked="check.done" @change="updateCheck(index, { done: !check.done })">
          <input type="text" maxlength="500" aria-label="체크 항목" placeholder="항목 입력" :readonly="note.trashed" :value="check.text"
            @input="updateCheck(index, { text: value($event) })" @keydown.enter.prevent="!$event.isComposing && !note.trashed && addCheck()">
          <button v-if="!note.trashed" class="note-action" aria-label="체크 항목 삭제" @click="updateCheck(index, null)"><NoteIcon name="close" /></button>
        </div>
      </div>
      <div v-if="linking || note.workUnitUuid" ref="linkArea" class="linked">
        <span>연결된 업무</span>
        <NuxtLink v-if="unit" :to="'/work/todos/' + unit.workUnitUuid"><NoteIcon name="link" />{{ unit.title }}</NuxtLink>
        <button v-if="!note.trashed" @click="linking = !linking">{{ linking ? '닫기' : '변경' }}</button>
        <CommonBaseState v-if="workError" state="error" message="업무를 불러올 수 없습니다." action-label="다시 시도" @action="emit('reloadWork')" />
        <CommonSearchableSelect v-else-if="linking" label="업무 연결" :model-value="note.workUnitUuid ?? ''" :options="workOptions"
          @update:model-value="emit('edit', { workUnitUuid: $event || null }); linking = false" />
      </div>
    </div>
    <CommonBaseState v-if="saveError" state="error" :message="saveError" :action-label="conflict ? '사본으로 저장' : '다시 시도'" @action="conflict ? emit('recover') : emit('retry')" />
    <footer>
      <template v-if="!note.trashed">
        <button class="note-action" title="체크 항목 추가" aria-label="체크 항목 추가" :disabled="note.checks.length >= 200" @click="addCheck"><NoteIcon name="check" /></button>
        <button class="note-action" title="코드 블록" aria-label="코드 블록" @click="editCode"><NoteIcon name="code" /></button>
        <button class="note-action" title="업무 연결" aria-label="업무 연결" :aria-pressed="linking" @click="linking = !linking"><NoteIcon name="link" /></button>
      </template>
      <button class="note-action" title="메모 전체 복사" aria-label="메모 전체 복사" @click="copy(complete)"><NoteIcon name="copy" /></button>
      <span class="spacer" />
      <small role="status">{{ note.trashed ? '휴지통' : saveError ? '저장 실패' : saving ? '저장 중…' : dirty ? '저장 대기' : note.uuid ? '✓ 저장됨' : '자동 저장' }}</small>
    </footer>
  </article>
</template>

<style scoped>
.note-editor { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.note-bar, .code header { border-bottom: 1px solid var(--color-border); }
.folder-icon { color: var(--color-success); }
select { max-width: 45%; min-width: 0; min-height: var(--control-height); color: inherit; border: 0; background: var(--color-surface); }
.spacer { flex: 1; }
.actions { position: relative; }
.popup { position: absolute; right: 0; top: 100%; padding: 5px; width: 160px; background: var(--color-surface-strong); z-index: 2; box-shadow: var(--shadow-raised); }
.popup button { display: block; text-align: left; width: 100%; background: none; border: none; color: inherit; min-height: var(--control-height); }
.popup button:hover { background: var(--color-surface-muted); }
.star[aria-pressed=true] svg { color: var(--color-warning); fill: currentColor; }
.paper { padding: clamp(16px, 2.1vw, 32px); flex: 1; min-width: 0; overflow: auto; }
.title, .note-body, .code textarea, .check input[type=text] { display: block; width: 100%; background: none; padding: 0; border: none; color: inherit; font: inherit; min-width: 0; }
.title { font-size: clamp(1.25rem, 2vw, 1.65rem); font-weight: 700; letter-spacing: -.04em; }
.meta, .linked, .check, .code header, footer, .linked a, .code button { display: flex; align-items: center; gap: var(--space-2); }
.meta, .linked { flex-wrap: wrap; font-size: .82rem; color: var(--color-text-muted); }
.meta { margin: 10px 0 18px; }
.tag, .linked a { color: var(--color-primary-strong); background: var(--color-primary-soft); padding: 3px 8px; border: 0; border-radius: var(--radius-small); max-width: 100%; overflow-wrap: anywhere; }
.tag:nth-of-type(even) { color: #d6c7ff; background: #342c4b; }
textarea { field-sizing: content; resize: vertical; }
.note-body { min-height: 3.2em; line-height: 1.75; }
.code { border: 1px solid var(--color-border); background: color-mix(in srgb, var(--color-surface) 62%, var(--color-background)); margin: 12px 0 20px; }
.code header { color: var(--color-text-muted); font-size: .8rem; padding: 4px 12px; }
.code button, .linked button { padding: 0 4px; border: none; color: var(--color-text-muted); background: none; min-height: var(--button-height-small); }
.code pre, .code textarea { padding: 14px; min-height: 48px; white-space: pre-wrap; overflow-wrap: anywhere; font: .9rem/1.75 Consolas, monospace; margin: 0; }
.code pre { white-space: pre; overflow-x: auto; }
.code textarea { min-height: 150px; font-size: 1rem; }
.token { color: #c8adff; }
.fn { color: var(--color-primary); }
.check input[type=checkbox] { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--color-primary); }
.check input:checked + input { color: var(--color-text-muted); text-decoration: line-through; }
.linked { margin-top: 20px; }
.linked > :last-child:not(a,button) { flex: 1 0 100%; min-width: 0; }
footer { min-height: 50px; border-top: 1px solid var(--color-border); padding: 6px var(--space-3); color: var(--color-text-muted); }
@media (pointer: coarse) {
  .tag, .linked button, .linked a { min-height: var(--button-height-small); }
  .check input[type=text] { min-height: var(--control-height); }
}
@media (max-width: 767px) {
  .paper { padding: var(--mobile-panel-padding); }
  .meta { margin: 6px 0 12px; }
  .meta time { flex-basis: 100%; }
  .note-body { min-height: 2em; }
  .code { margin: 8px 0 12px; }
  .code pre { padding: 10px; font-size: .81rem; }
  .linked { margin-top: 12px; }
}
@media (max-height: 490px) {
  .paper { padding-block: 10px; }
  footer { min-height: 42px; padding-block: 3px; }
}
</style>
