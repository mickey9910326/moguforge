// What a share keeps of a gear: nothing that names anyone but, unless it is anonymous, the character. All codes here are made up or the public sample.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanGear } from '../src/gear/clean.js';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildModel, freshUi } from '../public/_shared/gear/view.js';
import { tables } from './fixtures/gear/fake.mjs';

const DIRTY = 'OWNER:s:SomePlayer;MDEF:f:10;';
const CLEAN = 'MDEF:f:10;';
const open = { anonymous: false };
const sample = async () => (await decodeGear(readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8').trim())).gear;

test('metadata of every kind of item is filtered', () => {
  const item = { id: 1, metadata: DIRTY };
  const out = cleanGear({
    v: 2, items: [{ pocket: 10, item }], totems: [{ pocket: 1, item }],
    extraSets: { sets: [{ index: 0, items: [{ slot: 5, item }], echoStones: [{ slot: 0, item }] }] },
  }, open);
  const [set] = out.extraSets.sets;
  assert.deepEqual([out.items[0], out.totems[0], set.items[0], set.echoStones[0]].map((x) => x.item.metadata), [CLEAN, CLEAN, CLEAN, CLEAN]);
});

test('the texts of the farm and of the conditions keep all but names, ids and times', () => {
  const out = cleanGear({
    v: 2, farm: [{ facility: 2, text: 'PHSLOT1:s:;PHSLOT2:s:1000000009c4b1,490122,220,0,0,0,8dc0;JBD:8:63925780455070;ECD_AD:1:-18;OWNER:s:SomePlayer;' }],
    conditions: [{ id: 1175, params: '12:4:3;OWNER:s:SomePlayer;' }, { id: 7, params: 'SSAD:4:12;SBT:8:63922323583596;MCNDSRC:8:4500000000000001;WHO:s:SomePlayer;', temp: true }],
  }, open);
  assert.equal(out.farm[0].text, 'PHSLOT1:s:;PHSLOT2:s:,490122,220;ECD_AD:1:-18;OWNER:s:;');
  assert.deepEqual(out.conditions, [{ id: 1175, params: '12:4:3;' }, { id: 7, params: 'SSAD:4:12;WHO:s:;', temp: true }]);
});

test('the abilities of ego weapons are pairs of numbers or nothing', () => {
  const egos = [{ pocket: 10, type: 20, options: '101:5,102:5' }, { pocket: 11, type: 20, options: '101:5,SomePlayer' }, { pocket: 11, type: 1, options: '' }];
  const out = cleanGear({ v: 2, egoWeapons: egos, extraSets: { sets: [{ index: 0, items: [], egoWeapons: egos }] } }, open);
  for (const list of [out.egoWeapons, out.extraSets.sets[0].egoWeapons]) assert.deepEqual(list.map((e) => e.options), ['101:5,102:5', '', '']);
});

test('the time of the code stays, any other text in its place does not', () => {
  for (const at of ['2026-12-26T21:00:00+08:00', '2026-12-26T21:00:00.123Z', '2026-12-26T21:00:00']) assert.equal(cleanGear({ capturedAt: at }, open).capturedAt, at);
  for (const at of ['SomePlayer', '2026-12-26T21:00:00+08:00 SomePlayer', '2026-99-99T00:00:00Z']) assert.equal('capturedAt' in cleanGear({ capturedAt: at }, open), false, at);
});

test('pets never go along, the name only when it is wanted', () => {
  const gear = { v: 2, name: '某人', pets: [{ race: 1 }] };
  assert.deepEqual(cleanGear(gear, open), { v: 2, name: '某人' });
  assert.deepEqual(cleanGear(gear, { anonymous: true }), { v: 2 });
  assert.deepEqual(gear, { v: 2, name: '某人', pets: [{ race: 1 }] }, 'the gear itself is left alone');
});

test('a name is one short line', () => {
  assert.equal(cleanGear({ name: '某\u0000\n\u202e人' }, open).name, '某人');
  assert.equal(cleanGear({ name: '𠮷'.repeat(40) }, open).name, '𠮷'.repeat(32), 'no character is cut in half');
  assert.equal('name' in cleanGear({ name: ' \n ' }, open), false);
});

test('no text of a whole code gets through', async () => {
  const swap = (v) => (typeof v === 'string' ? 'SomePlayer' : Array.isArray(v) ? v.map(swap) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v);
  const text = JSON.stringify(cleanGear(normalizeGear(swap(await sample())), { anonymous: true })); // as the server gets it, after decodeGear()
  assert.ok(text.length > 1000);
  assert.deepEqual(text.match(/"[^"]*":"SomePlayer/g), null);
});

test('the program that made the code is not told', async () => {
  assert.equal('source' in cleanGear({ v: 2, source: { app: 'SomePlayer', version: '1' } }, open), false);
});

test('the sample gives the same numbers as before', async () => {
  const gear = await sample();
  const data = tables({ arcana: [{ class_id: 2, local_name: '聖詠者' }] });
  const totals = (g) => buildModel(g, data, freshUi()).table.totals;
  assert.ok(Object.keys(totals(gear)).length > 0);
  assert.deepEqual(totals(cleanGear(gear, open)), totals(gear));
});
