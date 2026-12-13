-- 1단계. 보고서와 GitLab 연동을 제거한 API의 배포를 확인한 뒤에만 실행한다.
-- 오류 시 즉시 ROLLBACK한다. 사전 검증은 마지막 COMMIT을 ROLLBACK으로 변경한다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, pg_temp;

-- 대상 DB와 업무 기본 테이블을 확인한다. 조건이 다르면 트랜잭션을 중단한다.
CREATE TEMP TABLE retired_work_target (
    db_name name NOT NULL CHECK (db_name = 'gw'),
    work_table regclass NOT NULL,
    todo_table regclass NOT NULL
) ON COMMIT DROP;

INSERT INTO pg_temp.retired_work_target
VALUES (current_database(), to_regclass('home.tb_work_unit'), to_regclass('home.tb_wrk_todo'));

-- 종료된 7개 테이블만 제거한다. 외부 참조가 남아 있으면 전체 정리가 실패한다.
DROP TABLE IF EXISTS
    home.tb_wrk_dly_rpt_wrk_unit,
    home.tb_wrk_dly_rpt,
    home.tb_wrk_wkl_rpt,
    home.tb_wrk_unit_git_prj,
    home.tb_wrk_unit_git_cfg,
    home.tb_wrk_git_prj,
    home.tb_wrk_git_acct
RESTRICT;

-- 0이면 정리 대상이 모두 사라진 상태다. 검증본에서는 아래 결과 확인 후 변경을 취소한다.
SELECT count(*) AS remaining_tables
FROM pg_catalog.pg_class
WHERE relnamespace = 'home'::regnamespace
  AND relname IN ('tb_wrk_dly_rpt_wrk_unit', 'tb_wrk_dly_rpt', 'tb_wrk_wkl_rpt',
                  'tb_wrk_unit_git_prj', 'tb_wrk_unit_git_cfg', 'tb_wrk_git_prj', 'tb_wrk_git_acct');

COMMIT;
