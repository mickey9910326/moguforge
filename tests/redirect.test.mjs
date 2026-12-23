import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';

const env = { ASSETS: { fetch: async (r) => new Response('asset ' + new URL(r.url).pathname) } };
const get = (url, init) => worker.fetch(new Request(url, init), env, {});

test('old host pages 301 to the new host, keeping path and query', async () => {
  for (const path of ['/', '/gear', '/gear/', '/drops/', '/drops/?fbclid=x', '/mabilat/', '/mogugi', '/mogugi/?a=1&b=2']) {
    const res = await get('https://mabinogi.elden-mogu.com' + path);
    assert.equal(res.status, 301, path);
    assert.equal(res.headers.get('Location'), 'https://mabinogi.moguforge.com' + path, path);
    assert.equal(res.headers.get('Cache-Control'), null, path);
  }
});

test('old host /api/* and /_shared/* are served, never redirected', async () => {
  for (const path of ['/_shared/site.css', '/_shared/nav.js']) {
    const res = await get('https://mabinogi.elden-mogu.com' + path);
    assert.equal(res.status, 200, path);
    assert.equal(await res.text(), 'asset ' + path);
  }
  // Shipped mogugi POSTs here; a redirect would turn the POST into a GET and lose the upload.
  const res = await get('https://mabinogi.elden-mogu.com/api/drops/report', { method: 'POST', body: '{}' });
  assert.notEqual(res.status, 301);
  assert.equal(res.headers.get('Location'), null);
});

test('new host pages are served as assets', async () => {
  const res = await get('https://mabinogi.moguforge.com/gear/');
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'asset /gear/');
});

test('run_worker_first sends pages through the Worker but leaves /_shared/* to assets', () => {
  const cfg = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.deepEqual(cfg.assets.run_worker_first, ['/*', '!/_shared/*']);
});
