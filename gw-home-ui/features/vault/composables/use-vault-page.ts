import type { Credential, CredentialCategory } from '~/types/vault'
import { countTags, matchCredentials, type CopyField, type TagMatch } from '../utils/vault-search'
import { useVaultFavorites } from './use-vault-favorites'

export function useVaultPage() {
  const authStore = useAuthStore()
  const route = useRoute()
  const { fetchCredentialList, copyCredentialPassword } = useVaultApi()
  const { fetchCategoryList } = useVaultCategoryApi()
  const { showToast } = useToast()
  const account = computed(() => authStore.currentUser?.memberAccountUuid)
  const { favorites, setFavorite } = useVaultFavorites(account)
  const credentials = ref<Credential[]>([])
  const categories = ref<CredentialCategory[]>([])
  const isLoading = ref(true)
  const failed = ref(false)
  const copying = ref(false)
  const modal = ref<'form' | 'detail' | null>(null)
  const selected = ref<Credential | null>(null)
  const search = ref<HTMLInputElement | null>(null)
  const results = ref<HTMLElement | null>(null)
  const keyword = ref('')
  const picked = ref<string[]>([])
  const mode = ref<TagMatch>('all')
  const onlyFavorites = ref(false)
  const activeUuid = ref('')
  let request = 0

  const tags = computed(() => countTags(categories.value, credentials.value))
  const filtered = computed(() => matchCredentials(credentials.value, keyword.value, picked.value, mode.value))
  const rows = computed(() => onlyFavorites.value
    ? filtered.value.filter(row => favorites.value.has(row.credentialUuid))
    : filtered.value)
  const active = computed(() => rows.value.find(row => row.credentialUuid === activeUuid.value) ?? rows.value[0])
  const hasFilters = computed(() => !!(keyword.value || picked.value.length || onlyFavorites.value))

  // 이전 검색 링크의 단일·복수 카테고리와 기존 OR 조건은 유지한다.
  function readQuery() {
    const query = route.query.categoryUuids ?? route.query.categoryUuid
    const values = Array.isArray(query) ? query : [query]
    picked.value = [...new Set(values.flatMap(value => (value ?? '').split(',')).map(value => value.trim()).filter(Boolean))]
    mode.value = picked.value.length > 1 ? 'some' : 'all'
    keyword.value = typeof route.query.keyword === 'string' ? route.query.keyword : ''
    onlyFavorites.value = false
  }

  async function reload() {
    const current = ++request
    isLoading.value = true
    failed.value = false
    const [items, options] = await Promise.allSettled([fetchCredentialList(), fetchCategoryList()])
    if (current !== request) return
    credentials.value = items.status === 'fulfilled' ? items.value : []
    categories.value = options.status === 'fulfilled' ? options.value : []
    failed.value = items.status === 'rejected'
    isLoading.value = false
    if (options.status === 'rejected' && !failed.value) {
      showToast('태그 목록을 불러오지 못해 연결된 태그만 표시합니다.', { variant: 'error' })
    }
  }

  function resetFilters() {
    keyword.value = ''
    picked.value = []
    mode.value = 'all'
    onlyFavorites.value = false
  }

  function toggleTag(uuid: string) {
    picked.value = picked.value.includes(uuid) ? picked.value.filter(id => id !== uuid) : [...picked.value, uuid]
  }

  function openDetail(credential: Credential) {
    selected.value = credential
    activeUuid.value = credential.credentialUuid
    modal.value = 'detail'
  }

  function openForm(credential: Credential | null) {
    selected.value = credential
    modal.value = 'form'
  }

  function closeModal() {
    modal.value = null
    selected.value = null
  }

  async function refreshAfterSave(deleted: boolean) {
    if (deleted && selected.value) setFavorite(selected.value.credentialUuid, false)
    closeModal()
    showToast(deleted ? '삭제되었습니다.' : '저장되었습니다.', { variant: 'success' })
    await reload()
  }

  async function copy(credential: Credential, field: CopyField) {
    if (copying.value || modal.value || isLoading.value) return
    activeUuid.value = credential.credentialUuid
    if (field === 'login' && !credential.loginId) {
      showToast('등록된 아이디가 없습니다.', { variant: 'error' })
      return
    }
    if (window.matchMedia('(pointer: fine)').matches) search.value?.focus({ preventScroll: true })
    copying.value = true
    try {
      if (field === 'password') await copyCredentialPassword(credential.credentialUuid)
      else await navigator.clipboard.writeText(credential.loginId ?? '')
      showToast(field === 'password' ? '비밀번호를 복사했습니다.' : '아이디를 복사했습니다.', { variant: 'success' })
    } catch {
      showToast(field === 'password' ? '비밀번호를 가져오거나 복사하지 못했습니다.' : '아이디를 복사하지 못했습니다.', { variant: 'error' })
    } finally {
      copying.value = false
    }
  }

  // 검색창 안에서만 동작한다. 한글 조합 확정과 Enter 키 반복은 복사로 처리하지 않는다.
  function onSearchKey(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || modal.value) return
    if (event.key === 'Escape') {
      event.preventDefault()
      keyword.value = ''
      return
    }
    if (!active.value || isLoading.value) return
    if (event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) void copy(active.value, event.shiftKey ? 'login' : 'password')
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const index = rows.value.indexOf(active.value)
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = rows.value[(index + step + rows.value.length) % rows.value.length]
      activeUuid.value = next.credentialUuid
      void nextTick(() => results.value?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' }))
    }
  }

  watch([keyword, picked, mode, onlyFavorites], () => {
    activeUuid.value = ''
    // 페이지 아래에서 태그를 고르거나 다시 입력하면 검색 조건과 첫 결과를 함께 보여 준다.
    const field = search.value
    if (field && field.getBoundingClientRect().top < 0) {
      field.closest('[role="search"]')?.scrollIntoView({ block: 'start' })
    }
  })
  watch(() => [route.query.keyword, route.query.categoryUuids, route.query.categoryUuid], readQuery, { immediate: true })
  watch(account, value => {
    request++
    closeModal()
    credentials.value = []
    categories.value = []
    resetFilters()
    if (value) void reload()
  })
  onMounted(() => {
    void reload()
    if (window.matchMedia('(pointer: fine)').matches) search.value?.focus({ preventScroll: true })
  })
  onBeforeUnmount(() => { request++ })

  return {
    authStore, tags, rows, active, selected, modal, isLoading, failed, copying, search, results, keyword, picked, mode,
    onlyFavorites, favorites, hasFilters, toggleTag, resetFilters, setFavorite, openDetail, openForm, closeModal,
    reload, refreshAfterSave, copy, onSearchKey
  }
}
