<script setup lang="ts">
import DashboardNoticeSection from "./DashboardNoticeSection.vue"
import DashboardBoardSection from "./DashboardBoardSection.vue"
import NoticeDetailModal from '~/features/notice/components/NoticeDetailModal.vue'
import type { BoardSummary } from '~/types/api/board'
import type { NoticeDetail, NoticeSummary } from '~/types/api/notice'
const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()
const { fetchBoardList } = useBoard()
const { fetchDashboardNotices, fetchNotice } = useNoticeApi()
const recentBoards = ref<BoardSummary[]>([])
const recentNotices = ref<NoticeSummary[]>([])
const selectedNotice = ref<NoticeDetail | null>(null)

const boardErrorMessage = ref('')
const noticeErrorMessage = ref('')
const detailErrorMessage = ref('')
const isDetailLoading = ref(false)

const selectedNoticeUuid = computed(() =>
  typeof route.query.noticeUuid === 'string' ? route.query.noticeUuid : ''
)

const [boardResult, noticeResult] = await Promise.allSettled([
  fetchBoardList({
    page: 1,
    size: 4,
    sortBy: 'createdAt',
    sortDirection: 'DESC'
  }),
  fetchDashboardNotices(4)
])


if (boardResult.status === 'fulfilled') {
  recentBoards.value = boardResult.value.content
} else {
  boardErrorMessage.value = '게시글 정보를 불러오지 못했습니다.'
}

if (noticeResult.status === 'fulfilled') {
  recentNotices.value = noticeResult.value
} else {
  noticeErrorMessage.value = '공지사항 정보를 불러오지 못했습니다.'
}

async function loadSelectedNotice(noticeUuid: string) {
  isDetailLoading.value = true
  detailErrorMessage.value = ''
  selectedNotice.value = null

  try {
    selectedNotice.value = await fetchNotice(noticeUuid)
  } catch (error) {
    const fetchError = error as { data?: { message?: string } }
    detailErrorMessage.value = fetchError.data?.message ?? '공지사항 상세를 불러오지 못했습니다.'
  } finally {
    isDetailLoading.value = false
  }
}

async function openNoticeDetail(noticeUuid: string) {
  await router.push({
    query: {
      ...route.query,
      noticeUuid
    }
  })
}

async function closeNoticeDetail() {
  await router.push({
    query: {
      ...route.query,
      noticeUuid: undefined
    }
  })
}

watch(
  selectedNoticeUuid,
  async noticeUuid => {
    if (!noticeUuid) {
      selectedNotice.value = null
      detailErrorMessage.value = ''
      isDetailLoading.value = false
      return
    }

    await loadSelectedNotice(noticeUuid)
  },
  { immediate: true }
)
</script>

<template>
  <main class="page-container page-stack">
    <div class="content-panel page-panel-padding-lg welcome">
      <h1>{{ authStore.currentUser?.nickname || authStore.currentUser?.loginId }} 님의 대시보드</h1>
      <CommonBaseButton to="/workouts">운동 등록</CommonBaseButton>
    </div>
    <DashboardNoticeSection :notices="recentNotices" :error-message="noticeErrorMessage" @open="openNoticeDetail" />
    <p v-if="boardErrorMessage" role="alert">{{ boardErrorMessage }}</p>
    <DashboardBoardSection v-else :boards="recentBoards" />
    <NoticeDetailModal
      :visible="Boolean(selectedNoticeUuid)"
      :notice="selectedNotice"
      :is-loading="isDetailLoading"
      :error-message="detailErrorMessage"
      @close="closeNoticeDetail"
    />
  </main>
</template>

<style scoped>
.welcome { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding:16px; }
h1 { font-size:1.25rem; }
</style>
