-- PostgreSQL 15의 빈 home 스키마용 참고 스냅샷이다. 기존 DB에는 도메인별 마이그레이션을 사용한다.
-- 운동 기록, 인바디, 기본 분류·종목, API 키, 운동 규칙을 포함한다. 사용자 데이터는 복사하지 않는다.
-- 현재 환경의 테이블 정의를 따르며, 컬럼 설명은 문서용으로 보완한다.
BEGIN;
CREATE SCHEMA IF NOT EXISTS home;
SET LOCAL search_path TO home;
-- 달러 인용을 해석하지 않는 DB 클라이언트에서도 블록을 하나의 문장으로 처리한다.
DO '
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = ''home'' AND c.relkind IN (''r'', ''p'', ''v'', ''m'', ''f'')
    ) THEN
        RAISE EXCEPTION ''home 스키마가 비어 있지 않습니다. 기존 DB용 개별 마이그레이션을 사용하세요.'';
    END IF;
END';

-- 현재 환경과 같이 home에 pgcrypto를 설치한다. 이미 설치된 확장은 이동하지 않는다.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA home;

-- 계정과 로그인 보안 설정을 저장한다.
CREATE TABLE tb_mbr_acct (
    mbr_acct_idx   BIGSERIAL    PRIMARY KEY,
    mbr_acct_uuid  UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    lgn_id         VARCHAR(100) NOT NULL UNIQUE,
    pwd            VARCHAR(255) NOT NULL,
    email          VARCHAR(255) NOT NULL UNIQUE,
    role           VARCHAR(20)  NOT NULL DEFAULT 'USER',
    acct_stat      VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    lgn_fail_cnt   INT          NOT NULL DEFAULT 0,
    lck_yn         BOOLEAN      NOT NULL DEFAULT FALSE,
    lck_at         TIMESTAMPTZ,
    otp_enabled    BOOLEAN      NOT NULL DEFAULT FALSE,
    otp_required   BOOLEAN      NOT NULL DEFAULT TRUE,
    google_sub     VARCHAR(255),
    google_email   VARCHAR(255),
    google_linked_at TIMESTAMPTZ,
    otp_secret     TEXT,
    otp_fail_cnt   INT          NOT NULL DEFAULT 0,
    otp_last_failed_at TIMESTAMPTZ,
    created_by     VARCHAR(100) NOT NULL,
    updated_by     VARCHAR(100),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    del_at         TIMESTAMPTZ
);

-- 계정 조회 시 사용하는 활성 구글 연결의 중복을 방지한다.
CREATE UNIQUE INDEX ux_tb_mbr_acct_google_sub ON tb_mbr_acct (google_sub)
    WHERE google_sub IS NOT NULL AND del_at IS NULL;

COMMENT ON TABLE tb_mbr_acct IS '회원 계정';
COMMENT ON COLUMN tb_mbr_acct.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_mbr_acct.mbr_acct_uuid IS '회원 계정 UUID';
COMMENT ON COLUMN tb_mbr_acct.lgn_id IS '로그인 ID';
COMMENT ON COLUMN tb_mbr_acct.pwd IS '비밀번호 해시';
COMMENT ON COLUMN tb_mbr_acct.email IS '이메일';
COMMENT ON COLUMN tb_mbr_acct.role IS '권한';
COMMENT ON COLUMN tb_mbr_acct.acct_stat IS '계정 상태';
COMMENT ON COLUMN tb_mbr_acct.lgn_fail_cnt IS '로그인 실패 횟수';
COMMENT ON COLUMN tb_mbr_acct.lck_yn IS '계정 잠금 여부';
COMMENT ON COLUMN tb_mbr_acct.lck_at IS '계정 잠금 일시';
COMMENT ON COLUMN tb_mbr_acct.otp_enabled IS 'OTP 활성화 여부';
COMMENT ON COLUMN tb_mbr_acct.otp_required IS 'OTP 필수 여부';
COMMENT ON COLUMN tb_mbr_acct.google_sub IS 'Google 계정 고유 식별자';
COMMENT ON COLUMN tb_mbr_acct.google_email IS '연결된 Google 계정 이메일';
COMMENT ON COLUMN tb_mbr_acct.google_linked_at IS 'Google 계정 연결 일시';
COMMENT ON COLUMN tb_mbr_acct.otp_secret IS '암호화된 OTP 시크릿';
COMMENT ON COLUMN tb_mbr_acct.otp_fail_cnt IS 'OTP 실패 횟수';
COMMENT ON COLUMN tb_mbr_acct.otp_last_failed_at IS '마지막 OTP 실패 일시';
COMMENT ON COLUMN tb_mbr_acct.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_mbr_acct.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_mbr_acct.created_at IS '생성 일시';
COMMENT ON COLUMN tb_mbr_acct.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_mbr_acct.del_at IS '삭제 일시';

