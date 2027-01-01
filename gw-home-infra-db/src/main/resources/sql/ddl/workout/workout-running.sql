-- 기존 운동 기록을 유지하며 유산소 측정값을 추가한다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;

-- 선택 수치는 유산소 종목에만 허용한다.
ALTER TABLE tb_wkt_ex
    ADD COLUMN cal_kcal INT CHECK (kind_cd = 'CARDIO' AND cal_kcal >= 0 OR cal_kcal IS NULL),
    ADD COLUMN spd_kmh NUMERIC(6,3) CHECK (kind_cd = 'CARDIO' AND spd_kmh > 0 AND spd_kmh <> 'NaN'::numeric OR spd_kmh IS NULL),
    ADD COLUMN hr_bpm SMALLINT CHECK (kind_cd = 'CARDIO' AND hr_bpm BETWEEN 1 AND 999 OR hr_bpm IS NULL);

-- 각 측정값의 단위를 명시한다.
COMMENT ON COLUMN tb_wkt_ex.cal_kcal IS '기기 표시 열량(kcal)';
COMMENT ON COLUMN tb_wkt_ex.spd_kmh IS '기기 표시 속도(km/h)';
COMMENT ON COLUMN tb_wkt_ex.hr_bpm IS '기기 표시 심박수(bpm), 미측정은 NULL';
COMMIT;
