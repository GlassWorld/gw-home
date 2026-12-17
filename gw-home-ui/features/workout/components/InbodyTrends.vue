<script setup lang="ts">
import { indicators, indicatorKeys, type Indicator, type Measurement } from '../types/workout'
import { conditions, measurementLabel, difference, type Point } from '../types/trends'
import TrendLine from './TrendLine.vue'

const props = defineProps<{ rows: Measurement[], start: string, end: string }>()
const emit = defineEmits<{ open:[Point], register:[], expand:[] }>()
const selected = defineModel<Indicator>('indicator',{required:true})
const condition = defineModel<Measurement['condition'] | ''>('condition',{required:true})
const main: Indicator[] = ['weight_kg','skeletal_muscle_kg','body_fat_percent']
const charts = computed(()=>{
  const rows = props.rows.filter(row=>row.date >= props.start && row.date <= props.end && (!condition.value || row.condition === condition.value)).reverse()
  return indicatorKeys.map(key=>{
    const [title,unit] = indicators[key]
    const points = rows.flatMap(row=>{
      const value = row[key]
      return value == null ? [] : [{date:row.date,uuid:row.uuid,value,label:value+' '+unit,note:measurementLabel(row)}]
    })
    const latest = points.at(-1)
    const previous = points.at(-2)
    const change = previous && latest ? difference(key,latest.value,previous.value) : ''
    return {key,title,unit,points,latest,previous,change}
  })
})
const cards = computed(()=>charts.value.filter(item=>main.includes(item.key)))
const visible = computed(()=>main.includes(selected.value) ? cards.value : charts.value.filter(item=>item.key===selected.value))
</script>

<template>
  <article class="content-panel panel stack" aria-label="인바디 변화">
    <div class="line wrap"><h2>인바디 변화</h2>
      <CommonBaseButton variant="secondary" size="small" @click="emit('register')">측정 입력</CommonBaseButton>
    </div>
    <div class="line wrap">
      <slot />
      <select v-model="condition" aria-label="측정 조건 필터">
        <option value="">전체 조건</option><option v-for="(name,key) in conditions" :key="key" :value="key">{{ name }}</option>
      </select>
      <select v-model="selected" aria-label="인바디 지표">
        <option v-for="key in indicatorKeys" :key="key" :value="key">{{ indicators[key][0] }}</option>
      </select>
    </div>
    <div class="columns">
      <button v-for="card in cards" :key="card.key" class="summary" :aria-pressed="selected===card.key" @click="selected=card.key">
        {{ card.title }}<strong>{{ card.latest?.label || '—' }}</strong>
        <small>{{ card.latest?.date || '기록 없음' }}</small>
        <template v-if="card.previous"><b>{{ card.change }}</b><small>{{ card.previous.date }} 대비</small></template>
      </button>
    </div>
    <div v-for="chart in visible" :key="chart.key" :class="{secondary:chart.key!==selected}">
      <TrendLine v-if="chart.latest" :title="chart.title" :unit="chart.unit" :points="chart.points" :start="start" :end="end" @open="emit('open',$event)" />
      <div v-else class="line wrap">
        <small>{{ chart.title }} 기록이 없습니다.</small>
        <CommonBaseButton v-if="chart.key===selected" variant="secondary" size="small" @click="emit('expand')">최근 1년 보기</CommonBaseButton>
      </div>
    </div>
  </article>
</template>

<style scoped>
.summary { display:flex; flex-direction:column; align-items:flex-start; background:var(--color-surface-muted); border:1px solid var(--color-border); padding:10px; font:inherit; color:inherit; text-align:left; cursor:pointer; }
.summary[aria-pressed=true] { border-color:var(--color-primary); color:var(--color-primary); }
.summary b { display:block; margin-top:6px; font-size:.9rem; }
@media(max-width:767px) {
  .secondary { display:none; }
  .summary { padding:6px; font-size:.8rem; }
  .summary strong { font-size:.88rem; }
  .summary small { font-size:.7rem; }
}
</style>
