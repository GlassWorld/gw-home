-- 기존 home 스키마와 빈 스키마 모두 같은 정의를 사용한다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;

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
    work_unit_idx BIGINT,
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
    FOREIGN KEY (work_unit_idx, mbr_acct_idx) REFERENCES tb_work_unit(work_unit_idx, mbr_acct_idx)
        ON DELETE SET NULL (work_unit_idx),
    FOREIGN KEY (note_fldr_idx, mbr_acct_idx) REFERENCES tb_note_fldr(note_fldr_idx, mbr_acct_idx)
);

-- 사용자별 고정·최근 수정 순으로 목록을 가져온다.
CREATE INDEX IF NOT EXISTS ix_note_owner_recent ON tb_note (mbr_acct_idx, pinned DESC, updated_at DESC);

-- 휴지통 및 동시 편집의 의미를 명시한다.
COMMENT ON TABLE tb_note IS '개인 메모';
COMMENT ON TABLE tb_note_fldr IS '개인 메모 폴더';
COMMENT ON COLUMN tb_note.rev IS '수정 및 휴지통 전환 시 증가하는 버전';
COMMENT ON COLUMN tb_note.del_at IS '휴지통으로 이동한 시각, 복원 시 NULL';

COMMIT;
