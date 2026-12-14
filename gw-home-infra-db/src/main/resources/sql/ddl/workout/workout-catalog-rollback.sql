-- 기본 목록 이외의 데이터가 있으면 삭제를 중단한다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;
LOCK TABLE tb_wkt_ex_mst, tb_wkt_cat IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM tb_wkt_cat WHERE created_by <> 'system' OR updated_by IS NOT NULL
        OR del_at IS NOT NULL OR updated_at <> created_at OR cat_cd NOT IN ('chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio'))
       OR EXISTS (SELECT 1 FROM tb_wkt_ex_mst WHERE created_by <> 'system' OR updated_by IS NOT NULL
        OR del_at IS NOT NULL OR updated_at <> created_at OR icon_key NOT IN (
            'bench', 'chest-press', 'dumbbell-bench', 'push-up',
            'lat-pulldown', 'seated-row', 'pull-up', 'assisted-pull-up', 'barbell-row',
            'shoulder-press', 'lateral-raise', 'front-raise',
            'curl', 'hammer-curl', 'pushdown',
            'squat', 'leg-press', 'leg-curl', 'leg-extension', 'lunge',
            'crunch', 'plank', 'leg-raise', 'knee-raise',
            'walk', 'run', 'cycle', 'stairs')) THEN
        RAISE EXCEPTION '사용자가 추가하거나 변경한 운동 목록이 있어 중단합니다.';
    END IF;
END $$;

-- 기록 테이블은 보존하고 목록만 제거한다.
DROP TABLE tb_wkt_ex_mst, tb_wkt_cat RESTRICT;
COMMIT;
