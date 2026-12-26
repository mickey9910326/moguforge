import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, REGION, KINDS, createGamedata, imageUrl } from '../public/_shared/gamedata.js';

const LATEST = { tag: 'tw-v173.2', schema: 15, dir: 'gamedata/tw/v173.2-s15/' };

function fakeFetch(routes) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    const r = routes[url];
    if (typeof r === 'function') return r();
    if (r === undefined) return new Response('nope', { status: 404 });
    return new Response(JSON.stringify(r), { status: 200 });
  };
  return { fn, calls };
}

test('constants point at the public resource host', () => {
  assert.equal(BASE, 'https://mabires.moguforge.com/');
  assert.equal(REGION, 'tw');
  assert.deepEqual(KINDS, ['inv', 'skill', 'charactercondition', 'title', 'ogham', 'arcana', 'astrologisteffect', 'astrologistcard', 'astrologistcardtype', 'specialization']);
});

test('latest() is fetched once even when called concurrently', async () => {
  const f = fakeFetch({ [`${BASE}gamedata/tw/latest.json`]: LATEST });
  const gd = createGamedata({ fetchFn: f.fn });
  const [a, b] = await Promise.all([gd.latest(), gd.latest()]);
  assert.deepEqual(a, LATEST);
  assert.equal(a, b);
  assert.equal(f.calls.length, 1);
});

test('table() reads from the latest dir and caches per table', async () => {
  const f = fakeFetch({
    [`${BASE}gamedata/tw/latest.json`]: LATEST,
    [`${BASE}gamedata/tw/v173.2-s15/item.json`]: [{ item_id: 1000 }],
  });
  const gd = createGamedata({ fetchFn: f.fn });
  assert.deepEqual(await gd.table('item'), [{ item_id: 1000 }]);
  await gd.table('item');
  assert.deepEqual(f.calls, [`${BASE}gamedata/tw/latest.json`, `${BASE}gamedata/tw/v173.2-s15/item.json`]);
});

test('imageUrl builds prilus-style paths and rejects unknown kinds', () => {
  assert.equal(imageUrl('inv', 1000), 'https://mabires.moguforge.com/invimage/tw/1000/1000.png');
  assert.equal(createGamedata({ region: 'cn', base: 'http://x/' }).imageUrl('title', 5), 'http://x/titleimage/cn/5/5.png');
  assert.throws(() => imageUrl('bogus', 1), /kind/);
});

test('failures reject and are not cached', async () => {
  let n = 0;
  const f = fakeFetch({
    [`${BASE}gamedata/tw/latest.json`]: () => (++n === 1 ? new Response('down', { status: 503 }) : new Response(JSON.stringify(LATEST))),
  });
  const gd = createGamedata({ fetchFn: f.fn });
  await assert.rejects(gd.latest(), /503/);
  assert.deepEqual(await gd.latest(), LATEST);
  await assert.rejects(gd.table('nope'), /404/);
  assert.equal(f.calls.filter((u) => u.endsWith('nope.json')).length, 1);
  await assert.rejects(gd.table('nope'), /404/);
  assert.equal(f.calls.filter((u) => u.endsWith('nope.json')).length, 2);
});
