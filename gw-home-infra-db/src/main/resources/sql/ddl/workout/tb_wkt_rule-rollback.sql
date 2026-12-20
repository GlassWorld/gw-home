BEGIN;
SET LOCAL search_path TO home;
-- 저장된 규칙이 있으면 제거를 중단하고 검사가 끝날 때까지 쓰기를 차단한다.
LOCK TABLE tb_wkt_rule IN ACCESS EXCLUSIVE MODE;
DO '
BEGIN
    IF EXISTS (SELECT 1 FROM tb_wkt_rule) THEN
        RAISE EXCEPTION ''저장된 운동 규칙이 있어 롤백을 중단합니다.'';
    END IF;
END';
DROP TABLE tb_wkt_rule;
COMMIT;
