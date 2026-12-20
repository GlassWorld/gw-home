<script setup lang="ts">
const api = useWorkoutApi()
const visible = ref(false)
const busy = ref(false)
const status = ref<Awaited<ReturnType<typeof api.keyStatus>>>()
const secret = ref('')
const error = ref('')
const feedback = ref('')
const confirm = ref<'rotate' | 'revoke'>()

function reset() {
  secret.value = ''
  feedback.value = ''
  error.value = ''
  confirm.value = undefined
}

function close() {
  if (busy.value) return
  reset()
  visible.value = false
}

async function open() {
  reset()
  visible.value = true
  status.value = undefined
  busy.value = true
  try {
    status.value = await api.keyStatus()
  } catch {
    error.value = '발급 상태를 확인하지 못했습니다. 다시 시도해 주세요.'
  } finally {
    busy.value = false
  }
}

async function update() {
  if (!status.value || busy.value) return
  const previous = status.value.uuid
  const revoke = confirm.value === 'revoke'
  reset()
  busy.value = true
  try {
    if (revoke && previous) {
      await api.revokeKey(previous)
      status.value = { uuid: null, issued_at: null }
      feedback.value = '키를 폐기했습니다. 기존 연결은 더 이상 사용할 수 없습니다.'
    } else {
      const result = await api.issueKey(previous ?? undefined)
      status.value = result.status
      secret.value = result.token
    }
  } catch {
    status.value = undefined
    error.value = '처리 결과를 확인하지 못했습니다. 발급 상태를 다시 확인해 주세요.'
  } finally {
    busy.value = false
  }
}

async function copyKey() {
  try {
    await navigator.clipboard.writeText(secret.value)
    feedback.value = '키를 복사했습니다.'
  } catch {
    feedback.value = '아래 키를 직접 선택해 복사해 주세요.'
  }
}
</script>

<template>
  <CommonBaseButton variant="secondary" @click="open">GPT 연동</CommonBaseButton>
  <CommonBaseModal :visible="visible" :dismissible="!busy" title="GPT 연동 설정" width="480px" @close="close">
    <div class="key-settings">
      <p>이 키로 내 운동 규칙을 읽고 운동과 인바디를 조회하며 새 기록을 등록하거나 기존 기록을 부분 수정할 수 있습니다. 삭제는 허용되지 않습니다.</p>
      <p v-if="busy" role="status">처리 중입니다.</p>
      <p v-else-if="error" role="alert">{{ error }}</p>
      <template v-else-if="status">
        <strong>{{ status.uuid ? 'API 키 발급됨' : 'API 키 미발급' }}</strong>
        <small v-if="status.issued_at">발급일 {{ new Date(status.issued_at).toLocaleString('ko-KR') }}</small>
        <p v-if="confirm" role="alert">
          {{ confirm === 'rotate' ? '재발급하면 이전 키가 즉시 만료됩니다. 새 키로 교체할까요?' : '키를 폐기하면 GPT 연결이 중단됩니다. 폐기할까요?' }}
        </p>
        <template v-else>
          <p v-if="secret"><strong>지금만 표시됩니다.</strong> 창을 닫기 전에 복사하세요.</p>
          <p>개인용 연결 서버의 비밀값 <code>WORKOUT_API_KEY</code>에 키를 넣으세요. GPT 대화나 프로젝트 지침에는 붙여 넣지 마세요.</p>
          <p v-if="feedback" role="status">{{ feedback }}</p>
          <textarea v-if="secret" aria-label="발급된 API 키" :value="secret" readonly rows="3" spellcheck="false" />
          <a href="/api/v1/workout-tools/docs/" target="_blank" rel="noopener">운동 API 문서 보기 ↗</a>
        </template>
      </template>
    </div>
    <template #actions>
      <CommonBaseButton v-if="!busy && error" @click="open">상태 다시 확인</CommonBaseButton>
      <template v-else-if="!busy && status">
        <template v-if="confirm">
          <CommonBaseButton variant="secondary" @click="confirm = undefined">취소</CommonBaseButton>
          <CommonBaseButton @click="update">{{ confirm === 'rotate' ? '재발급 확인' : '폐기 확인' }}</CommonBaseButton>
        </template>
        <CommonBaseButton v-else-if="secret" @click="copyKey">키 복사</CommonBaseButton>
        <template v-else-if="status.uuid">
          <CommonBaseButton variant="secondary" @click="confirm = 'revoke'">키 폐기</CommonBaseButton>
          <CommonBaseButton @click="confirm = 'rotate'">키 재발급</CommonBaseButton>
        </template>
        <CommonBaseButton v-else @click="update">API 키 발급</CommonBaseButton>
      </template>
    </template>
  </CommonBaseModal>
</template>

<style scoped>
.key-settings { display:grid; gap:12px; line-height:1.6; overflow-wrap:anywhere; }
.key-settings p { margin:0; }
.key-settings small { color:var(--color-text-muted); }
.key-settings [role=alert] { color:var(--color-danger); }
.key-settings textarea { width:100%; box-sizing:border-box; padding:10px; font-size:16px; color:inherit; background:var(--color-background); border:1px solid var(--color-border); }
.key-settings a { color:inherit; text-decoration:underline; }
</style>
