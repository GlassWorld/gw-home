<script setup lang="ts">
import { cardioLabel, catalogEntry, exerciseIconKey, groups, weights, type CatalogItem, type Exercise, type Session, type SetEntry } from '../types/workout'
import { matchingExercise } from '../types/trends'
import ExerciseIcon from './ExerciseIcon.vue'
import ExercisePicker from './ExercisePicker.vue'

const props = defineProps<{ day: string, original?: Session, busy: boolean, recent: Session[], catalog: CatalogItem[] }>()
const emit = defineEmits<{ save: [Session], cancel: [] }>()
function blankSet(): SetEntry {
  return { reps: null, weight_kg: null, set_count: 1, weight_type: 'TOTAL' }
}
function blankExercise(): Exercise {
  return { name: '', kind: 'STRENGTH', sets: [blankSet()] }
}
const draft = ref<Session>(props.original
  ? { ...props.original, exercises: props.original.exercises.map(ex => ({ ...ex, sets: groups(ex.sets) })) }
  : { uuid: '', date: props.day, exercises: [blankExercise()] })
const warning = ref('')
const picking = ref<Exercise>()

const names = computed(()=>[...new Set(props.recent.flatMap(row=>row.exercises.map(item=>item.name)))])
const suggestions = computed(()=>draft.value.exercises.map(exercise=>{
  if (!exercise.name.trim() || exercise.kind!=='STRENGTH') return
  const type=exercise.sets[0]?.weight_type
  for (const row of props.recent) {
    const sets=row.exercises.filter(item=>matchingExercise(exercise,item))
      .flatMap(item=>item.sets.filter(set=>set.weight_type===type))
    if (sets.length) return {date:row.date, memo:row.next_memo, sets:groups(sets)}
  }
}))
function canCopy(exercise: Exercise) {
  const [set] = exercise.sets
  // 숫자 입력을 지운 직후에는 v-model.number가 빈 문자열을 반환한다.
  return exercise.sets.length === 1 && set?.set_count === 1
    && typeof set.reps !== 'number' && typeof set.weight_kg !== 'number'
}
function copySets(exercise: Exercise,index:number) {
  const suggestion=suggestions.value[index]
  if (suggestion && canCopy(exercise)) exercise.sets=suggestion.sets.map(set=>({...set}))
}

function choose(item: CatalogItem) {
  const ex = picking.value
  if (!ex) return
  const previous = catalogEntry(props.catalog, ex)
  const filled = ex.sets.some(set => set.weight_kg != null || set.reps != null || set.set_count !== 1)
  if (ex.kind !== item.kind) {
    if ((filled || ex.duration_seconds || ex.distance_km || ex.speed_kmh || ex.heart_rate_bpm || ex.calories_kcal != null) && !window.confirm('운동 유형을 변경하면 기존 세트 또는 유산소 수치가 지워집니다. 변경할까요?')) return
    ex.kind = item.kind
    changeKind(ex)
  }
  if (!ex.body_part || ex.body_part === previous?.category_name) ex.body_part = item.category_name
  ex.name = item.name
  if (!filled && item.weight_type && ex.sets[0]) ex.sets[0].weight_type = item.weight_type
  picking.value = undefined
}

