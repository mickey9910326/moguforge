import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { openTestDb } from './d1.mjs';
import { anonymousName } from '../public/_shared/gear/share-name.js';
import { handleGear, sweep } from '../src/gear/api.js';
import { updatesOf } from '../tools/gear-share-arcana.mjs';

const NOW = Date.parse('2026-12-27T10:00:00Z');
const DAY = 86_400_000;
const KEY = { 'x-usage-key': 'usage-key' };
const arcana = (classId) => (classId === undefined ? {} : { profile: { multiClass: { currentClassId: classId, classes: [] } } });

function setup(db = openTestDb({ dir: 'migrations-gear' })) {
  const env = { GEAR_DB: db, GEAR_HASH_KEY: 'hash', GEAR_USAGE_KEY: 'usage-key' };
  const at = { now: NOW };
  const call = (path, init) => handleGear(new Request(`https://mabinogi.moguforge.com/api/gear/${path}`, init), env, {}, { now: () => at.now });
  let n = 0;
  const make = async (gear = {}, more = {}) => {
    const res = await call('shares', { method: 'POST', headers: { 'cf-connecting-ip': `203.0.113.${n++ % 200}` }, body: JSON.stringify({ gear: { v: 2, name: '某人', ...gear }, adjust: { v: 1 }, anonymous: false, ...more }) });
    assert.equal(res.status, 201);
    return (await res.json()).id;
  };
  const list = async () => (await call('shares', { headers: KEY })).json();
  const sql = (text, ...args) => db.prepare(text).bind(...args).all();
  return { db, env, at, call, make, list, sql };
}

test('the list tells what the other program expects, the newest first', async () => {
  const { at, make, list } = setup();
  const a = await make({ name: '甲', ...arcana(2) });
  at.now += 1000;
  const b = await make({ name: '乙', ...arcana(8) }, { anonymous: true });
  assert.deepEqual(await list(), { v: 1, shares: [
    { id: b, name: anonymousName(b, 8), arcana: '禁忌鍊金士', createdAt: '2026-12-27T10:00:01.000Z', expiresAt: new Date(NOW + 1000 + 180 * DAY).toISOString(), card: 'none' },
    { id: a, name: '甲', arcana: '聖詠者', createdAt: '2026-12-27T10:00:00.000Z', expiresAt: new Date(NOW + 180 * DAY).toISOString(), card: 'none' },
  ] });
});

test('the list is only for who has the key', async () => {
  const { call, make } = setup();
  await make();
  for (const headers of [{}, { 'x-usage-key': 'other' }]) {
    const res = await call('shares', { headers });
    assert.deepEqual([res.status, await res.json()], [403, { error: 'key' }]);
  }
  for (const method of ['PUT', 'DELETE']) assert.equal((await call('shares', { method, headers: KEY })).status, 405);
});

test('without an arcana, or with one nobody knows, there is no name of it', async () => {
  const { make, list } = setup();
  for (const [i, id] of [undefined, 0, 999, -1].entries()) await make({ name: `n${i}`, ...arcana(id) });
  assert.deepEqual((await list()).shares.map((s) => s.arcana), [null, null, null, null]);
});

test('the state of a picture is none until it is stored', async () => {
  const { make, list, sql } = setup();
  const id = await make();
  for (const [card, told] of [[`drawing:${NOW}:x`, 'none'], ['done', 'done'], ['removed', 'removed']]) {
    await sql('UPDATE shares SET card = ? WHERE id = ?', card, id);
    assert.equal((await list()).shares[0].card, told);
  }
});

test('fifty at most, and none that is too old', async () => {
  const { at, make, list } = setup();
  const old = await make({ name: 'old' });
  at.now += 180 * DAY;
  const ids = [];
  for (let i = 0; i < 52; i++) { at.now += 1000; ids.push(await make({ name: `n${i}` })); }
  const { shares } = await list();
  assert.deepEqual(shares.map((s) => s.id), ids.toReversed().slice(0, 50));
  assert.ok(!shares.some((s) => s.id === old));
});