CREATE TABLE tb_auth_rfsh_tkn (
    auth_rfsh_tkn_idx   BIGSERIAL    PRIMARY KEY,
    auth_rfsh_tkn_uuid  UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx        BIGINT       NOT NULL,
    tkn_hash            VARCHAR(255) NOT NULL,
    expr_at             TIMESTAMPTZ  NOT NULL,
    created_by          VARCHAR(100) NOT NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    del_at              TIMESTAMPTZ
);

CREATE INDEX idx_auth_rfsh_tkn_mbr_acct ON tb_auth_rfsh_tkn (mbr_acct_idx);

COMMENT ON TABLE tb_auth_rfsh_tkn IS '리프레시 토큰';
COMMENT ON COLUMN tb_auth_rfsh_tkn.auth_rfsh_tkn_idx IS '리프레시 토큰 PK';
COMMENT ON COLUMN tb_auth_rfsh_tkn.auth_rfsh_tkn_uuid IS '리프레시 토큰 UUID';
COMMENT ON COLUMN tb_auth_rfsh_tkn.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_auth_rfsh_tkn.tkn_hash IS '리프레시 토큰 해시';
COMMENT ON COLUMN tb_auth_rfsh_tkn.expr_at IS '만료 일시';
COMMENT ON COLUMN tb_auth_rfsh_tkn.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_auth_rfsh_tkn.created_at IS '생성 일시';
COMMENT ON COLUMN tb_auth_rfsh_tkn.del_at IS '삭제 일시';

