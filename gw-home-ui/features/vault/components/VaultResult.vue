<script setup lang="ts">
import type { Credential } from '~/types/vault'
import type { CopyField } from '../utils/vault-search'
import VaultIcon from './VaultIcon.vue'
import VaultTag from './VaultTag.vue'

const props = defineProps<{
  credential: Credential
  current: boolean
  card: boolean
  picked: string[]
  favorite: boolean
  copying: boolean
}>()
const emit = defineEmits<{
  detail: []
  tag: [uuid: string]
  favorite: []
  copy: [field: CopyField]
}>()
const name = computed(() => [props.credential.title, props.credential.loginId].filter(Boolean).join(' '))
const initial = computed(() => Array.from(props.credential.title.trim())[0]?.toUpperCase() || '·')
const tone = computed(() => ['blue', 'green', 'purple', 'orange'][props.credential.title.charCodeAt(0) % 4])
</script>

<template>
  <li class="vault-result" :class="{ card }" :aria-current="current ? 'true' : undefined">
    <button type="button" class="identity" :aria-label="name + ' 상세'" :title="name" @click="emit('detail')">
      <span class="symbol" :class="tone" aria-hidden="true">{{ initial }}</span>
      <span class="name"><strong>{{ credential.title }}</strong><small>{{ credential.loginId || '아이디 없음' }}</small></span>
    </button>
    <p v-if="card" class="memo">{{ credential.memo?.trim() || '메모가 없습니다.' }}</p>
    <div v-if="credential.categories.length" class="tags">
      <VaultTag v-for="tag in credential.categories" :key="tag.categoryUuid" :tag="tag" compact
        :selected="picked.includes(tag.categoryUuid)" @click="emit('tag', tag.categoryUuid)" />
    </div>
    <div class="copies">
      <button type="button" class="copy" :aria-label="name + ' 아이디 복사'" :disabled="copying || !credential.loginId"
        :title="credential.loginId ? '아이디 복사' : '등록된 아이디가 없습니다'" @click="emit('copy', 'login')">
        <VaultIcon name="copy" /><span>아이디</span>
      </button>
      <button type="button" class="copy password" :aria-label="name + ' 비밀번호 복사'" :disabled="copying"
        title="비밀번호 복사" @click="emit('copy', 'password')">
        <VaultIcon name="key" /><span>비밀번호</span>
      </button>
    </div>
    <button type="button" class="star" :aria-label="name + ' 즐겨찾기'" :aria-pressed="favorite"
      :title="favorite ? '즐겨찾기 해제' : '즐겨찾기에 추가'" @click="emit('favorite')">
      <VaultIcon name="star" />
    </button>
  </li>
</template>

<style scoped>
.vault-result {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 32% auto 34px;
  gap: 8px;
  align-items: center;
  min-width: 0;
  min-height: 66px;
  padding: 7px 10px;
  border-radius: 9px;
}
.vault-result:hover { background: var(--color-surface-muted); }
.vault-result[aria-current=true] { background: var(--color-primary-soft); }
button { display: flex; align-items: center; justify-content: center; min-width: 0; padding: 0; border: 0; background: none; color: inherit; border-radius: 7px; }
.identity { gap: 11px; text-align: left; padding: 4px 0; justify-content: flex-start; }
.identity:hover strong { color: var(--color-primary-strong); }
.symbol {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  font-weight: 700;
  color: var(--color-primary);
  background: color-mix(in srgb, currentColor 11%, var(--color-surface));
}
.symbol.green { color: #72d5cb; }
.symbol.purple { color: #c0a4fe; }
.symbol.orange { color: #ffa77f; }
.name { min-width: 0; }
.name strong, .name small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name strong { font-size: 14px; font-weight: 650; }
.name small, .memo { font-size: 12px; color: var(--color-text-muted); }
.tags, .copies { display: flex; align-items: center; gap: 6px; }
.tags { flex-wrap: wrap; padding-right: 5px; min-width: 0; }
.copies { grid-column: 3; }
.copy { gap: 5px; font-size: 12px; min-height: 33px; padding: 5px 9px; color: var(--color-text-muted); background: var(--color-surface); border: 1px solid var(--color-border-strong); }
.copy svg { width: 15px; height: 15px; }
.password { color: var(--color-primary); }
.copy:hover:enabled { color: var(--color-primary-strong); border-color: var(--color-primary); }
.copy:disabled { opacity: .48; }
.star { color: var(--color-text-muted); min-height: 36px; }
.star:hover { background: var(--color-surface-strong); }
.star[aria-pressed=true] svg { fill: currentColor; color: var(--color-warning); }
.memo { margin: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
@container vault (max-width: 680px) {
  .vault-result { grid-template-columns: minmax(0,1fr) auto 36px; gap: 3px 6px; padding: 7px 6px; }
  .copies { grid-column: 2; }
  .tags { grid-row: 2; grid-column: 1 / -1; padding-left: 47px; }
}
@container vault (max-width: 550px) {
  .identity { gap: 7px; }
  .copy { padding: 5px 7px; white-space: nowrap; }
  .copy svg { display: none; }
  .tags { padding-left: 43px; gap: 5px; }
}
@container vault (max-width: 385px) {
  .vault-result { gap: 3px 4px; }
  .symbol { display: none; }
  .tags { padding-left: 0; }
  .name strong { font-size: 13px; }
  .name small { font-size: 11.5px; }
  .copies { gap: 4px; }
}
@media (pointer: coarse), (max-width: 767px) {
  .star, .copy { min-height: 40px; }
  .star { min-width: 36px; }
}
.card {
  grid-template-columns: minmax(0, 1fr) 36px;
  gap: 10px;
  padding: 12px;
  align-content: start;
  border: 1px solid var(--color-border);
}
.card .star { grid-area: 1 / 2; }
.card .memo, .card .tags, .card .copies { grid-column: 1 / -1; grid-row: auto; padding: 0; }
.card .copy { flex: 1; width: auto; }
.card .copy span { display: inline; }
</style>
