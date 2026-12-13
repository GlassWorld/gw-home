-- 서비스 중지 후 신규 메모와 폴더가 모두 비어 있을 때만 되돌린다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path TO home;
LOCK TABLE tb_note, tb_note_fldr IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM tb_note) OR EXISTS (SELECT 1 FROM tb_note_fldr) THEN
        RAISE EXCEPTION '메모 또는 폴더가 있어 롤백할 수 없습니다.';
    END IF;
END $$;
DROP TABLE tb_note;
DROP TABLE tb_note_fldr;
COMMIT;
