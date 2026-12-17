<script setup lang="ts">
import ExerciseIcon from './ExerciseIcon.vue'
import { catalogEntry, exerciseIconKey, type CatalogItem, indicators, indicatorKeys, weights, type Indicator, type Measurement, type Session, type Stats } from '../types/workout'

const props = defineProps<{ catalog: CatalogItem[], stats: Stats, sessions: Session[], measurements: Measurement[] }>()
const emit = defineEmits<{ open: [string, boolean] }>()
const options = { volume: '총 중량', sets: '근력 세트', attendance: '운동일', cardio: '유산소', part: '부위별 구성', exercise: '종목별 최고 중량', body: '인바디' }
const metric = ref<keyof typeof options>('volume')
const bodyKey = ref<Indicator>('weight_kg')
const selected = ref('')
const exercises = computed(() => props.sessions.flatMap(session => session.exercises.flatMap(exercise =>
  exercise.sets.map(set => ({
    date: session.date, icon: exerciseIconKey(props.catalog, exercise),
    part: exercise.body_part || catalogEntry(props.catalog,exercise)?.category_name || '미분류', value: set.weight_kg, reps: set.reps,
    label: [exercise.name, exercise.equipment, weights[set.weight_type]].filter(Boolean).join(' · ')
  })))))
const selectedIcon = computed(() => exercises.value.find(item => item.label === selected.value)?.icon)
const names = computed(() => [...new Set(exercises.value.filter(item => item.value != null).map(item => item.label))])
watch(names, value => { if (!value.includes(selected.value)) selected.value = value[0] || '' }, { immediate: true })
const points = computed(() => {
  if (metric.value === 'body') return [...props.measurements].reverse().flatMap(row => {
    const value = row[bodyKey.value]
    return value == null ? [] : [{ label: row.date, value, unit: indicators[bodyKey.value][1] }]
  })
  if (metric.value === 'part') {
    const counts = new Map<string, number>()
    for (const item of exercises.value) counts.set(item.part, (counts.get(item.part) || 0) + 1)
    return Array.from(counts, ([label,value]) => ({ label, value, unit: '세트' }))
  }
  if (metric.value === 'exercise') {
    const best = new Map<string, { label: string, value: number, unit: string }>()
    for (const item of exercises.value) {
      if (item.label !== selected.value || item.value == null || (best.get(item.date)?.value ?? -1) >= item.value) continue
      best.set(item.date, { label: item.date, value: item.value, unit: 'kg' + (item.reps ? ' × ' + item.reps + '회' : '') })
    }
    return [...best.values()].reverse()
  }
  return props.stats.series.map(({ date, totals }) => {
    if (metric.value === 'sets') return { label: date, value: totals.sets, unit: '세트' }
    if (metric.value === 'cardio') return { label: date, value: totals.cardio_seconds / 60, unit: '분' }
    if (metric.value === 'attendance') return { label: date, value: totals.sessions, unit: '회차' }
    return { label: date, value: totals.volume_kg, unit: totals.excluded_count ? 'kg (부분)' : 'kg' }
  })
})
const maximum = computed(() => Math.max(0.01, ...points.value.map(p => p.value)))
</script>
<template>
  <article class="content-panel panel stack">
    <div class="line"><h2>운동 추이</h2>
      <select v-model="metric" aria-label="차트 지표"><option v-for="(label,key) in options" :key="key" :value="key">{{ label }}</option></select>
    </div>
    <select v-if="metric === 'body'" v-model="bodyKey" aria-label="인바디 지표">
      <option v-for="key in indicatorKeys" :key="key" :value="key">{{ indicators[key][0] }}</option>
    </select>
    <div v-if="metric === 'exercise' && names.length" class="line">
      <ExerciseIcon :icon="selectedIcon" />
      <select v-model="selected" class="grow" aria-label="운동 종목">
        <option v-for="name in names" :key="name">{{ name }}</option>
      </select>
    </div>
    <CommonBaseState v-if="!points.length" state="empty" message="선택한 기간에 표시할 기록이 없습니다." />
    <details v-if="points.length"><summary>표로 보기</summary>
      <table>
        <thead><tr><th>{{ metric === 'part' ? '부위' : '날짜' }}</th><th>{{ options[metric] }}</th></tr></thead>
        <tbody><tr v-for="(point,index) in points" :key="index">
          <td>{{ point.label }}</td><td>{{ point.value.toLocaleString('ko-KR') }} {{ point.unit }}</td>
        </tr></tbody>
      </table>
    </details>
    <div v-for="(point,index) in points" :key="index">
      <div class="line">
        <span v-if="metric === 'part'">{{ point.label }}</span>
        <button v-else class="day-link" @click="emit('open', point.label, metric === 'body')">{{ point.label }}</button>
        <strong>{{ point.value.toLocaleString('ko-KR') }} {{ point.unit }}</strong>
      </div>
      <div class="bar"><div :style="{width: point.value / maximum * 100 + '%'}" /></div>
    </div>
  </article>
</template>
<style scoped>
.bar { height:12px; background:var(--color-surface-strong); }
.bar div { height:100%; background:var(--color-primary); }
table { width:100%; border-collapse:collapse; }
th,td { text-align:left; padding:8px 0; border-bottom:1px solid var(--color-border); }
th:last-child,td:last-child { text-align:right; }
.day-link { background:transparent; color:var(--color-primary); border:none; min-height:44px; padding:0; cursor:pointer; }
</style>
