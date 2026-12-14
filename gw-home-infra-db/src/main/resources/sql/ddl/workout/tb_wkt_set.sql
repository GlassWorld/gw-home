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
