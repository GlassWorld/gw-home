# 업무 기능 변경 이력

이전 시점의 자료다. 현재 동작과 수동 정리 순서는 [종료 기록](README.md)을 따른다.

- 2026-10-25 일일·주간보고와 공개·관리자 화면을 정리했다. 당시에는 GitLab 연동과 저장 자료를 유지하고 예전 주소에 종료 안내를 표시했다.
- 2026-12-13 GitLab 계정과 업무 연결을 제거했다. [스키마와 메뉴 검토](review-retired-schema.md)와 [작업 및 검증 기록](todo-retired-schema.md)에 따라 이전 주소의 전용 처리도 종료하고 기존 DB의 수동 정리 절차를 분리했다.

## 2026-12-13 GitLab 연동 제거 당시 범위

- 기존 주간보고 검토대로 보고서 런타임은 이미 종료됐다. 남아 있던 GitLab 연동을 업무 저장·조회, 개인 연동, 커밋 API와 즐겨찾기에서 제거했다.
- WorkGit 전용 파일, WorkUnit의 컨트롤러·서비스·매퍼·모델·폼·목록, ProfilePolicy·메뉴·테스트와 관련 문서. 과거 테이블 삭제, 외부 GitLab 변경, 태그 개편 제외.
- UI `npm.cmd run typecheck`, `npm.cmd run build` 통과. Chrome에서 가상 API와 클립보드로 1440·1280·768·390·360px 및 820×430에서 단건 복사·표시·숨김·수정, GitLab 없는 업무 수정 폼을 확인했다. 실제 외부 GitLab은 호출하지 않았다.
- 기존 보고서와 Git 테이블은 보존하며 외부 토큰은 변경하지 않는다.

## 2026-10-25 리뉴얼 검토 발췌

- 보고서 전용 기능 외에도 dashboard의 최근 보고·건수·업데이트, WorkUnit의 보고서 사용 빈도 정렬, 프로필 즐겨찾기에 의존이 있다. 함께 제거해야 삭제 후 호출·링크가 남지 않는다.
- `DailyReportMapper`는 주간보고 SQL도 포함한다. WorkUnitMapper의 보고서 사용 통계 갱신과 함께 제거하되 기존 컬럼·보고서/매핑 테이블·데이터는 보존한다.
- `WorkGitCommitClient`는 WorkGitService의 연결 테스트와 WorkUnitService의 커밋 조회에서도 사용하므로 유지한다. 보고서 전용 AI 생성 서비스·리소스·설정만 제거한다.
- 종료 링크는 인증이 필요한 내 할 일의 안내로 연결하고, 삭제된 API는 404 계약을 검증한다. 저장된 즐겨찾기는 읽기 필터와 선택적 경로 정리 SQL로 대응한다.
- 사용자가 3단계를 명시적으로 승인했다. 변경 파일 범위·데이터 보관·검증 결과는 실행 계획의 3단계에 기록했다. 보고서 런타임·메뉴·대시보드 의존은 제거했고 DB 데이터와 공용 Git은 보존했다.

### 7. 보고서 제거 영향은 다른 화면과 저장 정책까지 연결된다

| 영역 | 확인한 대상 | 후속 처리 |
|------|-------------|-----------|
| 사용자 화면 | `pages/work/daily-reports/**`, `pages/work/weekly-reports/index.vue`, `pages/weekly-reports/index.vue` | 작성·조회·공개 기능 제거, 기존 URL은 종료 안내 |
| 관리자 화면 | `pages/admin/daily-reports/index.vue`, `features/admin/composables/use-admin-daily-report-management.ts` | 운영·미작성자 조회 제거 |
| 대시보드 | `pages/dashboard/index.vue`, `features/dashboard/components/DashboardWeeklyReportSection.vue`, `DashboardWorkspaceSidePanel.vue`, `types/dashboard-workspace.ts` | 보고서 API 호출·건수·최근 보고·바로가기 제거, TODO 요약으로 연결 |
| feature UI·API | `features/work`의 DailyReport·WeeklyReport·Report 계열, `useDailyReportApi.ts`, `useWeeklyReportApi.ts`, `types/work.ts` | 실제 import를 따라 전용 구현 제거, 공유 타입은 분리 |
| API·서비스 | DailyReportController, WeeklyReportController, AdminDailyReportController, DailyReportService, WeeklyReportService, WeeklyReportDraftService | 전용 CRUD·공개 조회·원본 조회·초안 생성 제거 |
| Mapper·모델 | DailyReportMapper 인터페이스·XML, 보고서 DTO·Convert·VO·JVO | 일일·주간 쿼리가 같은 Mapper에 있으므로 함께 조사·정리 |
| 업무 사용 통계 | WorkUnitMapper의 `refreshWorkUnitUsageStats`, `use_cnt`, `last_used_at` | 보고서 테이블을 참조하는 갱신 SQL 제거, 기존 값의 의미와 정렬 기준 정리 |
| 메뉴 즐겨찾기 | `navigation-menu.ts`, ProfilePolicy, ProfileService, `tb_mbr_prfl.fav_menu_json` | 허용 목록 제거, 조회 필터 유지, 해당 경로만 정리하고 다른 순서는 보존 |
| 초안 설정 | `resources/prompts/weekly-report-*.txt`, `application*.yml`의 전용 `openai` 설정 | 다른 사용처 재확인 후 보고서 전용 항목만 제거 |
| 데이터 | `tb_wrk_dly_rpt`, `tb_wrk_dly_rpt_wrk_unit`, `tb_wrk_wkl_rpt` | 기존 데이터 보존, 런타임 의존 제거와 물리 삭제 분리 |

