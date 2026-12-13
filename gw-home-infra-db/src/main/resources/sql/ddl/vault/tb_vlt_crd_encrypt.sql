-- 기존 DB 전용. 구버전 앱을 중지하고 복구 가능한 백업과 전용 키를 확보한다.
-- 첫 검증은 마지막 COMMIT 대신 ROLLBACK으로 실행한다. 오류가 나면 즉시 ROLLBACK한다.
BEGIN;

-- 키 입력은 아래 한 곳만 한다. 작은따옴표 사이에 앱의 VAULT_ENCRYPTION_KEY 값만 넣는다.
-- 실제 키가 들어간 SQL을 파일에 저장하지 않는다. SQL 기록과 서버 로그에 키가 남지 않는지 확인한다.
SET LOCAL gw.vault_key = '';

SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL row_security = off;

-- 잘못된 입력은 금고 테이블을 잠그기 전에 거부한다. 임시 테이블에는 참·거짓만 기록한다.
CREATE TEMP TABLE vlt_key_check (
    ok boolean NOT NULL CONSTRAINT vlt_key_valid CHECK (ok)
) ON COMMIT DROP;

INSERT INTO pg_temp.vlt_key_check (ok)
SELECT CASE WHEN length(encoded) = 88 AND encoded SIMILAR TO '[A-Za-z0-9+/]{86}=='
            THEN replace(encode(decode(encoded, 'base64'), 'base64'), E'\n', '') = encoded
            ELSE false END
FROM (SELECT current_setting('gw.vault_key', true) AS encoded) AS supplied;

-- 기존 확장 스키마를 우선 사용한다.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;
SELECT set_config('search_path', format('pg_catalog, %I, pg_temp', n.nspname), true) AS crypto_path
FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
WHERE e.extname = 'pgcrypto';

-- 기존 행과 전환 표식을 잠금 안에서 확인한다. 일부만 적용된 스키마에서는 중단한다.
LOCK TABLE home.tb_vlt_crd IN ACCESS EXCLUSIVE MODE;
CREATE TEMP TABLE vlt_run (
    encrypted boolean NOT NULL,
    protected boolean NOT NULL,
    total_rows bigint NOT NULL,
    verified_rows bigint,
    converted_rows bigint,
    matched_rows bigint,
    CONSTRAINT vlt_schema_complete CHECK (encrypted = protected),
    CONSTRAINT vlt_all_verified CHECK (verified_rows = total_rows),
    CONSTRAINT vlt_all_converted CHECK (converted_rows = CASE WHEN encrypted THEN 0 ELSE total_rows END),
    CONSTRAINT vlt_stored_matches CHECK (matched_rows = total_rows)
) ON COMMIT DROP;

INSERT INTO pg_temp.vlt_run (encrypted, protected, total_rows)
SELECT EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'home.tb_vlt_crd'::regclass
               AND attname = 'pwd_kid' AND NOT attisdropped),
       EXISTS (SELECT FROM pg_constraint WHERE conrelid = 'home.tb_vlt_crd'::regclass
               AND conname = 'ck_vlt_crd_pwd_jwe' AND contype = 'c' AND convalidated),
       count(*)
FROM home.tb_vlt_crd;

-- 최초 전환 중에만 키 식별자가 비어 있을 수 있다. 이미 전환된 열과 제약은 유지한다.
ALTER TABLE home.tb_vlt_crd ADD COLUMN IF NOT EXISTS pwd_kid varchar(64)
    CONSTRAINT ck_vlt_crd_pwd_jwe CHECK (pwd_kid IS NULL OR (
        pwd_kid SIMILAR TO '[0-9a-f]{64}'
        AND pwd SIMILAR TO '[A-Za-z0-9_-]+[.][.][A-Za-z0-9_-]{22}[.][A-Za-z0-9_-]{22,}[.][A-Za-z0-9_-]{43}'
    ));

-- 임시 테이블에는 검증된 암호문과 행 식별자만 저장한다.
CREATE TEMP TABLE vlt_verified (
    id bigint PRIMARY KEY,
    uuid uuid NOT NULL,
    owner_id bigint NOT NULL,
    kid text NOT NULL,
    jwe text NOT NULL
) ON COMMIT DROP;

