<script setup lang="ts">
import ExerciseIcon from './ExerciseIcon.vue'
import ActivityCalendar from './ActivityCalendar.vue'
import TrendLine from './TrendLine.vue'
import { catalogEntry, exerciseIconKey, localDate, shiftDate, type CatalogItem, type Session, type Stats } from '../types/workout'
import { metrics, monday, periods, strengthHistory, strengthPoints, summarize, type Metric } from '../types/trends'

const props = defineProps<{ catalog: CatalogItem[], stats: Stats, sessions: Session[], start:string, end:string, metric:Metric }>()
const emit = defineEmits<{ open:[string] }>()
const selected = defineModel<string>('exercise',{required:true})
const month = defineModel<string>('month',{required:true})
const monthly = defineModel<boolean>('monthly',{required:true})
const period = defineModel<string>('period',{required:true})
const missing = ref(false)
const history = computed(()=>strengthHistory(props.sessions))
const current = computed(()=>history.value.get(selected.value))
watch(history,items=>{
  if (props.metric !== 'exercise' || current.value) return
  missing.value = !!selected.value
  selected.value = items.keys().next().value || ''
},{immediate:true})
const points = computed(()=>current.value ? strengthPoints(current.value.days) : [])
const parts = computed(()=>{
  const counts = new Map<string,number>()
  for (const session of props.sessions) for (const exercise of session.exercises) {
    if (exercise.kind !== 'STRENGTH') continue
    const part = exercise.body_part || catalogEntry(props.catalog,exercise)?.category_name || '미분류'
    counts.set(part,(counts.get(part)||0)+exercise.sets.reduce((sum,set)=>sum+set.set_count,0))
  }
  return [...counts].sort((left,right)=>right[1]-left[1])
})
const format = (value:number)=>value.toLocaleString('ko-KR',{maximumFractionDigits:2})
const calendarWeek = computed(()=>{
  const start = monday(props.end)
  const previous = shiftDate(start,-7)
  if (previous < props.start || props.end !== localDate()) return
  const now = summarize(props.stats.series,start,props.end)
  const prior = summarize(props.stats.series,previous,shiftDate(props.end,-7))
  return '이번 주 진행 중 · '+now.days+'일 '+now.sets+'세트 / 전주 같은 요일까지 '+prior.days+'일 '+prior.sets+'세트'
})
function bucket(date:string,end:string) {
  const totals = summarize(props.stats.series,date,end)
  let value = totals.days
  let label = value+'일 · '+totals.sessions+'회'
  if (props.metric==='sets') { value=totals.sets; label=value+'세트' }
  if (props.metric==='volume') {
    value=totals.volume
    label=format(value)+' kg'+(totals.excluded ? ' · '+totals.excluded+'세트 제외' : '')
  }
  if (props.metric==='cardio') { value=totals.cardio; label=format(value)+'분' }
  if (props.metric==='distance') {
    const cardio = props.sessions.filter(row=>row.date>=date && row.date<=end)
      .flatMap(row=>row.exercises.filter(item=>item.kind==='CARDIO'))
    const missing = cardio.filter(item=>item.distance_km==null).length
    value=cardio.reduce((sum,item)=>sum+(item.distance_km??0),0)
    label=(missing && missing===cardio.length ? '거리 미상' : format(value)+' km')+(missing ? ' · 미입력 '+missing+'건' : '')
  }
  return {date,end,value,label}
}
const bars = computed(()=>periods(props.start,props.end,props.metric==='volume' && monthly.value)
  .map(({date,end})=>bucket(date,end)))
const daily = computed(()=>props.stats.series.map(row=>bucket(row.date,row.date)))
const peak = computed(()=>Math.max(.01,...bars.value.map(bar=>bar.value)))
const chosen = computed(()=>bars.value.find(bar=>bar.date===period.value) || bars.value.at(-1))
const days = computed(()=>props.stats.series.filter(row=>chosen.value && row.date>=chosen.value.date && row.date<=chosen.value.end))
const strip = ref<HTMLElement>()
watch([strip,chosen],()=>{
  const container = strip.value
  const active = container?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
  if (container && active) container.scrollLeft += active.getBoundingClientRect().left - container.getBoundingClientRect().left - container.clientWidth / 2
},{flush:'post'})
</script>