- 근거: [대시보드](../../../gw-home-ui/pages/dashboard/index.vue), 제거된 `WeeklyReportController` (착수 시 확인), [업무 Mapper](../../../gw-home-infra-db/src/main/resources/mapper/work/WorkUnitMapper.xml), [ProfilePolicy](../../../gw-home-share/src/main/java/com/gw/share/common/policy/ProfilePolicy.java), [ProfileService](../../../gw-home-api/src/main/java/com/gw/api/service/profile/ProfileService.java), [일일보고 DDL](schema/tb_wrk_dly_rpt.sql).
- `TaskListPanel`처럼 이름만으로 공용/전용을 판단하기 어려운 파일은 사용처로 결정한다.
- Git 계정·저장소·업무 연결은 유지한다. 보고서 작성용 커밋 조회 호출과 `WorkGitCommitClient`는 별도로 사용처를 확인하며 Git 기능 전체를 삭제하지 않는다.

## 2026-10-25 리뉴얼 작업 기록 발췌

### 3. 일일보고·주간보고 기능 제거

#### 구현 직전 확정 범위 (2026-10-25)

- 제거: 개인·공개·관리자 보고서 pages, Report 전용 components/composables/API/types, DailyReport/WeeklyReport Controller·Service·Convert·DTO·VO/JVO, DailyReportMapper.java/XML, 주간 초안 prompts와 전용 openai 설정·생성 상수.
- 수정: dashboard page/feature/types, WorkUnitService/Convert/Mapper와 업무 목록 UI, ProfilePolicy, navigation-menu/store. `WorkGitCommitClient`와 Git Controller/Service/Mapper·DTO는 사용처가 있으므로 유지한다.
- 업무의 `use_cnt`, `last_used_at` 저장 값은 그대로 두고 화면 노출 및 SQL 정렬 의존을 종료한다. 기존 `recent`/`frequent` 정렬 요청은 최근 수정순으로 호환 처리한다.
- 신규: 보고서 URL 리다이렉트 공통 경로·middleware/routeRules, 내 할 일의 종료 안내, 정확한 보고서 즐겨찾기 경로만 제거하는 선택적 SQL 마이그레이션, API 종료·즐겨찾기·Git 보존 회귀 테스트. 공통 예외 처리에서 존재하지 않는 경로의 404 응답 계약을 보장한다.
- 기존 보고서 URL은 `/work/todos?notice=reports-retired`로 연결하며 목적지의 기존 인증 middleware를 따른다. 미인증 사용자는 기존 정책대로 로그인 후 대시보드로 이동한다. 인증 우회나 보고서 본문 노출은 허용하지 않는다.
- 보고서 DDL 및 연결 테이블은 보관 스키마로 명시한다. SQL은 작성·격리 검증만 수행하며 실제 DB 실행·물리 삭제·배포·커밋은 하지 않는다.
- 검증: 타입 검사/프로덕션 빌드, API 테스트/bootJar, 남은 런타임 참조 검색, 즐겨찾기 SQL 순서·멱등성 확인, 다크모드 모바일·PC 대시보드/종료 링크/메뉴 확인.

