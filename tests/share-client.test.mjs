import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { createShares, fetchShare, shareIdIn } from '../public/_shared/gear/share-client.js';
import { freshUi, buildModel, renderPage } from '../public/_shared/gear/view.js';
import { character, tables } from './fixtures/gear/fake.mjs';
import { fakeStorage, throwingStorage } from './helpers.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('the id is only in the address of a share', () => {
  for (const path of ['/g/abcdefghij', '/g/abcdefghij/']) assert.equal(shareIdIn(path), 'abcdefghij');
  for (const path of ['/g/', '/g/short', '/g/abcdefghi0', '/g/abcdefghijk', '/gear/', '/x/g/abcdefghij', '/g/abcdefghij/more']) assert.equal(shareIdIn(path), null, path);
});

test('a share is read with its adjustments', async () => {
  const asked = [];
  const r = await fetchShare('abcdefghij', { fetch: async (url) => { asked.push(url); return json({ code: 'c', adjust: { v: 1, weaponSet: 'II', junk: 1 }, expiresAt: 1 }); } });
  assert.deepEqual(asked, ['/api/gear/shares/abcdefghij']);
  assert.deepEqual([r.ok, r.code, r.adjust.weaponSet, 'junk' in r.adjust], [true, 'c', 'II', false]);
});

test('gone and not reached are not the same', async () => {
  const of = (answer) => fetchShare('abcdefghij', { fetch: async () => answer() });
  assert.deepEqual(await of(() => json({ error: 'gone' }, 404)), { ok: false, error: 'gone' });
  for (const answer of [() => { throw new TypeError('offline'); }, () => json({ error: 'unavailable' }, 503), () => new Response('<html>'), () => json({}), () => json(null)]) {
    assert.deepEqual(await of(answer), { ok: false, error: 'offline' });
  }
});

test('what could not be restored is told above the page, as text', () => {
  const data = tables({ arcana: [{ class_id: 2, local_name: '聖詠者' }] });
  const page = (ui) => renderPage(buildModel(character(2, []), data, ui), ui);
  assert.match(page({ ...freshUi(), lost: ['武器', '<b>x</b>'] }), /這些調整無法還原：武器、&lt;b&gt;x&lt;\/b&gt;/);
  for (const ui of [freshUi(), { ...freshUi(), lost: [] }]) assert.doesNotMatch(page(ui), /無法還原/);
});

const GEAR = { v: 2, name: '某人', items: [], pets: [{ race: 1 }] };
const ADJUST = { v: 1, weaponSet: 'I' };
/** A server that keeps what it is sent. */
function server() {
  const shares = new Map();
  const calls = [];
  const fetch = async (url, { method = 'GET', body, headers } = {}) => {
    const [, id] = /shares\/?(\w*)/.exec(url);
    calls.push(`${method} ${url.replace(id || '\0', 'ID')}`);
    if (method === 'POST') {
      const made = { id: `abcdefgh${String(shares.size + 11)}`, key: `key${shares.size}`, expiresAt: 1 };
      shares.set(made.id, { ...JSON.parse(body), key: made.key });
      return json({ ...made, url: `https://x.test/g/${made.id}` }, 201);
    }
    if (method === 'DELETE') return headers['x-share-key'] === shares.get(id)?.key && shares.delete(id) ? new Response(null, { status: 204 }) : json({ error: 'key' }, 403);
    return shares.has(id) ? json(shares.get(id)) : json({ error: 'gone' }, 404);
  };
  return { shares, calls, fetch };
}
const what = (more = {}) => ({ gear: GEAR, adjust: ADJUST, anonymous: false, ...more });

test('the same again gets the link it had', async () => {
  const s = server();
  const storage = fakeStorage();
  const first = await createShares({ fetch: s.fetch, storage }).share(what());
  assert.deepEqual([first.ok, first.canRemove, first.url], [true, true, `https://x.test/g/${first.id}`]);
  const again = await createShares({ fetch: s.fetch, storage }).share(what()); // after a reload
  assert.equal(again.url, first.url);
  assert.deepEqual(s.calls, ['POST /api/gear/shares', 'GET /api/gear/shares/ID?peek=1']);
});

test('one that is gone from the server is made anew', async () => {
  const s = server();
  const shares = createShares({ fetch: s.fetch, storage: fakeStorage() });
  const first = await shares.share(what());
  s.shares.clear();
  s.shares.set('other', {});
  const again = await shares.share(what());
  assert.ok(again.ok && again.id !== first.id);
  assert.equal((await shares.share(what())).id, again.id);
});

