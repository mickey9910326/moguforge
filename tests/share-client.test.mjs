import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchShare, shareIdIn } from '../public/_shared/gear/share-client.js';
import { freshUi, buildModel, renderPage } from '../public/_shared/gear/view.js';
import { character, tables } from './fixtures/gear/fake.mjs';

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
