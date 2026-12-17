<script setup lang="ts">
import { catalogEntry, exerciseIconKey, groups, weights, indicatorKeys, indicators, type CatalogItem, type Session, type Measurement, type Indicator } from '../types/workout'
import ExerciseIcon from './ExerciseIcon.vue'
const props = defineProps<{ records: (Session | Measurement)[], busy: boolean, catalog: CatalogItem[] }>()
defineEmits<{ edit: [Session | Measurement], remove: [Session | Measurement] }>()
function change(index: number, key: Indicator, value?: number | null) {
  if (value == null) return ''
  const prev = props.records.slice(index+1).find((row): row is Measurement => 'condition' in row && row[key] != null)
  if (!prev) return ''
  const diff = Number((value - prev[key]!).toFixed(3))
  return prev.date + ' 대비 ' + (diff > 0 ? '+' : '') + diff + (key === 'body_fat_percent' ? '%p' : '')
}
</script>
<template>
  <div class="stack">
    <CommonBaseState v-if="!records.length" state="empty" message="등록한 기록이 없습니다." />
    <article v-for="(entry,index) in records" :key="entry.uuid" class="content-panel panel stack">
      <div class="line">
        <h3>{{ entry.date }}</h3>
        <div class="line">
          <CommonBaseButton size="small" variant="secondary" :disabled="busy" @click="$emit('edit',entry)">수정</CommonBaseButton>
          <CommonBaseButton size="small" variant="secondary" :disabled="busy" @click="$emit('remove',entry)">삭제</CommonBaseButton>
        </div>
      </div>
      <template v-if="'exercises' in entry">
        <div v-for="(ex,i) in entry.exercises" :key="i" class="detail">
          <div class="exercise-heading">
            <ExerciseIcon :icon="exerciseIconKey(catalog, ex)" />
            <div><strong>{{ ex.name }}</strong> <small>{{ [ex.equipment,ex.body_part || catalogEntry(catalog,ex)?.category_name].filter(Boolean).join(' · ') }}</small></div>
          </div>
          <p v-if="ex.kind === 'CARDIO'">{{ ((ex.duration_seconds || 0)/60).toLocaleString('ko-KR') }}분 {{ ex.distance_km ? ex.distance_km + ' km' : '' }}</p>
          <p v-for="(set,j) in groups(ex.sets)" :key="j">
            {{ set.reps == null ? '횟수 미상' : set.reps + '회' }} × {{ set.set_count }}세트
            {{ set.weight_kg == null ? '' : ' · ' + set.weight_kg + ' kg' }}
            <small>{{ set.weight_type === 'TOTAL' ? '' : weights[set.weight_type] }}</small>
          </p>
        </div>
        <p v-if="entry.condition_memo">컨디션 · {{ entry.condition_memo }}</p>
        <p v-if="entry.next_memo">다음 운동 · {{ entry.next_memo }}</p>
      </template>
      <template v-else>
        <small>{{ { BEFORE:'운동 전', AFTER:'운동 후', UNKNOWN:'측정 조건 미상' }[entry.condition] }} {{ entry.device_name }}</small>
        <template v-for="key in indicatorKeys" :key="key">
          <div v-if="entry[key] != null" class="detail">
            <div class="line"><span>{{ indicators[key][0] }}</span><strong>{{ entry[key] }} {{ indicators[key][1] }}</strong></div>
            <small>{{ change(index,key,entry[key]) }}</small>
          </div>
        </template>
      </template>
      <p v-if="entry.memo">{{ entry.memo }}</p>
    </article>
  </div>
</template>
<style scoped>
.exercise-heading { display:flex; align-items:center; gap:12px; margin-bottom:8px; }
</style>
