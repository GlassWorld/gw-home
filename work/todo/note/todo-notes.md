# 개인 메모 구현 및 검증 기록

2026-12-13에 [검토 범위](../../review/note/review-notes.md)의 구현과 로컬 검증을 완료했다. 사용자가 SQL을 적용한 후 기본 `local` 프로필 DB에서 스키마를 확인했다.

## 완료한 작업

- [x] 개인 메뉴와 메뉴 즐겨찾기에 `/notes` 추가
- [x] 제목 없는 빠른 작성, 자동 저장, 검색, 고정·즐겨찾기, 폴더·태그, 코드 복사와 체크 항목
- [x] 업무 연결, 소유자 검증, 휴지통과 복원, 동시 편집 충돌 시 사본 저장
- [x] PC 3단 보기와 태블릿·모바일 화면 전환
- [x] 화면, API 계약, 신규 설치 및 기존 DB 적용 안내 갱신

## DB 변경과 적용 확인

- [생성 SQL](../../../gw-home-infra-db/src/main/resources/sql/ddl/note/tb_note.sql)은 `home` 스키마에 `tb_note`와 `tb_note_fldr`를 추가한다. 기존 테이블 변경과 데이터 이전은 없다.
- 제목·본문은 빈 문자열, 태그·체크는 빈 배열, 첫 버전은 1이다. 업무·폴더·코드·삭제 시각은 선택이다.
- 기본 `local` 프로필 DB에서 읽기 전용 트랜잭션으로 두 테이블과 `ix_note_owner_recent`, `ux_note_fldr_nm`을 확인했다. 메모·폴더·업무 조인에 필요한 25개 컬럼은 행을 읽지 않는 조건으로 검증했다.
- 적용 순서는 DB → API → UI다. 복구할 때는 이전 UI와 API를 먼저 복원하고 데이터를 보존한다. 두 신규 테이블이 모두 비었을 때만 [롤백 SQL](../../../gw-home-infra-db/src/main/resources/sql/ddl/note/rollback.sql)을 사용할 수 있다.

## 검증 결과

| 항목 | 실행 및 결과 |
|---|---|
| 백엔드 | JDK 21에서 `gradlew.bat :gw-home-share:test :gw-home-infra-db:test :gw-home-api:test` 실행. 공통 10건과 API 184건 통과. infra-db는 자체 테스트가 없어 API의 매퍼 계약 테스트로 SQL과 바인딩을 추출했다. |
| SQL | 임시 PGlite에서 매퍼 SQL의 소유자 분리, 검색, 삭제·복원, 버전 충돌, 삭제된 업무 연결 제외를 확인했다. 빈 스키마에 전체 DDL 실행, 메모 DDL 재적용, 빈 테이블 롤백과 데이터 보유 시 롤백 차단을 확인했다. |
| 프런트엔드 | `gw-home-ui`에서 `npm.cmd run typecheck`와 `npm.cmd run build` 통과. |
| 화면 동작 | `gw-home-ui`에서 `node tests/notes-ui.cjs <Playwright 모듈 경로>` 실행. 로컬 빌드와 가상 API로 빠른 작성, 연속 수정, 분류, 업무 연결, 코드 검색, 실패 후 재시도, 충돌 사본, 휴지통 복원 확인. |
| 반응형 | Chrome에서 360×800, 390×844, 768×1024, 1280×800, 1440×900, 820×430 화면의 가로 넘침과 메모 접근 확인. |

실제 DB에서는 스키마만 조회했다. 실제 계정으로 메모 저장, 휴대폰 실기기 입력, 운영 배포는 검증 범위에 포함하지 않았다.
