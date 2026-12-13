import type { Note, NoteSummary } from '../types/note'

export function useNoteEditor(api: ReturnType<typeof useNoteApi>, onSaved: (note: NoteSummary) => void) {
  const note = ref<Note | null>(null)
  const dirty = ref(false)
  const saving = ref(false)
  const saveError = ref('')
  const conflict = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: Promise<boolean> | undefined
  let revision = 0

  // 새 응답의 UUID와 버전을 반영해도 추가 저장을 예약하지 않는다.
  function replace(value: Note | null) {
    clearTimeout(timer)
    note.value = value
    dirty.value = false
    saveError.value = ''
    conflict.value = false
  }

  function edit(patch: Partial<Note>) {
    if (!note.value || note.value.trashed) return
    Object.assign(note.value, patch)
    revision++
    dirty.value = true
    clearTimeout(timer)
    if (!conflict.value) timer = setTimeout(() => void flush(), 600)
  }

  // 요청 중 편집된 내용은 최신 버전으로 이어서 전송하고 과거 응답으로 덮지 않는다.
  async function drain(): Promise<boolean> {
    saving.value = true
    saveError.value = ''
    try {
      while (dirty.value && note.value) {
        const start = revision
        const snapshot: Note = structuredClone(toRaw(note.value))
        const result = await api.save(snapshot)
        onSaved(result)
        if (start === revision) replace(result)
        else Object.assign(note.value, { uuid: result.uuid, version: result.version, updatedAt: result.updatedAt })
      }
      return true
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status
      conflict.value = status === 409
      saveError.value = conflict.value ? '다른 곳에서 변경된 메모입니다. 내 편집본을 새 메모로 보관하세요.'
        : status === 404 ? '메모 또는 연결 대상을 찾을 수 없습니다. 폴더와 업무를 확인하세요.'
          : '저장하지 못했습니다. 입력 내용은 이 화면에 남아 있습니다.'
      return false
    } finally {
      saving.value = false
    }
  }

  function flush(): Promise<boolean> {
    clearTimeout(timer)
    if (pending) return pending
    if (!dirty.value || conflict.value) return Promise.resolve(!dirty.value)
    pending = drain().finally(() => { pending = undefined })
    return pending
  }

  async function saveCopy() {
    if (!note.value || saving.value) return
    conflict.value = false
    edit({ uuid: '', version: 0, title: ((note.value.title || '메모').slice(0, 195) + ' 사본'), trashed: false })
    return flush()
  }

  function beforeUnload(event: BeforeUnloadEvent) {
    if (!dirty.value) return
    event.preventDefault()
    event.returnValue = true
  }

  function saveWhenHidden() {
    if (document.hidden && dirty.value && !saveError.value) void flush()
  }

  onMounted(() => {
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('visibilitychange', saveWhenHidden)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    window.removeEventListener('beforeunload', beforeUnload)
    document.removeEventListener('visibilitychange', saveWhenHidden)
  })
  // 로그아웃 후에는 인증이 사라져 저장을 재시도할 수 없으므로 개인 화면을 즉시 닫는다.
  const auth = useAuthStore()
  onBeforeRouteLeave(async () => !auth.isAuthenticated || !dirty.value || await flush())
  return { note, dirty, saving, saveError, conflict, replace, edit, flush, saveCopy }
}
