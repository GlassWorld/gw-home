# AI 문서 및 스킬 정합성 검토

## 2026-11-28 후속 검토

### Scope

- AI 작업 규칙·스킬·작업 문서와 관련 API 구현·빌드 정의를 대조한다.
- [후속 개선 계획](../../todo/common/todo-ai-doc-restructure.md)에 따라 문서와 기존 스킬을 수정한다.

### Summary

- 진입점과 인덱스 구조는 유지한다. API·스킬 예제 정정 → DB 체크리스트 연결 → 검증 기준 보강 → 요약·중복 정리 순으로 개선한다.

### Findings or Scores

- API 문서는 snake_case를 선언하면서 페이징 JSON과 직접 fetch 예제에 화면용 camelCase 타입을 사용했다. 실제 `use-board.ts`는 응답을 변환한다.
- `create-page`는 페이지를 0부터 시작하고, `create-service`에는 필수 역할 주석과 시작·성공·실패 로그가 빠져 있었다.
- DB 변경 체크리스트는 구 `TASK_ROUTER.md`에만 남아 현재 라우팅에서 놓치기 쉬웠다.
- 작업 라우팅과 템플릿에 변경 유형별 검증 및 미실행 사유 기록 기준이 부족했다.
- 프로젝트 요약에 work·life·vault·notice가 없고 JDBC 드라이버 버전을 DB 서버 버전처럼 표기했다. CORE_RULES의 변환·주석·로그 규칙과 README 작업 경로도 정리가 필요했다.
- 수치 점수와 AI 성능·토큰 효율은 측정하지 않았다.

### Recommended Next Actions

1. 승인된 범위의 문서·스킬 변경 반영 완료. 상세 검증과 미실행 항목은 [후속 개선 계획](../../todo/common/todo-ai-doc-restructure.md)의 Verification에 기록했다.
2. 향후 API 계약·의존성·도메인 변경 시 연결된 예제와 요약을 함께 갱신한다.

### Verification

- 상대 링크·앵커 및 스킬 frontmatter 대체 검사 통과. 기본 Python 검증기는 PyYAML 미설치로 미실행이다.
- API 문서 예제의 TypeScript strict 및 모의 응답 성공·빈 목록·null·오류 검증 통과.
- 앱 실행·전체 빌드·DB 적용 검증과 AI 성능 측정은 포함하지 않았다.

## 2026-10-25 작업 이력 정리 검수

- 정리일: 2026-10-25
- 상태: 기존 검토의 구 경로·오래된 작업 상태 문제 정리 완료. .ai 규칙 자체는 변경하지 않았다.

## Scope

- [재구성 계획](../../todo/common/todo-ai-doc-restructure.md), [2차 압축 계획](../../todo/common/todo-ai-doc-refinement.md)과 이 검토 문서의 현재 상태·참조를 정리한다.

## Summary

- 인덱스 구조는 `0aea459`에 이미 반영됐지만 계획 문서가 구 TASK_ROUTER·SKILL_INDEX 작업을 미완료처럼 설명하고 있었다. 재구성 완료와 구 압축안의 승계를 명시했다.
- 이전 Linux 절대경로·오래된 줄 번호 링크를 저장소 상대경로로 바꿨다. 과거 7.9/10 평가는 당시 작업 문서 불일치를 평가한 기록이며 현재 점수로 재사용하지 않는다.

## Findings or Scores

- [AGENTS](../../../.ai/AGENTS.md)는 진입 순서와 우선순위를 정한다.
- [routing](../../../.ai/index/routing.md), [work-docs](../../../.ai/index/work-docs.md), [references](../../../.ai/index/references.md), [skills](../../../.ai/index/skills.md), [doc-ops](../../../.ai/index/doc-ops.md)의 실제 경로를 확인했다.
- 작업 문서는 현재 경로를 가리키며 폐기 파일의 재생성·수정 계획을 종료했다.
- 코어 문서 토큰 수·효율과 새 점수는 이번에 측정하지 않았다. 스킬 후보를 실제 구현 완료로 표시하지 않는다.

## Recommended Next Actions

1. 후속 작업은 현재 AGENTS → index 진입 순서를 따른다.
2. 커밋 시 관련 review/todo의 구현·검증·배포 상태를 함께 정리한다.
3. 추가 구조 변경이나 스킬 구현은 별도 요청 범위에서 검토한다.