test('the same content stays one entry in its place, and comes back as a new one when it was too old', async () => {
  const { at, make, list, sql } = setup();
  const id = await make(arcana(2));
  at.now += DAY;
  const other = await make({ name: '乙' });
  assert.equal(await make(arcana(2)), id);
  assert.deepEqual((await list()).shares.map((s) => s.id), [other, id]);
  // Made before there was an arcana to keep.
  await sql('UPDATE shares SET arcana = NULL WHERE id = ?', id);
  at.now += 200 * DAY;
  assert.deepEqual(await list(), { v: 1, shares: [] });
  assert.equal(await make(arcana(2)), id);
  const { shares } = await list();
  assert.deepEqual(shares.map((s) => [s.id, s.arcana, s.createdAt]), [[id, '聖詠者', new Date(at.now).toISOString()]]);
});

test('the sweep leaves nothing of the character where a picture was removed', async () => {
  const { env, at, make, sql } = setup();
  const id = await make(arcana(2));
  await sql("UPDATE shares SET card = 'removed' WHERE id = ?", id);
  at.now += 181 * DAY;
  await sweep(env, at.now);
  assert.deepEqual((await sql('SELECT name, arcana FROM shares')).results, [{ name: null, arcana: null }]);
  await make(arcana(2));
  assert.deepEqual((await sql('SELECT name, arcana FROM shares')).results, [{ name: '某人', arcana: 2 }]);
});

test('what the old program made is kept by the new columns, and it can go on', async () => {
  const db = openTestDb({ dir: 'migrations-gear', stopBefore: '0002' });
  // The statement of the program before 0002.
  const old = (id) => db.prepare("INSERT INTO shares (id, content, code, adjust, name, created_at, expires_at, extended_day) VALUES (?1, ?1, x'01', '{}', '舊', ?2, ?3, '2026-12-27')").bind(id, NOW, NOW + DAY).run();
  await old('1111111111');
  await db.migrateRest();
  await old('2222222222');
  assert.deepEqual((await setup(db).list()).shares.map((s) => [s.id, s.name, s.arcana]), [['2222222222', '舊', null], ['1111111111', '舊', null]]);
});

test('the list is read by its index', async () => {
  const { sql } = setup();
  const { results } = await sql('EXPLAIN QUERY PLAN SELECT id FROM shares WHERE expires_at > 0 ORDER BY created_at DESC, id DESC LIMIT 50');
  assert.match(results.map((r) => r.detail).join('\n'), /^SCAN shares USING (COVERING )?INDEX shares_created$/);
});

test('the tool fills in the arcana of what is there already', async () => {
  const { make, list, sql } = setup();
  const ids = [await make(arcana(2)), await make(), await make({ ...arcana(8), name: '乙' })];
  await sql('UPDATE shares SET arcana = NULL');
  const { results } = await sql('SELECT id, hex(code) AS code FROM shares WHERE arcana IS NULL AND length(code) > 0');
  const exported = JSON.stringify([{ results, success: true }]);
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../tools/gear-share-arcana.mjs', import.meta.url))], { input: exported, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const lines = run.stdout.trim().split('\n');
  assert.equal(lines.length, 2);
  assert.doesNotMatch(run.stdout + run.stderr, /某人|乙/);
  for (const line of lines) await sql(line);
  const names = Object.fromEntries((await list()).shares.map((s) => [s.id, s.arcana]));
  assert.deepEqual(ids.map((id) => names[id]), ['聖詠者', null, '禁忌鍊金士']);
});

test('the tool writes nothing it did not make itself', () => {
  const code = (gear) => deflateRawSync(JSON.stringify(gear)).toString('hex');
  const rows = [{ id: "1' OR 1=1 --", code: code(arcana(2)) }, { id: '1111111111', code: 'zz' }, { id: '2222222222', code: code(arcana('2; DROP TABLE shares')) }, { id: '3333333333', code: code(arcana(2)) }];
  const { updates, unread } = updatesOf([{ results: rows }]);
  assert.deepEqual(updates, ["UPDATE shares SET arcana = 2 WHERE id = '3333333333' AND arcana IS NULL;"]);
  assert.equal(unread, 2);
  assert.throws(() => updatesOf({ error: 'x' }));
});