-- 현재 트랜잭션의 전용 키를 두 부분으로 나눠 사용한다.
WITH material AS MATERIALIZED (
    SELECT decode(current_setting('gw.vault_key'), 'base64') AS raw_key
), keys AS MATERIALIZED (
    SELECT substr(raw_key, 1, 32) AS mac_key, substr(raw_key, 33, 32) AS aes_key,
           encode(sha256(raw_key), 'hex') AS kid,
           translate(encode(convert_to('{"alg":"dir","enc":"A256CBC-HS512"}', 'UTF8'), 'base64'), '=', '') AS hdr,
           translate(encode(convert_to('{"enc":"A256CBC-HS512","alg":"dir"}', 'UTF8'), 'base64'), '=', '') AS alt_hdr
    FROM material
), source_rows AS (
    -- 삭제 표시 행까지 모두 포함한다. 사용자 원문에 특정 접두사가 있어도 최초 전환에서 제외하지 않는다.
    SELECT c.tb_vlt_crd_idx AS id, c.tb_vlt_crd_uuid AS uuid, c.mbr_acct_idx AS owner_id,
           c.pwd, c.pwd_kid, r.encrypted,
           convert_to('gw-vault:v1:' || c.mbr_acct_idx || ':' || c.tb_vlt_crd_uuid || E'\n', 'UTF8') AS ctx
    FROM home.tb_vlt_crd c CROSS JOIN pg_temp.vlt_run r
), fresh AS MATERIALIZED (
    -- 행마다 IV를 한 번만 생성한다. 재실행 시에는 암호화하지 않는다.
    SELECT id, ctx || convert_to(pwd, 'UTF8') AS original, gen_random_bytes(16) AS iv
    FROM source_rows WHERE NOT encrypted
), sealed AS MATERIALIZED (
    SELECT f.id, f.iv, convert_to(k.hdr, 'UTF8') AS aad,
           encrypt_iv(f.original, k.aes_key, f.iv, 'aes-cbc/pad:pkcs') AS cipher
    FROM fresh f CROSS JOIN keys k
), candidates AS (
    -- RFC 7518 A256CBC-HS512로 인증 태그를 만들고 JWE 형식으로 조립한다.
    SELECT s.id, k.kid, k.hdr || '..' ||
           translate(encode(s.iv, 'base64'), E'+/=\n\r', '-_') || '.' ||
           translate(encode(s.cipher, 'base64'), E'+/=\n\r', '-_') || '.' ||
           translate(encode(substr(hmac(s.aad || s.iv || s.cipher || int8send(bit_length(s.aad)::bigint),
                                        k.mac_key, 'sha512'), 1, 32), 'base64'), E'+/=\n\r', '-_') AS jwe
    FROM sealed s CROSS JOIN keys k
    UNION ALL
    SELECT id, pwd_kid, pwd FROM source_rows WHERE encrypted
), parts AS (
    SELECT c.*, string_to_array(c.jwe, '.') AS p FROM candidates c
), parsed AS MATERIALIZED (
    -- 앱과 SQL이 사용하는 두 헤더 순서를 허용한다.
    SELECT a.*, convert_to(p[1], 'UTF8') AS aad,
           decode(translate(p[3], '-_', '+/') || '==', 'base64') AS iv,
           decode(translate(p[4], '-_', '+/') || repeat('=', (4 - length(p[4]) % 4) % 4), 'base64') AS cipher
    FROM parts a CROSS JOIN keys k
    WHERE a.kid = k.kid AND cardinality(p) = 5 AND p[1] IN (k.hdr, k.alt_hdr)
      AND p[2] = '' AND length(p[3]) = 22
), authenticated AS MATERIALIZED (
    -- 인증을 통과한 행만 다음 단계에서 복호화한다.
    SELECT a.id, a.kid, a.jwe, a.iv, a.cipher
    FROM parsed a CROSS JOIN keys k
    WHERE octet_length(a.iv) = 16
      AND a.p[5] = translate(encode(substr(hmac(a.aad || a.iv || a.cipher || int8send(bit_length(a.aad)::bigint),
                                              k.mac_key, 'sha512'), 1, 32), 'base64'), E'+/=\n\r', '-_')
), decoded AS (
    SELECT a.id, a.kid, a.jwe, decrypt_iv(a.cipher, k.aes_key, a.iv, 'aes-cbc/pad:pkcs') AS payload
    FROM authenticated a CROSS JOIN keys k
)
INSERT INTO pg_temp.vlt_verified (id, uuid, owner_id, kid, jwe)
SELECT r.id, r.uuid, r.owner_id, d.kid, d.jwe
FROM source_rows r JOIN decoded d USING (id)
WHERE CASE WHEN r.encrypted THEN substr(d.payload, 1, octet_length(r.ctx)) = r.ctx
           ELSE d.payload = r.ctx || convert_to(r.pwd, 'UTF8') END;

-- 원본 테이블에 쓰기 전에 트랜잭션 내부의 키 설정을 비운다.
SET LOCAL gw.vault_key TO DEFAULT;

-- 한 행이라도 누락되면 vlt_all_verified 제약으로 원본 갱신 전에 중단한다.
UPDATE pg_temp.vlt_run SET verified_rows = (SELECT count(*) FROM pg_temp.vlt_verified);

-- 소유자와 UUID까지 일치하는 최초 전환 행만 수정한다.
WITH changed AS (
    UPDATE home.tb_vlt_crd c SET pwd = v.jwe, pwd_kid = v.kid
    FROM pg_temp.vlt_verified v CROSS JOIN pg_temp.vlt_run r
    WHERE NOT r.encrypted AND c.tb_vlt_crd_idx = v.id
      AND c.tb_vlt_crd_uuid = v.uuid AND c.mbr_acct_idx = v.owner_id
    RETURNING 1
)
UPDATE pg_temp.vlt_run SET converted_rows = (SELECT count(*) FROM changed);

-- 저장 결과를 다시 읽고 검증된 암호문과 바이트 단위로 대조한다. 행 추가·삭제도 거부한다.
UPDATE pg_temp.vlt_run
SET matched_rows = (
    SELECT CASE WHEN count(*) = count(v.id) THEN count(*) ELSE -1 END
    FROM home.tb_vlt_crd c
    LEFT JOIN pg_temp.vlt_verified v
      ON c.tb_vlt_crd_idx = v.id AND c.tb_vlt_crd_uuid = v.uuid AND c.mbr_acct_idx = v.owner_id
     AND c.pwd_kid = v.kid AND convert_to(c.pwd, 'UTF8') = convert_to(v.jwe, 'UTF8')
);

-- 키 식별자를 필수로 만들고 검증 결과만 반환한다.
ALTER TABLE home.tb_vlt_crd ALTER COLUMN pwd_kid SET NOT NULL;
COMMENT ON COLUMN home.tb_vlt_crd.pwd IS '비밀번호 JWE 암호문';
COMMENT ON COLUMN home.tb_vlt_crd.pwd_kid IS '금고 전용 키 식별자 (SHA-256)';
SELECT total_rows, converted_rows, verified_rows FROM pg_temp.vlt_run;
COMMIT;
