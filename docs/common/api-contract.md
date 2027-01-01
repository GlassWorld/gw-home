# API 계약

## 이 문서의 목적

이 문서는 프론트엔드와 백엔드가 어떤 응답 구조로 데이터를 주고받는지 설명한다.

## 기본 응답 구조

백엔드는 모든 API 응답을 `ApiResponse<T>` 형태로 감싼다.
응답 JSON 필드명은 전역적으로 `snake_case` 직렬화를 사용한다.

```java
record ApiResponse<T>(
    boolean success,
    T data,
    String message
)
```

| 필드 | 타입 | 설명 |
|------|------|------|
| `success` | `boolean` | 요청 성공 여부 |
| `data` | `T \| null` | 실제 데이터 |
| `message` | `string \| null` | 오류 메시지 또는 부가 메시지 |

## 성공 응답 예시

```json
{ "success": true, "data": { "uuid": "abc", "title": "제목" }, "message": null }
```

```json
{ "success": true, "data": null, "message": null }
```

## 실패 응답 예시

```json
{ "success": false, "data": null, "message": "리소스를 찾을 수 없습니다" }
```

## 페이징 응답 구조

목록 조회는 `ApiResponse<PageResponse<T>>` 구조를 사용한다.

- 게시판·공지·관리자 회원/게시글·계정 목록은 `page` 기본값 1, `size` 기본값 20을 사용한다. 누락 또는 1 미만의 값에는 기본값을 적용하고, `size`가 100을 넘으면 100으로 보정한다. 응답 `size`와 조회 offset은 보정된 크기를 기준으로 한다.
- 대시보드 공지 `limit`은 기본 5, 최대 100이다. 1 미만은 5로, 100 초과는 100으로 보정한다.
- 위 목록의 정렬값이 같으면 내부 PK 내림차순으로 순서를 고정한다. PK는 응답에 노출하지 않는다. 조회 도중 데이터가 추가·삭제되는 경우의 OFFSET 페이지 이동까지 고정하는 계약은 아니다.

```java
record PageResponse<T>(
    List<T> content,
    int page,
    int size,
    long totalCount,
    int totalPages
)
```

예시:

```json
{
  "success": true,
  "data": {
    "content": [{ "uuid": "abc", "title": "제목" }],
    "page": 1,
    "size": 20,
    "total_count": 150,
    "total_pages": 8
  },
  "message": null
}
```

## 오류 응답 원칙

게시글 생성·수정의 `attachment_file_uuids`는 요청 순서대로 첨부를 구성한다. null·빈 항목은 제외하고 UUID 대소문자를 정규화해 중복을 제거한다. 수정 요청에 유효한 첨부가 없으면 기존 첨부 연결을 해제한다.

- 잘못된 UUID 형식은 `400`, 누락/삭제 파일은 `404`, 본인 소유가 아닌 파일은 `403`을 반환한다.
- 파일 검증이 끝난 뒤 연결을 일괄 교체하며, 저장 실패 시 게시글 변경과 첨부 교체를 같은 트랜잭션에서 롤백한다.

| HTTP 상태 | ErrorCode | 설명 |
|------|------|------|
| `400` | `BAD_REQUEST` | 잘못된 요청 |
| `401` | `UNAUTHORIZED` | 인증 필요 |
| `403` | `FORBIDDEN` | 권한 없음 |
| `404` | `NOT_FOUND` | 리소스 없음 |
| `409` | `DUPLICATE` | 중복 데이터 |
| `500` | `INTERNAL_ERROR` | 서버 오류 |

오류 응답도 body 형식은 `ApiResponse<Void>`를 따른다.

## 프론트엔드 타입 예시

`~/types/api/common`의 `PageResponse<T>`는 화면용 camelCase 모델이다. 서버 응답을 직접 받는 타입은 snake_case로 별도 선언하고 composable에서 변환한다. 아래 `PageResponseWire`와 변환 함수는 설명용 예제이며 현재 공통 모듈의 export가 아니다.

```typescript
export interface ApiResponse<T> {
  success: boolean
  data: T
  message: string | null
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalCount: number
  totalPages: number
}

interface PageResponseWire<T> {
  content: T[]
  page: number
  size: number
  total_count: number
  total_pages: number
}

// 서버 페이징 응답과 각 항목을 화면용 모델로 변환한다.
function toPageResponse<TWire, TModel>(
  source: PageResponseWire<TWire>,
  convertItem: (item: TWire) => TModel
): PageResponse<TModel> {
  return {
    content: source.content.map(convertItem),
    page: source.page,
    size: source.size,
    totalCount: source.total_count,
    totalPages: source.total_pages
  }
}
```

