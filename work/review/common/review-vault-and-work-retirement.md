# 자격증명 암호화와 업무 연동 종료 검토

## Scope
- HEAVY · Full-stack. 자격증명 비밀번호 보호와 기존 자료 전환, 주간보고 종료 상태 확인, GitLab 연동 종료.

## Summary
- 기존 VaultService는 비밀번호 원문을 저장하고 목록 응답에 포함했다. 저장 암호화와 소유자 단건 복호화를 구현하고 삭제 표시 행도 포함하는 수동 전환 SQL을 준비했다.
- 기존 [주간보고 검토](../work/review-weekly-report-open-view.md)대로 보고서 런타임은 이미 종료됐다. 남아 있던 GitLab 연동을 업무 저장·조회, 개인 연동, 커밋 API와 즐겨찾기에서 제거했다.

## Findings
- Spring의 local·dev 프로필은 루트 환경 파일의 DB_URL을 참조하지 않는다. 사용자가 확인한 대상은 두 프로필이 사용하는 gw DB의 home 스키마다.
- 원문 문자열의 접두사만으로 암호화 여부를 판단하면 기존 값이 유실될 수 있다. 전환 상태를 스키마로 구별하고 잠금과 트랜잭션 안에서 다시 읽어 검증한다.
- 구버전과 동시 운영 시 평문 재저장 및 암호문 노출 위험이 있다. 전환은 점검 시간에만 실행한다.

## Recommended next actions
- 격리 환경 [검증 기록](../../todo/common/todo-vault-and-work-retirement.md)을 확인했다. 실제 전환은 사용자가 [수동 전환 절차](../../../docs/backend/vault-migration.md)에 따라 백업과 전용 키를 확보한 뒤 진행한다.
- 기존 보고서와 Git 테이블은 보존하며 외부 토큰은 변경하지 않는다.
