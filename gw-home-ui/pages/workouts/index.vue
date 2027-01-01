<script setup lang="ts">
import InbodyTrends from '~/features/workout/components/InbodyTrends.vue'
import { duration } from '~/features/workout/types/workout'
import { metrics, monday, type Metric, type Point } from '~/features/workout/types/trends'
import WorkoutRules from '~/features/workout/components/WorkoutRules.vue'
import WorkoutApiKey from '~/features/workout/components/WorkoutApiKey.vue'
import WorkoutForm from '~/features/workout/components/WorkoutForm.vue'
import InbodyForm from '~/features/workout/components/InbodyForm.vue'
import WorkoutCharts from '~/features/workout/components/WorkoutCharts.vue'
import WorkoutRecords from '~/features/workout/components/WorkoutRecords.vue'
import { localDate, shiftDate, type Indicator, type CatalogItem, type Measurement, type Session, type Stats } from '~/features/workout/types/workout'

definePageMeta({ middleware: 'auth' })
const api = useWorkoutApi()
const catalog = ref<CatalogItem[]>([])
const catalogError = ref(false)

async function loadCatalog() {
  catalogError.value = false
  try { catalog.value = await api.catalog() }
  catch { catalogError.value = true }
}

const route = useRoute()
const tabs = { sessions: '일일 기록', inbody: '인바디', charts: '차트' }
const tab = ref<keyof typeof tabs>(route.query.tab === 'inbody' ? 'inbody' : route.query.tab === 'charts' ? 'charts' : 'sessions')
const day = ref(typeof route.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(route.query.date) ? route.query.date : localDate())
const to = ref(day.value)
const from = ref(shiftDate(monday(to.value),-49))
const metric = ref<Metric>('attendance')
const period = ref('')
const exercise = ref('')
const monthly = ref(false)
const month = ref(to.value.slice(0,7))
const indicator = ref<Indicator>('weight_kg')
const condition = ref<Measurement['condition'] | ''>('')
const bodyDays = ref(90)
const bodyStart = computed(()=>tab.value==='charts' ? from.value : day.value && shiftDate(day.value,1-bodyDays.value))
const recent = ref<Session[]>([])
const chartScroll = ref<number>()
let restore: number | undefined
let target = ''
const chartBody = computed(()=>tab.value==='charts' && metric.value==='body')
const sessions = ref<Session[]>([])
const measurements = ref<Measurement[]>([])
const stats = ref<Stats>()
const previous = ref<Stats>()
const comparison = computed(() => {
  if (chartBody.value || tab.value !== 'charts' || !to.value || from.value !== to.value.slice(0,7) + '-01') return
  const last = shiftDate(from.value, -1)
  const start = last.slice(0,7) + '-01'
  const end = shiftDate(start, Math.min(Number(to.value.slice(-2)), Number(last.slice(-2))) - 1)
  return { start, end }
})
const loading = ref(true)
const busy = ref(false)
const loadError = ref('')
const error = ref('')
const notice = ref('')
const editing = ref<Session | Measurement>()
const removing = ref<Session | Measurement>()
const formKey = ref(0)
const records = computed(() => tab.value === 'sessions' ? sessions.value : measurements.value)
let sequence = 0

async function load() {
  const id = ++sequence
  loading.value = true
  loadError.value = ''
  const end = tab.value==='charts' ? to.value : day.value
  const start = tab.value === 'charts' ? from.value : end
  try {
    if (!start || !end || start > end || shiftDate(start,365) < end) {
      loadError.value = '조회 기간을 1일부터 366일 이내로 선택하세요.'
      return
    }
    const priorPeriod = comparison.value
    const detail = tab.value==='sessions' || (tab.value==='charts' && ['exercise','distance'].includes(metric.value))
    const bodyOnly = tab.value==='inbody' || chartBody.value
    if (tab.value==='sessions') {
      void api.sessions(shiftDate(end,-30),shiftDate(end,-1)).then(rows=>{
        if (id===sequence) recent.value=rows
      }).catch(()=>{ /* 이전 기록이 없어도 직접 입력할 수 있다. */ })
    }
    const [work, body, totals, prior] = await Promise.all([
      detail ? api.sessions(start,end) : [],
      bodyOnly ? api.measurements(chartBody.value ? start : shiftDate(end,-365), end) : [],
      bodyOnly ? undefined : api.stats(start,end),
      priorPeriod ? api.stats(priorPeriod.start,priorPeriod.end) : undefined
    ])
    if (id !== sequence) return
    sessions.value = work
    measurements.value = body
    stats.value = totals
    previous.value = prior
  } catch {
    if (id === sequence) loadError.value = '기록을 불러오지 못했습니다.'
  } finally {
    if (id === sequence) {
      loading.value = false
      await nextTick()
      if (id !== sequence) return
      if (restore != null) window.scrollTo({top:restore,behavior:'instant'})
      if (target) focusRecord(target)
      target = ''
      restore = undefined
    }
  }
}