## 프론트엔드 호출 원칙

- 모든 API 호출은 `ApiResponse<T>` 기준으로 처리한다
- `response.data`를 사용하기 전에 `response.success`를 먼저 확인한다
- 목록 wire 응답은 `ApiResponse<PageResponseWire<TWire> | null>`로 받고 화면용 `PageResponse<TModel>`로 변환한다. 모든 목록이 페이징되는 것은 아니므로 해당 엔드포인트 계약을 확인한다
- 오류 메시지는 `response.message` 또는 `FetchError.data.message`에서 꺼낸다
- 응답 식별자는 `_idx`가 아니라 `uuid`만 사용한다
- composable 내부에서 `ApiResponse`를 벗기고 페이지에는 실제 `data`만 전달하는 방식을 권장한다
- 백엔드 응답 JSON은 `snake_case` 이므로 프론트 타입 정의와 매핑 시 이를 기준으로 처리한다. TypeScript 타입 지정만으로 런타임 필드명이 바뀌지 않는다
- 현재 공통 `ApiResponse<T>`의 `data`는 `T`다. null 가능 응답은 `ApiResponse<T | null>`, 데이터 없는 성공 응답은 `ApiResponse<null>`로 표현하고 실제 데이터를 쓰기 전 null을 확인한다

## 예시 코드

게시글 목록의 일부 필드만 사용하는 예제다. 위 `PageResponseWire`·`toPageResponse`를 함께 사용한다. 실제 전체 필드와 API 기본 URL·인증 처리는 [use-board.ts](../../gw-home-ui/composables/use-board.ts)를 참고한다.

```typescript
import type { ApiResponse, PageResponse } from '~/types/api/common'

interface BoardSummaryWire {
  board_post_uuid: string
  title: string
  created_at: string
}

interface BoardSummaryModel {
  boardPostUuid: string
  title: string
  createdAt: string
}

// 게시글 목록의 서버 응답을 화면용 목록으로 변환한다.
async function fetchBoardList(page = 1): Promise<PageResponse<BoardSummaryModel>> {
  const response = await $fetch<ApiResponse<PageResponseWire<BoardSummaryWire> | null>>(
    '/api/v1/boards', { query: { page, size: 20 } }
  )
  if (!response.success || response.data === null) {
    throw new Error(response.message ?? '게시글 목록 조회에 실패했습니다.')
  }
  return toPageResponse(response.data, board => ({
    boardPostUuid: board.board_post_uuid,
    title: board.title,
    createdAt: board.created_at
  }))
}
```

## 운동 관리 API

