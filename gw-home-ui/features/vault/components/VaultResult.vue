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
</script>

<template>
  <li class="vault-result" :class="card ? 'card content-panel page-panel-padding-md' : 'row'"
    :aria-current="current ? 'true' : undefined">
    <div class="result-heading">
      <button type="button" class="identity" :aria-label="name + ' 상세'" :title="name" @click="emit('detail')">
        <strong>{{ credential.title }}</strong>
        <small>{{ credential.loginId || '아이디 없음' }}</small>
      </button>
      <button type="button" class="star" :aria-label="name + ' 즐겨찾기'" :aria-pressed="favorite"
        :title="favorite ? '즐겨찾기 해제' : '즐겨찾기에 추가'" @click="emit('favorite')">
        <VaultIcon name="star" />
      </button>
    </div>
    <div v-if="credential.categories.length" class="tags">
      <VaultTag v-for="tag in credential.categories" :key="tag.categoryUuid" :tag="tag" compact
        :selected="picked.includes(tag.categoryUuid)" @click="emit('tag', tag.categoryUuid)" />
    </div>
    <p v-if="card && credential.memo?.trim()" class="memo">{{ credential.memo }}</p>
    <div class="copies">
      <CommonBaseButton class="copy" variant="secondary" :size="card ? 'medium' : 'small'"
        :aria-label="name + ' 아이디 복사'" :disabled="copying || !credential.loginId"
        :title="credential.loginId ? '아이디 복사' : '등록된 아이디가 없습니다'" @click="emit('copy', 'login')">
        <VaultIcon name="copy" /><span>{{ card ? '아이디 복사' : '아이디' }}</span>
      </CommonBaseButton>
      <CommonBaseButton class="copy password" variant="secondary" :size="card ? 'medium' : 'small'"
        :aria-label="name + ' 비밀번호 복사'" :disabled="copying"
        title="비밀번호 복사" @click="emit('copy', 'password')">
        <VaultIcon name="key" /><span>{{ card ? '비밀번호 복사' : '비밀번호' }}</span>
      </CommonBaseButton>
    </div>
  </li>
</template>

<style scoped>
.vault-result {
  min-width: 0;
  scroll-margin-block: calc(var(--header-height) + var(--section-gap)) var(--section-gap);
}
.vault-result[aria-current=true] {
  background: var(--color-primary-soft);
  box-shadow: inset 3px 0 var(--color-primary);
}
.identity, .star {
  padding: 0;
  color: var(--color-text);
  border: 0;
  border-radius: var(--radius-small);
  background: transparent;
}
.identity { display: block; min-width: 0; text-align: left; }
.identity:hover strong { color: var(--color-primary-strong); }
.identity strong, .identity small, .memo {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}
.identity strong { font-size: 1rem; line-height: 1.4; }
.identity small { color: var(--color-text-muted); font-size: .875rem; }
.star {
  display: flex;
  align-items: center;
  flex: none;
  justify-content: center;
  min-width: var(--button-height);
  min-height: var(--button-height);
  color: var(--color-text-muted);
}
.star:hover { background: var(--color-surface-strong); }
.star[aria-pressed=true] svg { fill: currentColor; color: var(--color-warning); }
.tags, .copies { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
.tags { flex-wrap: wrap; }
.copy { white-space: nowrap; }
.password { color: var(--color-primary-strong); }
.copy svg { width: 16px; height: 16px; }

/* 목록에만 열 배치를 적용한다. */
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto auto;
  grid-template-areas: 'identity tags copies star';
  align-items: center;
  gap: var(--section-gap);
  padding: var(--card-padding) var(--panel-padding);
}
.row + .row { border-top: 1px solid var(--color-border); }
.row:not([aria-current]):hover { background: var(--color-surface-muted); }
.row .result-heading { display: contents; }
.row .identity { grid-area: identity; }
.row .star { grid-area: star; }
.row .tags { grid-area: tags; }
.row .copies { grid-area: copies; }

/* 카드 높이는 내용에 맞춰 늘리고 같은 줄의 복사 버튼을 아래에 정렬한다. */
.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  container: credential / inline-size;
}
.card .result-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--space-2); }
.memo {
  margin: 0;
  color: var(--color-text-muted);
  font-size: .875rem;
}
.card .identity { flex: 1; }
.card .copies { margin-top: auto; padding-top: var(--space-3); border-top: 1px solid var(--color-border); }
.card .copy { flex: 1; min-width: 0; }
@container credential (max-width: 300px) {
  .copy svg { display: none; }
  .copy { padding-inline: var(--space-2); }
}
@container vault (max-width: 720px) {
  .row {
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: 'identity copies star' 'tags tags tags';
    gap: 0 var(--space-2);
    padding: var(--mobile-panel-padding);
  }
  .row .tags { margin-top: var(--space-2); }
}
@container vault (max-width: 550px) {
  .row .copy svg { display: none; }
  .row .identity strong { font-size: .9375rem; }
  .row .identity small { font-size: .8125rem; }
  .row .copy { padding-inline: var(--space-2); }
}
</style>
