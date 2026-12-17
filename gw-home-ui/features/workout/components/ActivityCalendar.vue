<script setup lang="ts">
import { shiftDate, type Stats } from '../types/workout'
import { monday } from '../types/trends'

const props = defineProps<{ series: Stats['series'], start:string, end:string }>()
const emit = defineEmits<{ open:[string] }>()
const month = defineModel<string>({ required:true })
const first = computed(()=>month.value+'-01')
const counts = computed(()=>new Map(props.series.map(row=>[row.date,row.totals.sessions])))
const cells = computed(()=>{
  const start = monday(first.value)
  const count = shiftDate(start,35).startsWith(month.value) ? 42 : 35
  return Array.from({length:count},(_,index)=>shiftDate(start,index))
})
</script>
<template>
  <section class="stack calendar">
    <div class="line">
      <CommonBaseButton variant="secondary" aria-label="이전 달" :disabled="month<=start.slice(0,7)" @click="month=shiftDate(first,-1).slice(0,7)">‹</CommonBaseButton>
      <h3>{{ month }} · 운동 달력</h3>
      <CommonBaseButton variant="secondary" aria-label="다음 달" :disabled="month>=end.slice(0,7)" @click="month=shiftDate(first,32).slice(0,7)">›</CommonBaseButton>
    </div>
    <div class="days">
      <small v-for="name in '월화수목금토일'" :key="name">{{ name }}</small>
      <template v-for="date in cells" :key="date">
        <span v-if="!date.startsWith(month)" />
        <button v-else :disabled="!counts.get(date)" :class="{outside:date<start || date>end,multiple:(counts.get(date)||0)>1}"
          :aria-label="date+' '+(counts.get(date)||0)+'회'" @click="emit('open',date)">
          {{ Number(date.slice(-2)) }}<b v-if="counts.get(date)">{{ counts.get(date) }}회</b>
        </button>
      </template>
    </div>
  </section>
</template>
<style scoped>
.calendar { max-width:560px; width:100%; margin:auto; }
.days { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:5px; text-align:center; }
.days button { background:var(--color-surface-strong); color:var(--color-primary); font:inherit; padding:0; border:0; min-height:48px; cursor:pointer; }
.days button:disabled { color:var(--color-text-muted); background:var(--color-surface-muted); cursor:default; }
.days .outside { opacity:.32; }
.days b { display:block; font-size:.72rem; }
.days .multiple { background:var(--color-primary); color:var(--color-background); }
</style>
