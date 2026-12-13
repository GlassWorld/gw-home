// 과거 스키마 수동 정리 SQL을 격리 PGlite에서 검증한다.
const assert = require('node:assert/strict');
const { check, base, seed, one, rollbackFailure, snapshot, executeClientScript, required, aggregate, read } =
  require('../../../gw-home-api/src/test/resources/work/renewal-schema.cjs');
const sql = file => read('docs/legacy/work/sql/' + file);
const archived = ['tb_wrk_dly_rpt', 'tb_wrk_dly_rpt_wrk_unit', 'tb_wrk_wkl_rpt', 'tb_wrk_git_acct', 'tb_wrk_git_prj', 'tb_wrk_unit_git_cfg', 'tb_wrk_unit_git_prj'];
(async () => {
  await check('new installations omit retired tables, columns and index', async db => {
    await db.exec(aggregate);
    for (const table of [...archived, 'idx_work_unit_last_used_at']) {
      assert.equal((await one(db, "SELECT to_regclass('home." + table + "') AS name")).name, null);
    }
    assert.deepEqual((await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema='home' AND table_name='tb_work_unit' AND column_name IN ('use_cnt','last_used_at')")).rows, []);
  });
  await check('retired work cleanup is scoped, transactional and repeatable', async db => {
    await base(db);
    await seed(db);
    await db.exec("ALTER TABLE home.tb_work_unit ADD COLUMN use_cnt integer NOT NULL DEFAULT 0, ADD COLUMN last_used_at timestamptz; CREATE INDEX idx_work_unit_last_used_at ON home.tb_work_unit(last_used_at)");
    for (const table of archived) {
      await db.exec('CREATE TABLE home.' + table + "(id integer PRIMARY KEY); INSERT INTO home." + table + ' VALUES (1)');
    }
    const tables = sql('retired-work-tables.sql');
    const columns = sql('retired-work-columns.sql');
    // 격리 DB 이름과 다르면 차단되는지 먼저 확인하고 테스트에서만 대상 DB 이름을 맞춘다.
    const name = (await one(db, 'SELECT current_database() AS name')).name;
    assert.equal(name, 'postgres');
    await rollbackFailure(db, tables, /check constraint/);
    const target = sql => sql.replace("db_name = 'gw'", "db_name = 'postgres'");
    const dryRun = sql => target(sql).replace(/COMMIT;$/, 'ROLLBACK;');
    const before = await snapshot(db, required.slice(0, 3).concat(archived));
    await executeClientScript(db, dryRun(tables));
    await executeClientScript(db, dryRun(columns));
    assert.deepEqual(await snapshot(db, required.slice(0, 3).concat(archived)), before);
    await db.exec('CREATE VIEW home.dependent AS SELECT * FROM home.tb_wrk_wkl_rpt');
    await rollbackFailure(db, target(tables), /depend/);
    await db.exec('DROP VIEW home.dependent');
    assert.deepEqual(await snapshot(db, required.slice(0, 3).concat(archived)), before);
    await executeClientScript(db, target(tables));
    await executeClientScript(db, target(tables));
    for (const table of archived) assert.equal((await one(db, "SELECT to_regclass('home." + table + "') AS name")).name, null);
    assert.deepEqual((await snapshot(db, ['tb_work_unit'])).tb_work_unit, before.tb_work_unit);
    await db.exec('CREATE VIEW home.dependent AS SELECT use_cnt FROM home.tb_work_unit');
    await rollbackFailure(db, target(columns), /depend/);
    await db.exec('DROP VIEW home.dependent');
    await executeClientScript(db, target(columns));
    await executeClientScript(db, target(columns));
    assert.equal((await one(db, "SELECT to_regclass('home.idx_work_unit_last_used_at') AS name")).name, null);
    const preserved = await snapshot(db, required.slice(0, 3));
    for (const table of required.slice(0, 3)) {
      if (table === 'tb_work_unit') {
        for (const { row } of before[table]) {
          delete row.use_cnt;
          delete row.last_used_at;
        }
      }
      assert.deepEqual(preserved[table], before[table]);
    }
  });
  await check('favorite cleanup preserves unrelated paths, order and invalid records', async db => {
    await db.exec('CREATE SCHEMA home; CREATE TABLE home.tb_mbr_prfl (mbr_prfl_idx int PRIMARY KEY, fav_menu_json text, updated_at timestamptz, updated_by text)');
    const input = [
      '["/work/git-accounts","/work/todos","/work/weekly-reports","/work/daily-reports","/admin/daily-reports","/dashboard","/weekly-reports","/work/todos"]',
      '["/work/git-accounts"]', '["/weekly-reports/open","/work/git-accounts/sub"]', '["/weekly-reports",]',
      null, '{"path":"/work/git-accounts"}', '["/dashboard"]', '[ "/work/git-accounts", "/vault" ]'
    ];
    for (const [i, body] of input.entries()) await db.query('INSERT INTO home.tb_mbr_prfl VALUES ($1, $2)', [i, body]);
    const rows = async () => (await db.query('SELECT * FROM home.tb_mbr_prfl ORDER BY mbr_prfl_idx')).rows;
    const before = await rows();
    const script = sql('remove-retired-favorites.sql');
    await executeClientScript(db, script);
    assert.deepEqual(await rows(), before);
    const target = script.replace("current_database() = 'gw'", "current_database() = 'postgres'");
    await executeClientScript(db, target.replace(/COMMIT;$/, 'ROLLBACK;'));
    assert.deepEqual(await rows(), before);
    await executeClientScript(db, target);
    const after = await rows();
    assert.deepEqual(JSON.parse(after[0].fav_menu_json), ['/work/todos', '/dashboard', '/work/todos']);
    assert.deepEqual(JSON.parse(after[1].fav_menu_json), []);
    assert.deepEqual(after.slice(2,7), before.slice(2,7));
    assert.deepEqual(JSON.parse(after[7].fav_menu_json), ['/vault']);
    await executeClientScript(db, target);
    assert.deepEqual(await rows(), after);
  });
})().catch(error => { console.error(error); process.exitCode = 1; });
