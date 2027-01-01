-- 회차별 수행 종목을 저장한다.
CREATE TABLE tb_wkt_ex (
    wkt_ex_idx BIGSERIAL PRIMARY KEY,
    wkt_ex_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    wkt_sess_idx BIGINT NOT NULL,
    sort_ord INT NOT NULL CHECK (sort_ord > 0),
    ex_nm VARCHAR(100) NOT NULL CHECK (btrim(ex_nm) <> ''),
    eqp_nm VARCHAR(100),
    part_cd VARCHAR(30),
    kind_cd VARCHAR(20) NOT NULL CHECK (kind_cd IN ('STRENGTH', 'CARDIO')),
    dur_sec INT CHECK (dur_sec > 0),
    dist_km NUMERIC(8,3) CHECK (dist_km > 0 AND dist_km <> 'NaN'::numeric),
    cal_kcal INT CHECK (kind_cd = 'CARDIO' AND cal_kcal >= 0 OR cal_kcal IS NULL),
    spd_kmh NUMERIC(6,3) CHECK (kind_cd = 'CARDIO' AND spd_kmh > 0 AND spd_kmh <> 'NaN'::numeric OR spd_kmh IS NULL),
    hr_bpm SMALLINT CHECK (kind_cd = 'CARDIO' AND hr_bpm BETWEEN 1 AND 999 OR hr_bpm IS NULL),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ,
    FOREIGN KEY (wkt_sess_idx, mbr_acct_idx) REFERENCES tb_wkt_sess(wkt_sess_idx, mbr_acct_idx),
    UNIQUE (wkt_ex_idx, mbr_acct_idx, kind_cd),
    CHECK ((kind_cd = 'CARDIO' AND dur_sec IS NOT NULL) OR (kind_cd = 'STRENGTH' AND dist_km IS NULL))
);

-- 활성 종목의 수행 순서 중복을 차단한다.
CREATE UNIQUE INDEX ux_wkt_ex_ord ON tb_wkt_ex (wkt_sess_idx, sort_ord) WHERE del_at IS NULL;

-- 회차별 수행 종목의 항목과 단위를 명시한다.
COMMENT ON TABLE tb_wkt_ex IS '회차별 수행 종목';
COMMENT ON COLUMN tb_wkt_ex.wkt_ex_idx IS '회차별 수행 종목 PK';
COMMENT ON COLUMN tb_wkt_ex.wkt_ex_uuid IS '회차별 수행 종목 UUID';
COMMENT ON COLUMN tb_wkt_ex.mbr_acct_idx IS '소유 계정 PK';
COMMENT ON COLUMN tb_wkt_ex.wkt_sess_idx IS '운동 회차 PK';
COMMENT ON COLUMN tb_wkt_ex.sort_ord IS '회차 내 수행 순서';
COMMENT ON COLUMN tb_wkt_ex.ex_nm IS '운동 종목명';
COMMENT ON COLUMN tb_wkt_ex.eqp_nm IS '기구명';
COMMENT ON COLUMN tb_wkt_ex.part_cd IS '주 운동 부위 코드, 미분류는 NULL';
COMMENT ON COLUMN tb_wkt_ex.kind_cd IS '운동 종류 STRENGTH 근력, CARDIO 유산소';
COMMENT ON COLUMN tb_wkt_ex.dur_sec IS '수행 시간(초)';
COMMENT ON COLUMN tb_wkt_ex.dist_km IS '이동 거리(km)';
COMMENT ON COLUMN tb_wkt_ex.cal_kcal IS '기기 표시 열량(kcal)';
COMMENT ON COLUMN tb_wkt_ex.spd_kmh IS '기기 표시 속도(km/h)';
COMMENT ON COLUMN tb_wkt_ex.hr_bpm IS '기기 표시 심박수(bpm), 미측정은 NULL';
COMMENT ON COLUMN tb_wkt_ex.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_ex.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_ex.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_ex.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_ex.del_at IS '삭제 일시';
