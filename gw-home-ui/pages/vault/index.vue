<script setup lang="ts">
import VaultFilters from '~/features/vault/components/VaultFilters.vue'
import VaultIcon from '~/features/vault/components/VaultIcon.vue'
import VaultResult from '~/features/vault/components/VaultResult.vue'
import { useVaultPage } from '~/features/vault/composables/use-vault-page'

definePageMeta({ middleware: 'auth' })
const {
  authStore, tags, rows, active, selected, modal, isLoading, failed, copying, search, results, keyword, picked, mode,
  onlyFavorites, favorites, hasFilters, toggleTag, resetFilters, setFavorite, openDetail, openForm, closeModal,
  reload, refreshAfterSave, copy, onSearchKey
} = useVaultPage()
const cards = ref(false)
const viewTitle = computed(() => cards.value ? '목록형 보기로 전환' : '카드형 보기로 전환')

function resetSearch() {
  resetFilters()
  search.value?.focus({ preventScroll: true })
}
</script>

<template>
  <main class="page-container vault-page">
    <section class="content-panel finder" aria-labelledby="vault-title">
      <header class="top">
        <h1 id="vault-title"><VaultIcon name="key" />자격증명 찾기</h1>
        <NuxtLink v-if="authStore.currentUser?.role === 'ADMIN'" to="/admin/vault-categories"
          class="tool" title="태그 관리" aria-label="태그 관리"><VaultIcon name="tags" /></NuxtLink>
        <button class="tool" type="button" :aria-label="viewTitle" :title="viewTitle" @click="cards = !cards">
          <VaultIcon :name="cards ? 'list' : 'grid'" />
        </button>
        <CommonBaseButton size="small" class="add" @click="openForm(null)">
          <VaultIcon name="plus" />신규 등록
        </CommonBaseButton>
      </header>
      <div class="search" role="search">
        <VaultIcon name="search" />
        <input ref="search" v-model="keyword" type="search" autocomplete="off" autocapitalize="off" :spellcheck="false"
          placeholder="#태그, 이름, 아이디, 메모 검색" aria-label="자격증명 검색" aria-describedby="vault-shortcuts"
          aria-keyshortcuts="ArrowUp ArrowDown Enter Shift+Enter Escape" @keydown="onSearchKey">
        <button v-if="keyword" class="tool" type="button" aria-label="검색어 지우기" @click="keyword = ''; search?.focus()">
          <VaultIcon name="close" />
        </button>
      </div>
      <VaultFilters v-if="!failed && !isLoading" v-model:mode="mode" v-model:only-favorites="onlyFavorites"
        :tags="tags" :picked="picked" :count="rows.length" :has-filters="hasFilters" @toggle="toggleTag" @reset="resetSearch" />
      <div class="status-text" aria-live="polite" aria-atomic="true">
        <template v-if="active && !isLoading">선택됨 {{ active.title }} {{ active.loginId }}</template>
      </div>
      <div v-if="isLoading || failed || !rows.length" class="state">
        <CommonBaseState v-if="isLoading" state="loading" message="자격증명을 불러오는 중입니다." />
        <CommonBaseState v-else-if="failed" state="error" message="자격증명을 불러오지 못했습니다."
          action-label="다시 시도" @action="reload" />
        <CommonBaseState v-else-if="hasFilters" state="empty" message="조건에 맞는 계정이 없어요."
          action-label="검색 조건 초기화" @action="resetSearch" />
        <CommonBaseState v-else state="empty" message="등록된 자격증명이 없습니다."
          action-label="자격증명 등록" @action="openForm(null)" />
      </div>
      <ul v-else ref="results" class="results" :class="{ cards }" aria-label="자격증명 검색 결과">
        <VaultResult v-for="row in rows" :key="row.credentialUuid" :credential="row" :card="cards"
          :current="row.credentialUuid === active?.credentialUuid" :picked="picked" :copying="copying"
          :favorite="favorites.has(row.credentialUuid)" @detail="openDetail(row)" @copy="copy(row, $event)"
          @tag="toggleTag" @favorite="setFavorite(row.credentialUuid, !favorites.has(row.credentialUuid))" />
      </ul>
      <footer id="vault-shortcuts" class="shortcuts">
        <span><kbd>↑</kbd><kbd>↓</kbd> 선택</span>
        <span><kbd>Enter</kbd> 비밀번호 복사</span>
        <span><kbd>Shift</kbd> + <kbd>Enter</kbd> 아이디 복사</span>
      </footer>
    </section>

    <VaultCredentialFormModal :visible="modal === 'form'" :credential="selected"
      @saved="refreshAfterSave(false)" @close="closeModal" />
    <VaultCredentialDetailModal :visible="modal === 'detail'" :credential="selected"
      @edit="openForm" @deleted="refreshAfterSave(true)" @close="closeModal" />
  </main>
