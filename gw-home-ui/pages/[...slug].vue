<script setup lang="ts">
// 등록되지 않은 주소는 직접 접속과 앱 내부 이동에서 같은 화면을 표시한다.
if (import.meta.server) {
  setResponseStatus(404)
}
useHead({ title: '페이지를 찾을 수 없습니다 · Glass World' })
</script>

<template>
  <main class="page-container page-stack">
    <CommonBasePageHeader title="페이지를 찾을 수 없습니다" eyebrow="404" description="입력한 주소를 확인하거나 메뉴에서 원하는 페이지를 선택하세요.">
      <template #actions>
        <CommonBaseButton to="/dashboard">홈으로 이동</CommonBaseButton>
      </template>
    </CommonBasePageHeader>
  </main>
</template>
