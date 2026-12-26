import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { parseMeta } from '../public/_shared/gear/meta.js';
import { ITEM_KEYS, TOTEM_KEYS, FARM_KEYS, CONDITION_KEYS, SET_ROLLS, trimItemMeta, trimMeta } from '../public/_shared/gear/keys.js';
import { TOTEM_META } from '../public/_shared/gear/sources.js';
import { buildModel, freshUi, renderPage } from '../public/_shared/gear/view.js';
import { ALL_OPEN } from './fixtures/gear/fake.mjs';

const GEAR = new URL('../public/_shared/gear/', import.meta.url);
const shared = (name) => readFileSync(new URL(`fixtures/gear/shared/${name}`, import.meta.url), 'utf8');

function trimmed(gear) {
  const g = structuredClone(gear);
  for (const { item } of g.items) if (item.metadata) item.metadata = trimItemMeta(item.metadata);
  for (const { item } of g.totems) if (item.metadata) item.metadata = trimItemMeta(item.metadata);
  for (const f of g.farm) f.text = trimMeta(f.text, FARM_KEYS);
  for (const c of g.conditions) c.params = CONDITION_KEYS[c.id] ? trimMeta(c.params, CONDITION_KEYS[c.id]) : '';
  return g;
}

/** The whole page with every source open, once per source that can be selected. */
function pages(gear, data) {
  const out = [];
  for (const weaponSet of ['I', 'II']) {
    const ui = { ...freshUi(), img: () => '', weaponSet, fieldFolds: ALL_OPEN };
    ui.open = new Set(buildModel(gear, data, ui).table.groups.map((g) => g.id));
    const first = renderPage(buildModel(gear, data, ui), ui);
    for (const [, id] of first.matchAll(/data-select="([^"]+)"/g)) {
      ui.selected = id;
      out.push(renderPage(buildModel(gear, data, ui), ui));
    }
  }
  return out;
}

// parseMeta() drops keys that are not in the lists, so a key read in a module and missing there would never be seen.
test('every metadata key named in the modules is in keys.js', () => {
  const named = new Set();
  for (const file of readdirSync(GEAR, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.js') && f !== 'keys.js')) {
    const source = readFileSync(new URL(file, GEAR), 'utf8');
    for (const [, key] of source.matchAll(/(?:\bmeta|parseMeta\([^;\n]*?\))\??\.([A-Z][A-Z0-9_]*)\b/g)) named.add(key);
    // A call without a list would let any key through.
    for (const [call] of source.matchAll(/(?<!function )parseMeta\([^;\n]*/g)) assert.match(call, /_KEYS\b/, `${file}: ${call}`);
  }
  assert.ok(named.has('IMRBV') && named.has('IMROM'), 'the scan finds keys');
  const known = (key) => [ITEM_KEYS, TOTEM_KEYS, FARM_KEYS].some((keys) => keys.test(key));
  assert.deepEqual([...named].filter((key) => !known(key)), []);
  assert.deepEqual(Object.keys(TOTEM_META).filter((key) => !TOTEM_KEYS.test(key)), []);
  assert.deepEqual(Object.values(SET_ROLLS).filter((roll) => !ITEM_KEYS.test(`SI_${roll}`)), []);
});

test('a key that is not listed cannot be read', () => {
  assert.deepEqual(parseMeta('MDEF:f:10;OWNER:s:someone;', ITEM_KEYS), { MDEF: '10' });
  assert.deepEqual(parseMeta('EST:1:3;EST_AD:1:9;ESTL:1:2;PHSLOT1:s:;PHSLOT1_PREV:s:9;PHSLOT12:s:1;', FARM_KEYS), { EST: '3', PHSLOT1: '', PHSLOT12: '1' });
});

test('trimming keeps listed keys with a value of the right form', () => {
  assert.equal(trimMeta('MDEF:f:10;OWNER:s:someone;MPROT:f:some:one;IMRBV:f:-1.5e-05;IMSIUV16:4:2', ITEM_KEYS), 'MDEF:f:10;IMRBV:f:-1.5e-05;IMSIUV16:4:2;');
  assert.equal(trimMeta('MIESUI:s:60,50,;MIESBG:4:20;', ITEM_KEYS), 'MIESUI:s:60,50,;MIESBG:4:20;');
  assert.equal(trimMeta('MIESUI:s:60,a;MDEF:f:1,2;', ITEM_KEYS), '');
  assert.equal(trimMeta('PHSLOT1:s:4500000000000001,49,ff;PHSLOT2:s:;PHSLOT3_PREV:s:45;JBD:8:6;ETL:1:3;', FARM_KEYS), 'PHSLOT1:s:1;PHSLOT2:s:;ETL:1:3;');
  assert.equal(trimMeta('15:f:35;name:s:x;', CONDITION_KEYS[1175]), '15:f:35;');
  assert.equal(trimMeta(undefined, ITEM_KEYS), '');
});

test('trimming drops types the game does not use and types that could hold an entity id', () => {
  assert.equal(trimMeta('MDEF:甲:1;MPROT::1;IMRBV:16:1;IMRBT:1:4;', ITEM_KEYS), 'IMRBT:1:4;');
  assert.equal(trimMeta('6:8:4500000000000001;7:s:4500000000000001;15:f:9;', CONDITION_KEYS[1175]), '15:f:9;');
  assert.equal(trimMeta('EST:8:4500000000000001;EAT:s:5;ETL:2:3;PHSLOT1:8:4500000000000001;PHSLOT2:s:1,2;PHSLOT3:甲:1;', FARM_KEYS), 'ETL:2:3;PHSLOT1:8:1;PHSLOT2:s:1;');
});

test('the shared character looks the same after trimming', async () => {
  const { gear } = await decodeGear(shared('code.txt').trim());
  const data = buildGearData(JSON.parse(shared('tables.json')));
  const short = trimmed(gear);
  assert.notDeepEqual(short, gear);
  const before = pages(gear, data);
  assert.ok(before.length > 50);
  pages(short, data).forEach((html, i) => assert.equal(html, before[i], `page ${i}`));
});
