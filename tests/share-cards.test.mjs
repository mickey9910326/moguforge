import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openTestDb } from './d1.mjs';
import { handleGear, sweep } from '../src/gear/api.js';
import { handleSharePage } from '../src/gear/page.js';
import { CARD_LIMITS, isCard } from '../src/gear/cards.js';
import { LIMITS } from '../src/gear/shares.js';

const NOW = Date.parse('2026-12-27T03:00:00Z');
const [HOUR, DAY] = [3_600_000, 86_400_000];
const HOST = 'https://mabinogi.moguforge.com';
const KEY = { 'x-usage-key': 'usage-key' };
const HTML = readFileSync(new URL('../public/gear/index.html', import.meta.url), 'utf8');
const PLAIN = 'the picture of everyone';
const ASSETS = { fetch: async (r) => (new URL(r.url).pathname === '/gear/' ? new Response(HTML) : new URL(r.url).pathname.endsWith('mogu-chicken-256.png') ? new Response(PLAIN, { headers: { 'content-type': 'image/png' } }) : new Response('', { status: 404 })) };

/** A JPEG as far as its header goes. */
function jpeg({ width = 1200, height = 630, size = 5000, mark = 7, sof = 0xc0 } = {}) {
  const head = [0xff, 0xd8, 0xff, 0xe0, 0, 16, ...'JFIF\0'].map((c) => (typeof c === 'string' ? c.charCodeAt(0) : c));
  const frame = [0xff, sof, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  const bytes = new Uint8Array(size).fill(mark);
  bytes.set(head); bytes.set(frame, 20); bytes.set([0xff, 0xda], 39); bytes.set([0xff, 0xd9], size - 2);
  return bytes;
}
function bucket() {
  const kept = new Map();
  return {
    kept,
    put: async (key, value, options) => { kept.set(key, { bytes: new Uint8Array(value), options }); },
    get: async (key) => { const o = kept.get(key); return o ? { body: o.bytes, size: o.bytes.length } : null; },
    delete: async (keys) => { for (const k of [keys].flat()) kept.delete(k); },
  };
}
function setup(more = {}) {
  const env = { GEAR_DB: openTestDb({ dir: 'migrations-gear' }), GEAR_CARDS: bucket(), GEAR_HASH_KEY: 'hash', GEAR_USAGE_KEY: 'usage-key', ASSETS, ...more };
  const at = { now: NOW };
  const call = (path, init) => handleGear(new Request(HOST + path, init), env, {}, { now: () => at.now });
  const page = (path) => handleSharePage(new Request(HOST + path), env, { now: () => at.now });
  const from = (ip) => ({ 'cf-connecting-ip': ip });
  const make = async (n = 0, ip = '203.0.113.7') => { const res = await call('/api/gear/shares', { method: 'POST', body: JSON.stringify({ gear: { v: 2, name: '某人' }, adjust: { v: 1, ranks: { 1: n } }, anonymous: false }), headers: from(ip) }); return { status: res.status, ...await res.json() }; };
  const put = (id, body = jpeg(), ip = '203.0.113.7') => call(`/api/gear/shares/${id}/card`, { method: 'PUT', body, headers: from(ip) });
  const read = async (id) => (await call(`/api/gear/shares/${id}`)).json();
  const remove = (id, headers = KEY) => call(`/api/gear/shares/${id}/card`, { method: 'DELETE', headers });
  const usage = async () => (await call('/api/gear/usage', { headers: KEY })).json();
  const shown = async (id) => { const res = await page(`/g/${id}/card`); return { res, text: res.headers.get('content-type') === 'image/jpeg' ? new Uint8Array(await res.arrayBuffer()) : await res.text() }; };
  return { env, at, call, page, make, put, read, remove, usage, shown };
}
const errorOf = async (res) => [res.status, (await res.json()).error];

test('a picture is taken for a share without one, and shown', async () => {
  const { make, put, read, shown, usage, env } = setup();
  const { id, card } = await make();
  assert.equal(card, false);
  assert.equal((await read(id)).card, false);
  assert.equal((await shown(id)).text, PLAIN);
  const sent = jpeg();
  assert.equal((await put(id, sent)).status, 201);
  const { res, text } = await shown(id);
  assert.deepEqual(text, sent);
  assert.deepEqual(['content-type', 'x-content-type-options', 'x-robots-tag', 'cache-control'].map((h) => res.headers.get(h)), ['image/jpeg', 'nosniff', 'noindex', 'no-cache']);
  assert.equal((await read(id)).card, true);
  assert.deepEqual([...env.GEAR_CARDS.kept.values()][0].options, { httpMetadata: { contentType: 'image/jpeg' } });
  const { cards, images, browser } = await usage();
  assert.deepEqual(cards, { renderer: 'client', done: 1, failed: 0, skipped: 0 });
  assert.deepEqual(images, { bytes: sent.length, limit: LIMITS.imageBytes });
  assert.deepEqual([browser.usedMs, browser.exhausted], [0, false]);
});

test('a picture that is there is not replaced, not by who made the share either', async () => {
  const { make, put, shown, usage } = setup();
  const { id } = await make();
  const first = jpeg({ mark: 1 });
  await put(id, first);
  for (const ip of ['203.0.113.7', '203.0.113.8']) assert.deepEqual(await errorOf(await put(id, jpeg({ mark: 2 }), ip)), [409, 'done']);
  assert.deepEqual((await shown(id)).text, first);
  assert.equal((await usage()).images.bytes, first.length);
});

test('when the maker did not manage, anyone who opens it can, and so can who shares the same', async () => {
  const { make, put, read } = setup();
  const a = await make(1);
  assert.deepEqual(await errorOf(await put(a.id, jpeg({ width: 10 }))), [400, 'bad']);
  assert.equal((await read(a.id)).card, false);
  assert.equal((await put(a.id, jpeg(), '203.0.113.8')).status, 201);
  const b = await make(2);
  const again = await make(2, '203.0.113.9');
  assert.deepEqual([again.id, again.card], [b.id, false]);
  assert.equal((await put(again.id, jpeg(), '203.0.113.9')).status, 201);
  assert.equal((await make(2)).card, true);
});

test('only a JPEG of 1200x630 that is not too large is taken', async () => {
  assert.ok(isCard(jpeg()) && isCard(jpeg({ sof: 0xc2 })));
  const cut = jpeg().slice(0, 30);
  const png = new Uint8Array(5000).fill(1); png.set([0x89, 0x50, 0x4e, 0x47]);
  const open = jpeg(); open.set([0, 0], open.length - 2);
  const endless = new Uint8Array(5000); endless.set([0xff, 0xd8, 0xff, 0xe0, 0, 0]); endless.set([0xff, 0xd9], 4998);
  const bad = [new Uint8Array(0), cut, png, open, endless, jpeg({ width: 1201 }), jpeg({ height: 1200, width: 630 }), new TextEncoder().encode('<svg onload="x">')];
  for (const b of bad) assert.equal(isCard(b), false);
  const { env, make, put, call, usage } = setup();
  const { id } = await make();
  for (const b of bad) assert.deepEqual(await errorOf(await put(id, b)), [400, 'bad']);
  const large = jpeg({ size: CARD_LIMITS.bytes + 1 });
  assert.deepEqual(await errorOf(await put(id, large)), [413, 'tooBig']);
  const stream = new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(100_000)); } }); // without an end
  assert.deepEqual(await errorOf(await call(`/api/gear/shares/${id}/card`, { method: 'PUT', body: stream, duplex: 'half' })), [413, 'tooBig']);
  assert.equal(env.GEAR_CARDS.kept.size, 0);
  assert.equal((await usage()).cards.failed, bad.length + 2);
  assert.equal((await put(id, jpeg({ size: CARD_LIMITS.bytes }))).status, 201);
});