- [x] 위 제거 영향 표를 기준으로 실제 호출·import를 다시 확인한다.
- [x] 개인·공개·관리자 화면 및 API, 전용 UI·composable·DTO·서비스·Mapper·변환·모델을 정리한다.
- [x] 대시보드 보고서 조회·건수·최근 보고·바로가기·타입을 제거하고 내 할 일 요약으로 대체한다. 공지·게시글은 유지한다.
- [x] `DailyReportMapper` 안의 일일·주간 SQL을 함께 제거하고 `WorkUnitMapper.refreshWorkUnitUsageStats`의 보고서 의존을 해소한다.
- [x] 보고서 사용 빈도 값인 `use_cnt / last_used_at`을 새 TODO 실적으로 해석하지 않는다. 기존 값은 보존하고 화면 노출·빈도 정렬을 종료하며 최근 수정순으로 전환한다. 컬럼 삭제는 별도다.
- [x] 보고서 전용 초안 프롬프트·설정·상수는 사용처 확인 후 제거한다. Git 계정·저장소 연결과 다른 공용 코드는 유지한다.
- [x] 메뉴·프런트 즐겨찾기·ProfilePolicy 허용 경로를 함께 변경한다. 서버 조회 필터와 `fav_menu_json`의 제거 대상 경로만 정리하는 선택적 SQL을 검증했다. 실제 DB 실행은 잔여 배포 작업이다.
- [x] 기존 보고서 URL은 `/work/todos`의 기능 종료 안내로 연결한다. 목적지의 기존 인증 검사를 유지하고 종료된 API는 기존 오류 계약에 맞는 404로 처리한다. UI 리다이렉트 외 보고서 기능 라우트는 제거한다.

#### 구현·검증 결과 (2026-10-25)

- 보고서 전용 67개 파일 제거. 주간 초안 설정·생성 상수와 업무 사용 통계 SQL도 제거했다. 공용 날짜·마크다운·Git 구현은 유지한다.
- 대시보드 페이지를 기존 규칙에 따라 `DashboardWorkspacePage` 조합으로 정리했다. 보고서 호출·타입·최근 보고 열·카드와 작성 링크를 제거하고 내 할 일 요약·업무 현황·공지·게시글을 유지한다.
- `nuxt.config.ts`와 `retired-reports.global.ts`가 네 종료 경로 및 하위 URL을 공통 안내로 연결한다. `WorkTodoBoardPage`는 BaseState를 재사용해 종료·보관 안내 및 닫기를 제공한다.
- `ProfilePolicy`·내비게이션 메뉴·즐겨찾기 store를 맞췄다. 저장된 보고서 항목은 API 읽기와 클라이언트 수신 시 숨기며 재저장은 거부한다. 당시 선택적 정리 SQL은 정확히 일치하는 경로만 삭제한다.
- `WorkGitService`, `WorkGitCommitClient`, `WorkGitController`, `WorkGitMapper`는 변경하지 않았다. Git 커밋 조회와 연결 테스트 엔드포인트 위임을 회귀 검증했다. 업무 응답의 과거 사용횟수·시각 필드는 호환을 위해 남기지만 새 실적으로 사용하지 않는다.

| 검증 | 결과·범위 |
|------|-----------|
| 프런트 | `npm run typecheck`, `npm run build` 통과 |
| 서버 | `:gw-home-api:test :gw-home-api:bootJar` 통과, 77개 테스트 실패 0건 |
| 추가 회귀 | 개인·공개·관리자 보고서 API 16경로/메서드 404, 인증·관리자 제한, Git API 보존, 즐겨찾기 필터·저장 제한·순서, 이전 정렬 요청의 수정순 호환 |
| SQL | 격리 PGlite에서 실제 SQL 실행. 9가지 즐겨찾기 입력, 순서·정확 일치·잘못된 JSON 건너뛰기·멱등성·감사 시각 보존 검증. 보고서·업무 매핑·업무 사용횟수 데이터 변경 없음 |
| HTTP | 프로덕션 미리보기의 이전 URL 9개가 302로 안내 경로 이동, 미인증 목적지는 로그인으로 이동 |
| UI | 임시 API 데이터로 다크모드 1440/768/390/360px 확인, 페이지 가로 넘침 없음. 보고서 메뉴·링크 없음, 모바일 종료 안내·닫기·메뉴·즐겨찾기 저장·Git 관리 빈 상태 확인 |
| 참조 | 런타임 소스의 보고서 참조는 종료 URL 상수·안내 문구만 남음. 패키지의 보고서 API 클래스·프롬프트 0개. 대시보드/내 할 일 이용 중 보고서 API 호출 0건. `git diff --check` 통과 |

- 화면 검증은 로컬 임시 API, SQL 검증은 격리 엔진을 사용했다. 운영 DB·실제 Git 원격·실제 모바일 기기 검증이나 배포는 수행하지 않았다. 기존 Browserslist/Node/Gradle 경고는 남아 있으나 검사·빌드는 성공했다.
- 배포 전 이전 앱 버전 및 프로필 백업을 보관한다. 보고서 보관 DDL을 기존 DB에 다시 실행하지 않는다. 즐겨찾기 SQL은 선택 적용이며 미적용 상태에서도 읽기 필터가 종료 메뉴를 숨긴다. 롤백 시 백업한 즐겨찾기를 복구하고 이전 앱을 배포한다.

#### 데이터 처리