function reset() {
  editing.value = undefined
  formKey.value++
  error.value = ''
  notice.value = ''
}
function focusRecord(id:string) {
  const element = document.getElementById(id)
  element?.focus({preventScroll:true})
  element?.scrollIntoView({block:'center'})
}
function openDate(date:string, body=false, id='') {
  if (tab.value==='charts') chartScroll.value=window.scrollY
  target=id
  tab.value=body ? 'inbody' : 'sessions'
  day.value=date
  if (!id) window.scrollTo({top:0})
}
function showMeasurement(point:Point) {
  const id='record-'+point.uuid
  if (tab.value==='charts') openDate(point.date,true,id)
  else focusRecord(id)
}
function register() {
  if (tab.value==='charts') openDate(to.value,true,'measurement-form')
  else focusRecord('measurement-form')
}
function selectTab(key:keyof typeof tabs) {
  if (key==='charts' && chartScroll.value!=null) restore=chartScroll.value
  chartScroll.value=undefined
  tab.value=key
}
function expandBody() {
  if (chartBody.value) from.value=shiftDate(to.value,-364)
  else bodyDays.value=365
}
function edit(entry: Session | Measurement) {
  day.value = entry.date
  editing.value = entry
  error.value = ''
  notice.value = ''
  formKey.value++
  if ('condition' in entry) void nextTick(()=>focusRecord('measurement-form'))
  else window.scrollTo({top:0})
}
async function write(entry: Session | Measurement, remove = false) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const kind = 'exercises' in entry ? 'sessions' : 'inbody'
    if (remove) await api.remove(kind,entry)
    else await api.save(kind,entry)
    removing.value = undefined
    reset()
    notice.value = remove ? '기록을 삭제했습니다.' : '기록을 저장했습니다.'
    await load()
  } catch (reason) {
    const cause = reason as { data?: { message?: string } }
    error.value = cause.data?.message || '처리 결과를 확인하지 못했습니다. 기록을 다시 조회하세요.'
    removing.value = undefined
  } finally { busy.value = false }
}
function refresh() { if (!busy.value && !editing.value) void load() }
watch([from,to],()=>{
  period.value=''
  month.value=to.value.slice(0,7)
})
watch([day,tab],()=>{ recent.value=[] })
watch([day,tab,from,to,metric], () => {
  if (editing.value?.date !== day.value || tab.value !== (editing.value && 'exercises' in editing.value ? 'sessions' : 'inbody')) reset()
  void load()
})
onMounted(() => {
  void loadCatalog()
  void load()
  window.addEventListener('focus', refresh)
})
onUnmounted(() => window.removeEventListener('focus', refresh))
</script>