test('of several at once one is taken', async () => {
  const { make, put, shown, usage } = setup();
  const { id } = await make();
  const all = await Promise.all([1, 2, 3, 4].map((mark) => put(id, jpeg({ mark, size: 4000 + mark }), `203.0.113.${mark}`)));
  assert.deepEqual(all.map((r) => r.status).sort(), [201, 409, 409, 409]);
  const winner = all.findIndex((r) => r.status === 201) + 1;
  assert.deepEqual((await shown(id)).text, jpeg({ mark: winner, size: 4000 + winner }));
  const { cards, images } = await usage();
  assert.deepEqual([cards.done, images.bytes], [1, 4000 + winner]);
});

test('an upload that broke off does not close the share', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { env, at, make, put, read, usage } = setup();
  const [a, b] = [await make(1), await make(2)];
  const works = env.GEAR_CARDS.put;
  env.GEAR_CARDS.put = async () => { throw new Error('R2'); };
  assert.deepEqual(await errorOf(await put(a.id)), [503, 'unavailable']);
  assert.deepEqual([(await read(a.id)).card, (await usage()).images.bytes], [false, 0]);
  env.GEAR_CARDS.put = () => new Promise(() => {}); // the worker is gone in the middle
  put(b.id);
  await new Promise((r) => setTimeout(r, 20));
  env.GEAR_CARDS.put = works;
  assert.deepEqual(await errorOf(await put(b.id)), [409, 'done']);
  assert.equal((await read(b.id)).card, true, 'nobody else has to try now');
  at.now += CARD_LIMITS.stuckMs + 1;
  assert.equal((await read(b.id)).card, false);
  assert.equal((await put(b.id)).status, 201);
  assert.equal((await usage()).images.bytes, 5000);
});

