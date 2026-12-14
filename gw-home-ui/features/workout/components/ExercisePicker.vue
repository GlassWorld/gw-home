<script setup lang="ts">
import { searchKey, type CatalogItem } from '../types/workout'
import ExerciseIcon from './ExerciseIcon.vue'

const props = defineProps<{ catalog: CatalogItem[], current?: string }>()
const emit = defineEmits<{ select: [CatalogItem], close: [] }>()
const category = ref('')
const keyword = ref('')
const categories = computed(() => Array.from(new Map(props.catalog.map(item => [item.category, item.category_name]))))
const matches = computed(() => props.catalog.filter(item =>
  (!category.value || item.category === category.value) &&
  searchKey(item.name + ' ' + item.category_name).includes(searchKey(keyword.value))))
</script>
<template>
  <CommonBaseModal visible title="운동 종목 선택" width="740px" @close="emit('close')">
    <div class="picker">
      <input v-model="keyword" type="search" placeholder="종목명 또는 부위 검색" aria-label="종목 검색"
        @input="category = ''">
      <div class="filters" role="group" aria-label="운동 분류">
        <button type="button" :aria-pressed="!category" @click="category = ''; keyword = ''">전체</button>
        <button v-for="[key,name] in categories" :key="key" type="button" :aria-pressed="category === key"
          @click="category = key; keyword = ''">{{ name }}</button>
      </div>
      <div v-if="matches.length" class="options">
        <button v-for="item in matches" :key="item.uuid" type="button" :aria-pressed="current === item.icon_key"
          @click="emit('select',item)">
          <ExerciseIcon :icon="item.icon_key" />
          <span>{{ item.name }}</span>
        </button>
      </div>
      <CommonBaseState v-else state="empty" message="일치하는 종목이 없습니다. 선택창을 닫고 운동 종목을 직접 입력할 수 있습니다." />
    </div>
  </CommonBaseModal>
</template>
<style scoped>
.picker { display:grid; gap:12px; min-width:0; }
.picker input,.picker button { color:var(--color-text); background:var(--color-surface-muted); border:1px solid var(--color-border); border-radius:8px; min-height:44px; font:inherit; min-width:0; }
.picker input { width:100%; padding:8px 12px; font-size:16px; }
.picker button { cursor:pointer; font-size:14px; word-break:keep-all; overflow-wrap:anywhere; }
.picker button:hover,.picker button:focus-visible { border-color:var(--color-primary); }
.picker button[aria-pressed=true] { color:var(--color-primary-strong); border-color:var(--color-primary); background:var(--color-primary-soft); }
.filters,.options { display:grid; gap:8px; }
.filters { grid-template-columns:repeat(4,minmax(0,1fr)); }
.options { grid-template-columns:repeat(2,minmax(0,1fr)); }
.options button { display:flex; flex-direction:column; align-items:center; padding:4px 4px 9px; gap:8px; font-weight:600; }
.options .exercise-icon { width:100%; height:auto; aspect-ratio:1.35; }
@media(min-width:520px){.options{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:720px){.options{grid-template-columns:repeat(4,minmax(0,1fr))}.filters{grid-template-columns:repeat(8,minmax(0,1fr))}}
</style>