function rename(ex: Exercise, event: Event) {
  if (ex.body_part === catalogEntry(props.catalog, ex)?.category_name) ex.body_part = null
  ex.name = (event.target as HTMLInputElement).value
}
function changeKind(ex: Exercise) {
  ex.sets = ex.kind === 'CARDIO' ? [] : [blankSet()]
  ex.duration_seconds = null
  ex.distance_km = null
  ex.speed_kmh = null
  ex.calories_kcal = null
  ex.heart_rate_bpm = null
  ex.body_part = null
}
function timeInput(ex: Exercise, event: Event, minutes: boolean) {
  const value = Number((event.target as HTMLInputElement).value)
  const seconds = ex.duration_seconds || 0
  ex.duration_seconds = minutes ? value*60 + seconds%60 : Math.floor(seconds/60)*60 + value
}
function metricInput(event: Event) {
  const input = event.target as HTMLInputElement
  return input.value === '' ? null : input.valueAsNumber
}
function submit() {
  warning.value = ''
  for (const ex of draft.value.exercises) {
    if (ex.kind === 'CARDIO' && (!ex.duration_seconds || ex.duration_seconds > 86400)) {
      warning.value = '운동 시간은 1초부터 24시간까지 입력하세요.'
      return
    }
    if (ex.heart_rate_bpm === 0) ex.heart_rate_bpm = null
    if (!ex.name.trim()) { warning.value = '운동 종목을 입력하세요.'; return }
    if (ex.sets.reduce((sum, item) => sum + item.set_count, 0) > 100) {
      warning.value = '종목마다 최대 100세트까지 입력할 수 있습니다.'
      return
    }
  }
  draft.value.uuid ||= crypto.randomUUID()
  emit('save', { ...draft.value, date: props.day })
}
</script>

