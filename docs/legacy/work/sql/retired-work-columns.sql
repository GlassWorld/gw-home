-- 2단계. WorkUnitMapper에서 use_cnt, last_used_at 조회를 없앤 API가 모든 인스턴스에 배포된 후 실행한다.
-- GitLab 연동만 제거한 버전에서는 실행하지 않는다. 오류 시 즉시 ROLLBACK한다.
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

-- 보고서 집계 컬럼만 제거한다. last_used_at 전용 인덱스와 use_cnt 기본값도 함께 제거된다.
ALTER TABLE ONLY home.tb_work_unit
    DROP COLUMN IF EXISTS use_cnt RESTRICT,
    DROP COLUMN IF EXISTS last_used_at RESTRICT;

-- 0이면 두 컬럼이 제거된 상태다. 업무 사용 여부를 나타내는 use_yn은 그대로 유지한다.
SELECT count(*) AS remaining_columns
FROM pg_catalog.pg_attribute
WHERE attrelid = 'home.tb_work_unit'::regclass
  AND attname IN ('use_cnt', 'last_used_at')
  AND NOT attisdropped;

COMMIT;
