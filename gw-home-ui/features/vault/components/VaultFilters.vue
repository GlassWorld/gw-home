<script setup lang="ts">
import type { CountedTag, TagMatch } from '../utils/vault-search'
import VaultIcon from './VaultIcon.vue'
import VaultTag from './VaultTag.vue'

const props = defineProps<{
  tags: CountedTag[]
  picked: string[]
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
  <div class="vault-filters">
    <div class="filter-controls">
      <slot />
      <div class="filters-top">
        <div class="mode" role="group" aria-label="태그 일치 조건">
          <CommonBaseButton variant="secondary" :aria-pressed="mode === 'all'" @click="mode = 'all'">모두 포함</CommonBaseButton>
          <CommonBaseButton variant="secondary" :aria-pressed="mode === 'some'" @click="mode = 'some'">하나 이상</CommonBaseButton>
        </div>
        <CommonBaseButton class="favorite" variant="secondary" :aria-pressed="onlyFavorites"
          title="이 브라우저에 저장한 즐겨찾기" @click="onlyFavorites = !onlyFavorites">
          <VaultIcon name="star" />즐겨찾기
        </CommonBaseButton>
        <CommonBaseButton v-if="hasFilters" class="reset" variant="secondary" @click="emit('reset')">초기화</CommonBaseButton>
      </div>
    </div>
    <div v-if="tags.length" class="tag-tray" role="group" aria-label="태그 필터">
      <VaultTag v-for="tag in expanded ? tags : preview" :key="tag.categoryUuid" :tag="tag" :count="tag.count"
        :selected="picked.includes(tag.categoryUuid)" @click="emit('toggle', tag.categoryUuid)" />
      <CommonBaseButton v-if="hiddenCount" size="small" variant="secondary" class="more"
        :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '접기' : '+' + hiddenCount + ' 더보기' }} <VaultIcon name="down" />
      </CommonBaseButton>
    </div>
  </div>
</template>

<style scoped>
.vault-filters { min-width: 0; container: filters / inline-size; }
.filter-controls { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--space-3); }
.filters-top, .mode, .tag-tray { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
.mode button[aria-pressed=true] { color: var(--color-primary-strong); border-color: var(--color-primary); background: var(--color-primary-soft); }
.favorite[aria-pressed=true] { color: var(--color-warning); background: var(--color-warning-soft); border-color: currentColor; }
.favorite[aria-pressed=true] svg { fill: currentColor; }
.tag-tray { margin-top: var(--space-3); }
.more[aria-expanded=true] svg { transform: rotate(180deg); }
@container filters (max-width: 730px) {
  .filter-controls { grid-template-columns: minmax(0, 1fr); }
  .favorite { margin-left: auto; }
}
@container filters (max-width: 430px) {
  .filters-top button { padding-inline: var(--space-2); font-size: .8125rem; white-space: nowrap; }
  .favorite svg { display: none; }
}
</style>
