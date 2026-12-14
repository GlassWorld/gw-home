-- 운동 종목 목록만 설치하며 기존 운동 기록은 변경하지 않는다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;

-- 공통 운동 분류를 저장한다.
CREATE TABLE IF NOT EXISTS tb_wkt_cat (
    wkt_cat_idx BIGSERIAL PRIMARY KEY,
    wkt_cat_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    cat_cd VARCHAR(30) NOT NULL UNIQUE,
    cat_nm VARCHAR(30) NOT NULL,
    sort_ord INT NOT NULL CHECK (sort_ord > 0),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ
);

-- 공통 운동 분류의 식별자와 노출 기준을 설명한다.
COMMENT ON TABLE tb_wkt_cat IS '공통 운동 분류';
COMMENT ON COLUMN tb_wkt_cat.wkt_cat_idx IS '공통 운동 분류 PK';
COMMENT ON COLUMN tb_wkt_cat.wkt_cat_uuid IS '공통 운동 분류 UUID';
COMMENT ON COLUMN tb_wkt_cat.cat_cd IS '분류 코드';
COMMENT ON COLUMN tb_wkt_cat.cat_nm IS '분류명';
COMMENT ON COLUMN tb_wkt_cat.sort_ord IS '표시 순서';
COMMENT ON COLUMN tb_wkt_cat.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_cat.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_cat.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_cat.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_cat.del_at IS '삭제 일시';

-- 공통 운동 종목을 저장한다.
CREATE TABLE IF NOT EXISTS tb_wkt_ex_mst (
    wkt_ex_mst_idx BIGSERIAL PRIMARY KEY,
    wkt_ex_mst_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    wkt_cat_idx BIGINT NOT NULL REFERENCES tb_wkt_cat(wkt_cat_idx),
    ex_nm VARCHAR(100) NOT NULL UNIQUE,
    icon_key VARCHAR(60) NOT NULL UNIQUE CHECK (icon_key ~ '^[a-z][a-z0-9-]*$'),
    kind_cd VARCHAR(20) NOT NULL CHECK (kind_cd IN ('STRENGTH', 'CARDIO')),
    wt_cd VARCHAR(20) CHECK ((kind_cd = 'CARDIO' AND wt_cd IS NULL) OR
        (kind_cd = 'STRENGTH' AND wt_cd IS NOT NULL AND wt_cd IN ('TOTAL','BODY','PAIR','PER_HAND','ASSIST'))),
    sort_ord INT NOT NULL CHECK (sort_ord > 0),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ
);

-- 공통 운동 종목의 식별자와 노출 기준을 설명한다.
COMMENT ON TABLE tb_wkt_ex_mst IS '공통 운동 종목';
COMMENT ON COLUMN tb_wkt_ex_mst.wkt_ex_mst_idx IS '공통 운동 종목 PK';
COMMENT ON COLUMN tb_wkt_ex_mst.wkt_ex_mst_uuid IS '공통 운동 종목 UUID';
COMMENT ON COLUMN tb_wkt_ex_mst.wkt_cat_idx IS '운동 분류 PK';
COMMENT ON COLUMN tb_wkt_ex_mst.ex_nm IS '기본 종목명';
COMMENT ON COLUMN tb_wkt_ex_mst.icon_key IS 'SVG 심볼 키';
COMMENT ON COLUMN tb_wkt_ex_mst.kind_cd IS '근력 또는 유산소';
COMMENT ON COLUMN tb_wkt_ex_mst.wt_cd IS '근력 운동 기본 중량 기준';
COMMENT ON COLUMN tb_wkt_ex_mst.sort_ord IS '표시 순서';
COMMENT ON COLUMN tb_wkt_ex_mst.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_ex_mst.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_ex_mst.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_ex_mst.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_ex_mst.del_at IS '삭제 일시';

-- 분류별 활성 종목을 정해진 순서로 나열한다.
CREATE INDEX IF NOT EXISTS ix_wkt_ex_mst_cat_ord ON tb_wkt_ex_mst(wkt_cat_idx, sort_ord) WHERE del_at IS NULL;