test('another adjustment, character or choice of the name is another share', async () => {
  const s = server();
  const shares = createShares({ fetch: s.fetch, storage: fakeStorage() });
  const ids = [];
  for (const w of [what(), what({ adjust: { ...ADJUST, weaponSet: 'II' } }), what({ anonymous: true }), what({ gear: { ...GEAR, items: [{ pocket: 1, item: { id: 1 } }] } })]) ids.push((await shares.share(w)).id);
  assert.equal(new Set(ids).size, 4);
});

test('pets are never sent, the name only when it is wanted', async () => {
  const s = server();
  const shares = createShares({ fetch: s.fetch, storage: fakeStorage() });
  const sent = async (anonymous) => { const { id } = await shares.share(what({ anonymous })); const got = s.shares.get(id); return [got.anonymous, (await decodeGear(got.code)).gear]; };
  assert.deepEqual(await sent(false), [false, { v: 2, name: '某人', items: [] }]);
  assert.deepEqual(await sent(true), [true, { v: 2, items: [] }]);
});

test('a share can be removed after a reload, and then is no longer remembered', async () => {
  const s = server();
  const storage = fakeStorage();
  const { id } = await createShares({ fetch: s.fetch, storage }).share(what());
  const shares = createShares({ fetch: s.fetch, storage });
  assert.equal(await shares.remove(id), true);
  assert.equal(s.shares.size, 0);
  assert.equal(await shares.remove(id), false, 'nothing is known of it');
  await shares.share(what());
  assert.equal(s.calls.at(-1), 'POST /api/gear/shares');
});

test('removing one that is gone already is fine, a server that cannot be reached is not', async () => {
  const s = server();
  let down = false;
  const shares = createShares({ fetch: (...a) => { if (down) throw new TypeError('offline'); return s.fetch(...a); }, storage: fakeStorage() });
  const { id } = await shares.share(what());
  down = true;
  assert.equal(await shares.remove(id), false);
  assert.deepEqual(await shares.share(what()), { ok: false, error: 'offline' });
  down = false;
  s.shares.clear();
  assert.equal(await shares.remove(id), true);
});

test('without storage a share can be made, found again and removed on this page', async () => {
  for (const storage of [throwingStorage(), null]) {
    const s = server();
    const shares = createShares({ fetch: s.fetch, storage });
    const { ok, id } = await shares.share(what());
    assert.ok(ok);
    assert.equal((await shares.share(what())).id, id);
    assert.equal(await shares.remove(id), true);
    shares.anonymous.set(true);
    assert.equal(shares.anonymous.get(), true);
  }
});

test('what is in the storage can be anything', async () => {
  for (const text of ['x', 'null', '{}', '[null,1,{"id":2}]']) {
    const s = server();
    assert.ok((await createShares({ fetch: s.fetch, storage: fakeStorage({ 'gear-shares': text }) }).share(what())).ok, text);
  }
});

test('50 are remembered, the oldest goes first', async () => {
  const s = server();
  const storage = fakeStorage();
  const shares = createShares({ fetch: s.fetch, storage });
  for (let i = 0; i < 51; i++) await shares.share(what({ adjust: { v: 1, curiosity: i } }));
  assert.equal(JSON.parse(storage.data['gear-shares']).length, 50);
  await shares.share(what({ adjust: { v: 1, curiosity: 50 } }));
  assert.match(s.calls.at(-1), /peek/);
  await shares.share(what({ adjust: { v: 1, curiosity: 0 } }));
  assert.match(s.calls.at(-1), /POST/);
});

test('the answers of the server are handed on', async () => {
  for (const [status, error] of [[429, 'perHour'], [429, 'today'], [503, 'full']]) {
    assert.deepEqual(await createShares({ fetch: async () => json({ error }, status), storage: fakeStorage() }).share(what()), { ok: false, error });
  }
  for (const answer of [() => new Response('<html>', { status: 502 }), () => json({ id: 1 }, 201)]) assert.deepEqual(await createShares({ fetch: async () => answer(), storage: fakeStorage() }).share(what()), { ok: false, error: 'offline' });
});

test('the name is told unless the player said otherwise, which is remembered', () => {
  const storage = fakeStorage();
  assert.equal(createShares({ fetch, storage }).anonymous.get(), false);
  createShares({ fetch, storage }).anonymous.set(true);
  assert.equal(createShares({ fetch, storage }).anonymous.get(), true);
  createShares({ fetch, storage }).anonymous.set(false);
  assert.equal(createShares({ fetch, storage }).anonymous.get(), false);
});
