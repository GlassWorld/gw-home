-- 업무·일상 기능 폐기 전용이다. 대상 9개 테이블의 모든 행과 메모의 업무 연결이 영구 삭제된다.
-- 대시보드·메모·알림·기존 API의 참조를 제거한 버전으로 전환하고 백업을 검증한 뒤에만 실행한다.
-- 운동 설치 SQL과 독립된 작업이며 구버전 앱에는 적용하지 않는다.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- 메모 본문과 폴더는 보존하고 업무 연결 컬럼과 해당 외래 키만 제거한다.
ALTER TABLE home.tb_note DROP COLUMN work_unit_idx RESTRICT;

-- 업무 알림 이력부터 예약, 설정, 할 일, 업무 순으로 제거한다.
DROP TABLE home.tb_wrk_ntf_dlvr RESTRICT;
DROP TABLE home.tb_wrk_todo_rmd RESTRICT;
DROP TABLE home.tb_wrk_ntf_stg RESTRICT;
DROP TABLE home.tb_wrk_todo RESTRICT;
DROP TABLE home.tb_work_unit RESTRICT;

-- 매일 체크와 일반 일상 할 일을 각각 자식 테이블부터 제거한다.
DROP TABLE home.tb_lf_daily_check RESTRICT;
DROP TABLE home.tb_lf_daily RESTRICT;
DROP TABLE home.tb_lf_todo RESTRICT;
DROP TABLE home.tb_lf_todo_cat RESTRICT;

COMMIT;