test('a picture that was removed never comes back', async () => {
  const { env, at, make, put, read, remove, shown, usage } = setup();
  const [a, b] = [await make(1), await make(2)];
  await put(a.id);
  for (const { id } of [a, a, b]) assert.equal((await remove(id)).status, 204, 'also without a picture, and twice');
  assert.equal(env.GEAR_CARDS.kept.size, 0);
  assert.equal((await usage()).images.bytes, 0);
  for (const { id } of [a, b]) {
    assert.equal((await shown(id)).text, PLAIN);
    assert.equal((await read(id)).card, true, 'so that nobody draws it');
    assert.deepEqual(await errorOf(await put(id)), [409, 'done']);
  }
  assert.deepEqual([(await make(1)).id, (await make(1)).card], [a.id, true]);
  // Not after it was too old and swept either; then nothing of the character is left.
  at.now += 181 * DAY;
  assert.deepEqual(await sweep(env, at.now), []);
  assert.deepEqual({ ...await env.GEAR_DB.prepare('SELECT length(code) AS code, adjust, name FROM shares WHERE id = ?').bind(a.id).first() }, { code: 0, adjust: '{}', name: null });
  const again = await make(1);
  assert.deepEqual([again.status, again.id, again.card], [201, a.id, true]);
  assert.match((await read(a.id)).code, /^mogugi-gear:2:.{10,}/);
  assert.equal((await env.GEAR_DB.prepare('SELECT name FROM shares WHERE id = ?').bind(a.id).first()).name, '某人');
  assert.deepEqual(await errorOf(await put(a.id)), [409, 'done']);
});

test('a picture removed while it is uploaded does not stay', async () => {
  const { env, make, put, remove, shown, usage } = setup();
  const { id } = await make();
  const works = env.GEAR_CARDS.put;
  env.GEAR_CARDS.put = async (...a) => { assert.equal((await remove(id)).status, 204); await works(...a); };
  assert.deepEqual(await errorOf(await put(id)), [409, 'done']);
  assert.equal(env.GEAR_CARDS.kept.size, 0);
  assert.equal((await shown(id)).text, PLAIN);
  assert.equal((await usage()).images.bytes, 0);
});

test('only who has the key removes, and only what is there', async () => {
  const { make, put, remove, shown, call } = setup();
  const { id } = await make();
  await put(id);
  for (const headers of [{}, { 'x-usage-key': 'wrong' }]) for (const path of [id, '1111111111']) assert.deepEqual(await errorOf(await remove(path, headers)), [403, 'key']);
  assert.notEqual((await shown(id)).text, PLAIN);
  for (const path of ['1111111111', 'short']) assert.equal((await remove(path)).status, 404);
  assert.equal((await call(`/api/gear/shares/${id}`, { method: 'DELETE', headers: KEY })).status, 405, 'the share itself stays');
  for (const method of ['GET', 'POST']) assert.equal((await call(`/api/gear/shares/${id}/card`, { method })).status, 405);
  assert.equal((await setup({ GEAR_USAGE_KEY: undefined }).remove(id, { 'x-usage-key': 'undefined' })).status, 403);
});

