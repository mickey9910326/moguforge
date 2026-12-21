import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { publish, makePurge, makeVerify } from '../tools/gamedata/publish.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
const BASE = 'https://mabires.moguforge.com/';

function memStore(init = {}) {
  const objects = new Map(Object.entries(init).map(([k, v]) => [k, { body: Buffer.from(v), headers: {} }]));
  const log = [];
  return {
    objects, log,
    async put(key, body, headers) { log.push(['put', key]); objects.set(key, { body: Buffer.from(body), headers }); },
    async get(key) { log.push(['get', key]); return objects.has(key) ? objects.get(key).body : null; },
    async list(prefix) { log.push(['list', prefix]); return [...objects.keys()].filter((k) => k.startsWith(prefix)); },
    async del(keys) { log.push(['del', ...keys]); for (const k of keys) objects.delete(k); },
  };
}

// Writes an export-shaped outDir: images {kind: {id: pngString}}, tables {name: rows}.
function outDir({ tag = 'tw-v174', dir = 'v174-s15', images = { inv: { 1000: 'A', 2000: 'B' } }, tables = { item: [{ item_id: 1 }], meta: [] } } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'gd-pub-'));
  const put = (key, body) => { mkdirSync(dirname(join(root, key)), { recursive: true }); writeFileSync(join(root, key), body); };
  const index = {};
  for (const [kind, m] of Object.entries(images)) {
    index[`${kind}image`] = {};
    for (const [id, png] of Object.entries(m)) {
      put(`${kind}image/tw/${id}/${id}.png`, png);
      index[`${kind}image`][id] = sha(Buffer.from(png));
    }
  }
  const manifest = { region: 'tw', tag, schema: 15, tables: {} };
  for (const [name, rows] of Object.entries(tables)) {
    const json = Buffer.from(JSON.stringify(rows));
    const gz = gzipSync(json);
    put(`gamedata/tw/${dir}/${name}.json`, gz);
    manifest.tables[name] = { file: `${name}.json`, rows: rows.length, bytes: json.length, gz_bytes: gz.length, sha256: sha(json) };
  }
  put(`gamedata/tw/${dir}/manifest.json`, JSON.stringify(manifest));
  put('gamedata/tw/latest.json', JSON.stringify({ region: 'tw', tag, schema: 15, dir: `gamedata/tw/${dir}/`, published_at: null }));
  put('gamedata/tw/images.json', JSON.stringify(index));
  return root;
}

function hooks() {
  const calls = [];
  return {
    calls,
    purge: async (urls) => { calls.push(['purge', urls]); },
    verify: async (url) => { calls.push(['verify', url]); },
  };
}

const puts = (store) => store.log.filter((l) => l[0] === 'put').map((l) => l[1]);

test('first publish uploads everything in order and purges only the pointers', async () => {
  const store = memStore();
  const h = hooks();
  const res = await publish(store, outDir(), { ...h, base: BASE, now: () => new Date('2026-12-10T00:00:00Z') });
  const p = puts(store);
  const idx = (k) => p.indexOf(k);
  assert.ok(idx('invimage/tw/1000/1000.png') < idx('gamedata/tw/images.json'));
  assert.ok(idx('gamedata/tw/images.json') < idx('gamedata/tw/v174-s15/item.json'));
  assert.ok(idx('gamedata/tw/v174-s15/item.json') < idx('gamedata/tw/v174-s15/manifest.json'));
  assert.equal(p.at(-1), 'gamedata/tw/latest.json');
  assert.equal(res.uploadedImages, 2);
  assert.deepEqual(res.purgedUrls.sort(), [`${BASE}gamedata/tw/images.json`, `${BASE}gamedata/tw/latest.json`, `${BASE}index.html`]);
  const notes = store.objects.get('index.html');
  assert.match(notes.headers['Content-Type'], /text\/html/);
  assert.equal(notes.headers['Cache-Control'], 'public, max-age=300');
  assert.match(notes.body.toString(), /prilus/);
  assert.match(notes.body.toString(), /invimage\/tw\/\{id\}\/\{id\}\.png/);
  assert.deepEqual(h.calls.map((c) => c[0]), ['purge', 'verify']);
  assert.equal(h.calls[1][1], `${BASE}gamedata/tw/latest.json`);
  const latest = JSON.parse(store.objects.get('gamedata/tw/latest.json').body);
  assert.equal(latest.published_at, '2026-12-10T00:00:00.000Z');
  assert.equal(store.objects.get('gamedata/tw/v174-s15/item.json').headers['Content-Encoding'], 'gzip');
  assert.match(store.objects.get('gamedata/tw/v174-s15/item.json').headers['Cache-Control'], /immutable/);
  assert.equal(store.objects.get('invimage/tw/1000/1000.png').headers['Cache-Control'], 'public, max-age=86400');
  assert.equal(store.objects.get('invimage/tw/1000/1000.png').headers['Content-Type'], 'image/png');
  assert.equal(store.objects.get('gamedata/tw/latest.json').headers['Cache-Control'], 'public, max-age=300');
});

