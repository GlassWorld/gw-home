<script setup lang="ts">
import type { Point } from '../types/trends'

const props = defineProps<{ points: Point[], title: string, unit: string, start?: string, end?: string }>()
const emit = defineEmits<{ open: [Point] }>()
const index = ref(0)
watch(()=>props.points, points=>{ index.value = points.length - 1 },{ immediate:true })
const current = computed(()=>props.points[index.value])
const scale = computed(()=>{
  const values = props.points.map(point=>point.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const start = props.start || props.points[0]?.date || ''
  const end = props.end || props.points.at(-1)?.date || ''
  const duration = Date.parse(end) - Date.parse(start)
  const path = props.points.map(point=>({
    x: duration ? (Date.parse(point.date) - Date.parse(start)) / duration * 100 : 50,
    y: high === low ? 50 : 100 - (point.value - low) / (high - low) * 100
  }))
  return {low,high,start,end,path,line:path.map(({x,y})=>x+','+y).join(' ')}
})
function choose(event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const target = (event.clientX - rect.left) / rect.width * 100
  index.value = scale.value.path.reduce((best,point,i,all)=>
    Math.abs(target-point.x) <= Math.abs(target-all[best]!.x) ? i : best,0)
}
</script>

<template>
  <section v-if="current" class="trend" :aria-label="title">
    <div class="line"><h3>{{ title }}</h3><strong>{{ current.label }}</strong></div>
    <div class="graph">
      <small class="scale" :class="{flat:scale.low===scale.high}"><span>{{ scale.high }} {{ unit }}</span><span v-if="scale.low !== scale.high">{{ scale.low }}</span></small>
      <div class="plot" role="slider" tabindex="0" :aria-label="title + ' 기록 선택'" :aria-valuenow="index + 1"
        :aria-valuetext="current.date + ' ' + current.label" :aria-valuemin="1" :aria-valuemax="points.length"
        @keydown.left.prevent="index = Math.max(0,index-1)" @keydown.right.prevent="index = Math.min(points.length-1,index+1)"
        @keydown.home.prevent="index=0" @keydown.end.prevent="index=points.length-1"
        @keydown.enter.prevent="emit('open',current)" @click="choose">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline :points="scale.line" vector-effect="non-scaling-stroke" />
        </svg>
        <i v-for="(point,i) in scale.path" :key="i" :class="{active:i===index}" :style="{left:point.x+'%',top:point.y+'%'}" />
      </div>
    </div>
    <small class="line axis"><span>{{ scale.start }}</span><span v-if="scale.start !== scale.end">{{ scale.end }}</span></small>
    <div class="line">
      <CommonBaseButton size="small" variant="secondary" :aria-label="title+' 이전 기록'" :disabled="!index" @click="index--">‹</CommonBaseButton>
      <button type="button" class="day-link" @click="emit('open',current)">{{ current.date }} 상세 ›</button>
      <CommonBaseButton size="small" variant="secondary" :aria-label="title+' 다음 기록'" :disabled="index===points.length-1" @click="index++">›</CommonBaseButton>
    </div>
    <small v-if="current.note">{{ current.note }}</small>
    <details><summary>표로 보기</summary>
      <table><thead><tr><th>날짜</th><th>{{ title }}</th></tr></thead>
        <tbody><tr v-for="point in points" :key="point.uuid || point.date">
          <td><button type="button" class="day-link" @click="emit('open',point)">{{ point.date }}</button><small>{{ point.note }}</small></td>
          <td>{{ point.label }}</td>
        </tr></tbody>
      </table>
    </details>
  </section>
</template>

<style scoped>
.graph { display:flex; gap:12px; margin:18px 8px 10px 0; }
.scale { display:flex; flex-direction:column; justify-content:space-between; width:74px; font-variant-numeric:tabular-nums; }
.scale.flat { justify-content:center; }
.plot { position:relative; flex:1; height:124px; cursor:crosshair; background:repeating-linear-gradient(to bottom,var(--color-border) 0 1px,transparent 1px 25%); border-bottom:1px solid var(--color-border); }
svg { width:100%; height:100%; fill:none; stroke:var(--color-primary); stroke-width:2; }
i { position:absolute; width:6px; height:6px; background:var(--color-primary); border-radius:50%; transform:translate(-50%,-50%); }
.active { width:12px; height:12px; border:2px solid var(--color-text); z-index:1; }
.axis { margin-left:86px; font-size:.75rem; }
</style>
