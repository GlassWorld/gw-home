<script setup lang="ts">
import { indicators, indicatorKeys, type Measurement } from '../types/workout'

const props = defineProps<{ day: string, original?: Measurement, busy: boolean }>()
const emit = defineEmits<{ save: [Measurement], cancel: [] }>()
const draft = ref<Measurement>(props.original ? { ...props.original } : { uuid: '', date: props.day, condition: 'UNKNOWN' })
const warning = ref('')
function submit() {
  if (!indicatorKeys.some(key => typeof draft.value[key] === 'number')) {
    warning.value = '측정값을 하나 이상 입력하세요.'
    return
  }
  draft.value.uuid ||= crypto.randomUUID()
  emit('save', { ...draft.value, date: props.day })
}
</script>

<template>
  <form class="content-panel panel stack" @submit.prevent="submit">
    <div class="line">
      <h2>인바디 {{ original ? '수정' : '등록' }}</h2>
      <CommonBaseButton v-if="original" variant="secondary" @click="emit('cancel')">취소</CommonBaseButton>
    </div>
    <fieldset class="stack" :disabled="busy">
      <div class="columns pair">
        <label v-for="key in indicatorKeys.slice(0,4)" :key="key">{{ indicators[key].join(' · ') }}
          <input v-model.number="draft[key]" type="number" inputmode="decimal" step="0.01" :min="key === 'weight_kg' ? 0.01 : 0" :max="key === 'body_fat_percent' ? 100 : 9999.99">
        </label>
      </div>
      <details :open="!!original"><summary>추가 지표 · 측정 조건</summary>
        <div class="columns pair">
          <label v-for="key in indicatorKeys.slice(4)" :key="key">{{ indicators[key].join(' · ') }}
            <input v-model.number="draft[key]" type="number" inputmode="decimal" :step="key === 'waist_hip_ratio' ? 0.001 : key === 'bmi' ? 0.01 : 1" min="0">
          </label>
          <label>측정 조건<select v-model="draft.condition"><option value="UNKNOWN">미상</option><option value="BEFORE">운동 전</option><option value="AFTER">운동 후</option></select></label>
        </div>
        <label>기기명<input v-model="draft.device_name" maxlength="100"></label>
        <label>메모<textarea v-model="draft.memo" maxlength="2000" /></label>
      </details>
    </fieldset>
    <p v-if="warning" role="alert">{{ warning }}</p>
    <CommonBaseButton type="submit" :loading="busy">{{ original ? '수정 저장' : '인바디 등록' }}</CommonBaseButton>
  </form>
</template>
