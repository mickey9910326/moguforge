import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { openTestDb } from './d1.mjs';
import worker from '../src/worker.js';
import { anonymousName } from '../public/_shared/gear/share-name.js';
import { handleSharePage } from '../src/gear/page.js';
import { createShare, readShare } from '../src/gear/shares.js';

const NOW = Date.parse('2026-12-27T03:00:00Z');
const DAY = 86_400_000;
const HOST = 'https://mabinogi.moguforge.com';
const GEAR_HTML = readFileSync(new URL('../public/gear/index.html', import.meta.url), 'utf8');
const DEFAULT = '裝備模擬‧魔古工坊';
const ASSETS = { fetch: async (r) => (new URL(r.url).pathname === '/gear/' ? new Response(GEAR_HTML, { headers: { etag: '"x"', 'content-type': 'text/html' } }) : new Response('', { status: 404 })) };

async function setup(name = null) {
  const env = { GEAR_DB: openTestDb({ dir: 'migrations-gear' }), ASSETS };
  const { id } = await createShare(env.GEAR_DB, { content: 'c', code: () => new Uint8Array([1]), adjust: '{}', name, ipHash: 'a', nowMs: NOW });
  const get = async (path, now = NOW) => { const res = await handleSharePage(new Request(HOST + path), env, { now: () => now }); return { res, html: await res.text() }; };
  return { env, id, get };
}
const titleOf = (html) => /<title>([^<]*)<\/title>/.exec(html)?.[1];
const metaOf = (html, property) => [...html.matchAll(/<meta property="([^"]+)" content="([^"]*)">/g)].filter((m) => m[1] === property).map((m) => m[2]);

test('a share has the name of the character in its titles, an anonymous one a made-up name', async () => {
  for (const [name, title] of [['某人', '某人的裝備‧魔古工坊'], [null]]) {
    const { id, get } = await setup(name);
    const { res, html } = await get(`/g/${id}`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /^text\/html; charset=utf-8$/);
    const told = title ?? `${anonymousName(id, null)}的裝備‧魔古工坊`;
    assert.equal(titleOf(html), told);
    assert.deepEqual(metaOf(html, 'og:title'), [told]);
    assert.deepEqual(metaOf(html, 'og:url'), [`${HOST}/g/${id}`]);
    assert.deepEqual(metaOf(html, 'og:image'), metaOf(GEAR_HTML, 'og:image'));
  }
});

test('apart from that it is the page itself', async () => {
  const { id, get } = await setup();
  const { html } = await get(`/g/${id}`);
  assert.equal(html.replace(/\s*<meta property="og:url"[^>]*>/, '').replaceAll(`${anonymousName(id, null)}的裝備‧魔古工坊`, DEFAULT), GEAR_HTML);
});

test('a name is text and nothing else', async () => {
  const { id, get } = await setup('"><script>$&$1\'');
  const { html } = await get(`/g/${id}`);
  assert.equal(titleOf(html), '&quot;&gt;&lt;script&gt;$&amp;$1&#39;的裝備‧魔古工坊');
  assert.equal(html.match(/<script/g).length, GEAR_HTML.match(/<script/g).length);
});

test('what is not there is a 404 with the page, so a code can still be pasted', async () => {
  const { id, get } = await setup('某人');
  for (const [path, now] of [['/g/1111111111'], ['/g/short'], ['/g/'], [`/g/${id}/more`], [`/g/${id}`, NOW + 181 * DAY]]) {
    const { res, html } = await get(path, now);
    assert.equal(res.status, 404, path);
    assert.equal(html, GEAR_HTML, path);
  }
});

test('the page keeps out of search engines and caches, and does not extend the share', async () => {
  const { env, id, get } = await setup();
  const { res, html } = await get(`/g/${id}`, NOW + 5 * DAY);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('etag'), null);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.equal((await readShare(env.GEAR_DB, id, NOW)).expiresAt, NOW + 180 * DAY);
});

