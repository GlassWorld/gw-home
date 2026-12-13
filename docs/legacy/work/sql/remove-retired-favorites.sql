-- 선택 사항. 기존 gw DB에서 메뉴 경로만 저장한 즐겨찾기를 정리한다.
-- 전체 문장을 같은 세션에서 실행한다. 검증할 때는 마지막 COMMIT을 ROLLBACK으로 바꾼다.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, pg_temp;

-- 일반 경로 문자열 배열만 대상으로 삼고 깨진 JSON과 다른 저장 형식은 그대로 둔다.
WITH candidates AS MATERIALIZED (
    SELECT mbr_prfl_idx, fav_menu_json::jsonb AS items
      FROM home.tb_mbr_prfl
     WHERE current_database() = 'gw'
       AND fav_menu_json ~ '^[ \t\n\r]*\[[ \t\n\r]*"/[A-Za-z0-9_./-]*"([ \t\n\r]*,[ \t\n\r]*"/[A-Za-z0-9_./-]*")*[ \t\n\r]*\][ \t\n\r]*$'
       AND (fav_menu_json LIKE '%-reports"%' OR fav_menu_json LIKE '%/work/git-accounts"%')
       FOR UPDATE
), retained AS (
    -- 정확히 일치하는 경로만 제외한다. 나머지 항목은 기존 순서와 중복을 유지한다.
    SELECT mbr_prfl_idx, items,
           COALESCE((SELECT jsonb_agg(item ORDER BY pos)
                       FROM jsonb_array_elements_text(items) WITH ORDINALITY AS entry(item, pos)
                      WHERE item NOT IN ('/weekly-reports', '/work/daily-reports', '/work/weekly-reports',
                                         '/admin/daily-reports', '/work/git-accounts')), '[]'::jsonb) AS kept
      FROM candidates
), changed AS (
    UPDATE home.tb_mbr_prfl AS profile
       SET fav_menu_json = retained.kept::text, updated_at = now(), updated_by = 'menu-cleanup'
      FROM retained
     WHERE profile.mbr_prfl_idx = retained.mbr_prfl_idx
       AND retained.kept IS DISTINCT FROM retained.items
    RETURNING profile.mbr_prfl_idx
)
SELECT count(*) AS changed_profiles FROM changed;

COMMIT;
