import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { openTestDb } from './d1.mjs';
import worker from '../src/worker.js';
import { cleanGear } from '../src/gear/clean.js';
import { handleGear, sweep } from '../src/gear/api.js';
import { LIMITS, addUsage } from '../src/gear/shares.js';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { placeholders } from '../tools/check-deploy.mjs';

const NOW = Date.parse('2026-12-27T03:00:00Z');
const DAY = 86_400_000;
const HOST = 'https://mabinogi.moguforge.com';
const SAMPLE = readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8').trim();
const GEAR = { ...(await decodeGear(SAMPLE)).gear, v: 2 };

function setup(more = {}) {
  const env = { GEAR_DB: openTestDb({ dir: 'migrations-gear' }), GEAR_HASH_KEY: 'hash', GEAR_USAGE_KEY: 'usage-key', ...more };
  const at = { now: NOW };
  const call = (path, { host = HOST, ...init } = {}) => handleGear(new Request(host + path, init), env, {}, { now: () => at.now });
  const post = (body, init = {}) => call('/api/gear/shares', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'cf-connecting-ip': '203.0.113.7' }, ...init });
  return { env, at, call, post };
}
const share = (more = {}) => ({ gear: GEAR, adjust: { v: 1 }, anonymous: false, ...more });
const errorOf = async (res) => [res.status, (await res.json()).error];

test('a share is made and read, and nothing removes it', async () => {
  const { call, post } = setup();
  const res = await post(share({ adjust: { v: 1, weaponSet: 'II', junk: 'x' } }));
  assert.equal(res.status, 201);
  const made = await res.json();
  assert.deepEqual(Object.keys(made).sort(), ['card', 'expiresAt', 'id', 'url']);
  assert.equal(made.url, `${HOST}/g/${made.id}`);
  const read = await (await call(`/api/gear/shares/${made.id}`)).json();
  assert.deepEqual(Object.keys(read).sort(), ['adjust', 'card', 'code', 'expiresAt']);
  assert.equal(read.adjust.weaponSet, 'II');
  assert.equal('junk' in read.adjust, false);
  const { ok, gear } = await decodeGear(read.code);
  assert.ok(ok);
  assert.deepEqual(gear, cleanGear(GEAR, { anonymous: false }));
  assert.equal(gear.name, '聖詠者Demo');
  assert.deepEqual(await errorOf(await call(`/api/gear/shares/${made.id}`, { method: 'DELETE' })), [405, 'method']);
  assert.equal((await call(`/api/gear/shares/${made.id}`)).status, 200);
});

test('the link is that of the site, or of the computer it is developed on', async () => {
  for (const [host, site] of [[HOST, HOST], ['http://mabinogi.moguforge.com', HOST], ['http://localhost:8787', 'http://localhost:8787'], ['http://127.0.0.1:8795', 'http://127.0.0.1:8795']]) {
    const { id, url } = await (await setup().post(share(), { host })).json();
    assert.equal(url, `${site}/g/${id}`);
  }
  // With routes, wrangler dev gives every request the host of the first one, unless it is told another.
  const config = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.equal(JSON.parse(config.replace(/^\s*\/\/.*$/gm, '')).dev?.host, 'localhost:8787');
});

test('every reply stays out of search engines and caches', async () => {
  const { call, post } = setup();
  for (const res of [await post(share()), await post('x'), await call('/api/gear/shares/1111111111'), await call('/api/gear/nothing'), await call('/api/gear/usage')]) {
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
    assert.equal(res.headers.get('cache-control'), 'no-store');
  }
});

test('the server cleans the gear itself, whatever the page sent', async () => {
  const { env, call, post } = setup();
  const sent = { v: 2, name: '某人', junk: 'SomePlayer', pets: [{ race: 1 }], items: [{ pocket: 10, note: 'SomePlayer', item: { id: 1, metadata: 'OWNER:s:SomePlayer;MDEF:f:10;' } }, { pocket: 'x' }] };
  const { id } = await (await post(share({ gear: sent, anonymous: true }))).json();
  const { gear } = await decodeGear((await (await call(`/api/gear/shares/${id}`)).json()).code);
  assert.deepEqual(gear, { v: 2, items: [{ pocket: 10, item: { id: 1, metadata: 'MDEF:f:10;' } }] });
  assert.equal((await env.GEAR_DB.prepare('SELECT name FROM shares').first()).name, null);
  const { id: named } = await (await post(share({ gear: sent }))).json();
  assert.equal((await env.GEAR_DB.prepare('SELECT name FROM shares WHERE id = ?').bind(named).first()).name, '某人');
});

test('ranks are kept short, in whatever form they come', async () => {
  const { env, post } = setup();
  const ids = [];
  for (const skillRanks of [{ 10001: 5, 10003: 5, 20000: 18 }, { 5: [10001, 2], 18: [20000] }]) ids.push((await (await post(share({ gear: { v: 2, skillRanks } }))).json()).id);
  assert.equal(ids[0], ids[1]);
  const { code } = await env.GEAR_DB.prepare('SELECT code FROM shares').first();
  assert.equal(inflateRawSync(Uint8Array.from(code)).toString(), '{"v":2,"skillRanks":{"5":[10001,2],"18":[20000]}}');
});

