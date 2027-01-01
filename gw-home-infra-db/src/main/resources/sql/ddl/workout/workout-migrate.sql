-- 기존 home 스키마에 운동 테이블을 한 번만 설치한다. 이름 충돌 시 전체 변경을 취소한다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;

-- 운동 회차을 저장한다.
CREATE TABLE tb_wkt_sess (
    wkt_sess_idx BIGSERIAL PRIMARY KEY,
    wkt_sess_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    wkt_dt DATE NOT NULL,
    sess_no INT NOT NULL CHECK (sess_no > 0),
    cond_memo TEXT,
    memo TEXT,
    next_memo TEXT,
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ,
    UNIQUE (wkt_sess_idx, mbr_acct_idx)
);

-- 같은 날의 여러 회차를 구분하고 삭제된 번호의 재사용을 허용한다.
CREATE UNIQUE INDEX ux_wkt_sess_day ON tb_wkt_sess (mbr_acct_idx, wkt_dt, sess_no) WHERE del_at IS NULL;

-- 운동 회차의 항목과 단위를 명시한다.
COMMENT ON TABLE tb_wkt_sess IS '운동 회차';
COMMENT ON COLUMN tb_wkt_sess.wkt_sess_idx IS '운동 회차 PK';
COMMENT ON COLUMN tb_wkt_sess.wkt_sess_uuid IS '운동 회차 UUID';
COMMENT ON COLUMN tb_wkt_sess.mbr_acct_idx IS '소유 계정 PK';
COMMENT ON COLUMN tb_wkt_sess.wkt_dt IS '운동일';
COMMENT ON COLUMN tb_wkt_sess.sess_no IS '당일 회차 번호';
COMMENT ON COLUMN tb_wkt_sess.cond_memo IS '컨디션과 통증 메모';
COMMENT ON COLUMN tb_wkt_sess.memo IS '운동 메모';
COMMENT ON COLUMN tb_wkt_sess.next_memo IS '다음 운동 계획';
COMMENT ON COLUMN tb_wkt_sess.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_sess.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_sess.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_sess.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_sess.del_at IS '삭제 일시';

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

-- 근력 운동 세트를 저장한다.
CREATE TABLE tb_wkt_set (
    wkt_set_idx BIGSERIAL PRIMARY KEY,
    wkt_set_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    wkt_ex_idx BIGINT NOT NULL,
    kind_cd VARCHAR(20) NOT NULL DEFAULT 'STRENGTH' CHECK (kind_cd = 'STRENGTH'),
    set_no INT NOT NULL CHECK (set_no > 0),
    wt_cd VARCHAR(20) NOT NULL CHECK (wt_cd IN ('TOTAL', 'PAIR', 'PER_HAND', 'BODY', 'ASSIST')),
    wt_kg NUMERIC(7,2) CHECK (wt_kg >= 0 AND wt_kg <> 'NaN'::numeric),
    reps INT CHECK (reps > 0),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ,
    FOREIGN KEY (wkt_ex_idx, mbr_acct_idx, kind_cd) REFERENCES tb_wkt_ex(wkt_ex_idx, mbr_acct_idx, kind_cd),
    CHECK (wt_cd <> 'BODY' OR wt_kg IS NULL)
);

-- 활성 세트의 번호 중복을 차단한다.
CREATE UNIQUE INDEX ux_wkt_set_no ON tb_wkt_set (wkt_ex_idx, set_no) WHERE del_at IS NULL;

-- 근력 운동 세트의 항목과 단위를 명시한다.
COMMENT ON TABLE tb_wkt_set IS '근력 운동 세트';
COMMENT ON COLUMN tb_wkt_set.wkt_set_idx IS '근력 운동 세트 PK';
COMMENT ON COLUMN tb_wkt_set.wkt_set_uuid IS '근력 운동 세트 UUID';
COMMENT ON COLUMN tb_wkt_set.mbr_acct_idx IS '소유 계정 PK';
COMMENT ON COLUMN tb_wkt_set.wkt_ex_idx IS '수행 종목 PK';
COMMENT ON COLUMN tb_wkt_set.kind_cd IS '유산소 종목에 세트를 연결하지 못하도록 복합 외래 키에 사용하는 고정값';
COMMENT ON COLUMN tb_wkt_set.set_no IS '종목 내 세트 번호';
COMMENT ON COLUMN tb_wkt_set.wt_cd IS '중량 기준 TOTAL 전체, PAIR 양손 동시 한 손 기준, PER_HAND 한 손 방식 미상, BODY 맨몸, ASSIST 보조';
COMMENT ON COLUMN tb_wkt_set.wt_kg IS '표시 중량(kg), 미확인과 맨몸은 NULL';
COMMENT ON COLUMN tb_wkt_set.reps IS '반복 횟수, 미확인은 NULL';
COMMENT ON COLUMN tb_wkt_set.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_set.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_set.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_set.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_set.del_at IS '삭제 일시';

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

COMMIT;
