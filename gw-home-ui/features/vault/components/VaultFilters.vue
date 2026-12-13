<script setup lang="ts">
import type { CountedTag, TagMatch } from '../utils/vault-search'
import VaultIcon from './VaultIcon.vue'
import VaultTag from './VaultTag.vue'

const props = defineProps<{
  tags: CountedTag[]
  picked: string[]
  count: number
  hasFilters: boolean
}>()
const mode = defineModel<TagMatch>('mode', { required: true })
const onlyFavorites = defineModel<boolean>('onlyFavorites', { required: true })
const emit = defineEmits<{ toggle: [uuid: string]; reset: [] }>()
const expanded = ref(false)
const preview = computed(() => props.tags.filter((tag, index) => index < 8 || props.picked.includes(tag.categoryUuid)))
const hiddenCount = computed(() => props.tags.length - preview.value.length)
</script>

<template>
  <section class="vault-filters" aria-label="태그 필터">
    <div class="filters-top">
      <span class="caption"><VaultIcon name="tags" />태그</span>
      <span class="total" role="status">{{ count }}건</span>
      <button v-if="hasFilters" class="reset" type="button" @click="emit('reset')">초기화</button>
      <div class="mode" role="group" aria-label="태그 일치 조건">
        <button type="button" :aria-pressed="mode === 'all'" @click="mode = 'all'">모두 포함</button>
        <button type="button" :aria-pressed="mode === 'some'" @click="mode = 'some'">하나 이상</button>
      </div>
      <button type="button" class="favorite" :aria-pressed="onlyFavorites" title="이 브라우저에 저장한 즐겨찾기"
        @click="onlyFavorites = !onlyFavorites">
        <VaultIcon name="star" />즐겨찾기
      </button>
    </div>
    <div v-if="tags.length" class="tag-tray">
      <VaultTag v-for="tag in expanded ? tags : preview" :key="tag.categoryUuid" :tag="tag" :count="tag.count"
        :selected="picked.includes(tag.categoryUuid)" @click="emit('toggle', tag.categoryUuid)" />
      <button v-if="hiddenCount" type="button" class="more" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '접기' : '+' + hiddenCount + ' 더보기' }} <VaultIcon name="down" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.vault-filters { padding: 13px 19px 14px; margin-bottom: 6px; border-bottom: 1px solid var(--color-border); }
.filters-top, .tag-tray, .caption, .mode, button { display: flex; align-items: center; gap: 7px; }
.filters-top, .tag-tray { flex-wrap: wrap; }
.caption { font-size: 13px; font-weight: 650; }
.caption svg, .total { color: var(--color-text-muted); }
.total { font-size: 12px; font-variant-numeric: tabular-nums; }
.mode { margin-left: auto; padding: 3px; border-radius: 8px; background: var(--color-surface-muted); gap: 2px; }
.filters-top button, .more {
  border: 1px solid transparent;
  color: var(--color-text-muted);
  background: transparent;
  font-size: 12px;
  border-radius: 6px;
  min-height: 27px;
  padding: 3px 8px;
  gap: 4px;
}
.mode button[aria-pressed=true] { background: var(--color-surface); color: var(--color-primary); font-weight: 650; box-shadow: var(--shadow-soft); }
.filters-top .favorite { border-color: var(--color-border-strong); min-height: 32px; }
.favorite[aria-pressed=true] { background: var(--color-warning-soft); color: var(--color-warning); border-color: currentColor; }
.favorite[aria-pressed=true] svg { fill: currentColor; }
.filters-top button:hover, .more:hover { color: var(--color-text); }
.filters-top .reset, .more { color: var(--color-primary); }
.tag-tray { margin: 6px -4px -4px; padding: 4px; max-height: min(25dvh, 200px); overflow-y: auto; }
.more svg, .favorite svg, .caption svg { width: 15px; height: 15px; }
.more[aria-expanded=true] svg { transform: rotate(180deg); }
@media (pointer: coarse), (max-width: 767px) {
  .filters-top button, .more, .filters-top .favorite { min-height: 36px; }
}
@container vault (max-width: 600px) {
  .vault-filters { padding: 10px 12px 12px; }
  .filters-top, .tag-tray { gap: 5px; }
  .caption svg { display: none; }
  .filters-top button { padding: 3px 5px; }
}
@container vault (max-width: 395px) {
  .filters-top:has(.reset) .caption { display: none; }
  .filters-top .favorite svg { display: none; }
  .filters-top .reset { padding-inline: 2px; }
}
</style>