test('what is no share is refused', async () => {
  const { post } = setup();
  for (const body of ['', 'x', '[]', 'null', share({ gear: undefined }), share({ gear: 1 }), share({ gear: [] }), share({ gear: {} }), share({ gear: { v: 1 } }), share({ gear: { v: '2' } }), share({ gear: SAMPLE }), share({ gear: { v: 2, skillRanks: { 5: [0] } } }),
    share({ adjust: undefined }), share({ adjust: { v: 2 } }), share({ anonymous: undefined }), share({ anonymous: 'no' })]) {
    assert.deepEqual(await errorOf(await post(body)), [400, 'bad'], JSON.stringify(body)?.slice(-60));
  }
});

test('what is too large is refused, also when the length is not told', async () => {
  const { post } = setup();
  const large = JSON.stringify(share({ more: 'x'.repeat(262_144) }));
  assert.deepEqual(await errorOf(await post(large)), [413, 'tooBig']);
  const stream = new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(30_000)); } }); // without an end
  assert.deepEqual(await errorOf(await post(null, { body: stream, duplex: 'half' })), [413, 'tooBig']);
  const unmet = Array.from({ length: 200 }, (_, i) => `${i}`.padEnd(100, 'x'));
  assert.deepEqual(await errorOf(await post(share({ adjust: { v: 1, unmet } }))), [413, 'tooBig']);
});

test('a gear with every extra equipment set full can be shared', async () => {
  const { call, post } = setup();
  // The largest items seen are about 800 bytes; 20 sets of 8 are what the game has room for.
  const item = GEAR.items.map((e) => e.item).reduce((a, b) => (JSON.stringify(b).length > JSON.stringify(a).length ? b : a));
  const sets = Array.from({ length: 20 }, (_, index) => ({ index, items: Array.from({ length: 8 }, (_, slot) => ({ slot, item })) }));
  const body = JSON.stringify(share({ gear: { ...GEAR, extraSets: { active: 0, sets } } }));
  assert.ok(body.length > 100_000, `${body.length}`);
  const res = await post(body);
  assert.equal(res.status, 201);
  const { gear } = await decodeGear((await (await call(`/api/gear/shares/${(await res.json()).id}`)).json()).code);
  assert.deepEqual(gear.extraSets.sets.map((s) => s.items.length), Array(20).fill(8));
});

test('two players with the same gear get the same link, which takes one place', async () => {
  const { env, call, post } = setup();
  const of = async (ip, more) => (await (await post(share(more), { headers: { 'cf-connecting-ip': ip } })).json()).url;
  const url = await of('203.0.113.7');
  assert.equal(await of('203.0.113.8'), url);
  const turn = (v) => (Array.isArray(v) ? v.map(turn) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, turn(x)]).reverse()) : v);
  assert.equal(await of('203.0.113.9', { gear: turn({ ...GEAR, pets: [{ race: 1 }] }), adjust: turn({ v: 1 }) }), url, 'what is not kept does not count, nor the order');
  const usage = await (await call('/api/gear/usage', { headers: { 'x-usage-key': 'usage-key' } })).json();
  assert.equal(usage.shares.used, 1);
  assert.equal((await env.GEAR_DB.prepare('SELECT sum(n) AS n FROM makers').first()).n, 1);
  const others = [await of('203.0.113.7', { anonymous: true }), await of('203.0.113.7', { adjust: { v: 1, weaponSet: 'II' } })];
  assert.equal(new Set([url, ...others]).size, 3);
});

test('the order in which things were ticked makes no other link', async () => {
  const { post } = setup();
  const step = (id) => ({ id, name: id, place: 1, label: 'x' });
  const of = async (adjust) => (await (await post(share({ adjust: { v: 1, ...adjust } }))).json()).id;
  const id = await of({ trial: [step('a'), step('b')], buffs: ['x', 'y'], unmet: ['m', 'n'], dolls: [10, 9] });
  assert.equal(await of({ trial: [step('b'), step('a')], buffs: ['y', 'x'], unmet: ['n', 'm'], dolls: [9, 10] }), id);
  assert.equal(await of({ gains: { music: '1', debuff: '2' } }), await of({ gains: { debuff: '2', music: '1' } }));
  for (const other of [{ trial: [step('a')], buffs: ['x', 'y'], unmet: ['m', 'n'], dolls: [9, 10] }, { trial: [step('a'), { ...step('b'), place: 2 }], buffs: ['x', 'y'], unmet: ['m', 'n'], dolls: [9, 10] }]) assert.notEqual(await of(other), id);
});

test('a share can be read while nothing can be written', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { env, at, call, post } = setup();
  const { id, expiresAt } = await (await post(share())).json();
  at.now += DAY;
  const db = env.GEAR_DB;
  env.GEAR_DB = { prepare: (sql) => { if (/^UPDATE/.test(sql)) throw new Error('D1_ERROR'); return db.prepare(sql); } };
  const res = await call(`/api/gear/shares/${id}`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).expiresAt, expiresAt);
});

