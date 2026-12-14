-- 신규 운동 테이블이 모두 비어 있을 때만 되돌린다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;

-- 검사 중 동시 입력을 막고 소프트 삭제된 기록도 보호한다.
LOCK TABLE tb_wkt_ib, tb_wkt_set, tb_wkt_ex, tb_wkt_sess IN ACCESS EXCLUSIVE MODE;
DO '
BEGIN
    IF EXISTS (SELECT 1 FROM tb_wkt_sess)
       OR EXISTS (SELECT 1 FROM tb_wkt_ex)
       OR EXISTS (SELECT 1 FROM tb_wkt_set)
       OR EXISTS (SELECT 1 FROM tb_wkt_ib) THEN
        RAISE EXCEPTION ''운동 또는 인바디 기록이 있어 롤백을 중단합니다.'';
    END IF;
END';

-- 외부 의존성이 있으면 전체 트랜잭션을 중단한다.
DROP TABLE tb_wkt_ib, tb_wkt_set, tb_wkt_ex, tb_wkt_sess;
COMMIT;