test('only changed images are uploaded, and only changed ones are purged', async () => {
  const store = memStore({
    'gamedata/tw/images.json': JSON.stringify({ invimage: { 1000: 'old', 2000: sha(Buffer.from('B')), 9: 'gone' } }),
    'invimage/tw/9/9.png': 'Z',
  });
  const h = hooks();
  const res = await publish(store, outDir({ images: { inv: { 1000: 'A', 2000: 'B', 3000: 'C' } } }), { ...h, base: BASE });
  const imgs = puts(store).filter((k) => k.endsWith('.png'));
  assert.deepEqual(imgs.sort(), ['invimage/tw/1000/1000.png', 'invimage/tw/3000/3000.png']);
  assert.equal(res.uploadedImages, 2);
  assert.ok(res.purgedUrls.includes(`${BASE}invimage/tw/1000/1000.png`));
  assert.ok(!res.purgedUrls.includes(`${BASE}invimage/tw/3000/3000.png`));
  assert.ok(store.objects.has('invimage/tw/9/9.png'), 'images are never deleted');
});

test('an existing dir with a different manifest fails before anything is written', async () => {
  const store = memStore({ 'gamedata/tw/v174-s15/manifest.json': '{"other":1}', 'gamedata/tw/v174-s15/item.json': 'x' });
  await assert.rejects(publish(store, outDir(), { ...hooks(), base: BASE }), /exists/);
  assert.equal(puts(store).length, 0);
  assert.equal(store.objects.has('gamedata/tw/latest.json'), false);
});

// Copies a local export's version dir into the store, as if it had been published before.
function seed(store, root, dir) {
  for (const name of ['manifest.json', 'item.json', 'meta.json']) {
    const key = `gamedata/tw/${dir}/${name}`;
    store.objects.set(key, { body: readFileSync(join(root, key)), headers: {} });
  }
}

test('an existing dir with the same manifest is reused without re-uploading tables', async () => {
  const root = outDir();
  const store = memStore();
  seed(store, root, 'v174-s15');
  await publish(store, root, { ...hooks(), base: BASE });
  assert.deepEqual(puts(store).filter((k) => k.startsWith('gamedata/tw/v174-s15/')), []);
  assert.equal(JSON.parse(store.objects.get('gamedata/tw/latest.json').body).dir, 'gamedata/tw/v174-s15/');
});

test('an unfinished dir (no manifest) is cleared and uploaded again', async () => {
  const store = memStore({ 'gamedata/tw/v174-s15/item.json': 'partial', 'gamedata/tw/v174-s15/junk.json': 'x' });
  await publish(store, outDir(), { ...hooks(), base: BASE });
  assert.equal(store.objects.has('gamedata/tw/v174-s15/junk.json'), false);
  assert.ok(store.objects.has('gamedata/tw/v174-s15/manifest.json'));
  assert.ok(store.objects.has('gamedata/tw/latest.json'));
});

test('read-back accepts bodies that the HTTP client already decompressed', async () => {
  const store = memStore();
  const realGet = store.get;
  store.get = async (key) => {
    const b = await realGet(key);
    return b && /\/v[^/]+\/[a-z_]+\.json$/.test(key) && !key.endsWith('manifest.json') ? gunzipSync(b) : b;
  };
  await publish(store, outDir(), { ...hooks(), base: BASE });
  assert.ok(store.objects.has('gamedata/tw/latest.json'));
});

