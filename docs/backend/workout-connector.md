# 운동 등록 도구 연결

## 현재 상태

Home의 [운동 관리 API](../common/api-contract.md#운동-관리-api)와 [개인용 Sites MCP 서버](../../deploy/workout-connector/server/index.js)를 로컬에서 구현했다. 개인 계정 하나가 자신의 Home 계정 하나에 운동 또는 인바디를 등록하는 용도다. 외부 조회·수정·삭제 권한은 없다. Sites 게시·비밀 키 설정·실제 모바일 프로젝트 호출은 별도 단계다.

## DB와 앱 적용 순서

1. 기존 Home DB에 [운동 설치 SQL](../../gw-home-infra-db/src/main/resources/sql/ddl/workout/workout-migrate.sql)을 한 번 실행한다. 기존 운동 4개 테이블이 있다면 이 단계는 건너뛴다. 이어서 [종목 목록 SQL](../../gw-home-infra-db/src/main/resources/sql/ddl/workout/workout-catalog.sql)을 적용한다. 빈 DB는 [통합 DDL](../all-ddl.sql) 24개를 사용한다. 두 방법을 중복 실행하지 않는다.
2. API와 UI를 함께 배포한다. 기존 업무·일상 테이블이 남아 있어도 새 버전을 사용할 수 있다. 계정 로그인과 공지, 메모, 운동 등록을 확인한다.
3. [업무·일상 영구 폐기 SQL](../../gw-home-infra-db/src/main/resources/sql/ddl/workout/retire-work-life.sql)은 해당 구버전의 9개 테이블이 있는 DB에서만 사용한다. 구버전 트래픽을 끊고 백업·복구 검증 및 별도 삭제 승인을 받은 뒤 실행한다. 메모의 업무 연결과 9개 테이블의 모든 데이터가 삭제된다. 복구에는 기존 백업이 필요하다.

## 연결 설정

- Home 서버 환경 변수 `WORKOUT_TOOL_OWNER_UUID`에 대상 계정의 외부 UUID를 지정한다. `WORKOUT_TOOL_SESSION_SHA256`, `WORKOUT_TOOL_INBODY_SHA256`은 각 등록용 비밀 문자열의 SHA-256 해시를 64자 16진수로 넣는다. 키는 각각 독립된 무작위 32바이트를 패딩 없는 base64url 문자열로 만든다. 해시는 인코딩한 문자열의 ASCII 바이트 기준이다. 키가 비어 있으면 해당 등록 경로를 사용하지 못한다.
- Sites에는 [배포 디렉터리](../../deploy/workout-connector)만 사용한다. 저장소 전체를 올리지 않는다. [Sites 플러그인 공식 안내](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)에 따라 소유자 전용 비공개로 게시하고 사이트의 루트에서 본인 사이트 ID를 확인한다.
- Sites 런타임에서 `SITE_OWNER_ID`는 해당 ID, `HOME_API_ORIGIN`은 신뢰하는 Home API의 HTTPS 원점으로 지정한다. `WORKOUT_SESSION_TOKEN`, `WORKOUT_INBODY_TOKEN`에는 앞에서 만든 등록용 원문 키를 각각 비밀값으로 설정한다. ChatGPT 대화나 프로젝트 지침·소스·클라이언트 코드에 키를 넣지 않는다. 사용 중지 시 Home 쪽 해시를 비우고 서버 설정을 다시 적용한다.
- Sites에서 인증한 요청의 사용자 ID와 등록된 ID를 대조한다. 이 서버를 신뢰할 수 없는 요청자가 인증 헤더를 직접 넣을 수 있는 환경에 배포하지 않는다. Home 서버는 해당 계정이 활성 상태인지 확인한다. 일반 로그인 JWT에는 도구의 등록 권한이 없으며 도구 키로 Home의 일반 API에 접근할 수 없다.
- 개인 모바일에서 플러그인 설치 및 프로젝트 내 쓰기 도구 사용이 가능한지는 실제 계정에서 확인한다. Sites 사용 가능 여부와 플러그인 생성 권한이 필요하다. 현재 연결은 개인 서버 간 전용 키 방식이다. 계정 공유·다중 사용자 위임이나 OAuth 연동을 제공하지 않는다.

## 도구와 HTTP 계약

| 도구 | 연결 서버의 대상 | 성공 응답 |
|---|---|---|
| create_workout_session | POST /api/v1/workout-tools/sessions | uuid, date, totals |
| create_inbody_measurement | POST /api/v1/workout-tools/inbody | uuid, date |

도구 호출자는 각 기록에 고유한 request_id를 붙인다. 재전송 시 같은 값을 사용한다. 연결 서버가 사용자·종류·요청 번호로 UUID를 계산하고 request_id를 uuid로 바꿔 Home에 보낸다. 동일 UUID에 다른 내용이나 삭제된 기록이 있으면 409다. 요청 번호를 바꾸면 별도 등록된다. Home UI는 직접 UUID를 생성하며 같은 형식의 본문을 로그인 API에 전송한다.

운동 도구 입력 예시

```json
{
  "request_id": "sample-leg-press-01",
  "date": "2026-12-15",
  "exercises": [{
    "name": "레그 프레스",
    "kind": "STRENGTH",
    "sets": [{"weight_type": "TOTAL", "weight_kg": 50, "reps": 12, "set_count": 3}]
  }]
}
```

인바디 도구 입력 예시

```json
{
  "request_id": "sample-measurement-01",
  "date": "2026-12-15",
  "weight_kg": 70.2,
  "body_fat_percent": 23.4
}
```

## 운동 프로젝트용 지침

> 사용자가 운동이나 인바디 등록을 요청한 경우에만 해당 도구를 사용한다. 실제 수행한 운동을 날짜별로 묶고 종목·횟수·세트·무게를 기록한다. 근력 운동 시간은 묻지 않는다. 단위나 날짜가 불분명하면 해당 부분만 확인한다. 같은 등록 요청을 재시도할 때 request_id를 유지한다. UUID와 날짜가 포함된 성공 결과를 받은 뒤에만 등록 완료와 Home 링크를 알린다. 응답이 끊기면 결과 미확인으로 표시한다.

## 검증

- `node scripts/test-workout-connector.mjs`로 외부 전송 없이 등록 도구의 호출자·두 종류의 키·재시도·실패 동작을 확인한다.
- `WorkoutIntegrationTest`는 별도 PostgreSQL 15 임시 인스턴스에 통합 DDL을 적용한 후 실행한다. `WORKOUT_TEST_URL`은 `jdbc:postgresql://127.0.0.1:<포트>/postgres?currentSchema=home`, `WORKOUT_TEST_PASSWORD`는 일회성 로컬 postgres 암호다. 운동·인바디용 임시 키와 해시는 `WORKOUT_TEST_TOKEN`, `WORKOUT_TEST_HASH`, `WORKOUT_TEST_BODY_TOKEN`, `WORKOUT_TEST_BODY_HASH`로 전달한다. 이 환경에서 `.\gradlew.bat :gw-home-api:test --rerun-tasks`를 실행한다. 지정된 로컬 테스트 URL이 없으면 해당 클래스는 건너뛴다.
- UI 빌드 후 `node gw-home-ui/tests/workout-ui.cjs <Playwright 패키지 경로>`로 가상 API를 사용한 화면 테스트를 실행한다.