</template>

<style scoped>
.vault-page { max-width: 790px; container: vault / inline-size; }
.finder {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - var(--header-height) - 2 * var(--page-padding-block) - 50px);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: var(--shadow-raised);
}
.top, .top h1, .tool, .search, .shortcuts, .shortcuts span { display: flex; align-items: center; }
.top { padding: 14px 19px 12px; gap: 6px; }
.top h1 { margin: 0 auto 0 0; gap: 9px; font-size: 17px; letter-spacing: -.03em; }
.top h1 svg { color: var(--color-primary); width: 21px; height: 21px; }
.tool { justify-content: center; width: 34px; height: 34px; border: none; padding: 0; background: none; border-radius: 7px; color: var(--color-text-muted); }
.tool:hover { color: var(--color-text); background: var(--color-surface-muted); }
.top .add { gap: 4px; margin-left: 4px; font-size: 13px; border-radius: 7px; }
.search {
  margin-inline: 19px;
  gap: 10px;
  min-height: 44px;
  padding: 0 8px 0 13px;
  background: var(--color-surface-muted);
  border: 1px solid color-mix(in srgb, var(--color-primary) 65%, var(--color-border));
  border-radius: 8px;
  color: var(--color-text-muted);
}
.search:focus-within { border-color: var(--color-primary); box-shadow: 0 0 0 2px var(--color-primary-soft); }
.search input { flex: 1; padding: 0; color: var(--color-text); border: 0; background: transparent; outline: none; font-size: 14px; height: 42px; }
.search input::placeholder { color: var(--color-text-muted); }
.search input::-webkit-search-cancel-button { display: none; }
.status-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.state { padding: 16px 19px; min-height: 180px; }
.results {
  list-style: none;
  padding: 4px 10px 10px;
  margin: 0;
  min-height: 140px;
  overflow-y: auto;
  scroll-padding-block: 6px;
  scrollbar-width: thin;
  scrollbar-color: var(--color-border-strong) transparent;
}
.cards { display: grid; gap: 9px; grid-template-columns: repeat(auto-fit, minmax(min(290px, 100%), 1fr)); align-content: start; }
.shortcuts { flex-wrap: wrap; gap: 6px 16px; padding: 11px 20px; border-top: 1px solid var(--color-border); background: var(--color-surface-muted); font-size: 12px; color: var(--color-text-muted); }
.shortcuts span { gap: 4px; }
kbd { padding: 1px 5px; border-radius: 4px; background: var(--color-surface); border: 1px solid var(--color-border-strong); font: 12px/1.45 system-ui; color: var(--color-text); }
@media (pointer: coarse), (max-width: 767px) {
  .tool { width: 36px; height: 40px; }
  .top .add { min-height: 40px; }
  .search input { font-size: 16px; }
}
@media (max-height: 710px), (max-width: 767px) {
  .finder { max-height: none; }
  .results { min-height: 120px; max-height: max(230px, 51dvh); }
}
@container vault (max-width: 560px) {
  .top { padding: 9px 11px; gap: 2px; }
  .top h1 { font-size: 16px; gap: 6px; }
  .top .add { padding-inline: 9px; font-size: 12px; }
  .search { margin-inline: 12px; }
  .results { padding: 4px 6px 8px; }
  .shortcuts { display: none; }
}
@container vault (max-width: 355px) {
  .top h1 { font-size: 15px; }
  .top h1 svg { display: none; }
}
</style>