test('a rollback to a kept dir repoints, pins, and leaves images alone', async () => {
  const old = outDir({ tag: 'tw-v173', dir: 'v173-s14', images: { inv: { 1000: 'OLD' } } });
  const store = memStore({
    'gamedata/tw/images.json': JSON.stringify({ invimage: { 1000: 'new-sha' } }),
    ...withDirs(['v174-s15']),
  });
  seed(store, old, 'v173-s14');
  const res = await publish(store, old, { ...hooks(), base: BASE, pinned: true });
  assert.equal(res.uploadedImages, 0);
  assert.equal(puts(store).some((k) => k.endsWith('.png') || k.endsWith('images.json')), false);
  const latest = JSON.parse(store.objects.get('gamedata/tw/latest.json').body);
  assert.equal(latest.dir, 'gamedata/tw/v173-s14/');
  assert.equal(latest.pinned, true);
  assert.deepEqual(dirsIn(store), ['v173-s14', 'v174-s15']);
});

test('a normal publish is not pinned', async () => {
  const store = memStore();
  await publish(store, outDir(), { ...hooks(), base: BASE });
  assert.equal(JSON.parse(store.objects.get('gamedata/tw/latest.json').body).pinned, false);
});

test('a read-back checksum mismatch stops before latest.json', async () => {
  const store = memStore();
  const realPut = store.put;
  store.put = async (key, body, headers) => realPut(key, key.endsWith('item.json') ? gzipSync('[{"tampered":1}]') : body, headers);
  await assert.rejects(publish(store, outDir(), { ...hooks(), base: BASE }), /sha256/);
  assert.equal(store.objects.has('gamedata/tw/latest.json'), false);
});

test('verify failure is reported after latest.json is written', async () => {
  const store = memStore();
  const verify = async () => { throw new Error('CORS check failed'); };
  await assert.rejects(publish(store, outDir(), { purge: async () => {}, verify, base: BASE }), /CORS/);
  assert.equal(store.objects.has('gamedata/tw/latest.json'), true);
});

