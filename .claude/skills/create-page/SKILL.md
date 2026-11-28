---
name: create-page
description: Create a Nuxt3 page component with TypeScript, auth middleware, composable integration, and ApiResponse pattern.
metadata:
  tags: frontend, nuxt, page, typescript
---

# create-page

## Use When

- A new Nuxt3 page needs to be created
- A route with auth/guest middleware must be set up
- Page needs to fetch data via composable and render it

## Read First

- `docs/frontend/frontend-rules.md`
- `docs/frontend/pages.md`
- `docs/common/api-contract.md`

## Input

```
DOMAIN: {도메인명}
PAGE: {페이지명 및 경로}
PURPOSE: {페이지 기능 설명}
AUTH: required | guest | public
```

## Output

Provide implementation:

- `{project}-ui/pages/{domain}/{page}.vue`
- `{project}-ui/composables/use-{domain}.ts` (create if not exists, extend if exists)
- `{project}-ui/types/api/{domain}.ts` (create if not exists)

## Must Follow

- File name: kebab-case
- `<script setup lang="ts">`
- Variable/function names: camelCase full name (no abbreviations)
- AUTH=required → `definePageMeta({ middleware: 'auth' })`
- AUTH=guest → `definePageMeta({ middleware: 'guest' })`
- API calls go through composable — follow `api-connect` pattern
- Start paging at 1 and consume the composable's converted model. See [API contract](../../../docs/common/api-contract.md).
- Reuse existing feature-local types and APIs when present; the output paths are defaults, not a reason to create duplicates.

## Never

- ❌ Use `any` type
- ❌ Call `$fetch` directly in page — use composable
- ❌ Use `_idx` as identifier — `uuid` only
- ❌ Use abbreviated variable names (`btn`, `usr`, `idx`)

## Example

```vue
<!-- 게시글 목록 조회의 최소 예제 -->
<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

const { fetchBoardList } = useBoard()
const currentPage = ref(1)

const { data: boardPage, pending: isLoading, error } = await useAsyncData(
  'boardList',
  () => fetchBoardList({ page: currentPage.value, size: 20 }),
  { watch: [currentPage] }
)

const boards = computed(() => boardPage.value?.content ?? [])
</script>

<template>
  <div class="board-list-page">
    <h1>게시글 목록</h1>
    <div v-if="isLoading">로딩 중...</div>
    <div v-else-if="error">게시글을 불러오지 못했습니다.</div>
    <div v-else-if="boards.length === 0">게시글이 없습니다.</div>
    <ul v-else>
      <li v-for="board in boards" :key="board.boardPostUuid">{{ board.title }}</li>
    </ul>
  </div>
</template>
```

For a complete screen, use existing common state and pagination components according to `docs/frontend/frontend-rules.md`; this example only illustrates the data flow.

## Implementation Order

1. Confirm/add types in `types/api/{domain}.ts`
2. Confirm/add composable in `composables/use-{domain}.ts`
3. Implement page component