<template>
  <form class="content-panel panel stack" @submit.prevent="submit">
    <div class="line">
      <h2>{{ original ? '운동 수정' : '운동 등록' }}</h2>
      <CommonBaseButton v-if="original" variant="secondary" size="small" @click="emit('cancel')">취소</CommonBaseButton>
    </div>
    <datalist id="recent-exercises"><option v-for="name in names" :key="name" :value="name" /></datalist>
    <fieldset v-for="(ex,index) in draft.exercises" :key="index" :disabled="busy" class="stack">
      <button v-if="catalog.length" type="button" class="pick" aria-haspopup="dialog" @click="picking = ex">
        <ExerciseIcon :icon="exerciseIconKey(catalog, ex)" />
        <span>{{ catalogEntry(catalog, ex)?.category_name || '운동 종목' }} · 그림으로 선택</span>
        <span aria-hidden="true">›</span>
      </button>
      <div class="line">
        <label class="grow">운동 종목<input :value="ex.name" required maxlength="100" list="recent-exercises" placeholder="종목 직접 입력" @input="rename(ex,$event)"></label>
        <label>유형<select v-model="ex.kind" @change="changeKind(ex)">
          <option value="STRENGTH">근력</option><option value="CARDIO">유산소</option>
        </select></label>
      </div>
      <template v-if="ex.kind === 'STRENGTH'">
        <div v-if="suggestions[index]" class="previous">
          <small>{{ suggestions[index]?.date }} · 직전 기록</small>
          <p v-for="(item,line) in suggestions[index]?.sets" :key="line">
            {{ item.weight_kg==null ? '' : item.weight_kg+' kg · ' }}{{ item.reps ? item.reps+'회 · ' : '' }}{{ item.set_count }}세트
          </p>
          <small v-if="suggestions[index]?.memo">다음 운동 · {{ suggestions[index]?.memo }}</small>
          <CommonBaseButton size="small" variant="secondary" :disabled="!canCopy(ex)" @click="copySets(ex,index)">지난 세트 가져오기</CommonBaseButton>
        </div>
        <div v-for="(set,position) in ex.sets" :key="position" class="stack">
          <div class="columns">
            <label>횟수<input v-model.number="set.reps" inputmode="numeric" type="number" min="1" max="100000" placeholder="회"></label>
            <label>세트<input v-model.number="set.set_count" required inputmode="numeric" type="number" min="1" max="100"></label>
            <label>무게 (kg)<input v-model.number="set.weight_kg" :disabled="set.weight_type === 'BODY'" inputmode="decimal" type="number" step="0.01" min="0" max="99999.99" placeholder="선택"></label>
          </div>
          <div class="line">
            <select v-model="set.weight_type" aria-label="중량 기준" class="grow" @change="set.weight_type === 'BODY' && (set.weight_kg = null)">
              <option v-for="(label,key) in weights" :key="key" :value="key">{{ label }}</option>
            </select>
            <CommonBaseButton v-if="ex.sets.length > 1" variant="secondary" @click="ex.sets.splice(position,1)">줄 삭제</CommonBaseButton>
          </div>
        </div>
        <CommonBaseButton variant="secondary" @click="ex.sets.push({ ...ex.sets[ex.sets.length - 1]!, set_count: 1 })">+ 한 줄 더</CommonBaseButton>
      </template>
      <template v-else>
        <div class="columns">
          <label>운동 시간 (분)<input type="number" inputmode="numeric" :value="ex.duration_seconds ? Math.floor(ex.duration_seconds/60) : ''" min="0" max="1440" placeholder="0" @input="timeInput(ex,$event,true)"></label>
          <label>초<input type="number" inputmode="numeric" :value="ex.duration_seconds ? ex.duration_seconds%60 : ''" min="0" max="59" placeholder="0" @input="timeInput(ex,$event,false)"></label>
          <label>거리 (km)<input :value="ex.distance_km" type="number" min="0.001" max="99999.999" step="0.001" inputmode="decimal" placeholder="선택" @input="ex.distance_km=metricInput($event)"></label>
        </div>
        <div class="columns">
          <label>열량 (kcal)<input :value="ex.calories_kcal" type="number" min="0" inputmode="numeric" placeholder="선택" @input="ex.calories_kcal=metricInput($event)"></label>
          <label>기기 속도 (km/h)<input :value="ex.speed_kmh" type="number" min="0.001" max="999.999" step="0.001" inputmode="decimal" placeholder="선택" @input="ex.speed_kmh=metricInput($event)"></label>
          <label>심박수 (bpm)<input :value="ex.heart_rate_bpm" type="number" min="0" max="999" inputmode="numeric" placeholder="선택" @input="ex.heart_rate_bpm=metricInput($event)"></label>
        </div>
        <small v-if="ex.duration_seconds">{{ cardioLabel(ex) }}</small>
        <small>러닝 통계에는 ‘달리기’ 또는 ‘러닝’으로 기록하세요. 심박수 0은 미측정으로 처리합니다.</small>
      </template>
      <details>
        <summary>기구 · 운동 부위</summary>
        <div class="line"><label>기구<input v-model.trim="ex.equipment" maxlength="100"></label><label>주 운동 부위<input v-model.trim="ex.body_part" maxlength="30"></label></div>
      </details>
      <CommonBaseButton v-if="draft.exercises.length > 1" variant="secondary" @click="draft.exercises.splice(index,1)">종목 삭제</CommonBaseButton>
    </fieldset>
    <details><summary>컨디션 · 메모</summary>
      <label>컨디션<input v-model="draft.condition_memo" maxlength="2000"></label>
      <label>운동 메모<textarea v-model="draft.memo" maxlength="4000" /></label>
      <label>다음 운동<input v-model="draft.next_memo" maxlength="2000"></label>
    </details>
    <p v-if="warning" role="alert">{{ warning }}</p>
    <div class="line">
      <CommonBaseButton variant="secondary" :disabled="busy" @click="draft.exercises.push(blankExercise())">+ 종목 추가</CommonBaseButton>
      <CommonBaseButton type="submit" class="grow" :loading="busy">{{ original ? '수정 저장' : '운동 등록' }}</CommonBaseButton>
    </div>
  </form>
  <ExercisePicker v-if="picking" :catalog="catalog" :current="catalogEntry(catalog,picking)?.icon_key"
    @select="choose" @close="picking = undefined" />
</template>

<style scoped>
.previous { padding:12px; background:var(--color-surface-muted); border-left:2px solid var(--color-primary); }
.previous button { margin-top:8px; }
.pick { display:flex; align-items:center; gap:12px; border:1px solid var(--color-border-strong); background:var(--color-surface-muted); padding:6px 12px 6px 6px; border-radius:8px; color:var(--color-primary-strong); font:inherit; font-weight:600; cursor:pointer; }
.pick:hover { border-color:var(--color-primary); }
.pick span:last-child { margin-left:auto; font-size:22px; }
</style>
