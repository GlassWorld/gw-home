BEGIN;
SET LOCAL search_path TO home;
-- 본인의 운동 계획 규칙만 저장하며 계정별 활성 문서는 하나로 제한한다.
CREATE TABLE tb_wkt_rule (
    wkt_rule_idx BIGSERIAL PRIMARY KEY,
    wkt_rule_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    rule_txt VARCHAR(20000) NOT NULL CHECK (rule_txt ~ '[^[:space:]]'),
    created_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_by VARCHAR(100),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    del_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX ux_wkt_rule_active ON tb_wkt_rule(mbr_acct_idx) WHERE del_at IS NULL;
COMMIT;