<template>
  <main class="page-container page-stack workout">
    <header class="line wrap"><h1>운동 관리</h1><div class="line wrap"><WorkoutRules /><WorkoutApiKey /><CommonBaseButton variant="secondary" :disabled="busy || loading" @click="load">새로고침</CommonBaseButton></div></header>
    <nav class="line" aria-label="운동 관리">
      <CommonBaseButton v-for="(label,key) in tabs" :key="key" class="grow" :variant="tab === key ? 'primary' : 'secondary'"
        :aria-pressed="tab === key" :disabled="busy" @click="selectTab(key)">{{ label }}</CommonBaseButton>
    </nav>
    <CommonBaseButton v-if="chartScroll!=null" variant="secondary" :disabled="busy" @click="selectTab('charts')">‹ 차트로 돌아가기</CommonBaseButton>
    <template v-if="tab === 'charts'">
      <div class="line wrap">
        <select v-model="metric" aria-label="차트 지표" class="metric">
          <option v-for="(label,key) in metrics" :key="key" :value="key">{{ label }}</option>
        </select>
        <div class="line wrap">
          <CommonBaseButton variant="secondary" :disabled="!to" @click="from=shiftDate(to,-6)">최근 7일</CommonBaseButton>
          <CommonBaseButton variant="secondary" :disabled="!to" @click="from=to.slice(0,7)+'-01'">월초부터</CommonBaseButton>
          <CommonBaseButton variant="secondary" :disabled="!to" @click="from=shiftDate(monday(to),-49)">최근 8주</CommonBaseButton>
        </div>
      </div>
      <div class="columns pair">
        <label>시작일<input v-model="from" type="date"></label>
        <label>종료일<input v-model="to" type="date" required></label>
      </div>
    </template>
    <div v-else class="line">
      <CommonBaseButton aria-label="전날" variant="secondary" :disabled="!day || busy" @click="day = shiftDate(day,-1)">‹</CommonBaseButton>
      <label class="grow">기록 날짜<input v-model="day" type="date" :disabled="busy" required></label>
      <CommonBaseButton aria-label="다음 날" variant="secondary" :disabled="!day || busy" @click="day = shiftDate(day,1)">›</CommonBaseButton>
    </div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="notice" role="status" class="success">{{ notice }}</p>
    <CommonBaseState v-if="catalogError && tab !== 'inbody'" state="error"
      message="종목 그림을 불러오지 못했습니다. 종목명은 직접 입력할 수 있습니다." action-label="다시 시도" @action="loadCatalog" />
    <InbodyTrends v-if="(tab==='inbody' || chartBody) && !loading && !loadError" v-model:indicator="indicator" v-model:condition="condition"
      :rows="measurements" :start="bodyStart" :end="chartBody ? to : day" @open="showMeasurement" @register="register" @expand="expandBody">
      <select v-if="!chartBody" v-model="bodyDays" aria-label="인바디 기간">
        <option v-for="days in [30,90,180,365]" :key="days" :value="days">{{ days===365 ? '최근 1년' : '최근 '+days+'일' }}</option>
      </select>
    </InbodyTrends>
    <div class="layout" :class="{ chart: tab === 'charts' }">
      <WorkoutForm :catalog="catalog" v-if="tab === 'sessions'" :key="'s'+formKey" :original="editing && 'exercises' in editing ? editing : undefined"
        :day="day" :recent="recent" :busy="busy || !day" @save="write" @cancel="reset" />
      <InbodyForm id="measurement-form" tabindex="-1" v-else-if="tab === 'inbody'" :key="'m'+formKey" :original="editing && 'condition' in editing ? editing : undefined"
        :day="day" :busy="busy || !day" @save="write" @cancel="reset" />
      <CommonBaseState v-if="loading" state="loading" message="기록을 불러오는 중입니다." />
      <CommonBaseState v-else-if="loadError" state="error" :message="loadError" action-label="다시 시도" @action="load" />
      <div v-else-if="!chartBody" class="stack">
        <article v-if="stats" class="content-panel panel stack">
          <h2>{{ tab === 'charts' ? '기간 합계 · 운동 ' + stats.totals.days + '일' : '하루 합계' }}</h2>
          <div class="columns">
            <div><small>근력 세트</small><strong>{{ stats.totals.sets }}세트</strong></div>
            <div><small>반복 횟수</small><strong>{{ stats.totals.reps }}회</strong></div>
            <div><small>총 중량</small><strong>{{ stats.totals.volume_kg.toLocaleString('ko-KR') }} kg</strong></div>
          </div>
          <small v-if="stats.totals.excluded_count">부분 합계 · 중량 계산 불가 {{ stats.totals.excluded_count }}세트 제외</small>
          <p v-if="stats.totals.cardio_seconds">유산소 {{ duration(stats.totals.cardio_seconds) }}</p>
          <div v-if="comparison && previous?.totals.days && stats.totals.days" class="detail">
            <small>{{ comparison.start }} ~ {{ comparison.end }} 대비</small>
            <p>운동일 {{ (stats.totals.days - previous.totals.days).toLocaleString('ko-KR',{signDisplay:'exceptZero'}) }}일 ·
              세트 {{ (stats.totals.sets - previous.totals.sets).toLocaleString('ko-KR',{signDisplay:'exceptZero'}) }}개 ·
              중량 {{ (stats.totals.volume_kg - previous.totals.volume_kg).toLocaleString('ko-KR',{signDisplay:'exceptZero'}) }} kg</p>
            <small v-if="stats.totals.excluded_count || previous.totals.excluded_count">중량 제외 세트 · 이번 {{ stats.totals.excluded_count }}개 / 이전 {{ previous.totals.excluded_count }}개</small>
          </div>
        </article>
        <article v-if="tab==='charts' && stats" class="content-panel panel">
          <WorkoutCharts v-model:exercise="exercise" v-model:month="month" v-model:period="period" v-model:monthly="monthly"
            :catalog="catalog" :stats="stats" :sessions="sessions" :start="from" :end="to" :metric="metric" @open="openDate" />
        </article>
        <template v-else>
          <h2 v-if="tab === 'inbody'">측정 이력 · 최근 1년</h2>
          <WorkoutRecords :catalog="catalog" :records="records" :busy="busy" @edit="edit" @remove="removing = $event" />
        </template>
      </div>
    </div>
    <CommonBaseModal :visible="!!removing" title="기록 삭제" @close="removing = undefined">
      <p>{{ removing?.date }} 기록을 삭제할까요?</p>
      <template #actions>
        <CommonBaseButton variant="secondary" @click="removing = undefined">취소</CommonBaseButton>
        <CommonBaseButton variant="danger" :loading="busy" @click="removing && write(removing,true)">삭제 확인</CommonBaseButton>
      </template>
    </CommonBaseModal>
  </main>