CREATE TABLE tb_mbr_prfl (
    mbr_prfl_idx    BIGSERIAL    PRIMARY KEY,
    mbr_prfl_uuid   UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx    BIGINT       NOT NULL UNIQUE,
    nick_nm         VARCHAR(50)  NOT NULL UNIQUE,
    intro           VARCHAR(500),
    prfl_img_url    VARCHAR(1000),
    memo            TEXT,
    fav_menu_json   TEXT,
    created_by      VARCHAR(100) NOT NULL,
    updated_by      VARCHAR(100),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_mbr_prfl_mbr_acct ON tb_mbr_prfl (mbr_acct_idx);

COMMENT ON TABLE tb_mbr_prfl IS '회원 프로필';
COMMENT ON COLUMN tb_mbr_prfl.mbr_prfl_idx IS '프로필 PK';
COMMENT ON COLUMN tb_mbr_prfl.mbr_prfl_uuid IS '프로필 UUID';
COMMENT ON COLUMN tb_mbr_prfl.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_mbr_prfl.nick_nm IS '닉네임';
COMMENT ON COLUMN tb_mbr_prfl.intro IS '자기소개';
COMMENT ON COLUMN tb_mbr_prfl.prfl_img_url IS '프로필 이미지 URL';
COMMENT ON COLUMN tb_mbr_prfl.memo IS '개인 메모';
COMMENT ON COLUMN tb_mbr_prfl.fav_menu_json IS '헤더 즐겨찾기 메뉴 JSON';
COMMENT ON COLUMN tb_mbr_prfl.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_mbr_prfl.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_mbr_prfl.created_at IS '생성 일시';
COMMENT ON COLUMN tb_mbr_prfl.updated_at IS '수정 일시';

CREATE TABLE tb_vlt_cat (
    tb_vlt_cat_idx  BIGSERIAL    PRIMARY KEY,
    tb_vlt_cat_uuid UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    nm              VARCHAR(100) NOT NULL,
    dsc             TEXT,
    color           VARCHAR(7),
    sort_ord        INT          NOT NULL DEFAULT 0,
    created_by      VARCHAR(100) NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_by      VARCHAR(100),
    updated_at      TIMESTAMPTZ,
    del_at          TIMESTAMPTZ
);

CREATE INDEX idx_vlt_cat_del_at ON tb_vlt_cat (del_at);

COMMENT ON TABLE tb_vlt_cat IS 'Vault 카테고리';
COMMENT ON COLUMN tb_vlt_cat.tb_vlt_cat_idx IS 'Vault 카테고리 PK';
COMMENT ON COLUMN tb_vlt_cat.tb_vlt_cat_uuid IS 'Vault 카테고리 UUID';
COMMENT ON COLUMN tb_vlt_cat.nm IS '카테고리명';
COMMENT ON COLUMN tb_vlt_cat.dsc IS '카테고리 설명';
COMMENT ON COLUMN tb_vlt_cat.color IS '카테고리 색상 HEX';
COMMENT ON COLUMN tb_vlt_cat.sort_ord IS '정렬 순서';
COMMENT ON COLUMN tb_vlt_cat.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_vlt_cat.created_at IS '생성 일시';
COMMENT ON COLUMN tb_vlt_cat.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_vlt_cat.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_vlt_cat.del_at IS '삭제 일시';

-- 금고 키 식별자는 필수이며, 검사식은 기존 암호화 마이그레이션의 정의를 따른다.
CREATE TABLE tb_vlt_crd (
    tb_vlt_crd_idx  BIGSERIAL    PRIMARY KEY,
    tb_vlt_crd_uuid UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx    BIGINT       NOT NULL,
    ttl             VARCHAR(200) NOT NULL,
    lgn_id          VARCHAR(200),
    pwd             TEXT         NOT NULL,
    pwd_kid         VARCHAR(64)  NOT NULL,
    CONSTRAINT ck_vlt_crd_pwd_jwe CHECK (pwd_kid IS NULL OR (
        pwd_kid SIMILAR TO '[0-9a-f]{64}'
        AND pwd SIMILAR TO '[A-Za-z0-9_-]+[.][.][A-Za-z0-9_-]{22}[.][A-Za-z0-9_-]{22,}[.][A-Za-z0-9_-]{43}'
    )),
    memo            TEXT,
    created_by      VARCHAR(100) NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_by      VARCHAR(100),
    updated_at      TIMESTAMPTZ,
    del_at          TIMESTAMPTZ
);

CREATE INDEX idx_vlt_crd_mbr_acct_del_at ON tb_vlt_crd (mbr_acct_idx, del_at);
CREATE INDEX idx_vlt_crd_created_by_del_at ON tb_vlt_crd (created_by, del_at);

COMMENT ON TABLE tb_vlt_crd IS '개인 자격증명';
COMMENT ON COLUMN tb_vlt_crd.tb_vlt_crd_idx IS '개인 자격증명 PK';
COMMENT ON COLUMN tb_vlt_crd.tb_vlt_crd_uuid IS '개인 자격증명 UUID';
COMMENT ON COLUMN tb_vlt_crd.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_vlt_crd.ttl IS '제목';
COMMENT ON COLUMN tb_vlt_crd.lgn_id IS '로그인 ID';
COMMENT ON COLUMN tb_vlt_crd.pwd IS '비밀번호 JWE 암호문';
COMMENT ON COLUMN tb_vlt_crd.pwd_kid IS '금고 전용 키 식별자 (SHA-256)';
COMMENT ON COLUMN tb_vlt_crd.memo IS '통합 메모';
COMMENT ON COLUMN tb_vlt_crd.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_vlt_crd.created_at IS '생성 일시';
COMMENT ON COLUMN tb_vlt_crd.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_vlt_crd.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_vlt_crd.del_at IS '삭제 일시';

CREATE TABLE tb_vlt_crd_cat (
    vlt_crd_cat_idx BIGSERIAL PRIMARY KEY,
    tb_vlt_crd_idx  BIGINT      NOT NULL REFERENCES tb_vlt_crd(tb_vlt_crd_idx) ON DELETE CASCADE,
    tb_vlt_cat_idx  BIGINT      NOT NULL REFERENCES tb_vlt_cat(tb_vlt_cat_idx) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tb_vlt_crd_idx, tb_vlt_cat_idx)
);

