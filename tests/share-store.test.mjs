import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openTestDb } from './d1.mjs';
import { LIMITS, addUsage, contentOf, createShare, extendShare, hashIp, readShare, sweepShares, usageOf } from '../src/gear/shares.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = Date.parse('2026-12-27T03:00:00Z');
const code = Uint8Array.from({ length: 300 }, (_, i) => i % 256);
const open = (more) => openTestDb({ dir: 'migrations-gear', ...more });
let made = 0;
/** Each of another content, unless one is given. */
const make = (db, more = {}) => createShare(db, { content: `c${made++}`, code, adjust: '{"v":1}', name: null, ipHash: 'a', nowMs: NOW, ...more });
const count = async (db) => (await db.prepare('SELECT count(*) AS n FROM shares').first()).n;

test('what goes in comes out, byte for byte', async () => {
  const db = open();
  const { id, expiresAt } = await make(db, { name: '某人' });
  assert.match(id, /^[1-9A-HJ-NP-Za-km-z]{10}$/);
  assert.equal(expiresAt, NOW + 180 * DAY);
  const share = await readShare(db, id, NOW);
  assert.ok(share.code instanceof Uint8Array);
  assert.deepEqual({ ...share, code: [...share.code] }, { code: [...code], adjust: '{"v":1}', name: '某人', expiresAt, card: 'none' });
});

test('every share has an id of its own', async () => {
  const db = open();
  const made = [];
  for (let i = 0; i < 25; i++) made.push(await make(db, { ipHash: `ip${i}` }));
  assert.equal(new Set(made.map((m) => m.id)).size, 25);
});

test('one address makes 10 an hour and 30 a day', async () => {
  const db = open();
  const at = async (nowMs, n) => { const out = []; for (let i = 0; i < n; i++) out.push((await make(db, { nowMs })).error ?? 'ok'); return out; };
  assert.deepEqual(await at(NOW, 11), [...Array(10).fill('ok'), 'perHour']);
  assert.equal((await make(db, { ipHash: 'b' })).error, undefined, 'another address is not concerned');
  await at(NOW + HOUR, 10);
  assert.deepEqual(await at(NOW + 2 * HOUR, 11), [...Array(10).fill('ok'), 'perHour']);
  assert.deepEqual(await at(NOW + 3 * HOUR, 1), ['perDay']);
  assert.deepEqual(await at(NOW + DAY, 1), ['ok']);
});

test('the last place of the day goes to one, however many ask at once', async () => {
  const db = open();
  await addUsage(db, NOW, 'shares', LIMITS.today - 1);
  const made = await Promise.all([1, 2, 3, 4, 5].map((n) => make(db, { ipHash: `ip${n}` })));
  assert.deepEqual(made.map((m) => m.error ?? 'ok').sort(), ['ok', 'today', 'today', 'today', 'today']);
  assert.equal(await count(db), 1);
  assert.equal((await usageOf(db, NOW)).shares.used, LIMITS.today);
  assert.equal((await make(db, { nowMs: NOW + DAY })).error, undefined);
});

test('who is refused for the day has not used up a turn of their own', async () => {
  const db = open();
  await addUsage(db, NOW, 'shares', LIMITS.today);
  for (let i = 0; i < 12; i++) assert.equal((await make(db)).error, 'today');
});

test('a full database takes no more', async () => {
  const db = open({ sizeAfter: LIMITS.dbBytes });
  assert.deepEqual(await make(db), { error: 'full' });
  assert.equal(await count(db), 0);
});

test('reading does not extend, opening does, once a day', async () => {
  const db = open();
  const { id, expiresAt } = await make(db);
  const later = NOW + 5 * DAY;
  assert.equal((await readShare(db, id, later)).expiresAt, expiresAt);
  assert.equal(await extendShare(db, id, later), later + 180 * DAY);
  assert.equal(await extendShare(db, id, later + HOUR), later + 180 * DAY, 'the same day changes nothing');
  assert.equal((await readShare(db, id, later)).expiresAt, later + 180 * DAY);
});

test('an old share is gone at once and swept later', async () => {
  const db = open();
  const old = await make(db);
  const kept = await make(db, { nowMs: NOW + DAY });
  const end = old.expiresAt;
  assert.equal(await readShare(db, old.id, end), null);
  assert.ok(await readShare(db, old.id, end - 1));
  assert.deepEqual(await sweepShares(db, end), [old.id]);
  assert.deepEqual(await sweepShares(db, end), []);
  assert.ok(await readShare(db, kept.id, end));
});

test('the sweep forgets the addresses of yesterday and the usage of a month ago', async () => {
  const db = open();
  await make(db);
  await sweepShares(db, NOW);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM makers').first()).n, 1);
  await sweepShares(db, NOW + DAY);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM makers').first()).n, 0);
  assert.equal((await usageOf(db, NOW)).shares.used, 1);
  await sweepShares(db, NOW + 32 * DAY);
  assert.equal((await usageOf(db, NOW)).shares.used, 0);
});

