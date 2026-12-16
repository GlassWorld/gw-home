BEGIN;
SET LOCAL search_path TO home;
-- 계정별로 폐기되지 않은 운동 API 키 하나만 유지한다.
CREATE TABLE tb_wkt_api_key (
    wkt_api_key_idx BIGSERIAL PRIMARY KEY,
    wkt_api_key_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    key_hash VARCHAR(64) NOT NULL UNIQUE CHECK (key_hash ~ '^[0-9a-f]{64}$'),
    created_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_by VARCHAR(100),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ
);

-- 재발급 도중에도 계정별 활성 키 중복을 막는다.
CREATE UNIQUE INDEX ux_wkt_api_key_active ON tb_wkt_api_key(mbr_acct_idx) WHERE del_at IS NULL;
COMMIT;
