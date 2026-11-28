---
name: api-connect
description: Create frontend wire types, model conversion, and composables for the project API contract.
metadata:
  tags: frontend, api, nuxt, composable, typescript
---

# api-connect

## Use When

- A frontend composable needs to call a backend API endpoint
- TypeScript types for API request/response must be defined
- `ApiResponse<T>` unwrapping pattern needs to be implemented
- Paging response (`PageResponse<T>`) must be handled

## Read First

- `docs/common/api-contract.md`
- `docs/frontend/frontend-rules.md`

## Input

```
DOMAIN: {도메인명}
ENDPOINT: {HTTP메서드} {경로}
PURPOSE: {기능 설명}
RESPONSE: {응답 데이터 구조 설명}
PAGING: true | false
```

## Output

Provide implementation:

- `{project}-ui/types/api/{domain}.ts` — add types
- `{project}-ui/composables/use-{domain}.ts` — add/update composable

## Must Follow

- All API responses assumed to be wrapped in `ApiResponse<T>`
- Unwrap inside composable — return `data` only to the caller
- Check `response.success` before accessing `response.data`
- Paging: receive snake_case wire fields, then convert to the camelCase `PageResponse<T>` used by screens. Type annotations do not rename JSON fields.
- Use `ApiResponse<T | null>` when data can be null; check both success and data before reading fields.
- Reuse the feature's existing API/types and base URL or authorized fetch setup. Confirm request body and query naming independently from response naming.
- Import `ApiResponse`, `PageResponse` from `~/types/api/common`
- Variable/function names: camelCase full name (no abbreviations)

## Never

- ❌ Use `any` type
- ❌ Use `_idx` as identifier — always `uuid`
- ❌ Return raw `ApiResponse` from composable — unwrap before returning
- ❌ Inline `$fetch` in page components — always through composable

## Wire And Model Conversion

Use the [API contract examples](../../../docs/common/api-contract.md#프론트엔드-타입-예시) as the maintained source for wire types, nullable envelopes, and paging conversion.

- Wire fields: `board_post_uuid`, `created_at`, `total_count`, `total_pages`.
- Converted model fields: `boardPostUuid`, `createdAt`, `totalCount`, `totalPages`.
- Map nested items as well as paging fields. Do not cast a wire object to a screen model and return it unchanged.
- The contract's `PageResponseWire` is an example, not an existing export from `~/types/api/common`.
- Confirm the selected endpoint's DTO, nullability, and identifier name; do not assume every domain uses plain `uuid`.
- Refer to [use-board.ts](../../../gw-home-ui/composables/use-board.ts) and [board types](../../../gw-home-ui/types/api/board.ts) for the existing implementation. Extend existing modules instead of duplicating them.

## Empty Response And Error Handling

This example belongs inside a composable. `authorizedFetch` comes from the existing `useAuth()` integration; use the selected endpoint's actual authentication requirements.

```typescript
import type { ApiResponse } from '~/types/api/common'
import type { FetchError } from 'ofetch'

const { authorizedFetch } = useAuth()

// 게시글을 삭제하고 서버의 오류 메시지를 호출자에게 전달한다.
const deleteBoard = async (boardUuid: string): Promise<void> => {
  try {
    const response = await authorizedFetch<ApiResponse<null>>(
      `/api/v1/boards/${boardUuid}`, { method: 'DELETE' }
    )
    if (!response.success) throw new Error(response.message ?? '삭제 실패')
  } catch (error) {
    const fetchError = error as FetchError<ApiResponse<null>>
    throw new Error(
      fetchError.data?.message ?? (error instanceof Error ? error.message : '삭제 실패')
    )
  }
}
```

## Verification

Follow the Frontend and API integration checks in [routing](../../../.ai/index/routing.md#verification-before-completion). Verify one representative response through the conversion, including null/empty data and page totals; record checks not run and why.
