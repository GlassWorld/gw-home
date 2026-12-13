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
  <main class="page-container page-stack vault-page">
    <section class="content-panel page-panel-padding-md page-stack finder">
      <CommonBasePageHeader title="자격증명 찾기" eyebrow="Vault">
        <template #actions>
          <CommonBaseButton v-if="authStore.currentUser?.role === 'ADMIN'" to="/admin/vault-categories" variant="secondary">
            <VaultIcon name="tags" />태그 관리
          </CommonBaseButton>
          <CommonBaseButton @click="openForm(null)"><VaultIcon name="plus" />신규 등록</CommonBaseButton>
        </template>
      </CommonBasePageHeader>
      <VaultFilters v-model:mode="mode" v-model:only-favorites="onlyFavorites" :tags="tags" :picked="picked"
        :has-filters="hasFilters" @toggle="toggleTag" @reset="resetSearch">
        <div class="vault-search" role="search">
          <VaultIcon name="search" />
          <input ref="search" v-model="keyword" class="input-field" type="search" autocomplete="off"
            autocapitalize="off" :spellcheck="false" placeholder="#태그, 이름, 아이디, 메모 검색" aria-label="자격증명 검색"
            aria-describedby="vault-shortcuts" aria-keyshortcuts="ArrowUp ArrowDown Enter Shift+Enter Escape" @keydown="onSearchKey">
          <button v-if="keyword" type="button" aria-label="검색어 지우기" @click="keyword = ''; search?.focus()">
            <VaultIcon name="close" />
          </button>
        </div>
      </VaultFilters>
    </section>

    <section class="vault-content" aria-label="자격증명 검색 결과">
      <div class="vault-toolbar">
        <h2>검색 결과 <span v-if="!isLoading && !failed" role="status">{{ rows.length }}건</span></h2>
        <div id="vault-shortcuts" class="shortcuts">
          <span><kbd>↑</kbd><kbd>↓</kbd> 선택</span>
          <span><kbd>Enter</kbd> 비밀번호 복사</span>
          <span><kbd>Shift</kbd> + <kbd>Enter</kbd> 아이디 복사</span>
        </div>
        <CommonBaseButton size="small" variant="secondary" :aria-label="viewTitle" @click="cards = !cards">
          <VaultIcon :name="cards ? 'list' : 'grid'" />{{ cards ? '목록 보기' : '카드 보기' }}
        </CommonBaseButton>
      </div>
      <div class="visually-hidden" aria-live="polite" aria-atomic="true">
        <template v-if="active && !isLoading">선택됨 {{ active.title }} {{ active.loginId }}</template>
      </div>
      <CommonBaseState v-if="isLoading" state="loading" message="자격증명을 불러오는 중입니다." />
      <CommonBaseState v-else-if="failed" state="error" message="자격증명을 불러오지 못했습니다."
        action-label="다시 시도" @action="reload" />
      <CommonBaseState v-else-if="!rows.length && hasFilters" state="empty" message="조건에 맞는 계정이 없어요."
        action-label="검색 조건 초기화" @action="resetSearch" />
      <CommonBaseState v-else-if="!rows.length" state="empty" message="등록된 자격증명이 없습니다."
        action-label="자격증명 등록" @action="openForm(null)" />
      <ul v-else ref="results" class="results" :class="cards ? 'cards' : 'content-panel'" aria-label="자격증명 검색 결과">
        <VaultResult v-for="row in rows" :key="row.credentialUuid" :credential="row" :card="cards"
          :current="row.credentialUuid === active?.credentialUuid" :picked="picked" :copying="copying"
          :favorite="favorites.has(row.credentialUuid)" @detail="openDetail(row)" @copy="copy(row, $event)"
          @tag="toggleTag" @favorite="setFavorite(row.credentialUuid, !favorites.has(row.credentialUuid))" />
      </ul>
    </section>

    <VaultCredentialFormModal :visible="modal === 'form'" :credential="selected"
      @saved="refreshAfterSave(false)" @close="closeModal" />
    <VaultCredentialDetailModal :visible="modal === 'detail'" :credential="selected"
      @edit="openForm" @deleted="refreshAfterSave(true)" @close="closeModal" />
  </main>
</template>

<style scoped>
.vault-page, .finder { grid-template-columns: minmax(0, 1fr); }
.vault-search {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  color: var(--color-text-muted);
  scroll-margin-top: calc(var(--header-height) + var(--section-gap));
}
.vault-search > svg { position: absolute; left: var(--space-3); pointer-events: none; }
.vault-search input { padding-inline: var(--control-height); }
.vault-search input::-webkit-search-cancel-button { display: none; }
.vault-search button {
  position: absolute;
  right: 0;
  display: grid;
  place-items: center;
  width: var(--control-height);
  height: var(--control-height);
  border: none;
  background: transparent;
  color: inherit;
}
.vault-search button:hover { color: var(--color-text); }
.vault-content { min-width: 0; container: vault / inline-size; }
.vault-toolbar, .shortcuts, .shortcuts span { display: flex; align-items: center; }
.vault-toolbar { gap: var(--section-gap); margin-bottom: var(--space-3); }
.vault-toolbar h2 { margin: 0 auto 0 0; font-size: 1rem; }
.vault-toolbar h2 span { margin-left: var(--space-1); color: var(--color-accent); font-variant-numeric: tabular-nums; }
.shortcuts { gap: var(--space-4); color: var(--color-text-muted); font-size: .8125rem; }
.shortcuts span { gap: var(--space-1); }
kbd {
  padding: 0 var(--space-1);
  border-radius: var(--radius-small);
  background: var(--color-surface);
  border: 1px solid var(--color-border-strong);
  font: inherit;
  color: var(--color-text);
}
.results { margin: 0; padding: 0; list-style: none; }
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
  grid-auto-rows: max-content;
  gap: var(--section-gap);
}
@container vault (max-width: 700px) {
  .shortcuts { display: none; }
}
</style>
