<script setup lang="ts">
import { duration, type Stats } from '../types/workout'
import { periods, type Point } from '../types/trends'
import TrendLine from './TrendLine.vue'

const props = defineProps<{ stats:Stats, start:string, end:string, metric:'running'|'part' }>()
const emit = defineEmits<{ open:[string] }>()
const partName = ref('')
const part = computed(()=>props.stats.parts.find(item=>item.name===partName.value) ?? props.stats.parts[0])
const run = computed(()=>props.stats.running)
const monthly = ref(false)
const measures = {
  distance_km:['거리','km'], seconds:['시간','분'], calories_kcal:['열량','kcal'],
  average_speed_kmh:['평균 속도','km/h'], pace_seconds:['페이스','초/km'], heart_rates:['심박수','bpm']
} as const
const measure = ref<keyof typeof measures>('seconds')
const points = computed<Point[]>(()=>props.stats.series.flatMap(({date,running})=>{
  if (!running.count) return []
  const key = measure.value
  const rates = running.heart_rates
  const value = key==='heart_rates' ? (rates.length ? Math.round(rates.reduce((a,b)=>a+b,0)/rates.length) : null) : running[key]
  if (value==null) return []
  const label = key==='seconds' ? duration(value) : key==='pace_seconds' ? duration(value)+'/km' : value+' '+measures[key][1]
  return [{date,label,value:key==='seconds' ? Number((value/60).toFixed(2)) : value,
    note:key==='heart_rates' ? '기기 표시값의 일평균 · '+rates.length+'건' : undefined}]
}))
const buckets = computed(()=>periods(props.start,props.end,monthly.value).map(({date,end})=>{
  const rows = props.stats.series.filter(row=>row.date>=date && row.date<=end)
  const sets = rows.reduce((sum,row)=>sum+(row.parts.find(item=>item.name===part.value?.name)?.sets ?? 0),0)
  const runs = rows.map(row=>row.running)
  const count = runs.reduce((sum,item)=>sum+item.count,0)
  const seconds = runs.reduce((sum,item)=>sum+item.seconds,0)
  const km = runs.reduce((sum,item)=>sum+(item.distance_km ?? 0),0)
  const kcal = runs.reduce((sum,item)=>sum+(item.calories_kcal ?? 0),0)
  const calories = runs.some(item=>item.calories) ? kcal+' kcal' : '열량 미상'
  return {date,end,sets,count,seconds,distance:km ? Number(km.toFixed(3))+' km' : '거리 미상',calories}
}))
const peak = computed(()=>Math.max(1,...buckets.value.map(item=>props.metric==='part' ? item.sets : item.seconds)))
</script>

<template>
  <CommonBaseState v-if="metric==='part' ? !part : !run.count" state="empty"
    :message="metric==='part' ? '근력 기록이 없습니다.' : '러닝 기록이 없습니다.'" />
  <template v-else>
    <template v-if="metric==='part' && part">
      <h3>주 운동 부위별 세트 비중</h3>
      <button v-for="item in stats.parts" :key="item.name" class="part" :aria-pressed="item===part" @click="partName=item.name">
        <span class="line wrap"><span>{{ item.name }}</span><strong>{{ item.sets }}세트 · {{ item.days }}일 · {{ Math.round(1000*item.sets/stats.totals.sets)/10 }}%</strong></span>
        <span class="track"><i :style="{width:100*item.sets/stats.totals.sets+'%'}" /></span>
      </button>
      <div class="detail">
        <h3>{{ part.name }} · 종목별 세트</h3>
        <p v-for="(count,name) in part.exercises" :key="name" class="line"><span>{{ name }}</span><b>{{ count }}세트</b></p>
        <small v-if="part.name==='미분류'">일일 기록 수정에서 주 운동 부위를 지정하세요.</small>
      </div>
    </template>
    <template v-else>
      <h3>러닝 {{ run.count }}회 · {{ duration(run.seconds) }}</h3>
      <div class="columns pair">
        <div><small>누적 거리</small><strong>{{ run.distance_km==null ? '—' : run.distance_km+' km' }}</strong></div>
        <div><small>소모 열량</small><strong>{{ run.calories_kcal==null ? '—' : run.calories_kcal+' kcal' }}</strong></div>
        <div><small>평균 페이스</small><strong>{{ run.pace_seconds==null ? '—' : duration(run.pace_seconds)+'/km' }}</strong></div>
        <div><small>평균 속도</small><strong>{{ run.average_speed_kmh==null ? '—' : run.average_speed_kmh+' km/h' }}</strong></div>
      </div>
      <small>거리·페이스·속도는 거리 입력 {{ run.distances }}건 기준 · 열량 입력 {{ run.calories }}건</small>
      <label>일별 추이<select v-model="measure"><option v-for="(item,key) in measures" :key="key" :value="key">{{ item[0] }}</option></select></label>
      <TrendLine v-if="points.length" :points="points" :title="measures[measure][0]" :unit="measures[measure][1]" @open="emit('open',$event.date)" />
      <small v-else>이 기간에는 해당 수치가 없습니다.</small>
    </template>
    <div class="line detail">
      <h3>{{ metric==='part' ? part?.name+' 세트' : '러닝 시간' }}</h3>
      <select v-model="monthly" aria-label="집계 단위"><option :value="false">주간</option><option :value="true">월간</option></select>
    </div>
    <div class="periods stack" tabindex="0">
      <div v-for="item in buckets" :key="item.date">
        <div class="line wrap">
          <small>{{ item.date }} ~ {{ item.end.slice(5) }}</small>
          <b>{{ metric==='part' ? item.sets+'세트' : item.count+'회 · '+duration(item.seconds) }}</b>
        </div>
        <span class="track"><i :style="{width:100*(metric==='part' ? item.sets : item.seconds)/peak+'%'}" /></span>
        <small v-if="metric==='running' && item.count">{{ item.distance }} · {{ item.calories }}</small>
      </div>
    </div>
  </template>
</template>

<style scoped>
.part { background:none; border:0; padding:6px; color:inherit; font:inherit; cursor:pointer; }
.part[aria-pressed=true] { outline:2px solid var(--color-primary); border-radius:6px; }
.track,.track i { display:block; height:9px; border-radius:5px; }
.track { margin:6px 0; background:var(--color-surface-strong); }
.track i { background:var(--color-primary); }
.periods { max-height:25rem; overflow:auto; }
</style>
