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