-- 이미 등록된 분류의 변경 사항은 보존한다.
INSERT INTO tb_wkt_cat (cat_cd, cat_nm, sort_ord, created_by) VALUES
    ('chest', '가슴', 1, 'system'),
    ('back', '등', 2, 'system'),
    ('shoulders', '어깨', 3, 'system'),
    ('arms', '팔', 4, 'system'),
    ('legs', '하체', 5, 'system'),
    ('core', '복근', 6, 'system'),
    ('cardio', '유산소', 7, 'system')
ON CONFLICT (cat_cd) DO NOTHING;

-- 종목명·아이콘 키는 고정하고 분류의 내부 키는 설치 환경에서 찾는다.
INSERT INTO tb_wkt_ex_mst (wkt_cat_idx, ex_nm, icon_key, kind_cd, wt_cd, sort_ord, created_by)
SELECT c.wkt_cat_idx, v.ex_nm, v.icon_key, v.kind_cd, v.wt_cd, v.sort_ord, 'system'
FROM (VALUES
    ('chest', '벤치프레스', 'bench', 'STRENGTH', 'TOTAL', 1),
    ('chest', '체스트 프레스', 'chest-press', 'STRENGTH', 'TOTAL', 2),
    ('chest', '덤벨 벤치프레스', 'dumbbell-bench', 'STRENGTH', 'PER_HAND', 3),
    ('chest', '푸시업', 'push-up', 'STRENGTH', 'BODY', 4),
    ('back', '랫풀다운', 'lat-pulldown', 'STRENGTH', 'TOTAL', 1),
    ('back', '시티드 로우', 'seated-row', 'STRENGTH', 'TOTAL', 2),
    ('back', '풀업', 'pull-up', 'STRENGTH', 'BODY', 3),
    ('back', '보조 풀업', 'assisted-pull-up', 'STRENGTH', 'ASSIST', 4),
    ('back', '바벨 로우', 'barbell-row', 'STRENGTH', 'TOTAL', 5),
    ('shoulders', '숄더 프레스', 'shoulder-press', 'STRENGTH', 'TOTAL', 1),
    ('shoulders', '사이드 레터럴 레이즈', 'lateral-raise', 'STRENGTH', 'PER_HAND', 2),
    ('shoulders', '프런트 레이즈', 'front-raise', 'STRENGTH', 'PER_HAND', 3),
    ('arms', '덤벨 컬', 'curl', 'STRENGTH', 'PER_HAND', 1),
    ('arms', '해머 컬', 'hammer-curl', 'STRENGTH', 'PER_HAND', 2),
    ('arms', '트라이셉스 푸시다운', 'pushdown', 'STRENGTH', 'TOTAL', 3),
    ('legs', '스쿼트', 'squat', 'STRENGTH', 'TOTAL', 1),
    ('legs', '레그 프레스', 'leg-press', 'STRENGTH', 'TOTAL', 2),
    ('legs', '레그 컬', 'leg-curl', 'STRENGTH', 'TOTAL', 3),
    ('legs', '레그 익스텐션', 'leg-extension', 'STRENGTH', 'TOTAL', 4),
    ('legs', '런지', 'lunge', 'STRENGTH', 'BODY', 5),
    ('core', '크런치', 'crunch', 'STRENGTH', 'BODY', 1),
    ('core', '플랭크', 'plank', 'STRENGTH', 'BODY', 2),
    ('core', '레그 레이즈', 'leg-raise', 'STRENGTH', 'BODY', 3),
    ('core', '플라잉 니', 'knee-raise', 'STRENGTH', 'BODY', 4),
    ('cardio', '걷기', 'walk', 'CARDIO', NULL, 1),
    ('cardio', '달리기', 'run', 'CARDIO', NULL, 2),
    ('cardio', '사이클', 'cycle', 'CARDIO', NULL, 3),
    ('cardio', '계단 오르기', 'stairs', 'CARDIO', NULL, 4)
) AS v(cat_cd, ex_nm, icon_key, kind_cd, wt_cd, sort_ord)
JOIN tb_wkt_cat c ON c.cat_cd = v.cat_cd
ON CONFLICT (icon_key) DO NOTHING;

COMMIT;