test('an address has turns for pictures, apart from those for shares', async () => {
  const { at, make, put, usage } = setup();
  const ids = [];
  for (let i = 0; i < 25; i++) ids.push((await make(i, `198.51.100.${i}`)).id);
  for (let i = 0; i < 5; i++) await put(ids[24], jpeg({ width: 1 }));
  for (let i = 0; i < CARD_LIMITS.perHour - 5; i++) assert.equal((await put(ids[i])).status, 201);
  assert.deepEqual(await errorOf(await put(ids[20])), [429, 'perHour']);
  assert.deepEqual(await errorOf(await put(ids[20], jpeg({ width: 1 }))), [429, 'perHour']);
  assert.equal((await usage()).cards.failed, 5, 'who has no turn writes nothing');
  assert.equal((await make(100)).status, 201, 'shares have turns of their own');
  assert.equal((await put(ids[20], jpeg(), '203.0.113.99')).status, 201);
  at.now += HOUR;
  assert.equal((await put(ids[21])).status, 201);
});

test('60 pictures a day for one address', async () => {
  const { at, make, put } = setup();
  const { id } = await make();
  for (let h = 0; h < 3; h++) { for (let i = 0; i < 20; i++) assert.equal((await put(id, jpeg({ width: 1 }))).status, 400); at.now += HOUR; }
  assert.deepEqual(await errorOf(await put(id)), [429, 'perDay']);
});

test('no more pictures than there is room for', async () => {
  const { env, make, put, usage, remove } = setup();
  const [a, b] = [await make(1), await make(2)];
  await put(a.id);
  await env.GEAR_DB.prepare('UPDATE usage SET n = ? WHERE day = ?').bind(LIMITS.imageBytes - 4999, 'total').run();
  assert.deepEqual(await errorOf(await put(b.id)), [503, 'full']);
  assert.equal((await usage()).cards.skipped, 1);
  await remove(a.id);
  assert.equal((await put(b.id)).status, 201);
});

test('the sweep takes the pictures of old shares along and counts anew', async () => {
  const { env, at, make, put, usage } = setup();
  const [a, b] = [await make(1), await make(2)];
  await put(a.id);
  at.now += 100 * DAY;
  await put(b.id);
  assert.equal(env.GEAR_CARDS.kept.size, 2);
  await env.GEAR_DB.prepare("UPDATE usage SET n = 1 WHERE day = 'total'").run();
  await env.GEAR_DB.prepare('UPDATE shares SET expires_at = ? WHERE id = ?').bind(at.now + 100 * DAY, b.id).run();
  at.now += 81 * DAY;
  assert.deepEqual(await sweep(env, at.now), [a.id]);
  assert.deepEqual([...env.GEAR_CARDS.kept.keys()], [`cards/${b.id}.jpg`]);
  assert.equal((await usage()).images.bytes, 5000);
});

test('an upload that took long counts from when it is there', async () => {
  const { at, call, make, put, shown, env } = setup();
  const { id } = await make();
  const slow = new ReadableStream({ async pull(c) { at.now += CARD_LIMITS.stuckMs + 1000; c.enqueue(jpeg({ mark: 1 })); c.close(); } }, { highWaterMark: 0 });
  const store = env.GEAR_CARDS.put;
  let second;
  env.GEAR_CARDS.put = async (...args) => { env.GEAR_CARDS.put = store; second = await put(id, jpeg({ mark: 2 }), '203.0.113.8'); return store(...args); };
  const first = await call(`/api/gear/shares/${id}/card`, { method: 'PUT', body: slow, duplex: 'half', headers: { 'cf-connecting-ip': '203.0.113.7' } });
  assert.deepEqual([first.status, second.status], [201, 409]);
  assert.deepEqual((await shown(id)).text, jpeg({ mark: 1 }));
});

