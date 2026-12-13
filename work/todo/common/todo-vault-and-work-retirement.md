# 자격증명 암호화와 업무 연동 종료

## Goal
- 소유자가 기존 비밀번호를 그대로 꺼낼 수 있도록 전환하고 사용하지 않는 보고·Git 연동 경로를 닫는다.

## Scope
- share 암호화 유틸, infra-db VaultMapper와 자격증명 DDL 및 전환 도구, API VaultService·Controller·DTO·Convert, UI vault API·모달·복사, 환경 설정 및 배포 시 키 주입.
- WorkGit 전용 파일, WorkUnit의 컨트롤러·서비스·매퍼·모델·폼·목록, ProfilePolicy·메뉴·테스트와 관련 문서. 과거 테이블 삭제, 외부 GitLab 변경, 태그 개편 제외.

## Current state
- 저장 암호화·단건 복호화와 GitLab 런타임 제거 완료. 주간보고는 기존 종료 상태를 유지한다. [검토](../../review/common/review-vault-and-work-retirement.md).

## Action items
- [x] 전용 키와 소유자·UUID 결합 암호화, 단건 조회, 무변경 수정.
- [x] 기존 행 전환과 검증, 중단 조건, 복원 및 배포 절차.
- [x] GitLab 의존 제거와 종료 경계 검증.
- [x] 백엔드·프런트엔드·SQL·화면 검증 결과 기록.

## Done criteria
- 원본과 복호화 결과 일치, 실패 시 전체 롤백, 재실행 안전, 목록 원문 미포함, 일반 업무 기능 유지. 실제 적용 대상 및 배포 상태 명시.

## 검증 기록

- `.\gradlew.bat :gw-home-share:test :gw-home-infra-db:test :gw-home-api:test` 성공. API 192개, 공통 13개 통과. infra-db 자체 테스트는 없으며 매퍼를 별도 검증했다.
- 격리 PostgreSQL 15.20에서 확장 설치 전·후, 삭제 행·빈 문자열·한글·공백·긴 값 포함 18건을 대조했다. 검증 롤백 후 원본 일치, 적용 시 18건 변환, 재실행 0건 변환. 잘못된 키 및 평문 쓰기 거부. 20건 중 19번째 행의 저장값 손상 시 전체 행과 열 변경이 취소됐다.
- 실제 MyBatis 등록·메타데이터 수정·비밀번호 교체·소유권·삭제·다른 키 차단 확인. SQL 결과를 Java에서 복호화하고 Java가 추가한 행까지 SQL로 19건 재검증했다. 신규 DDL도 격리 실행했다.
- UI `npm.cmd run typecheck`, `npm.cmd run build` 통과. Chrome에서 가상 API와 클립보드로 1440·1280·768·390·360px 및 820×430에서 단건 복사·표시·숨김·수정, GitLab 없는 업무 수정 폼을 확인했다. 실제 외부 GitLab은 호출하지 않았다.
- `git diff --check` 통과. 사용자가 [수동 전환](../../../docs/backend/vault-migration.md)을 선택했다. 실제 DB 전환·키 등록·배포는 실행하지 않았다. 기존 배포 변수와 Git 설정은 유지한다.

## SQL 실행 환경 호환성

- 사용자 요청에 따라 전환 SQL에서 달러 인용 구문과 사용자 정의 함수를 제거했다. 일반 SQL, 트랜잭션 범위 임시 테이블과 검증 제약만 사용한다.
- PostgreSQL 15.20에서 새 SQL로 18건 검증·적용·재실행, Java 연동 후 19건 재검증을 통과했다. 잘못된 키, 부분 적용 스키마, 암호문 교환을 거부했고 저장 직후 19번째 암호문을 바꾼 경우 20건과 스키마 모두 롤백됐다.
- SQL 도구가 이름 기반 매개변수를 치환하지 않아 발생한 구문 오류를 수정했다. 두 스크립트 모두 PostgreSQL 자체 `SET LOCAL`로 키를 입력한다. 키 형식은 테이블 잠금 전에 검증한다.
- 격리 PostgreSQL 15에서 별도 바인딩 없이 일괄 및 문장별 실행을 확인했다. 빈 값·잘못된 키 형식·전환 후 다른 키를 거부하고, 18건 검증 후 롤백, 18건 적용, 재실행 0건 변환과 세션 키 해제를 확인했다.
- [키 생성 스크립트](../../../scripts/New-VaultKey.ps1)는 저장소 기준 상대 경로를 사용한다. 검증본 SQL은 마지막에 롤백하고 적용본 SQL만 커밋한다.
