import type { Note, NoteSummary, NoteFolder, NoteOrder, NoteFilter } from '../types/note'
import type { WorkUnitOption } from '~/features/work/types/work.types'
import { useNoteEditor } from './use-note-editor'

export const allNotes: NoteFilter = { kind: 'all', label: '전체 메모' }

export function noteTitle(note: NoteSummary) {
  return note.title.trim() || note.preview.trim().split('\n')[0] || '제목 없는 메모'
}

export function matches(note: NoteSummary, filter: NoteFilter) {
  if (filter.kind === 'trash') return note.trashed
  if (note.trashed) return false
  switch (filter.kind) {
    case 'star': return note.starred
    case 'work': return !!note.workUnitUuid
    case 'inbox': return !note.folderUuid
    case 'folder': return note.folderUuid === filter.value
    case 'tag': return note.tags.includes(filter.value ?? '')
    default: return true
  }
}

export function useNotes() {
  const api = useNoteApi()
  const { fetchWorkUnitOptions } = useWorkUnitApi()
  const { showToast } = useToast()
  const notes = ref<NoteSummary[]>([])
  const folders = ref<NoteFolder[]>([])
  const work = ref<WorkUnitOption[]>([])
  const workError = ref(false)
  const filter = ref<NoteFilter>(allNotes)
  const order = ref<NoteOrder>('recent')
  const keyword = ref('')
  const found = ref<Set<string> | null>(null)
  const searchError = ref(false)
  const searching = ref(false)
  const loading = ref(true)
  const loadError = ref(false)
  const busy = ref(false)
  const mobileEditor = ref(false)
  const quick = ref('')
  const expanded = ref(false)
  const selectionError = ref('')
  const editor = useNoteEditor(api, updateIndex)
  const editorKey = ref(0)
  let sequence = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const visible = computed(() => {
    const rows = notes.value.filter(n => matches(n, filter.value) && (!found.value || found.value.has(n.uuid)))
    return rows.sort((a, b) => Number(b.pinned) - Number(a.pinned) ||
      (order.value === 'title' ? noteTitle(a).localeCompare(noteTitle(b), 'ko')
        : (Date.parse(b.updatedAt) - Date.parse(a.updatedAt)) * (order.value === 'oldest' ? 1 : -1)))
  })

  function updateIndex(item: NoteSummary) {
    const { uuid, title, preview, workUnitUuid, folderUuid, pinned, starred, version, updatedAt, tags, trashed } = item
    const summary = { uuid, title, preview, workUnitUuid, folderUuid, pinned, starred, version, updatedAt, tags, trashed }
    notes.value = [summary, ...notes.value.filter(n => n.uuid !== item.uuid)]
    if (keyword.value.trim()) search()
  }

  // 검색 요청이 다른 순서로 끝나더라도 마지막 입력 결과만 사용한다.
  function search() {
    const query = keyword.value.trim()
    const request = ++sequence
    clearTimeout(timer)
    searchError.value = false
    searching.value = !!query
    if (!query) { found.value = null; return }
    timer = setTimeout(async () => {
      try {
        const result = await api.list(query)
        if (request === sequence) found.value = new Set(result.notes.map(item => item.uuid))
      } catch {
        if (request === sequence) searchError.value = true
      } finally {
        if (request === sequence) searching.value = false
      }
    }, 250)
  }
  watch(keyword, search, { flush: 'sync' })
  onBeforeUnmount(() => clearTimeout(timer))

  async function loadWork() {
    workError.value = false
    try { work.value = await fetchWorkUnitOptions(true) }
    catch { workError.value = true }
  }

  async function load() {
    loading.value = true
    loadError.value = false
    try {
      const data = await api.list()
      folders.value = data.folders
      notes.value = data.notes
      if (visible.value.length) await select(visible.value[0].uuid, false)
    } catch { loadError.value = true }
    finally { loading.value = false }
  }

  async function open(uuid?: string) {
    editorKey.value++
    selectionError.value = ''
    try { editor.replace(uuid ? await api.get(uuid) : null) }
    catch {
      editor.replace(null)
      selectionError.value = uuid ?? ''
    }
  }

  // 저장 실패 시 다른 메모로 전환하지 않고 편집본을 계속 표시한다.
  async function transition(action: () => Promise<void>) {
    if (busy.value) return
    busy.value = true
    try {
      if (await editor.flush()) await action()
      else mobileEditor.value = true
    } finally { busy.value = false }
  }

  function select(uuid: string, showEditor = true) {
    return transition(async () => {
      mobileEditor.value = showEditor
      expanded.value = false
      await open(uuid)
    })
  }

  function choose(next: NoteFilter) {
    return transition(async () => {
      filter.value = next
      keyword.value = ''
      mobileEditor.value = false
      expanded.value = false
      await open(visible.value[0]?.uuid)
    })
  }

  async function create(duplicate = false) {
    await transition(async () => {
      const source = duplicate ? editor.note.value : null
      const active = filter.value
      const blank: Note = {
        uuid: '', title: '', body: quick.value, preview: '', code: null, checks: [],
        folderUuid: active.kind === 'folder' ? active.value ?? null : null,
        tags: active.kind === 'tag' && active.value ? [active.value] : [],
        starred: active.kind === 'star', pinned: false, workUnitUuid: null,
        updatedAt: '', version: 0, trashed: false
      }
      const draft: Note = source ? {
        ...toRaw(source), uuid: '', version: 0, updatedAt: '', title: noteTitle(source).slice(0, 195) + ' 사본'
      } : blank
      if (!matches(draft, active)) filter.value = allNotes
      keyword.value = ''
      selectionError.value = ''
      editorKey.value++
      editor.replace(draft)
      mobileEditor.value = true
      if (!duplicate) quick.value = ''
      if (draft.body || duplicate) {
        editor.edit({})
        await editor.flush()
      }
    })
    await nextTick()
    document.querySelector<HTMLTextAreaElement>('.note-body')?.focus()
  }

  function changeTrash() {
    return transition(async () => {
      const current = editor.note.value
      if (!current) return
      try {
        if (current.uuid) updateIndex(await api.trash(current))
        mobileEditor.value = false
        await open(visible.value.find(n => n.uuid !== current.uuid)?.uuid)
        if (current.uuid) showToast(current.trashed ? '메모를 복원했습니다.' : '휴지통으로 이동했습니다.', { variant: 'success' })
      } catch { showToast('상태를 변경하지 못했습니다. 목록을 다시 확인하세요.', { variant: 'error' }) }
    })
  }

  async function addFolder(name: string) {
    try {
      const folder = await api.createFolder(name.trim())
      folders.value.push(folder)
      return true
    } catch {
      showToast('폴더를 만들 수 없습니다. 중복된 이름인지 확인하세요.', { variant: 'error' })
      return false
    }
  }

  onMounted(() => { void load(); void loadWork() })

  return { ...editor, editorKey, notes, folders, work, workError, filter, order, keyword, visible, loading, loadError,
    busy, quick, mobileEditor, expanded, searching, searchError, selectionError, load, loadWork, search, select,
    choose, create, changeTrash, addFolder, back: () => transition(async () => { mobileEditor.value = false }) }
}