<template>
  <section class="stack" data-chart-ready>
    <template v-if="metric==='exercise'">
      <small v-if="missing" role="status">이전에 선택한 종목이 이 기간에 없습니다.</small>
      <div v-if="current" class="line">
        <ExerciseIcon :icon="exerciseIconKey(catalog,current.exercise)" />
        <select v-model="selected" class="grow" aria-label="운동 종목" @change="missing=false">
          <option v-for="[key,item] in history" :key="key" :value="key">{{ item.title }}</option>
        </select>
      </div>
      <TrendLine v-if="points.length" :points="points" :title="current?.type==='BODY' ? '최대 반복' : current?.type==='ASSIST' ? '최소 보조 중량' : '최고 중량'"
        :unit="current?.type==='BODY' ? '회' : 'kg'" @open="emit('open',$event.date)" />
      <CommonBaseState v-else state="empty" message="비교할 중량 또는 반복 기록이 없습니다." />
    </template>
    <template v-else-if="metric==='part'">
      <CommonBaseState v-if="!parts.length" state="empty" message="근력 기록이 없습니다." />
      <div v-for="[part,count] in parts" :key="part">
        <div class="line"><span>{{ part }}</span><strong>{{ count }}세트</strong></div>
        <div class="track"><div :style="{width:100*count/(parts[0]?.[1] || 1)+'%'}" /></div>
      </div>
      <details v-if="parts.length"><summary>표로 보기</summary>
        <table><tbody><tr v-for="[part,count] in parts" :key="part"><th>{{ part }}</th><td>{{ count }}세트</td></tr></tbody></table>
      </details>
    </template>
    <template v-else>
      <div class="line">
        <h3>{{ metric==='volume' && monthly ? '월간' : '주간' }} {{ metrics[metric] }}</h3>
        <select v-if="metric==='volume'" v-model="monthly" aria-label="집계 단위" @change="period=''">
          <option :value="false">주간</option><option :value="true">월간</option>
        </select>
      </div>
      <small v-if="calendarWeek">{{ calendarWeek }}</small>
      <template v-if="chosen">
        <div class="line wrap" aria-live="polite"><span>{{ chosen.date }} ~ {{ chosen.end }}</span><strong>{{ chosen.label }}</strong></div>
        <div class="bars" :class="{compact:bars.length<=8}" :key="monthly ? 'monthly' : 'weekly'" ref="strip">
          <button v-for="bar in bars" :key="bar.date" :aria-label="bar.date+' ~ '+bar.end+' '+bar.label" :aria-pressed="bar===chosen" @click="period=bar.date">
            <b v-if="metric==='attendance' || metric==='sets'">{{ bar.value }}</b>
            <span><i :style="{height:bar.value/peak*100+'%'}" /></span>{{ bar.date.slice(5).replace('-','/') }}
          </button>
        </div>
        <div class="line wrap">
          <button v-for="row in days" :key="row.date" class="day-link" @click="emit('open',row.date)">{{ row.date.slice(5) }} · {{ row.totals.sessions }}회 ›</button>
          <small v-if="!days.length">이 기간에 운동 기록이 없습니다.</small>
        </div>
      </template>
      <ActivityCalendar v-if="metric==='attendance'" v-model="month" :series="stats.series" :start="start" :end="end" @open="emit('open',$event)" />
      <details><summary>표로 보기</summary>
        <table><thead><tr><th>기간</th><th>{{ metrics[metric] }}</th></tr></thead>
          <tbody><tr v-for="bar in bars" :key="bar.date"><td><button class="day-link" @click="period=bar.date">{{ bar.date }} ~ {{ bar.end }}</button></td><td>{{ bar.label }}</td></tr></tbody>
        </table>
        <table v-if="daily.length"><thead><tr><th>운동 날짜</th><th>{{ metrics[metric] }}</th></tr></thead>
          <tbody><tr v-for="row in daily" :key="row.date"><td><button class="day-link" @click="emit('open',row.date)">{{ row.date }}</button></td><td>{{ row.label }}</td></tr></tbody>
        </table>
      </details>
    </template>
  </section>
</template>

<style scoped>
.track { height:10px; background:var(--color-surface-strong); }
.track div { height:100%; background:var(--color-primary); }
.bars { display:flex; gap:6px; overflow:auto; padding:3px; }
.bars button { flex:1 0 39px; font:inherit; font-size:.75rem; background:none; border:none; padding:0; color:var(--color-text-muted); cursor:pointer; }
.bars span { display:flex; align-items:end; height:120px; background:var(--color-surface-muted); margin-bottom:5px; }
.bars i { background:var(--color-primary); opacity:.55; width:100%; }
.bars [aria-pressed=true] { color:var(--color-primary); font-weight:bold; }
.bars [aria-pressed=true] i { opacity:1; }
.bars [aria-pressed=true] span { outline:1px solid var(--color-primary); }
@media (max-width:480px) {
  .bars.compact { gap:4px; }
  .bars.compact button { flex-basis:0; min-width:0; font-size:.67rem; white-space:nowrap; }
}
</style>