- 로그인 전용 `GET /api/v1/workouts/catalog`는 표시 순서대로 활성 종목 목록을 반환한다. 항목은 `uuid, category, category_name, name, icon_key, kind, weight_type`이며 유산소의 weight_type은 null이다. 분류나 종목이 삭제된 경우 목록에서 제외한다. 등록 API는 카탈로그 UUID를 요구하지 않는다.
- `/api/v1/workouts` 아래 모든 요청은 로그인 계정 소유로 제한한다. `sessions`와 `inbody` 각각 GET 목록, POST 등록, `/{uuid}` GET 상세·PUT 전체 수정·DELETE 삭제를 지원한다.
- 목록은 from·to(현지 날짜, 양끝 포함 최대 366일), page(1부터), size(1~100, 기본 20)를 받는다. 수정은 응답의 uuid와 updated_at을 그대로 전송하고 삭제는 version 쿼리로 updated_at을 보낸다. 소유자 불일치 404, 버전 충돌 409다.
- GET `/stats`와 `/summary`는 동일한 from·to에 totals와 날짜별 series를 반환한다. 지표는 days, sessions, sets, reps, volume_kg, cardio_seconds, excluded_count다. 기간과 일별 응답에 주 부위별 세트·운동일·종목별 세트(컬렉션 `parts`)와 러닝 통계(`running`)를 함께 제공한다.
- 유산소는 `duration_seconds`가 필수이고 `distance_km`, `calories_kcal`, `speed_kmh`, `heart_rate_bpm`는 선택이다. 심박수 0은 미측정으로 저장한다. 기기 속도와 계산한 평균 속도를 구분한다.
- 로그인 전용 `/api/v1/workouts/rules`는 GET으로 content와 updated_at을 읽고 PUT으로 두 값을 보낸다. 미등록이면 둘 다 null이다. 등록 시 updated_at은 null, 수정 시 직전 응답값을 사용한다. 빈 본문과 20,000자 초과는 400, 버전 충돌은 409다.
- 운동 키로 `PATCH /api/v1/workout-tools/rules`를 호출하면 [동작별 입력](../backend/workout-gpt.md#운동-규칙-편집)에 따라 본인 문서 일부만 변경한다. 최초 등록 중복이나 버전 충돌은 409, 부정확한 원문과 전체 삭제 확인 누락은 400이다. 결과는 GET과 같다.
- 개인용 `/api/v1/workout-tools`는 운동 키 소유자만 대상으로 한다. 같은 키로 GET `/rules`, `/catalog`, `/sessions`, `/inbody`, `/stats`를 호출하며 로그인 API와 동일한 조회 형식을 사용한다. 목록 기본 크기는 5건이다.
- POST `/sessions`와 `/inbody`도 같은 운동 키를 사용한다. [운동 도구와 요청 예시](../backend/workout-connector.md)를 참조한다. 일지·측정 생성에는 재시도할 때 유지할 uuid가 필요하다.
- 같은 운동 키로 `PATCH /api/v1/workout-tools/sessions/{uuid}`와 `PATCH /api/v1/workout-tools/inbody/{uuid}`를 호출한다. 본문에는 목록에서 받은 updated_at과 바꿀 값만 넣는다. 운동은 종목·세트 번호를 1부터 센다. 잘못된 필드와 null은 400, 대상 없음은 404, 버전 불일치는 409다. 성공 응답은 등록과 같은 형식이다. 삭제는 허용하지 않는다.
- 로그인 전용 `/api/v1/workouts/api-key`에서 GET은 uuid와 issued_at만 반환한다. POST는 최초 발급, POST ?previous={uuid}는 기존 키 교체이며 status와 token을 한 번 반환한다. DELETE ?uuid={uuid}는 폐기다. 기존 키가 변경되면 409다. 운동 키로는 관리 API를 사용할 수 없다.

## 개인 메모 API
모든 요청은 로그인 사용자의 데이터만 다룬다. 프로필 빠른 메모 API는 독립적이다. 아래 표는 `ApiResponse.data`를 기준으로 설명한다. 목록은 메모별로 본문 앞 220자까지 `preview`에 담고, 전체 본문과 코드는 단건 조회에서 반환한다.

| 요청 | 데이터 |
|---|---|
| GET /api/v1/notes | folders와 notes. 선택적인 keyword는 제목·본문·코드·태그·체크 항목·업무명·폴더명에서 검색한다. 휴지통은 trashed로 구분한다. |
| GET /api/v1/notes/{uuid} | summary와 전체 body, 선택적 code, checks를 반환한다. |
| POST /api/v1/notes/folders | name으로 폴더를 생성하고 uuid, name을 받는다. |
| POST /api/v1/notes | version=0으로 생성하고 단건 응답을 받는다. |
| PUT /api/v1/notes/{uuid} | 현재 version으로 저장한다. 다른 버전이나 삭제 상태면 409, 미소유 시 404다. |
| PUT /api/v1/notes/{uuid}/trash | version, trashed로 이동 또는 복원하고 갱신된 요약을 받는다. |

저장 요청은 title(빈 문자열 가능, 최대 200자), body(최대 10만 자), code(선택, 최대 10만 자), folder_uuid(선택), tags(최대 30개, 각 40자), checks(text 최대 500자와 done, 최대 200개), pinned, starred, version을 사용한다. 본문과 코드는 줄바꿈을 보존한다.

- 목록의 `notes[]`와 단건 응답의 `summary`는 `uuid`, `title`, `preview`, `folder_uuid`, `tags`, `pinned`, `starred`, `version`, `updated_at`, `trashed`를 담는다.
- 저장·삭제·복원이 성공하면 응답의 새 `version`을 다음 요청에 사용한다. 409 충돌 시 기존 메모를 덮어쓰지 않고 편집본을 새 메모로 만들려면 POST 요청에 `version`을 0으로 보낸다.
- 검색어는 최대 200자이며 대소문자를 구분하지 않는다. 폴더명은 최대 50자이며, 본인 폴더 중 대소문자만 다른 이름도 중복으로 처리한다.

## 자격증명 비밀번호 조회와 저장 (2026-12-13)

- `/api/v1/vault/credentials` 목록·상세·등록·수정 응답에는 비밀번호, 암호문, 키 식별자가 없다. 등록 시 `password`는 필수다. 수정 시 생략 또는 null은 기존 값 유지이며 빈 문자열·공백만 있는 값은 거부한다.
- `POST /api/v1/vault/credentials/{uuid}/password`에 본문 없이 인증을 포함한다. 소유 중인 활성 행에만 `data.password`와 `Cache-Control: no-store`를 반환한다. 타인·삭제 항목은 404다. 키가 없거나 인증에 실패한 암호문은 원문으로 취급하지 않는다.