test('a slash at the end leads to the address without it', async () => {
  const { id, get } = await setup();
  const { res } = await get(`/g/${id}/?fbclid=x`);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), `${HOST}/g/${id}`);
});

test('without the database the page still comes, and asks again itself', async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const env = { GEAR_DB: { prepare() { throw new Error('at 1111111111'); } }, ASSETS };
  const res = await handleSharePage(new Request(`${HOST}/g/1111111111`), env);
  assert.deepEqual([res.status, titleOf(await res.text())], [200, DEFAULT]);
  assert.doesNotMatch(JSON.stringify(said.mock.calls[0].arguments), /1111111111/);
});

test('the worker hands /g/ on, on the new host', async () => {
  const { env, id } = await setup();
  assert.equal((await worker.fetch(new Request(`${HOST}/g/1111111111`), env, {})).status, 404);
  for (const host of ['https://mabinogi.elden-mogu.com', 'https://moguworkshop.someone.workers.dev', 'https://localhost.example.com']) {
    for (const path of [`/g/${id}`, `/g/${id}/`, '/g/']) {
      const res = await worker.fetch(new Request(host + path), env, {});
      assert.deepEqual([res.status, res.headers.get('location'), res.headers.get('x-robots-tag')], [404, null, 'noindex'], host + path);
      assert.doesNotMatch(await res.text(), /某人/);
    }
  }
  for (const host of ['http://localhost:8787', 'http://127.0.0.1:8787']) {
    const res = await worker.fetch(new Request(`${host}/g/${id}`), env, {});
    assert.equal(res.status, 200);
    assert.deepEqual(metaOf(await res.text(), 'og:url'), [`${host}/g/${id}`]);
  }
  assert.deepEqual(metaOf(await (await worker.fetch(new Request(`http://mabinogi.moguforge.com/g/${id}`), env, {})).text(), 'og:url'), [`${HOST}/g/${id}`]);
});

function tracker() {
  const context = { window: {} };
  vm.runInNewContext(readFileSync(new URL('../public/_shared/gear/track-path.js', import.meta.url), 'utf8'), context);
  return (payload) => ({ ...context.window.moguTrack('event', payload) });
}

test('the statistics get neither the id nor the name', () => {
  const track = tracker();
  const title = '某人的裝備‧魔古工坊';
  for (const url of ['/g/abcdefghij', '/g/abcdefghij?fbclid=x#y', `${HOST}/g/abcdefghij`]) {
    const out = track({ website: 'w', url, title, referrer: `${HOST}/g/abcdefghij`, data: { arcana: '聖詠者' } });
    assert.deepEqual(out, { website: 'w', url: url.startsWith('/') ? '/g/' : `${HOST}/g/`, title: DEFAULT, referrer: `${HOST}/g/`, data: { arcana: '聖詠者' } });
  }
  assert.equal(track({ url: '/g/abcdefghij', title: `${anonymousName('abcdefghij', 2)}的裝備‧魔古工坊` }).title, DEFAULT);
  assert.equal(track({ url: '/gear/', title }).title, DEFAULT, 'the title can still be that of the share that was left');
});

test('the statistics of other pages stay as they are', () => {
  const track = tracker();
  for (const p of [{ url: '/gear/', title: DEFAULT, referrer: 'https://discord.com/' }, { url: '/drops/?g=/g/', title: 'x' }, {}]) assert.deepEqual(track(p), p);
  assert.doesNotThrow(() => track({ url: 1, title: null }));
});

test('the page has the filter ready before the statistics load', () => {
  assert.match(/<script[^>]*mw\.js[^>]*>/.exec(GEAR_HTML)[0], / data-before-send="moguTrack"/);
  const own = GEAR_HTML.indexOf('<script src="/_shared/gear/track-path.js"></script>');
  assert.ok(own > 0 && own < GEAR_HTML.indexOf('mw.js'));
});