function withDirs(dirs) {
  const init = {};
  for (const d of dirs) { init[`gamedata/tw/${d}/manifest.json`] = '{}'; init[`gamedata/tw/${d}/item.json`] = 'x'; }
  return init;
}
const dirsIn = (store) => [...new Set([...store.objects.keys()]
  .map((k) => k.match(/^gamedata\/tw\/(v[^/]+)\//)?.[1]).filter(Boolean))].sort();

test('retention keeps the published dir plus the newest two others', async () => {
  const store = memStore(withDirs(['v171-s14', 'v172-s14', 'v173-s14', 'v173.2-s15']));
  const res = await publish(store, outDir(), { ...hooks(), base: BASE });
  assert.deepEqual(dirsIn(store), ['v173-s14', 'v173.2-s15', 'v174-s15']);
  assert.deepEqual(res.deletedDirs.sort(), ['v171-s14', 'v172-s14']);
});

test('a manual rollback keeps the older target and the newest two', async () => {
  const store = memStore(withDirs(['v171-s14', 'v172-s14', 'v173-s14', 'v173.2-s15']));
  await publish(store, outDir({ tag: 'tw-v170', dir: 'v170-s14' }), { ...hooks(), base: BASE });
  assert.equal(JSON.parse(store.objects.get('gamedata/tw/latest.json').body).dir, 'gamedata/tw/v170-s14/');
  assert.deepEqual(dirsIn(store), ['v170-s14', 'v173-s14', 'v173.2-s15']);
});

test('keys outside the safe character set are rejected', async () => {
  const store = memStore();
  await assert.rejects(publish(store, outDir({ images: { inv: { 'A B': 'x' } } }), { ...hooks(), base: BASE }), /key/);
});

test('makePurge splits into batches of at most 30 URLs', async () => {
  const bodies = [];
  const fetchFn = async (url, init) => {
    assert.equal(url, 'https://api.cloudflare.com/client/v4/zones/Z/purge_cache');
    assert.equal(init.headers.Authorization, 'Bearer T');
    bodies.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  };
  await makePurge({ zoneId: 'Z', token: 'T', fetchFn })(Array.from({ length: 65 }, (_, i) => `${BASE}x/${i}`));
  assert.deepEqual(bodies.map((b) => b.files.length), [30, 30, 5]);
  await makePurge({ zoneId: 'Z', token: 'T', fetchFn })([]);
  assert.equal(bodies.length, 3);
  const failing = async () => new Response(JSON.stringify({ success: false, errors: [{ message: 'no' }] }), { status: 200 });
  await assert.rejects(makePurge({ zoneId: 'Z', token: 'T', fetchFn: failing })(['u']), /purge/);
});

test('makeVerify checks body and CORS, with Origin first, and retries', async () => {
  const seen = [];
  const ok = async (url, init = {}) => {
    seen.push(init.headers?.Origin ?? null);
    return new Response('{"tag":"tw-v174"}', { status: 200, headers: { 'access-control-allow-origin': '*' } });
  };
  const wait = async () => {};
  await makeVerify({ fetchFn: ok, wait })(`${BASE}gamedata/tw/latest.json`, '{"tag":"tw-v174"}');
  assert.deepEqual(seen, ['https://example.com', null]);
  await assert.rejects(makeVerify({ fetchFn: ok, wait })('u', '{"tag":"other"}'), /content/);
  const noCors = async () => new Response('{}', { status: 200 });
  await assert.rejects(makeVerify({ fetchFn: noCors, wait })('u', '{}'), /CORS/);
  // Stale edge copy on the first read, fresh on the second attempt.
  let n = 0;
  const stale = async () => new Response(n++ < 1 ? '{"tag":"old"}' : '{"tag":"tw-v174"}', { status: 200, headers: { 'access-control-allow-origin': '*' } });
  await makeVerify({ fetchFn: stale, wait })('u', '{"tag":"tw-v174"}');
});

test('makePurge retries a rate-limited batch', async () => {
  let calls = 0;
  const waits = [];
  const fetchFn = async () => {
    calls++;
    if (calls === 1) return new Response('{"success":false}', { status: 429, headers: { 'retry-after': '3' } });
    return new Response('{"success":true}', { status: 200 });
  };
  await makePurge({ zoneId: 'z', token: 't', fetchFn, wait: async (ms) => waits.push(ms) })(['a']);
  assert.equal(calls, 2);
  assert.deepEqual(waits, [3000]);
  const always = async () => new Response('{"success":false}', { status: 429 });
  await assert.rejects(makePurge({ zoneId: 'z', token: 't', fetchFn: always, wait: async () => {} })(['a']), /purge failed/);
});

test('changed images whose purge failed are purged by the next run', async () => {
  const store = memStore({ 'gamedata/tw/images.json': JSON.stringify({ invimage: { 1000: 'old', 2000: sha(Buffer.from('B')) } }) });
  const failing = { purge: async () => { throw new Error('purge failed: HTTP 429'); }, verify: async () => {} };
  await assert.rejects(publish(store, outDir(), { ...failing, base: BASE }), /429/);
  assert.deepEqual(JSON.parse(store.objects.get('gamedata/tw/purge-pending.json').body), ['invimage/tw/1000/1000.png']);
  // Re-run: images.json already matches, so nothing is "changed" any more, but the pending URL is still purged.
  const res = await publish(store, outDir(), { ...hooks(), base: BASE });
  assert.equal(res.uploadedImages, 0);
  assert.ok(res.purgedUrls.includes(`${BASE}invimage/tw/1000/1000.png`));
  assert.equal(store.objects.has('gamedata/tw/purge-pending.json'), false);
});

test('retention counts only complete dirs and drops leftovers of failed runs', async () => {
  const init = withDirs(['v172-s14', 'v173-s14', 'v173.2-s15']);
  init['gamedata/tw/v173.5-s15/item.json'] = 'x'; // no manifest.json: a run died mid-upload
  const store = memStore(init);
  const res = await publish(store, outDir(), { ...hooks(), base: BASE });
  assert.deepEqual(dirsIn(store), ['v173-s14', 'v173.2-s15', 'v174-s15']);
  assert.deepEqual(res.deletedDirs.sort(), ['v172-s14', 'v173.5-s15']);
});
