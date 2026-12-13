# 일일·주간보고와 GitLab 연동 종료 기록

2026-12-13 기준으로 정리한 레거시 자료다. 신규 설치와 일상 운영에는 이 폴더의 SQL을 사용하지 않는다. 이 변경에는 앱 배포와 운영 DB에 대한 SQL 실행이 포함되지 않는다.

기존 DB의 테이블 7개와 업무 컬럼 2개는 별도 단계로 정리한다. **2단계는 새 API가 모든 인스턴스에 배포된 뒤에만 실행한다.** 즐겨찾기 정리는 선택 사항이다.

## 메뉴와 화면

| 예전 메뉴 | 경로 |
|---|---|
| 공개 주간보고 | `/weekly-reports` |
| 일일보고 | `/work/daily-reports` |
| 내 주간보고 | `/work/weekly-reports` |
| 관리자 일일보고 | `/admin/daily-reports` |
| GitLab 계정 | `/work/git-accounts` |

- 메뉴, 대시보드, 페이지, 즐겨찾기 허용 목록에서 위 기능을 제거했다. 주소와 하위 경로는 공통 404 화면으로 처리한다. 기존 보고서 주소의 302 이동, 전역 미들웨어와 `/work/todos?notice=reports-retired`의 종료 안내도 제거했다.
- 업무 할 일, 업무 관리, 간트차트, 완료 통계와 일상 할 일은 그대로 사용할 수 있다. 저장된 즐겨찾기는 허용된 항목만 기존 순서대로 보인다.

## 삭제된 연동과 설정

- 일일·주간보고, 공개 조회, 관리자 조회, 원본 조회 및 AI 초안 API가 사용하던 `/api/v1/daily-reports`, `/api/v1/weekly-reports`, `/api/v1/admin/daily-reports`와 하위 경로를 제거했다.
- GitLab 계정·프로젝트 연결, 연결 검사, 커밋 조회와 토큰 처리 경로인 `/api/v1/work-git/**`와 `/api/v1/work-units/{uuid}/git-commits`를 제거했다. 업무 요청의 `git_project_uuids`, 응답의 `git_projects`, `use_count`, `last_used_at`도 제거했다.
- 전용 Spring 설정 `work.git.encryption-key`와 초안용 `OPENAI_API_KEY`, `OPENAI_PRIMARY_MODEL`, `OPENAI_FALLBACK_MODEL` 전달을 저장소에서 제거했다. 실제 외부 토큰, 저장된 비밀값과 자격증명 암호화 키는 이 절차의 대상이 아니다.

## 종료된 보고서·GitLab 데이터 정리

두 파일은 **기존 DB에서 수동으로만** 실행한다. 대상은 `gw` DB의 `home` 스키마다. 실행 도구에서 접속 서버와 DB를 먼저 확인한다. 새 설치나 앱 시작·배포 과정에서 자동 실행하지 않는다.

| 순서 | 실행 조건 | 수동 적용본 | 정상 결과 |
|---|---|---|---|
| 1 | 모든 API에서 일일·주간보고와 GitLab 연동 제거 완료 | [retired-work-tables.sql](sql/retired-work-tables.sql) | `remaining_tables = 0` |
| 2 | **모든 API에서 WorkUnitMapper의 두 컬럼 조회가 제거된 버전까지 배포 완료** | [retired-work-columns.sql](sql/retired-work-columns.sql) | `remaining_columns = 0` |

- 1단계는 `tb_wrk_dly_rpt_wrk_unit`, `tb_wrk_dly_rpt`, `tb_wrk_wkl_rpt`, `tb_wrk_unit_git_prj`, `tb_wrk_unit_git_cfg`, `tb_wrk_git_prj`, `tb_wrk_git_acct`와 해당 행을 삭제한다. 외부 GitLab 토큰 자체를 폐기하지는 않는다.
- 2단계는 `tb_work_unit.use_cnt`와 `last_used_at`만 제거한다. 전용 인덱스 `idx_work_unit_last_used_at`과 기본값은 컬럼과 함께 제거된다. 실제 업무 행, `use_yn`, 할 일, 계정, 알림은 유지한다. GitLab 연동만 제거한 버전은 여전히 이 두 컬럼을 읽는다.
- 한 단계씩 새 세션에서 문장별 자동 커밋을 끄고, 먼저 사본의 마지막 `COMMIT;`을 `ROLLBACK;`으로 바꿔 전체 실행한다. 검증 결과의 0은 롤백 전 수치다. 같은 대상에 원본을 실행한 뒤 업무 목록과 상세, 업무별 할 일을 확인한다.
- 두 파일은 독립된 트랜잭션이다. 잠금 대기는 5초로 제한하고 외부 참조가 있으면 해당 단계가 실패한다. 실패 즉시 `ROLLBACK;`을 실행한다. 이미 적용한 단계는 재실행할 수 있다.
- 커밋하면 삭제한 데이터는 롤백으로 복구할 수 없다. 이전 값까지 복구하려면 전환 전 백업이 필요하다. 구버전 API로 롤백해야 할 경우 해당 버전의 컬럼과 테이블을 먼저 복구한다. 빈 테이블을 다시 만들어도 원본 데이터는 복원되지 않는다.

## 선택 작업 · 예전 즐겨찾기 정리

[remove-retired-favorites.sql](sql/remove-retired-favorites.sql)은 `gw` DB의 `home.tb_mbr_prfl.fav_menu_json`에서 위 다섯 경로와 정확히 일치하는 항목만 지운다. 앱에서 숨기기 위해 실행할 필요는 없다. 일반 경로 문자열 배열만 처리하고 손상된 JSON이나 다른 형식은 건너뛴다. 남은 순서와 중복은 유지한다. 실행 전 백업하고 위와 같은 방식으로 롤백 검증 후 적용한다. 결과는 수정한 프로필 수이며 재실행 시 변경이 없으면 0이다.

## 보관 자료

- [이전 테이블 구조](schema/)는 과거 구조 확인용이다. 생성 SQL은 실행하지 않는다.
- [격리 검증](check-cleanup.cjs)은 저장소 루트에서 `node docs/legacy/work/check-cleanup.cjs <PGlite 모듈 경로>`로 실행한다. 신규 설치, 정리 범위, 롤백, 재실행, 즐겨찾기 보존을 임시 DB에서 확인한다.
- [영향 범위](review-retired-schema.md)와 [완료 및 검증 기록](todo-retired-schema.md)에서 변경 근거와 테스트 결과를 확인할 수 있다.
- [이전 작업 이력](history.md)에 남은 데이터 보존과 주소 이동 결정은 당시 기준이다. 현재 동작과 정리 순서는 이 문서를 따른다.