test('what is shared again while the sweep runs can get a new picture', async () => {
  const { env, at, make, put, usage } = setup();
  const { id } = await make(1);
  await put(id);
  at.now += 181 * DAY;
  const drop = env.GEAR_CARDS.delete;
  env.GEAR_CARDS.delete = async (keys) => { await drop(keys); await make(1); };
  assert.deepEqual(await sweep(env, at.now), []);
  assert.equal((await make(1)).card, false);
  assert.equal((await usage()).images.bytes, 0);
  assert.equal((await put(id)).status, 201);
});

test('the sweep also takes pictures that were left behind', async () => {
  const { env, at, make, put, remove } = setup();
  const [a, b] = [await make(1), await make(2)];
  await put(a.id);
  const drop = env.GEAR_CARDS.delete;
  env.GEAR_CARDS.delete = async () => { throw new Error('x'); };
  assert.equal((await remove(a.id)).status, 503);
  env.GEAR_CARDS.delete = drop;
  const store = env.GEAR_CARDS.put;
  env.GEAR_CARDS.put = async (...args) => { await store(...args); throw new Error('x'); };
  assert.equal((await put(b.id)).status, 503);
  assert.equal(env.GEAR_CARDS.kept.size, 2);
  at.now += 181 * DAY;
  await sweep(env, at.now);
  assert.equal(env.GEAR_CARDS.kept.size, 0);
});

test('while pictures cannot be deleted, the sweep does the rest and comes back for them', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { env, at, make, put } = setup();
  const [a, b] = [await make(1), await make(2)];
  await put(a.id);
  const drop = env.GEAR_CARDS.delete;
  env.GEAR_CARDS.delete = async () => { throw new Error('x'); };
  at.now += 181 * DAY;
  assert.deepEqual(await sweep(env, at.now), [b.id]);
  assert.equal((await env.GEAR_DB.prepare('SELECT count(*) AS n FROM makers').first()).n, 0);
  env.GEAR_CARDS.delete = drop;
  assert.deepEqual(await sweep(env, at.now), [a.id]);
  assert.equal(env.GEAR_CARDS.kept.size, 0);
});

test('without a place for pictures nobody is asked for one', async () => {
  const { env, make, put, read, shown } = setup({ GEAR_CARDS: undefined });
  const { id, card } = await make();
  assert.deepEqual([card, (await read(id)).card], [true, true]);
  assert.deepEqual(await errorOf(await put(id)), [503, 'full']);
  assert.equal((await shown(id)).text, PLAIN);
  await sweep(env, NOW + 181 * DAY);
});

test('a link has the large picture only when there is one', async () => {
  const { page, make, put, remove } = setup();
  const { id } = await make();
  const metas = async () => { const html = await (await page(`/g/${id}`)).text(); return ['og:image', 'og:image:width', 'og:image:height', 'twitter:card'].map((p) => [...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)">/g)].filter((m) => m[1] === p).map((m) => m[2]).join()); };
  const plain = await metas();
  assert.deepEqual(plain.slice(1), ['', '', '']);
  await put(id);
  assert.deepEqual(await metas(), [`${HOST}/g/${id}/card`, '1200', '630', 'summary_large_image']);
  await remove(id);
  assert.deepEqual(await metas(), plain);
});

test('while nothing can be read, the picture is that of the site', async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const { shown } = setup({ GEAR_DB: { prepare() { throw new Error('at 1111111111'); } } });
  const { res, text } = await shown('1111111111');
  assert.deepEqual([res.status, text], [200, PLAIN]);
  assert.doesNotMatch(JSON.stringify(said.mock.calls[0].arguments), /1111111111/);
});

test('there is no picture of what is not there', async () => {
  const { at, page, make, put } = setup();
  const { id } = await make();
  await put(id);
  for (const path of ['/g/1111111111/card', '/g/short/card', `/g/${id}/card/x`]) assert.equal((await page(path)).status, 404, path);
  assert.deepEqual(await errorOf(await put('1111111111')), [404, 'gone']);
  at.now += 181 * DAY;
  assert.equal((await page(`/g/${id}/card`)).status, 404);
  assert.deepEqual(await errorOf(await put(id)), [404, 'gone']);
});
