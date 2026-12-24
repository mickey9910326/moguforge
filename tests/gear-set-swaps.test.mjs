// The ticks, the titles and the echo stones of the extra equipment sets, as they come out of a code (made-up values only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { unreadKeys } from '../public/_shared/gear/keys.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { problemsOf } from '../tools/gear-examples.mjs';

const extra = (extraSets) => normalizeGear({ v: 1, items: [], extraSets }).extraSets;
/** What is left of one field of a set, or of the sets. */
const field = (key, value) => extra({ active: 0, sets: [{ index: 0, items: [], [key]: value }] }).sets[0][key];
const own = (value) => extra({ active: 0, ownTitles: value, sets: [] }).ownTitles;
const stone = (slot, id = 53935) => ({ slot, item: { id, metadata: 'MIESBG:4:30;' } });

const EXAMPLE = {
  active: 1, ownTitles: { titleId: 101, optionTitleId: 201 },
  sets: [
    { index: 0, swap: 96, items: [{ slot: 5, item: { id: 1 } }], titles: {}, echoSwap: 0, echoStones: [] },
    { index: 1, swap: 0, items: [], titles: { titleId: 102, optionTitleId: 0 }, echoSwap: 5, echoStones: [stone(2)] },
  ],
};

test('the ticks, titles and echo stones come through as they are', async () => {
  assert.deepEqual(extra(EXAMPLE), EXAMPLE);
  const { gear } = await decodeGear(await encodeGear({ v: 1, items: [], extraSets: EXAMPLE }));
  assert.deepEqual(gear.extraSets, EXAMPLE);
  assert.deepEqual(problemsOf({ v: 1, items: [], skillRanks: {}, extraSets: EXAMPLE }), []);
});

test('all of them are optional', () => {
  const old = { active: 0, sets: [{ index: 0, items: [] }] };
  assert.deepEqual(extra(old), old);
});

test('ticks that cannot be are not read', () => {
  for (const [key, most] of [['swap', 511], ['echoSwap', 7]]) {
    for (const good of [0, 1, most]) assert.equal(field(key, good), good);
    for (const bad of [-1, most + 1, 1.5, '1', null, true, [], {}]) assert.equal(field(key, bad), undefined, `${key} ${JSON.stringify(bad)}`);
  }
});

test('titles are both or none', () => {
  const both = { titleId: 0, optionTitleId: 70000 };
  assert.deepEqual([field('titles', both), own(both)], [both, both]);
  assert.deepEqual(field('titles', {}), {}, 'none set in this set');
  assert.equal(own({}), undefined, 'the own titles are always known in full');
  for (const bad of [null, 5, 'x', [], { titleId: 1 }, { optionTitleId: 1 }, { titleId: 1, optionTitleId: '2' }, { titleId: -1, optionTitleId: 0 }, { titleId: 1.5, optionTitleId: 0 }, { name: 'x' }]) {
    assert.deepEqual([field('titles', bad), own(bad)], [undefined, undefined], JSON.stringify(bad));
  }
  assert.deepEqual(field('titles', { ...both, name: 'x' }), both);
});

test('one echo stone that cannot be read leaves the list unread: an empty slot would mean it was taken off', () => {
  assert.deepEqual(field('echoStones', []), []);
  for (const bad of [null, 5, {}, [null], [stone(3)], [stone(-1)], [stone('1')], [stone(0), { slot: 1 }], [stone(0), stone(1, 'x')], [stone(1), stone(1)]]) {
    assert.equal(field('echoStones', bad), undefined, JSON.stringify(bad));
  }
  assert.deepEqual(field('echoStones', [{ ...stone(0), owner: 'x' }]), [stone(0)]);
});

test('the metadata of the stones is looked at like that of the items', () => {
  const sets = (metadata) => ({ active: 0, sets: [{ index: 0, items: [], echoStones: [{ slot: 0, item: { id: 53935, metadata } }] }] });
  assert.deepEqual(unreadKeys({ extraSets: sets('XYZ:4:3;') }), [{ key: 'XYZ', items: 1, values: ['3'] }]);
  assert.deepEqual(problemsOf({ v: 1, items: [], skillRanks: {}, extraSets: sets('OWNER:s:x;') }), ['額外裝備欄有清單外的 metadata']);
});
