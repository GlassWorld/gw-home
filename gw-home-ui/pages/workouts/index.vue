<script setup lang="ts">
import WorkoutApiKey from '~/features/workout/components/WorkoutApiKey.vue'
import WorkoutForm from '~/features/workout/components/WorkoutForm.vue'
import InbodyForm from '~/features/workout/components/InbodyForm.vue'
import WorkoutCharts from '~/features/workout/components/WorkoutCharts.vue'
import WorkoutRecords from '~/features/workout/components/WorkoutRecords.vue'
import { localDate, shiftDate, type CatalogItem, type Measurement, type Session, type Stats } from '~/features/workout/types/workout'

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
const from = ref(day.value.slice(0,7) + '-01')
const sessions = ref<Session[]>([])
const measurements = ref<Measurement[]>([])
const stats = ref<Stats>()
const previous = ref<Stats>()
const comparison = computed(() => {
  if (tab.value !== 'charts' || !day.value || from.value !== day.value.slice(0,7) + '-01') return
  const last = shiftDate(from.value, -1)
  const start = last.slice(0,7) + '-01'
  const end = shiftDate(start, Math.min(Number(day.value.slice(-2)), Number(last.slice(-2))) - 1)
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
const names = computed(() => [...new Set(sessions.value.flatMap(row => row.exercises.map(item => item.name)))])
const records = computed(() => tab.value === 'sessions' ? sessions.value : measurements.value)
let sequence = 0

async function load() {
  const id = ++sequence
  loading.value = true
  loadError.value = ''
  const end = day.value
  const start = tab.value === 'charts' ? from.value : end
  try {
    if (!start || !end || start > end || shiftDate(start,365) < end) {
      loadError.value = '조회 기간을 1일부터 366일 이내로 선택하세요.'
      return
    }
    const period = comparison.value
    const [work, body, totals, prior] = await Promise.all([
      tab.value === 'inbody' ? [] : api.sessions(start,end),
      tab.value === 'sessions' ? [] : api.measurements(tab.value === 'charts' ? start : shiftDate(end,-365), end),
      tab.value === 'inbody' ? undefined : api.stats(start,end),
      period ? api.stats(period.start,period.end) : undefined
    ])
    if (id !== sequence) return
    sessions.value = work
    measurements.value = body
    stats.value = totals
    previous.value = prior
  } catch {
    if (id === sequence) loadError.value = '기록을 불러오지 못했습니다.'
  } finally {
    if (id === sequence) loading.value = false
  }
}

function reset() {
  editing.value = undefined
  formKey.value++
  error.value = ''
  notice.value = ''
}
function openDate(date: string, body: boolean) {
  tab.value = body ? 'inbody' : 'sessions'
  day.value = date
}
function edit(entry: Session | Measurement) {
  day.value = entry.date
  editing.value = entry
  error.value = ''
  notice.value = ''
  formKey.value++
  window.scrollTo({top:0})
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
watch([day,tab,from], () => {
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
    <header class="line"><h1>운동 관리</h1><div class="line"><WorkoutApiKey /><CommonBaseButton variant="secondary" :disabled="busy || loading" @click="load">새로고침</CommonBaseButton></div></header>
    <nav class="line" aria-label="운동 관리">
      <CommonBaseButton v-for="(label,key) in tabs" :key="key" class="grow" :variant="tab === key ? 'primary' : 'secondary'"
        :aria-pressed="tab === key" :disabled="busy" @click="tab = key">{{ label }}</CommonBaseButton>
    </nav>
    <div v-if="tab === 'charts'" class="line">
      <CommonBaseButton variant="secondary" :disabled="!day" @click="from = shiftDate(day,-6)">최근 7일</CommonBaseButton>
      <CommonBaseButton variant="secondary" :disabled="!day" @click="from = day.slice(0,7) + '-01'">월초부터</CommonBaseButton>
    </div>
    <div class="line">
      <label v-if="tab === 'charts'" class="grow">시작일<input v-model="from" type="date"></label>
      <CommonBaseButton v-else aria-label="전날" variant="secondary" :disabled="!day || busy" @click="day = shiftDate(day,-1)">‹</CommonBaseButton>
      <label class="grow">{{ tab === 'charts' ? '종료일' : '기록 날짜' }}<input v-model="day" type="date" :disabled="busy" required></label>
      <CommonBaseButton v-if="tab !== 'charts'" aria-label="다음 날" variant="secondary" :disabled="!day || busy" @click="day = shiftDate(day,1)">›</CommonBaseButton>
    </div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="notice" role="status" class="success">{{ notice }}</p>
    <CommonBaseState v-if="catalogError && tab !== 'inbody'" state="error"
      message="종목 그림을 불러오지 못했습니다. 종목명은 직접 입력할 수 있습니다." action-label="다시 시도" @action="loadCatalog" />
    <div class="layout" :class="{ chart: tab === 'charts' }">
      <WorkoutForm :catalog="catalog" v-if="tab === 'sessions'" :key="'s'+formKey" :original="editing && 'exercises' in editing ? editing : undefined"
        :day="day" :names="names" :busy="busy || !day" @save="write" @cancel="reset" />
      <InbodyForm v-else-if="tab === 'inbody'" :key="'m'+formKey" :original="editing && 'condition' in editing ? editing : undefined"
        :day="day" :busy="busy || !day" @save="write" @cancel="reset" />
      <CommonBaseState v-if="loading" state="loading" message="기록을 불러오는 중입니다." />
      <CommonBaseState v-else-if="loadError" state="error" :message="loadError" action-label="다시 시도" @action="load" />
      <div v-else class="stack">
        <article v-if="stats" class="content-panel panel stack">
          <h2>{{ tab === 'charts' ? '기간 합계 · 운동 ' + stats.totals.days + '일' : '하루 합계' }}</h2>
          <div class="columns">
            <div><small>근력 세트</small><strong>{{ stats.totals.sets }}세트</strong></div>
            <div><small>반복 횟수</small><strong>{{ stats.totals.reps }}회</strong></div>
            <div><small>총 중량</small><strong>{{ stats.totals.volume_kg.toLocaleString('ko-KR') }} kg</strong></div>
          </div>
          <small v-if="stats.totals.excluded_count">부분 합계 · 중량 계산 불가 {{ stats.totals.excluded_count }}세트 제외</small>
          <p v-if="stats.totals.cardio_seconds">유산소 {{ (stats.totals.cardio_seconds/60).toLocaleString('ko-KR') }}분</p>
          <div v-if="comparison && previous?.totals.days && stats.totals.days" class="detail">
            <small>{{ comparison.start }} ~ {{ comparison.end }} 대비</small>
            <p>운동일 {{ (stats.totals.days - previous.totals.days).toLocaleString('ko-KR',{signDisplay:'exceptZero'}) }}일 ·
              세트 {{ (stats.totals.sets - previous.totals.sets).toLocaleString('ko-KR',{signDisplay:'exceptZero'}) }}개 ·
              중량 {{ (stats.totals.volume_kg - previous.totals.volume_kg).toLocaleString('ko-KR',{signDisplay:'exceptZero'}) }} kg</p>
          </div>
        </article>
        <WorkoutCharts :catalog="catalog" v-if="tab === 'charts' && stats" :stats="stats" :sessions="sessions" :measurements="measurements" @open="openDate" />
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
