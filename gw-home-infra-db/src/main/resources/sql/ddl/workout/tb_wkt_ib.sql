-- 인바디 측정 이력을 저장한다.
CREATE TABLE tb_wkt_ib (
    wkt_ib_idx BIGSERIAL PRIMARY KEY,
    wkt_ib_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    msr_dt DATE NOT NULL,
    msr_at TIMESTAMPTZ,
    dev_nm VARCHAR(100),
    cond_cd VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN' CHECK (cond_cd IN ('BEFORE', 'AFTER', 'UNKNOWN')),
    memo TEXT,
    wt_kg NUMERIC(6,2) CHECK (wt_kg > 0 AND wt_kg <> 'NaN'::numeric),
    smm_kg NUMERIC(6,2) CHECK (smm_kg >= 0 AND smm_kg <> 'NaN'::numeric),
    fat_kg NUMERIC(6,2) CHECK (fat_kg >= 0 AND fat_kg <> 'NaN'::numeric),
    pbf_pct NUMERIC(5,2) CHECK (pbf_pct >= 0 AND pbf_pct <= 100),
    bmi NUMERIC(5,2) CHECK (bmi > 0 AND bmi <> 'NaN'::numeric),
    bmr_kcal INT CHECK (bmr_kcal > 0),
    vfl INT CHECK (vfl >= 0),
    score INT CHECK (score >= 0),
    whr NUMERIC(5,3) CHECK (whr >= 0 AND whr <> 'NaN'::numeric),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ,
    CHECK (num_nonnulls(wt_kg, smm_kg, fat_kg, pbf_pct, bmi, bmr_kcal, vfl, score, whr) > 0)
);

-- 같은 날 재측정을 허용하고 계정별 최근 측정값을 조회한다.
CREATE INDEX ix_wkt_ib_day ON tb_wkt_ib (mbr_acct_idx, msr_dt DESC, msr_at DESC NULLS LAST, wkt_ib_idx DESC) WHERE del_at IS NULL;

-- 인바디 측정 이력의 항목과 단위를 명시한다.
COMMENT ON TABLE tb_wkt_ib IS '인바디 측정 이력';
COMMENT ON COLUMN tb_wkt_ib.wkt_ib_idx IS '인바디 측정 이력 PK';
COMMENT ON COLUMN tb_wkt_ib.wkt_ib_uuid IS '인바디 측정 이력 UUID';
COMMENT ON COLUMN tb_wkt_ib.mbr_acct_idx IS '소유 계정 PK';
COMMENT ON COLUMN tb_wkt_ib.msr_dt IS '측정지 기준 측정일';
COMMENT ON COLUMN tb_wkt_ib.msr_at IS '측정 일시, 시각 미상은 NULL';
COMMENT ON COLUMN tb_wkt_ib.dev_nm IS '측정 기기명';
COMMENT ON COLUMN tb_wkt_ib.cond_cd IS '측정 조건 BEFORE 운동 전, AFTER 운동 후, UNKNOWN 미상';
COMMENT ON COLUMN tb_wkt_ib.memo IS '측정 메모';
COMMENT ON COLUMN tb_wkt_ib.wt_kg IS '체중(kg)';
COMMENT ON COLUMN tb_wkt_ib.smm_kg IS '골격근량(kg)';
COMMENT ON COLUMN tb_wkt_ib.fat_kg IS '체지방량(kg)';
COMMENT ON COLUMN tb_wkt_ib.pbf_pct IS '체지방률(%)';
COMMENT ON COLUMN tb_wkt_ib.bmi IS '체질량지수(kg/m²)';
COMMENT ON COLUMN tb_wkt_ib.bmr_kcal IS '기초대사량(kcal/일)';
COMMENT ON COLUMN tb_wkt_ib.vfl IS '내장지방 레벨';
COMMENT ON COLUMN tb_wkt_ib.score IS '인바디 점수';
COMMENT ON COLUMN tb_wkt_ib.whr IS '허리와 엉덩이 둘레 비율';
COMMENT ON COLUMN tb_wkt_ib.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_ib.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_ib.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_ib.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_ib.del_at IS '삭제 일시';