const usedBy = async (db) => [(await usageOf(db, NOW)).shares.used, (await db.prepare('SELECT coalesce(sum(n), 0) AS n FROM makers').first()).n];

test('the same content is one share, whoever makes it, and takes one place', async () => {
  const db = open();
  const first = await make(db, { content: 'same' });
  const later = NOW + 2 * DAY;
  assert.deepEqual(await make(db, { content: 'same', ipHash: 'b', nowMs: later }), { id: first.id, expiresAt: later + 180 * DAY });
  assert.equal(await count(db), 1);
  assert.deepEqual(await usedBy(db), [1, 1]);
  assert.equal((await usageOf(db, later)).shares.used, 0);
});

test('the same content made at once is one share and takes one place', async () => {
  const db = open();
  const all = await Promise.all(['a', 'b', 'c', 'a', 'b'].map((ipHash) => make(db, { content: 'same', ipHash })));
  assert.deepEqual(all, Array(5).fill(all[0]));
  assert.ok(all[0].id);
  assert.equal(await count(db), 1);
  assert.deepEqual(await usedBy(db), [1, 1]);
});

test('what is there can be had when nothing new can be made', async () => {
  const db = open();
  const { id } = await make(db, { content: 'same' });
  for (let i = 1; i < 10; i++) await make(db);
  assert.equal((await make(db)).error, 'perHour');
  assert.equal((await make(db, { content: 'same' })).id, id);
  await addUsage(db, NOW, 'shares', LIMITS.today);
  assert.equal((await make(db, { ipHash: 'b' })).error, 'today');
  assert.equal((await make(db, { content: 'same', ipHash: 'b' })).id, id);
  const full = open({ sizeAfter: LIMITS.dbBytes });
  await full.prepare("INSERT INTO shares (id, content, code, adjust, created_at, expires_at, extended_day) VALUES ('1111111111', 'same', x'00', '{}', 0, ?, '')").bind(NOW + DAY).run();
  assert.equal((await make(full, { content: 'same' })).id, '1111111111');
  assert.equal((await make(full)).error, 'full');
});

test('an old one that is not swept yet does not stand in the way', async () => {
  const db = open();
  const { expiresAt: end } = await make(db, { content: 'same' });
  const again = await make(db, { content: 'same', nowMs: end });
  assert.equal(again.expiresAt, end + 180 * DAY);
  assert.ok(await readShare(db, again.id, end));
  assert.equal(await count(db), 1);
  assert.equal((await usageOf(db, end)).shares.used, 1, 'it counts as a new one');
  assert.deepEqual(await sweepShares(db, end), []);
});

test('the content does not depend on the order of the fields, but on everything else', async () => {
  const one = await contentOf([{ v: 2, items: [{ id: 1, level: 2 }] }, { v: 1 }]);
  assert.match(one, /^[0-9a-f]{64}$/);
  assert.equal(await contentOf([{ items: [{ level: 2, id: 1 }], v: 2, name: undefined }, { v: 1 }]), one);
  for (const other of [[{ v: 2, items: [{ id: 1, level: 3 }] }, { v: 1 }], [{ v: 2, items: [{ id: 1, level: 2 }], name: 'x' }, { v: 1 }], [{ v: 2, items: [{ id: 1, level: 2 }] }, { v: 1, trial: [] }], [{ v: 2, items: { 0: { id: 1, level: 2 } } }, { v: 1 }]]) assert.notEqual(await contentOf(other), one);
});

test('the usage is what the other programs expect', async () => {
  const db = open({ sizeAfter: 123_456 });
  await make(db);
  assert.deepEqual(await usageOf(db, NOW), {
    v: 1, day: '2026-12-27', resetsAt: '2026-12-28T00:00:00.000Z',
    shares: { used: 1, limit: 300 },
    cards: { renderer: 'off', done: 0, failed: 0, skipped: 0 },
    browser: { usedMs: 0, limitMs: 600_000, exhausted: false },
    database: { bytes: 123_456, limit: 450_000_000 },
    images: { bytes: 0, limit: 3_000_000_000 },
  });
});

test('an address is only kept as a hash that changes each day', async () => {
  const of = (ip, day = '2026-12-27', secret = 's') => hashIp(secret, ip, day);
  const one = await of('203.0.113.7');
  assert.match(one, /^[0-9a-f]{32}$/);
  assert.equal(await of('203.0.113.7'), one);
  for (const other of [of('203.0.113.8'), of('203.0.113.7', '2026-12-28'), of('203.0.113.7', '2026-12-27', 't')]) assert.notEqual(await other, one);
});

test('a home with IPv6 is one address, in any way it is written', async () => {
  const of = (ip) => hashIp('s', ip, '2026-12-27');
  const one = await of('2001:db8:1:2:aaaa::1');
  for (const same of ['2001:db8:1:2:bbbb:cccc:dddd:eeee', '2001:0DB8:0001:0002::9', '2001:db8:1:2::']) assert.equal(await of(same), one, same);
  for (const other of ['2001:db8:1:3::1', '2001:db8::1:2:0:0:1']) assert.notEqual(await of(other), one, other);
});
