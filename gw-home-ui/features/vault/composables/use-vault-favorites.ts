// 개인별로 분리한 로컬 즐겨찾기에는 자격증명 UUID만 둔다.
export function useVaultFavorites(account: Ref<string | undefined>) {
  const { showToast } = useToast()
  const favorites = ref(new Set<string>())
  const storageKey = computed(() => account.value ? 'gw.vault.favorites.' + account.value : '')

  function readFavorites() {
    const key = storageKey.value
    favorites.value = new Set()
    if (!key) return
    try {
      const values: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      if (Array.isArray(values)) {
        favorites.value = new Set(values.filter((value): value is string => typeof value === 'string'))
      }
    } catch {
      showToast('이 브라우저의 즐겨찾기를 읽지 못했습니다.', { variant: 'error' })
    }
  }

  function syncFavorites(event: StorageEvent) {
    if (event.key === storageKey.value || event.key === null) readFavorites()
  }

  function setFavorite(uuid: string, enabled: boolean) {
    if (!storageKey.value || !uuid || favorites.value.has(uuid) === enabled) return
    if (enabled) favorites.value.add(uuid)
    else favorites.value.delete(uuid)
    try {
      localStorage.setItem(storageKey.value, JSON.stringify([...favorites.value]))
    } catch {
      showToast('브라우저 저장이 차단되어 이 화면에서만 변경됩니다.', { variant: 'error' })
    }
  }

  watch(storageKey, readFavorites, { flush: 'sync' })
  onMounted(() => {
    readFavorites()
    window.addEventListener('storage', syncFavorites)
  })
  onBeforeUnmount(() => window.removeEventListener('storage', syncFavorites))
  return { favorites, setFavorite }
}
