BEGIN;
SET LOCAL search_path TO home;
-- 활성 키가 있으면 폐기 전까지 롤백을 중단한다.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM tb_wkt_api_key WHERE del_at IS NULL) THEN
        RAISE EXCEPTION '활성 운동 API 키를 먼저 폐기하세요.';
    END IF;
END $$;
-- 이 테이블의 폐기 이력만 제거한다.
DROP TABLE tb_wkt_api_key;
COMMIT;