test('the limits have an answer of their own', async () => {
  const { env, at, post } = setup();
  let n = 0;
  const share = () => ({ gear: GEAR, adjust: { v: 1, ranks: { 1: n++ } }, anonymous: false });
  for (let i = 0; i < 10; i++) assert.equal((await post(share())).status, 201);
  assert.deepEqual(await errorOf(await post(share())), [429, 'perHour']);
  await addUsage(env.GEAR_DB, NOW, 'shares', LIMITS.today);
  at.now += 3_600_000;
  assert.deepEqual(await errorOf(await post(share())), [429, 'today']);
  const full = setup({ GEAR_DB: openTestDb({ dir: 'migrations-gear', sizeAfter: LIMITS.dbBytes }) });
  assert.deepEqual(await errorOf(await full.post(share())), [503, 'full']);
});

test('opening extends a share, a peek does not', async () => {
  const { at, call, post } = setup();
  const { id, expiresAt } = await (await post(share())).json();
  at.now += 3 * DAY;
  assert.equal((await (await call(`/api/gear/shares/${id}?peek=1`)).json()).expiresAt, expiresAt);
  assert.equal((await (await call(`/api/gear/shares/${id}`)).json()).expiresAt, expiresAt + 3 * DAY);
});

test('the usage is only for who has the key, and starts anew each day', async () => {
  const { at, call, post } = setup();
  await post(share());
  const ask = (key) => call('/api/gear/usage', { headers: key === undefined ? {} : { 'x-usage-key': key } });
  for (const key of [undefined, '', 'wrong']) assert.deepEqual(await errorOf(await ask(key)), [403, 'key']);
  assert.equal((await (await ask('usage-key')).json()).shares.used, 1);
  at.now += DAY;
  assert.equal((await (await ask('usage-key')).json()).shares.used, 0);
  const none = setup({ GEAR_USAGE_KEY: undefined });
  assert.equal((await none.call('/api/gear/usage', { headers: { 'x-usage-key': 'undefined' } })).status, 403);
});

test('other paths, methods and hosts have nothing here', async () => {
  const { call, post } = setup();
  for (const path of ['/api/gear/', '/api/gear/nothing', '/api/gear/shares/short', '/api/gear/shares/0000000000', '/api/gear/shares/1111111111/more']) assert.equal((await call(path)).status, 404, path);
  assert.equal((await call('/api/gear/shares', { method: 'PUT' })).status, 405);
  assert.equal((await call('/api/gear/shares/1111111111', { method: 'PUT' })).status, 405);
  for (const host of ['https://mabinogi.elden-mogu.com', 'https://moguworkshop.someone.workers.dev', 'https://localhost.example.com']) {
    assert.equal((await call('/api/gear/usage', { host, headers: { 'x-usage-key': 'usage-key' } })).status, 404, host);
    assert.deepEqual(await errorOf(await post(share(), { host })), [404, 'not found'], host);
  }
});

test('a failing database is told without a word about the share', async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const broken = { prepare() { throw new Error('D1_ERROR at 1111111111 for 某人'); } };
  const { call, post } = setup({ GEAR_DB: broken });
  assert.deepEqual(await errorOf(await call('/api/gear/shares/1111111111')), [503, 'unavailable']);
  assert.deepEqual(await errorOf(await post(share())), [503, 'unavailable']);
  assert.equal(said.mock.callCount(), 2);
  assert.doesNotMatch(JSON.stringify(said.mock.calls.map((c) => c.arguments)), /1111111111|某人/);
});

test('without the secret for the addresses nothing is made', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.deepEqual(await errorOf(await setup({ GEAR_HASH_KEY: undefined }).post(share())), [503, 'unavailable']);
});

test('the worker hands these paths on and sweeps by the clock', async () => {
  const { env, post } = setup();
  assert.equal((await worker.fetch(new Request(`${HOST}/api/gear/usage`, { headers: { 'x-usage-key': 'usage-key' } }), env, {})).status, 200);
  await post(share());
  const waits = [];
  await worker.scheduled({ scheduledTime: NOW + 181 * DAY }, env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  assert.equal((await env.GEAR_DB.prepare('SELECT count(*) AS n FROM shares').first()).n, 0);
  assert.deepEqual(await sweep(env, NOW), []);
});

test('a deploy is stopped while the database has no id', () => {
  const config = (id) => `{ // a comment\n "d1_databases": [{ "binding": "GEAR_DB", "database_id": "${id}" }] }`;
  assert.deepEqual(placeholders(config('00000000-0000-0000-0000-000000000000')), ['GEAR_DB']);
  assert.deepEqual(placeholders(config('6f0f89cb-55aa-42b5-b07c-f4f1b434976f')), []);
  assert.match(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts.predeploy, /check-deploy\.mjs/);
});