</template>

<style>
.workout { max-width:1060px; margin-inline:auto; }
.workout :is(h1,h2,h3,p,fieldset) { margin:0; }
.workout > header { flex-wrap:wrap; }
.workout h1 { font-size:1.5rem; }
.workout h2 { font-size:1.12rem; }
.workout h3 { font-size:1rem; }
.workout .panel { padding:var(--panel-padding); overflow-wrap:anywhere; }
.workout .stack, .workout .layout { display:grid; grid-template-columns:minmax(0,1fr); gap:14px; align-content:start; }
.workout .layout { align-items:start; }
.workout .line { display:flex; align-items:center; gap:8px; justify-content:space-between; }
.workout .metric { flex:1 0 165px; }
.workout .wrap { flex-wrap:wrap; }
.workout .day-link { background:transparent; color:var(--color-primary); border:none; min-height:44px; padding:0; cursor:pointer; }
.workout table { width:100%; border-collapse:collapse; }
.workout th,.workout td { text-align:left; padding:8px 0; border-bottom:1px solid var(--color-border); }
.workout th:last-child,.workout td:last-child { text-align:right; }
.workout .grow { flex:1; min-width:0; }
.workout .columns { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
.workout .columns.pair { grid-template-columns:repeat(2,minmax(0,1fr)); }
.workout .columns strong { display:block; font-size:1.1rem; }
.workout fieldset { border:none; min-width:0; padding:0; }
.workout fieldset + fieldset,.workout .detail { padding-top:12px; border-top:1px solid var(--color-border); }
.workout label,.workout small,.workout summary { color:var(--color-text-muted); font-size:0.88rem; display:block; min-width:0; }
.workout summary { display:list-item; padding:10px 0; cursor:pointer; }
.workout :is(input,select,textarea) { display:block; color:var(--color-text); background:var(--color-background); border:1px solid var(--color-border-strong); border-radius:4px; font-size:16px; min-width:0; max-width:100%; min-height:44px; padding:8px; }
.workout label :is(input,select,textarea) { margin-top:4px; width:100%; }
.workout .error,.workout [role=alert] { color:var(--color-danger); }
.workout .success { color:var(--color-success); }
@media (min-width:900px) { .workout .layout:not(.chart) { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:480px) { .workout .panel { padding:12px; } .workout nav button { padding-inline:6px; } }
</style>
