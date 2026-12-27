import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anonymousChoice, fetchShare, isSharePath, sendShare, shareIdIn } from '../public/_shared/gear/share-client.js';
import { freshUi, buildModel, renderPage } from '../public/_shared/gear/view.js';
import { character, tables } from './fixtures/gear/fake.mjs';
import { fakeStorage, throwingStorage } from './helpers.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('the id is only in the address of a share', () => {
  for (const path of ['/g/abcdefghij', '/g/abcdefghij/']) assert.equal(shareIdIn(path), 'abcdefghij');
  for (const path of ['/g/', '/g/short', '/g/abcdefghi0', '/g/abcdefghijk', '/gear/', '/x/g/abcdefghij', '/g/abcdefghij/more']) assert.equal(shareIdIn(path), null, path);
});

test('an address that was cut off is a share that is not there', async () => {
  for (const path of ['/g/', '/g/short', '/g/abcdefghi0', '/g/abcdefghij']) assert.equal(isSharePath(path), true, path);
  for (const path of ['/gear/', '/g', '/x/g/abcdefghij']) assert.equal(isSharePath(path), false, path);
  assert.deepEqual(await fetchShare(shareIdIn('/g/short'), { fetch: () => assert.fail('there is nothing to ask for') }), { ok: false, error: 'gone' });
});

test('a share is read with its adjustments', async () => {
  const asked = [];
  const r = await fetchShare('abcdefghij', { fetch: async (url) => { asked.push(url); return json({ code: 'c', adjust: { v: 1, weaponSet: 'II', junk: 1 }, expiresAt: 1 }); } });
  assert.deepEqual(asked, ['/api/gear/shares/abcdefghij']);
  assert.deepEqual([r.ok, r.code, r.adjust.weaponSet, 'junk' in r.adjust], [true, 'c', 'II', false]);
});

test('a picture is only drawn when the server says that there is none', async () => {
  for (const [card, told] of [[false, false], [true, true], [undefined, true]]) {
    const fetch = async () => json({ id: 'abcdefghij', url: 'u', code: 'c', adjust: { v: 1 }, card });
    assert.equal((await fetchShare('abcdefghij', { fetch })).card, told);
    assert.equal((await sendShare(what(), { fetch })).card, told);
  }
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
const what = (more = {}) => ({ gear: GEAR, adjust: ADJUST, anonymous: false, ...more });

test('a share is sent and its link handed on', async () => {
  const sent = [];
  const fetch = async (url, { method, body }) => { sent.push([method, url, JSON.parse(body)]); return json({ id: 'abcdefghij', url: 'https://x.test/g/abcdefghij', expiresAt: 1 }, 201); };
  assert.deepEqual(await sendShare(what(), { fetch }), { ok: true, id: 'abcdefghij', url: 'https://x.test/g/abcdefghij', card: true });
  const [[method, url, { gear, ...rest }]] = sent;
  assert.deepEqual([method, url, rest], ['POST', '/api/gear/shares', { adjust: ADJUST, anonymous: false }]);
  assert.deepEqual(gear, { v: 2, name: '某人', items: [] });
});

test('pets are never sent, the name only when it is wanted', async () => {
  const sent = async (anonymous) => {
    let got;
    await sendShare(what({ anonymous }), { fetch: async (url, { body }) => { got = JSON.parse(body); return json({}); } });
    return [got.anonymous, got.gear];
  };
  assert.deepEqual(await sent(false), [false, { v: 2, name: '某人', items: [] }]);
  assert.deepEqual(await sent(true), [true, { v: 2, items: [] }]);
});

test('a gear of an older code is sent as one of now, with its ranks short', async () => {
  let got;
  await sendShare(what({ gear: { v: 1, skillRanks: { 10001: 5, 10003: 5 } } }), { fetch: async (url, { body }) => { got = JSON.parse(body); return json({}); } });
  assert.deepEqual(got.gear, { v: 2, skillRanks: { 5: [10001, 2] } });
});

test('the answers of the server are handed on', async () => {
  for (const [status, error] of [[429, 'perHour'], [429, 'today'], [503, 'full'], [413, 'tooBig']]) {
    assert.deepEqual(await sendShare(what(), { fetch: async () => json({ error }, status) }), { ok: false, error });
  }
  for (const answer of [() => new Response('<html>', { status: 502 }), () => json({ id: 1 }, 201), () => json(null), () => { throw new TypeError('offline'); }]) {
    assert.deepEqual(await sendShare(what(), { fetch: async () => answer() }), { ok: false, error: 'offline' });
  }
});

test('the name is told unless the player said otherwise, which is remembered', () => {
  const storage = fakeStorage();
  assert.equal(anonymousChoice(storage).get(), false);
  anonymousChoice(storage).set(true);
  assert.equal(anonymousChoice(storage).get(), true);
  anonymousChoice(storage).set(false);
  assert.equal(anonymousChoice(storage).get(), false);
  for (const none of [throwingStorage(), null]) {
    anonymousChoice(none).set(true);
    assert.equal(anonymousChoice(none).get(), false);
  }
});
