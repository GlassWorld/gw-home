-- 기록된 수치가 있으면 삭제를 거부한다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;

-- 검사와 삭제 사이의 동시 입력을 차단한다.
LOCK TABLE tb_wkt_ex IN ACCESS EXCLUSIVE MODE;
DO 'BEGIN
    IF EXISTS (SELECT 1 FROM tb_wkt_ex WHERE cal_kcal IS NOT NULL OR spd_kmh IS NOT NULL OR hr_bpm IS NOT NULL) THEN
        RAISE EXCEPTION ''유산소 측정값이 있어 롤백할 수 없습니다.'';
    END IF;
END';

-- 데이터가 없는 선택 열만 제거한다.
ALTER TABLE tb_wkt_ex DROP COLUMN cal_kcal, DROP COLUMN spd_kmh, DROP COLUMN hr_bpm;
COMMIT;