| 대상 | 기능 제거 시 | 후속 작업 |
|------|-------------|-----------|
| 일일·주간보고와 업무 매핑 데이터 | 보존, 앱의 보고서 읽기·쓰기 경로 종료 | 보관 기간·내보내기·백업 후 물리 삭제 여부 결정 |
| 기존 업무·TODO·Git 데이터 | 유지 | 신규 컬럼은 추가 마이그레이션, 기존 값 훼손 금지 |
| 보고서 본문·기존 완료 시각 미상 | TODO·실적으로 자동 이관하지 않음 | 명시적 이관 요청이 있을 때 별도 기준 수립 |
| 보고서 DDL·집계 SQL 문서 | 보존 스키마임을 설명하고 일치 유지 | 실제 스키마 변경 시 개별 DDL과 `docs/all-ddl.sql` 함께 갱신 |
| 즐겨찾기 데이터 | 정확히 보고서 경로만 제거 | 마이그레이션 전후 허용 경로·순서 검증 |

- 보고서 테이블을 참조하는 기존 FK를 고려한다. 이번 작업에 DROP TABLE·연쇄 삭제·전체 프로필 초기화를 포함하지 않는다.
- 기능 롤백 시 기존 데이터를 다시 읽을 수 있도록 배포 전 버전·마이그레이션 적용 여부를 기록한다.

## 주간보고 공개 조회 검토 — 리뉴얼 제거 계획으로 대체

- 정리일: 2026-10-25
- 상태: 기존 기능 확장 검토 종료. 리뉴얼 3단계에서 코드 제거와 로컬 검증 완료.

### Scope

- 과거 요청: 내 주간보고와 사용자별 공개 주간보고 조회를 분리하는 기능.
- 현재 요청: 개인·공개·관리자 보고 기능을 제거하고 개인 할 일 중심으로 리뉴얼한다.

### Summary

- 과거 문서의 “공개 조회 API와 화면이 없다”는 설명은 제거 직전 구현과 달랐다. 현재는 리뉴얼에 따라 해당 코드가 제거된 상태다.
- 공개 조회 구현이 확인되어 신규 개발 제안은 종료한다. 해당 기능은 리뉴얼 3단계에서 제거했다.

### Findings or Scores

- 기존 `WeeklyReportController`의 `/open/members`, `/open`, `/open/{uuid}`와 개인·공개 보고서 화면을 제거했다.
- 공개 조회뿐 아니라 대시보드 최근 보고, 즐겨찾기, 일일보고 원본 조회와 초안 생성도 제거 영향에 포함된다.
- 보고서 API 404·권한 경계, URL 종료 안내와 즐겨찾기 정리를 검증했다. 검증 범위·제약은 상위 계획의 3단계 기록을 따른다.

### Recommended Next Actions

1. 공개 조회 기능을 추가하거나 확장하는 이전 권고를 실행하지 않는다.
2. 제거된 기능의 신규 유지·확장 작업을 시작하지 않는다.
3. 보관된 보고서 데이터의 이관·물리 삭제는 별도 요청과 정책 확정 후 진행한다.

## 주간보고 공개 조회 계획 — 기능 확장 종료

- 정리일: 2026-10-25
- 상태: 리뉴얼 3단계에서 런타임 기능 제거 완료. 기존 데이터·테이블은 보존.

### Goal

- 과거 공개 조회 개발 계획이 리뉴얼 이후의 유지·확장 지시로 해석되지 않게 정리한다.

### Scope

- 개인·공개 주간보고 화면/API와 보고서 전용 연결의 제거 계획으로 전환한다.
- 실제 코드 제거 결과는 상위 계획 3단계에 기록한다. 데이터 삭제는 포함하지 않는다.

### Current State

- 개인·공개 주간보고 화면 및 조회·작성·초안 API를 제거했다.
- 과거의 “공개 조회가 없다”는 설명과 신규 API 추가 계획은 더 이상 유효하지 않다.
- 종료 URL은 내 할 일 안내로 연결한다. 기존 데이터는 그대로 보존한다.

### Action Items

- [x] 현재 구현의 존재를 확인하고 과거 확장 계획을 종료한다.
- [x] 리뉴얼 계획으로 연결한다.
- [x] 상위 계획 3단계에서 개인·공개·관리자 보고 기능, 대시보드·즐겨찾기·초안 의존을 제거한다.
- [x] 종료 링크와 데이터 보존을 검증하고 실제 제거 상태를 기록한다.

### Done Criteria

- 이 문서로 주간보고 기능을 새로 추가·확장하지 않는다.
- 후속 구현·검증은 상위 리뉴얼 계획에서 관리한다.
- 과거 계획 종료와 실제 기능 제거 완료를 구분한다.