CREATE INDEX idx_vlt_crd_cat_crd_idx ON tb_vlt_crd_cat (tb_vlt_crd_idx);
CREATE INDEX idx_vlt_crd_cat_cat_idx ON tb_vlt_crd_cat (tb_vlt_cat_idx);

COMMENT ON TABLE tb_vlt_crd_cat IS '개인 자격증명-카테고리 매핑';
COMMENT ON COLUMN tb_vlt_crd_cat.vlt_crd_cat_idx IS '자격증명-카테고리 매핑 PK';
COMMENT ON COLUMN tb_vlt_crd_cat.tb_vlt_crd_idx IS '개인 자격증명 PK';
COMMENT ON COLUMN tb_vlt_crd_cat.tb_vlt_cat_idx IS 'Vault 카테고리 PK';
COMMENT ON COLUMN tb_vlt_crd_cat.created_at IS '생성 일시';

CREATE TABLE tb_brd_ctgr (
    brd_ctgr_idx   BIGSERIAL    PRIMARY KEY,
    brd_ctgr_uuid  UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    nm             VARCHAR(50)  NOT NULL UNIQUE,
    sort_ord       INT          NOT NULL DEFAULT 0,
    created_by     VARCHAR(100) NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

COMMENT ON TABLE tb_brd_ctgr IS '게시판 카테고리';
COMMENT ON COLUMN tb_brd_ctgr.brd_ctgr_idx IS '게시판 카테고리 PK';
COMMENT ON COLUMN tb_brd_ctgr.brd_ctgr_uuid IS '게시판 카테고리 UUID';
COMMENT ON COLUMN tb_brd_ctgr.nm IS '카테고리명';
COMMENT ON COLUMN tb_brd_ctgr.sort_ord IS '정렬 순서';
COMMENT ON COLUMN tb_brd_ctgr.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_brd_ctgr.created_at IS '생성 일시';

CREATE TABLE tb_brd_pst (
    brd_pst_idx    BIGSERIAL    PRIMARY KEY,
    brd_pst_uuid   UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    brd_ctgr_idx   BIGINT,
    mbr_acct_idx   BIGINT       NOT NULL,
    ttl            VARCHAR(300) NOT NULL,
    cntnt          TEXT         NOT NULL,
    view_cnt       INT          NOT NULL DEFAULT 0,
    created_by     VARCHAR(100) NOT NULL,
    updated_by     VARCHAR(100),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    del_at         TIMESTAMPTZ
);

CREATE INDEX idx_brd_pst_ctgr ON tb_brd_pst (brd_ctgr_idx);
CREATE INDEX idx_brd_pst_mbr_acct ON tb_brd_pst (mbr_acct_idx);
CREATE INDEX idx_brd_pst_created_at ON tb_brd_pst (created_at DESC);

COMMENT ON TABLE tb_brd_pst IS '게시글';
COMMENT ON COLUMN tb_brd_pst.brd_pst_idx IS '게시글 PK';
COMMENT ON COLUMN tb_brd_pst.brd_pst_uuid IS '게시글 UUID';
COMMENT ON COLUMN tb_brd_pst.brd_ctgr_idx IS '게시판 카테고리 PK';
COMMENT ON COLUMN tb_brd_pst.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_brd_pst.ttl IS '제목';
COMMENT ON COLUMN tb_brd_pst.cntnt IS '본문';
COMMENT ON COLUMN tb_brd_pst.view_cnt IS '조회 수';
COMMENT ON COLUMN tb_brd_pst.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_brd_pst.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_brd_pst.created_at IS '생성 일시';
COMMENT ON COLUMN tb_brd_pst.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_brd_pst.del_at IS '삭제 일시';

CREATE TABLE tb_brd_pst_shr (
    brd_pst_shr_idx   BIGSERIAL    PRIMARY KEY,
    brd_pst_shr_uuid  UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    brd_pst_idx       BIGINT       NOT NULL,
    shr_tkn           VARCHAR(255) NOT NULL UNIQUE,
    pwd_hash          VARCHAR(255),
    pwd_use_yn        VARCHAR(1)   NOT NULL DEFAULT 'N',
    actv_yn           VARCHAR(1)   NOT NULL DEFAULT 'Y',
    expr_at           TIMESTAMPTZ  NOT NULL,
    rvkd_at           TIMESTAMPTZ,
    created_by        VARCHAR(100) NOT NULL,
    updated_by        VARCHAR(100),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    del_at            TIMESTAMPTZ
);

CREATE INDEX idx_brd_pst_shr_brd_pst ON tb_brd_pst_shr (brd_pst_idx);
CREATE INDEX idx_brd_pst_shr_expr_at ON tb_brd_pst_shr (expr_at);

COMMENT ON TABLE tb_brd_pst_shr IS '게시글 외부 공유';
COMMENT ON COLUMN tb_brd_pst_shr.brd_pst_shr_idx IS '게시글 외부 공유 PK';
COMMENT ON COLUMN tb_brd_pst_shr.brd_pst_shr_uuid IS '게시글 외부 공유 UUID';
COMMENT ON COLUMN tb_brd_pst_shr.brd_pst_idx IS '게시글 PK';
COMMENT ON COLUMN tb_brd_pst_shr.shr_tkn IS '공유 토큰';
COMMENT ON COLUMN tb_brd_pst_shr.pwd_hash IS '공유 비밀번호 해시';
COMMENT ON COLUMN tb_brd_pst_shr.pwd_use_yn IS '공유 비밀번호 사용 여부';
COMMENT ON COLUMN tb_brd_pst_shr.actv_yn IS '공유 활성 여부';
COMMENT ON COLUMN tb_brd_pst_shr.expr_at IS '공유 만료 일시';
COMMENT ON COLUMN tb_brd_pst_shr.rvkd_at IS '공유 해제 일시';
COMMENT ON COLUMN tb_brd_pst_shr.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_brd_pst_shr.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_brd_pst_shr.created_at IS '생성 일시';
COMMENT ON COLUMN tb_brd_pst_shr.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_brd_pst_shr.del_at IS '삭제 일시';

CREATE TABLE tb_brd_pst_file (
    brd_pst_file_idx   BIGSERIAL    PRIMARY KEY,
    brd_pst_file_uuid  UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    brd_pst_idx        BIGINT       NOT NULL,
    file_idx           BIGINT       NOT NULL,
    file_role          VARCHAR(30)  NOT NULL,
    sort_ord           INTEGER      NOT NULL DEFAULT 0,
    created_by         VARCHAR(100) NOT NULL,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    del_at             TIMESTAMPTZ
);

CREATE INDEX idx_brd_pst_file_brd_pst ON tb_brd_pst_file (brd_pst_idx);
CREATE INDEX idx_brd_pst_file_file ON tb_brd_pst_file (file_idx);

COMMENT ON TABLE tb_brd_pst_file IS '게시글 첨부파일 매핑';
COMMENT ON COLUMN tb_brd_pst_file.brd_pst_file_idx IS '게시글 첨부 매핑 PK';
COMMENT ON COLUMN tb_brd_pst_file.brd_pst_file_uuid IS '게시글 첨부 매핑 UUID';
COMMENT ON COLUMN tb_brd_pst_file.brd_pst_idx IS '게시글 PK';
COMMENT ON COLUMN tb_brd_pst_file.file_idx IS '파일 PK';
COMMENT ON COLUMN tb_brd_pst_file.file_role IS '첨부 역할';
COMMENT ON COLUMN tb_brd_pst_file.sort_ord IS '정렬 순서';
COMMENT ON COLUMN tb_brd_pst_file.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_brd_pst_file.created_at IS '생성 일시';
COMMENT ON COLUMN tb_brd_pst_file.del_at IS '삭제 일시';

CREATE TABLE tb_brd_cmt (
    brd_cmt_idx       BIGSERIAL     PRIMARY KEY,
    brd_cmt_uuid      UUID          NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    brd_pst_idx       BIGINT        NOT NULL,
    prnt_brd_cmt_idx  BIGINT,
    mbr_acct_idx      BIGINT        NOT NULL,
    cntnt             VARCHAR(2000) NOT NULL,
    created_by        VARCHAR(100)  NOT NULL,
    updated_by        VARCHAR(100),
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    del_at            TIMESTAMPTZ
);

CREATE INDEX idx_brd_cmt_brd_pst ON tb_brd_cmt (brd_pst_idx);
CREATE INDEX idx_brd_cmt_prnt ON tb_brd_cmt (prnt_brd_cmt_idx);

COMMENT ON TABLE tb_brd_cmt IS '게시글 댓글';
COMMENT ON COLUMN tb_brd_cmt.brd_cmt_idx IS '댓글 PK';
COMMENT ON COLUMN tb_brd_cmt.brd_cmt_uuid IS '댓글 UUID';
COMMENT ON COLUMN tb_brd_cmt.brd_pst_idx IS '게시글 PK';
COMMENT ON COLUMN tb_brd_cmt.prnt_brd_cmt_idx IS '부모 댓글 PK';
COMMENT ON COLUMN tb_brd_cmt.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_brd_cmt.cntnt IS '댓글 내용';
COMMENT ON COLUMN tb_brd_cmt.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_brd_cmt.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_brd_cmt.created_at IS '생성 일시';
COMMENT ON COLUMN tb_brd_cmt.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_brd_cmt.del_at IS '삭제 일시';

CREATE TABLE tb_file (
    file_idx      BIGSERIAL    PRIMARY KEY,
    file_uuid     UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    orgnl_nm      VARCHAR(500) NOT NULL,
    strg_nm       VARCHAR(500) NOT NULL,
    file_path     VARCHAR(1000) NOT NULL,
    file_url      VARCHAR(1000) NOT NULL,
    mime_type     VARCHAR(100) NOT NULL,
    file_size     BIGINT       NOT NULL,
    upldr_type    VARCHAR(50)  NOT NULL,
    created_by    VARCHAR(100) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    del_at        TIMESTAMPTZ
);

CREATE INDEX idx_file_created_by ON tb_file (created_by);

COMMENT ON TABLE tb_file IS '업로드 파일 메타데이터';
COMMENT ON COLUMN tb_file.file_idx IS '파일 PK';
COMMENT ON COLUMN tb_file.file_uuid IS '파일 UUID';
COMMENT ON COLUMN tb_file.orgnl_nm IS '원본 파일명';
COMMENT ON COLUMN tb_file.strg_nm IS '저장 파일명';
COMMENT ON COLUMN tb_file.file_path IS '파일 저장 경로';
COMMENT ON COLUMN tb_file.file_url IS '파일 접근 URL';
COMMENT ON COLUMN tb_file.mime_type IS 'MIME 타입';
COMMENT ON COLUMN tb_file.file_size IS '파일 크기';
COMMENT ON COLUMN tb_file.upldr_type IS '업로더 타입';
COMMENT ON COLUMN tb_file.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_file.created_at IS '생성 일시';
COMMENT ON COLUMN tb_file.del_at IS '삭제 일시';

CREATE TABLE tb_tag (
    tag_idx      BIGSERIAL    PRIMARY KEY,
    tag_uuid     UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    nm           VARCHAR(50)  NOT NULL UNIQUE,
    created_by   VARCHAR(100) NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

COMMENT ON TABLE tb_tag IS '태그';
COMMENT ON COLUMN tb_tag.tag_idx IS '태그 PK';
COMMENT ON COLUMN tb_tag.tag_uuid IS '태그 UUID';
COMMENT ON COLUMN tb_tag.nm IS '태그명';
COMMENT ON COLUMN tb_tag.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_tag.created_at IS '생성 일시';

CREATE TABLE tb_brd_pst_tag (
    brd_pst_tag_idx  BIGSERIAL   PRIMARY KEY,
    brd_pst_idx      BIGINT      NOT NULL,
    tag_idx          BIGINT      NOT NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (brd_pst_idx, tag_idx)
);

CREATE INDEX idx_brd_pst_tag_brd_pst ON tb_brd_pst_tag (brd_pst_idx);
CREATE INDEX idx_brd_pst_tag_tag ON tb_brd_pst_tag (tag_idx);

COMMENT ON TABLE tb_brd_pst_tag IS '게시글-태그 매핑';
COMMENT ON COLUMN tb_brd_pst_tag.brd_pst_tag_idx IS '게시글 태그 매핑 PK';
COMMENT ON COLUMN tb_brd_pst_tag.brd_pst_idx IS '게시글 PK';
COMMENT ON COLUMN tb_brd_pst_tag.tag_idx IS '태그 PK';
COMMENT ON COLUMN tb_brd_pst_tag.created_at IS '생성 일시';

CREATE TABLE tb_fav (
    fav_idx       BIGSERIAL    PRIMARY KEY,
    fav_uuid      UUID         NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    trgt_type     VARCHAR(20)  NOT NULL,
    trgt_idx      BIGINT       NOT NULL,
    mbr_acct_idx  BIGINT       NOT NULL,
    created_by    VARCHAR(100) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_tb_fav_trgt_mbr ON tb_fav (trgt_type, trgt_idx, mbr_acct_idx);
CREATE INDEX idx_fav_trgt ON tb_fav (trgt_type, trgt_idx);
CREATE INDEX idx_fav_mbr_acct ON tb_fav (mbr_acct_idx);

COMMENT ON TABLE tb_fav IS '좋아요';
COMMENT ON COLUMN tb_fav.fav_idx IS '좋아요 PK';
COMMENT ON COLUMN tb_fav.fav_uuid IS '좋아요 UUID';
COMMENT ON COLUMN tb_fav.trgt_type IS '대상 타입';
COMMENT ON COLUMN tb_fav.trgt_idx IS '대상 PK';
COMMENT ON COLUMN tb_fav.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_fav.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_fav.created_at IS '생성 일시';

-- 프로필 빠른 메모와 분리된 개인 폴더를 만든다.
CREATE TABLE IF NOT EXISTS tb_note_fldr (
    note_fldr_idx BIGSERIAL PRIMARY KEY,
    note_fldr_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    nm VARCHAR(50) NOT NULL CHECK (btrim(nm) <> ''),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ,
    UNIQUE (note_fldr_idx, mbr_acct_idx)
);

-- 소유자별로 활성 폴더 이름의 중복을 방지한다.
CREATE UNIQUE INDEX IF NOT EXISTS ux_note_fldr_nm
    ON tb_note_fldr (mbr_acct_idx, lower(nm)) WHERE del_at IS NULL;

-- 체크 순서와 태그는 본문과 함께 한 버전으로 저장한다.
CREATE TABLE IF NOT EXISTS tb_note (
    note_idx BIGSERIAL PRIMARY KEY,
    note_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    mbr_acct_idx BIGINT NOT NULL REFERENCES tb_mbr_acct(mbr_acct_idx),
    note_fldr_idx BIGINT,
    ttl VARCHAR(200) NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    code TEXT,
    tags JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(tags) = 'array'),
    chks JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(chks) = 'array'),
    pinned BOOLEAN NOT NULL DEFAULT false,
    starred BOOLEAN NOT NULL DEFAULT false,
    rev INTEGER NOT NULL DEFAULT 1 CHECK (rev > 0),
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ,
    FOREIGN KEY (note_fldr_idx, mbr_acct_idx) REFERENCES tb_note_fldr(note_fldr_idx, mbr_acct_idx)
);

-- 사용자별 고정·최근 수정 순으로 목록을 가져온다.
CREATE INDEX IF NOT EXISTS ix_note_owner_recent ON tb_note (mbr_acct_idx, pinned DESC, updated_at DESC);

-- 휴지통 및 동시 편집의 의미를 명시한다.
COMMENT ON TABLE tb_note IS '개인 메모';
COMMENT ON TABLE tb_note_fldr IS '개인 메모 폴더';
COMMENT ON COLUMN tb_note_fldr.note_fldr_idx IS '메모 폴더 PK';
COMMENT ON COLUMN tb_note_fldr.note_fldr_uuid IS '메모 폴더 UUID';
COMMENT ON COLUMN tb_note_fldr.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_note_fldr.nm IS '폴더명';
COMMENT ON COLUMN tb_note_fldr.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_note_fldr.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_note_fldr.created_at IS '생성 일시';
COMMENT ON COLUMN tb_note_fldr.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_note_fldr.del_at IS '삭제 일시';
COMMENT ON COLUMN tb_note.note_idx IS '메모 PK';
COMMENT ON COLUMN tb_note.note_uuid IS '메모 UUID';
COMMENT ON COLUMN tb_note.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_note.note_fldr_idx IS '소속 폴더 PK';
COMMENT ON COLUMN tb_note.ttl IS '메모 제목';
COMMENT ON COLUMN tb_note.body IS '메모 본문';
COMMENT ON COLUMN tb_note.code IS '코드';
COMMENT ON COLUMN tb_note.tags IS '태그 목록';
COMMENT ON COLUMN tb_note.chks IS '체크리스트 항목';
COMMENT ON COLUMN tb_note.pinned IS '상단 고정 여부';
COMMENT ON COLUMN tb_note.starred IS '즐겨찾기 여부';
COMMENT ON COLUMN tb_note.rev IS '수정 및 휴지통 전환 시 증가하는 버전';
COMMENT ON COLUMN tb_note.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_note.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_note.created_at IS '생성 일시';
COMMENT ON COLUMN tb_note.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_note.del_at IS '휴지통으로 이동한 시각, 복원 시 NULL';

-- 공지사항과 조회 인덱스를 생성한다.
CREATE TABLE IF NOT EXISTS tb_ntc (
    ntc_idx BIGSERIAL PRIMARY KEY,
    ntc_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    ttl VARCHAR(300) NOT NULL,
    cntnt TEXT NOT NULL,
    view_cnt INT NOT NULL DEFAULT 0,
    created_by VARCHAR(100) NOT NULL,
    updated_by VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    del_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ntc_created_at ON tb_ntc (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ntc_del_at_created_at ON tb_ntc (del_at, created_at DESC);

-- 공지사항 항목을 설명한다.
COMMENT ON TABLE tb_ntc IS '공지사항';
COMMENT ON COLUMN tb_ntc.ntc_idx IS '공지사항 PK';
COMMENT ON COLUMN tb_ntc.ntc_uuid IS '공지사항 UUID';
COMMENT ON COLUMN tb_ntc.ttl IS '공지 제목';
COMMENT ON COLUMN tb_ntc.cntnt IS '공지 본문';
COMMENT ON COLUMN tb_ntc.view_cnt IS '조회 수';
COMMENT ON COLUMN tb_ntc.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_ntc.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_ntc.created_at IS '생성 일시';
COMMENT ON COLUMN tb_ntc.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_ntc.del_at IS '삭제 일시';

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

-- 운동 API 키 항목을 설명한다.
COMMENT ON TABLE tb_wkt_api_key IS '운동 API 키';
COMMENT ON COLUMN tb_wkt_api_key.wkt_api_key_idx IS '운동 API 키 PK';
COMMENT ON COLUMN tb_wkt_api_key.wkt_api_key_uuid IS '운동 API 키 UUID';
COMMENT ON COLUMN tb_wkt_api_key.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_wkt_api_key.key_hash IS 'API 키 해시';
COMMENT ON COLUMN tb_wkt_api_key.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_api_key.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_api_key.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_api_key.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_api_key.del_at IS '키 폐기 일시';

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

-- 운동 계획 규칙 항목을 설명한다.
COMMENT ON TABLE tb_wkt_rule IS '운동 계획 규칙';
COMMENT ON COLUMN tb_wkt_rule.wkt_rule_idx IS '운동 계획 규칙 PK';
COMMENT ON COLUMN tb_wkt_rule.wkt_rule_uuid IS '운동 계획 규칙 UUID';
COMMENT ON COLUMN tb_wkt_rule.mbr_acct_idx IS '회원 계정 PK';
COMMENT ON COLUMN tb_wkt_rule.rule_txt IS '운동 계획 규칙 본문(Markdown)';
COMMENT ON COLUMN tb_wkt_rule.created_by IS '생성자 로그인 ID';
COMMENT ON COLUMN tb_wkt_rule.created_at IS '생성 일시';
COMMENT ON COLUMN tb_wkt_rule.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN tb_wkt_rule.updated_at IS '수정 일시';
COMMENT ON COLUMN tb_wkt_rule.del_at IS '삭제 일시';

COMMIT;
