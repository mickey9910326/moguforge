// The fields that came with the second version of the code: who made it, and the star chart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { ASTROLOGY_SLOTS } from '../public/_shared/gear/keys.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { ASTROLOGY } from './fixtures/gear/code.mjs';

const source = (value) => normalizeGear({ v: 2, source: value }).source;
const astrology = (value) => normalizeGear({ v: 2, astrology: value }).astrology;

test('a source needs the name of a program and a version, each up to 32 characters', () => {
  for (const good of [{ app: 'mogugi', version: '0.9.0' }, { app: 'My-Tool-2', version: '測試版 3' }, { app: 'a'.repeat(32), version: '9'.repeat(32) }]) assert.deepEqual(source({ ...good, extra: 1 }), good);
  for (const bad of ['mogugi', null, [], {}, { app: 'mogugi' }, { version: '1' }, { app: '', version: '1' }, { app: 'a b', version: '1' }, { app: '工具', version: '1' }, { app: 'a'.repeat(33), version: '1' },
    { app: 'mogugi', version: '' }, { app: 'mogugi', version: '  ' }, { app: 'mogugi', version: 1 }, { app: 'mogugi', version: '9'.repeat(33) }, { app: 'mogugi', version: '1\n2' }, { app: 'mogugi', version: '\u202e1' }]) {
    assert.equal(source(bad), undefined, JSON.stringify(bad));
  }
});

test('the star chart passes through both versions of the code unchanged', async () => {
  assert.deepEqual(astrology(ASTROLOGY), ASTROLOGY);
  assert.deepEqual((await decodeGear(await encodeGear({ astrology: ASTROLOGY }))).gear.astrology, ASTROLOGY);
  assert.deepEqual(ASTROLOGY_SLOTS, [[27200, 4], [27201, 7], [27202, 6], [27203, 7], [27204, 7], [27205, 7], [27206, 7], [27208, 3], [27210, 5]]);
});

test('no star chart is not the same as an unread one', () => {
  const none = { charts: [null, null, null, null], deck: [0, 0, 0, 0, 0] };
  assert.deepEqual(astrology(none), none);
  assert.deepEqual(astrology({ deck: none.deck }), { deck: none.deck });
  assert.deepEqual(astrology({ active: 3 }), { active: 3 });
  for (const unread of [{}, null, [], 5, 'x', { other: 1 }]) assert.equal(astrology(unread), undefined, JSON.stringify(unread));
});

test('a field of the wrong form counts as not read, alone', () => {
  const { active, charts, deck, cardLevels } = ASTROLOGY;
  const without = (key) => Object.fromEntries(Object.entries(ASTROLOGY).filter(([k]) => k !== key));
  const chart = (change) => { const c = structuredClone(charts); change(c); return c; };
  const wrong = {
    active: [-1, 4, 1.5, '0', null],
    charts: [charts.slice(1), [...charts, null], {}, chart((c) => c[0].pop()), chart((c) => c[0][0].pop()), chart((c) => c[0][0].push(0)), chart((c) => { c[0][0][0] = null; }),
      chart((c) => { c[0][0][0] = -1; }), chart((c) => { c[0][0][0] = '11'; }), chart((c) => { c[2] = []; }), chart((c) => { c[2] = undefined; })],
    deck: [deck.slice(1), [...deck, 0], [1, 2, 3, 4, null], [1, 2, 3, 4, 1.5], {}],
    cardLevels: [cardLevels.slice(1), [...cardLevels, 0], cardLevels.map(String), 5],
  };
  assert.equal(active, 0);
  for (const [key, values] of Object.entries(wrong)) for (const value of values) assert.deepEqual(astrology({ ...ASTROLOGY, [key]: value }), without(key), `${key}: ${JSON.stringify(value)}`);
});

test('pets: only the kind and maybe the two levels; an empty list is not an unread one', () => {
  const pets = (value) => normalizeGear({ v: 2, pets: value }).pets;
  assert.deepEqual(pets([{ race: 524, level: 30, name: '小黑', eid: 5 }, { race: 524 }, { race: 169 }]), [{ race: 524, level: 30 }, { race: 524 }, { race: 169 }]);
  assert.deepEqual(pets([]), []);
  assert.deepEqual(pets([{ race: 524, level: 'x' }]), [{ race: 524 }], 'a wrong level is left out alone');
  for (const cumulatedLevel of [0, 20999, 65536, 4294967295]) assert.deepEqual(pets([{ race: 524, level: 30, cumulatedLevel }]), [{ race: 524, level: 30, cumulatedLevel }]);
  for (const cumulatedLevel of [-1, 1.5, '5', null, 4294967296]) assert.deepEqual(pets([{ race: 524, level: 30, cumulatedLevel }]), [{ race: 524, level: 30 }], `left out alone: ${cumulatedLevel}`);
  assert.equal(pets(Array(500).fill({ race: 1 })).length, 500);
  // A list with one pet missing would give wrong numbers.
  for (const bad of [null, {}, 'x', [{ race: 524 }, null], [{ race: '524' }], [{ race: 0 }], [{ level: 5 }], [524], Array(501).fill({ race: 1 })]) assert.equal(pets(bad), undefined, JSON.stringify(bad)?.slice(0, 40));
});

test('a field the page does not know is ignored, whatever is in it', () => {
  for (const value of [[[101, 3]], [], null, 'x', { a: 1 }]) assert.deepEqual(normalizeGear({ v: 2, name: '測試', livingTraits: value, somethingNew: value }), { v: 2, name: '測試' });
});

const basic = (gear) => { const ui = freshUi(); return renderSections(buildModel(gear, buildGearData({}), ui), ui).basic; };

test('the basic card names the program and its version, and says nothing without one', () => {
  assert.match(basic(normalizeGear({ v: 1, mogugi: '0.8.1' })), /由 mogugi 0\.8\.1 產生/);
  assert.match(basic(normalizeGear({ v: 2, source: { app: 'x', version: '<b>1</b>' } })), /由 x &lt;b&gt;1&lt;\/b&gt; 產生/);
  assert.ok(!basic(normalizeGear({ v: 2, source: { app: '<b>', version: '1' } })).includes('產生'));
});

test('the page offers no version in the box for the code', () => {
  assert.match(readFileSync(new URL('../public/gear/index.html', import.meta.url), 'utf8'), /placeholder="mogugi-gear:…"/);
});
