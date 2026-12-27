import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openTestDb } from './d1.mjs';
import { handleGear } from '../src/gear/api.js';
import { handleSharePage } from '../src/gear/page.js';
import { readAdjust } from '../public/_shared/gear/adjust.js';
import { cardOf } from '../public/_shared/gear/card.js';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sendShare } from '../public/_shared/gear/share-client.js';
import { anonymousName } from '../public/_shared/gear/share-name.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const HOST = 'https://mabinogi.moguforge.com';
const HTML = readFileSync(new URL('../public/gear/index.html', import.meta.url), 'utf8');
const data = buildGearData({ arcana: [{ class_id: 2, local_name: '聖詠者' }] });
const { gear } = await decodeGear(readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8').trim());

function setup() {
  const env = { GEAR_DB: openTestDb({ dir: 'migrations-gear' }), GEAR_HASH_KEY: 'hash', GEAR_USAGE_KEY: 'key', ASSETS: { fetch: async () => new Response(HTML) } };
  const ask = (path, init) => handleGear(new Request(HOST + path, init), env, {});
  const share = (g, anonymous = true) => sendShare({ gear: g, adjust: { v: 1 }, anonymous }, { fetch: ask });
  const opened = async (id) => (await decodeGear((await (await ask(`/api/gear/shares/${id}`)).json()).code)).gear;
  const title = async (id) => { const html = await (await handleSharePage(new Request(`${HOST}/g/${id}`), env)).text(); return [/<title>([^<]*)/, /og:title" content="([^"]*)/].map((r) => r.exec(html)[1]); };
  const listed = async () => (await (await ask('/api/gear/shares', { headers: { 'x-usage-key': 'key' } })).json()).shares.map((s) => s.name);
  return { env, share, opened, title, listed };
}
const shownOn = (g, shareName) => { const ui = { ...freshUi(), ...(shareName !== undefined && { shareName }) }; return /<div class="g-name">([^<]*)/.exec(renderSections(buildModel(g, data, ui), ui).overview)[1]; };

test('the number is four digits, always the same for an id, and spread over the ids', () => {
  assert.equal(anonymousName('aB3dE5gH7j', 2), anonymousName('aB3dE5gH7j', 2));
  const names = Array.from({ length: 2000 }, (_, i) => anonymousName(`aB3dE5${1000 + i}`, 2));
  for (const name of names) assert.match(name, /^聖詠者_\d{4}$/);
  assert.ok(new Set(names).size > 1700);
  assert.ok(names.some((n) => n.startsWith('聖詠者_0')));
});

test('without an arcana, or with one nobody knows, it is a character', () => {
  for (const classId of [null, undefined, 0, 999, 'x']) assert.match(anonymousName('aB3dE5gH7j', classId), /^角色_\d{4}$/);
});

test('an anonymous share has the same name in all places', async () => {
  const { share, opened, title, listed } = setup();
  const { id } = await share(gear);
  const name = anonymousName(id, 2);
  const got = await opened(id);
  assert.equal(got.name, undefined);
  assert.deepEqual(await title(id), Array(2).fill(`${name}的裝備‧魔古工坊`));
  assert.deepEqual(await listed(), [name]);
  assert.equal(cardOf(got, readAdjust({ v: 1 }), data, id).name, name);
  assert.equal(shownOn(got, name), name);
});

test('who opens it and shares it gets the same link, named or not', async () => {
  const { share, opened, listed } = setup();
  const { id } = await share(gear);
  for (const anonymous of [true, false]) assert.equal((await share(await opened(id), anonymous)).id, id);
  assert.equal((await listed()).length, 1);
});

test('a name that was given stays, and a code that is no share has none', async () => {
  const { share, title, listed } = setup();
  const { id } = await share(gear, false);
  assert.deepEqual(await listed(), ['聖詠者Demo']);
  assert.equal((await title(id))[0], '聖詠者Demo的裝備‧魔古工坊');
  assert.equal(cardOf(gear, readAdjust({ v: 1 }), data, id).name, '聖詠者Demo');
  assert.equal(shownOn(gear), '聖詠者Demo');
  assert.equal(shownOn({ ...gear, name: undefined }), '—');
});

test('one made before the arcana was kept is a character to the server', async () => {
  const { env, share, title, listed } = setup();
  const { id } = await share(gear);
  await env.GEAR_DB.prepare('UPDATE shares SET arcana = NULL').run();
  assert.deepEqual(await listed(), [anonymousName(id, null)]);
  assert.equal((await title(id))[0], `${anonymousName(id, null)}的裝備‧魔古工坊`);
});
