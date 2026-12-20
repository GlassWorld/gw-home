<script setup lang="ts">
import type { WorkoutRulesDocument } from '~/features/workout/types/workout'

const api = useWorkoutApi()
const visible = ref(false)
const busy = ref(false)
const saved = ref<WorkoutRulesDocument>()
const draft = ref('')
const dirty = computed(() => draft.value !== (saved.value?.content ?? ''))
const error = ref('')
const feedback = ref('')

function canDiscard() {
  return !busy.value && (!dirty.value || window.confirm('저장하지 않은 변경 사항을 버릴까요?'))
}

function close() {
  if (!canDiscard()) return
  visible.value = false
  draft.value = ''
  saved.value = undefined
}

async function load() {
  if (!canDiscard()) return
  visible.value = true
  busy.value = true
  feedback.value = error.value = ''
  try {
    saved.value = await api.rules()
    draft.value = saved.value.content ?? ''
  } catch {
    error.value = '운동 규칙을 불러오지 못했습니다. 다시 시도해 주세요.'
  } finally {
    busy.value = false
  }
}

async function importFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !canDiscard()) return
  busy.value = true
  feedback.value = error.value = ''
  try {
    if (file.size > 80000) throw new Error()
    const text = (await file.text()).replace(/\r\n?/g, '\n')
    if (!text.trim() || text.length > 20000 || text.includes('\0')) throw new Error()
    draft.value = text
    feedback.value = '내용을 확인한 뒤 저장하세요.'
  } catch {
    error.value = '20,000자 이내의 UTF-8 Markdown 또는 텍스트 파일을 선택하세요.'
  } finally {
    busy.value = false
  }
}

async function save() {
  if (!saved.value || busy.value || !dirty.value || !draft.value.trim()) return
  busy.value = true
  feedback.value = error.value = ''
  try {
    saved.value = await api.saveRules(draft.value, saved.value.updated_at)
    feedback.value = '저장했습니다. 다음 규칙 조회부터 적용됩니다.'
  } catch {
    error.value = '저장하지 못했습니다. 편집 내용을 복사해 두고 최신 규칙을 다시 불러오세요.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <CommonBaseButton variant="secondary" @click="load">운동 규칙</CommonBaseButton>
  <CommonBaseModal :visible="visible" :dismissible="!busy" title="운동 규칙" @close="close">
    <div class="rules" :aria-busy="busy">
      <p>목표, 일정, 제외할 종목 등을 자유롭게 추가하거나 지우세요. 연결된 GPT가 운동 계획을 만들 때 읽습니다.</p>
      <template v-if="saved">
        <small>{{ saved.updated_at ? '마지막 저장 ' + new Date(saved.updated_at).toLocaleString('ko-KR') : '아직 저장된 규칙이 없습니다.' }}</small>
        <label>파일 가져오기 <input type="file" accept=".md,.txt" :disabled="busy" @change="importFile" /></label>
        <textarea v-model="draft" :disabled="busy" aria-label="운동 규칙 내용" maxlength="20000"
          placeholder="예시&#10;# 운동 일정&#10;- 가능한 요일과 회복 상태를 확인한다." @input="feedback = ''" />
        <small>Markdown · {{ draft.length.toLocaleString('ko-KR') }} / 20,000자</small>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-else-if="busy || feedback" role="status">{{ busy ? '처리 중입니다.' : feedback }}</p>
    </div>
    <template #actions>
      <CommonBaseButton variant="secondary" :disabled="busy" @click="load">다시 불러오기</CommonBaseButton>
      <CommonBaseButton :disabled="busy || !saved || !dirty || !draft.trim()" @click="save">저장</CommonBaseButton>
    </template>
  </CommonBaseModal>
</template>

<style scoped>
.rules { display:grid; grid-template-columns:minmax(0,1fr); gap:12px; line-height:1.6; }
.rules p { margin:0; }
.rules small { color:var(--color-text-muted); }
.rules input { max-width:100%; }
.rules textarea { box-sizing:border-box; width:100%; height:36dvh; min-height:140px; resize:vertical; padding:12px; font:inherit; font-size:16px; color:inherit; background:var(--color-background); border:1px solid var(--color-border-strong); border-radius:6px; }
.rules [role=alert] { color:var(--color-danger); }
</style>
