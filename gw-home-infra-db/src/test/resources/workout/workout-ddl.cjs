// 빈 스키마 생성과 기존 DB 배포·복구를 메모리 안에서 검증한다.
const { readFileSync } = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { PGlite } = require(path.resolve(process.argv[2]));
const read = p => readFileSync(path.resolve(__dirname, '../../../../..', p), 'utf8').replaceAll('\r', '').trim();
const { pgcrypto } = require(path.resolve(process.argv[2], 'dist/contrib/pgcrypto.cjs'));
const db = new PGlite({extensions:{pgcrypto}});
const sql = p => read('gw-home-infra-db/src/main/resources/sql/ddl/workout/' + p + '.sql');
const up = sql('workout-migrate'), down = sql('workout-rollback'), all = read('docs/all-ddl.sql');
const run = s => db.exec(s), scalar = async (s) => Object.values((await db.query(s)).rows[0])[0];
async function expectError(statement, code) {
    await assert.rejects(run(statement), error => error.code === code);
    if (statement.includes('BEGIN;')) await run('ROLLBACK');
}

async function verify() {
    console.log(await scalar('SELECT version()'));
    const parts = ['sess', 'ex', 'set', 'ib'].map(k => sql('tb_wkt_' + k)).join('\n\n');
    assert(up.includes(parts) && all.includes(parts));
    await run(all);
    assert.equal(await scalar("SELECT to_regclass('home.tb_ntc') IS NOT NULL"), true);
    await run('SET search_path TO home');
    const count = () => scalar("SELECT count(*)::int FROM pg_tables WHERE schemaname='home' AND starts_with(tablename, 'tb_wkt_') AND tablename NOT IN ('tb_wkt_api_key','tb_wkt_rule')");
    const catalog = sql('workout-catalog');
    const undoCatalog = sql('workout-catalog-rollback');
    assert(all.includes(catalog.slice(catalog.indexOf('-- 공통 운동 분류'), catalog.lastIndexOf('COMMIT;')).trim()));
    assert.equal(await count(), 6);
    await run(catalog);
    assert.equal(await scalar('SELECT count(*)::int FROM tb_wkt_cat'),7);
    const icons = (await db.query('SELECT icon_key FROM tb_wkt_ex_mst')).rows;
    assert.equal(icons.length,28);
    for (const {icon_key} of icons) {
        const file = path.resolve(__dirname, '../../../../../gw-home-ui/public/icons/exercises', icon_key + '.webp');
        assert.equal(readFileSync(file).toString('ascii', 8, 12), 'WEBP');
    }
    await run(undoCatalog);
    assert.equal(await count(), 4);
    await run(down);
    assert.equal(await count(), 0);
    await run(up);
    await expectError(up, '42P07');
    assert.equal(await count(), 4);
    console.log('PASS snapshot, empty rollback, migrate, duplicate install');

    await run("INSERT INTO tb_mbr_acct(lgn_id,pwd,email,created_by) VALUES ('a','x','a@test','a'),('b','x','b@test','b')");
    const sess = "INSERT INTO tb_wkt_sess(mbr_acct_idx,wkt_dt,sess_no,created_by) VALUES (1,current_date,1,'a')";
    await run(sess);
    await expectError(sess, '23505');
    const ex = "INSERT INTO tb_wkt_ex(mbr_acct_idx,wkt_sess_idx,sort_ord,ex_nm,kind_cd,dur_sec,created_by) VALUES ";
    await expectError(ex + "(2,1,1,'a','STRENGTH',null,'b')", '23503');
    await expectError(ex + "(1,1,1,'a','CARDIO',null,'a')", '23514');
    await run(ex + "(1,1,1,'a','STRENGTH',null,'a'),(1,1,2,'b','CARDIO',1200,'a')");
    await run(sql('workout-running-rollback'));
    await run(sql('workout-running'));
    await expectError(sql('workout-running'), '42701');
    assert.equal(await scalar("SELECT dur_sec FROM tb_wkt_ex WHERE kind_cd='CARDIO'"),1200);
    await expectError("UPDATE tb_wkt_ex SET hr_bpm=0 WHERE kind_cd='CARDIO'",'23514');
    await expectError("UPDATE tb_wkt_ex SET cal_kcal=1 WHERE kind_cd='STRENGTH'",'23514');
    await run("UPDATE tb_wkt_ex SET cal_kcal=210,spd_kmh=6.4,hr_bpm=130 WHERE kind_cd='CARDIO'");
    await expectError(sql('workout-running-rollback'),'P0001');
    assert.equal(await scalar("SELECT cal_kcal FROM tb_wkt_ex WHERE kind_cd='CARDIO'"),210);
    const strength = await scalar("SELECT wkt_ex_idx::int FROM tb_wkt_ex WHERE kind_cd = 'STRENGTH'");
    const cardio = await scalar("SELECT wkt_ex_idx::int FROM tb_wkt_ex WHERE kind_cd = 'CARDIO'");
    const set = "INSERT INTO tb_wkt_set(mbr_acct_idx,wkt_ex_idx,set_no,wt_cd,wt_kg,reps,created_by) VALUES ";
    await expectError(set + `(1,${cardio},1,'BODY',null,null,'a')`, '23503');
    await expectError(set + `(2,${strength},1,'TOTAL',50,12,'b')`, '23503');
    await run(set + `(1,${strength},1,'TOTAL',50,12,'a'),(1,${strength},2,'TOTAL',50,12,'a'),(1,${strength},3,'TOTAL',55,10,'a'),(1,${strength},4,'BODY',null,null,'a')`);
    assert.equal(await scalar('select sum(wt_kg*reps)::int from tb_wkt_set'), 1750);

    const ib = "INSERT INTO tb_wkt_ib(mbr_acct_idx,msr_dt,pbf_pct,created_by) VALUES ";
    await expectError(ib + "(1,current_date,null,'a')", '23514');
    await expectError(ib + "(1,current_date,101,'a')", '23514');
    await run(ib + "(1,current_date,25,'a'),(1,current_date,23,'a')");
    await expectError(down, 'P0001');
    assert.equal(await scalar('select count(*)::int from tb_wkt_ib'), 2);
    await run('UPDATE tb_wkt_sess SET del_at=now()');
    await run(sess);
    await run(catalog);
    await run(undoCatalog);
    assert.equal(await scalar('SELECT count(*)::int FROM tb_wkt_ib'),2);
    await run(catalog);
    await run("UPDATE tb_wkt_cat SET updated_by = 'tester' WHERE cat_cd = 'legs'");
    await expectError(undoCatalog, 'P0001');
    console.log('PASS catalog install, retry, assets, records and protected rollback');
    console.log('PASS ownership, constraints, volume, partial measurements, protected rollback, reuse');
}
verify().catch(error => {
    console.error(error);
    process.exitCode = 1;
}).finally(() => db.close());
