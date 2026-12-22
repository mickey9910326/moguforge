import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeGear, decodeGear } from '../public/_shared/gear/codec.js';
import { packRanks, unpackRanks } from '../public/_shared/gear/ranks.js';

const decoded = async (skillRanks) => decodeGear(await encodeGear({ v: 1, skillRanks }));

test('ranks are grouped, ids are sorted and stored as steps', () => {
  const ranks = { 10004: 15, 10001: 15, 10003: 15, 54303: 0, 20001: 18 };
  assert.deepEqual(packRanks(ranks), { 0: [54303], 15: [10001, 2, 1], 18: [20001] });
  assert.deepEqual(unpackRanks(packRanks(ranks)), ranks);
  assert.deepEqual([packRanks({}), unpackRanks({})], [{}, {}]);
});

test('what does not fit the packed form is left as it is, and still read', async () => {
  for (const ranks of [{ 10001: 19, 10002: 1 }, { 0: 5, 10002: 1 }, Object.fromEntries(Array.from({ length: 5001 }, (_, i) => [i + 1, 1]))]) {
    assert.equal(packRanks(ranks), ranks);
    assert.deepEqual((await decoded(packRanks(ranks))).gear.skillRanks, ranks);
  }
});

test('a code may have either form', async () => {
  const ranks = { 10001: 15, 10003: 15, 54303: 0 };
  assert.deepEqual((await decoded(ranks)).gear.skillRanks, ranks);
  assert.deepEqual((await decoded(packRanks(ranks))).gear.skillRanks, ranks);
  assert.deepEqual((await decoded({ 10001: 15, 10002: 'x' })).gear.skillRanks, { 10001: 15 }); // the plain form drops what it cannot read
});

test('a wrong packed form is a broken code', async () => {
  const wrong = {
    'rank over 18': { 19: [1] }, 'rank not a whole number': { 1.5: [1] }, 'rank written oddly': { '01': [1] }, 'rank below 0': { '-1': [1] }, 'rank not a number': { x: [1] },
    'step 0': { 1: [5, 0] }, 'step below 0': { 1: [5, -1] }, 'step not whole': { 1: [1.5] }, 'step of another type': { 1: ['5'] }, 'step null': { 1: [null] },
    'id twice': { 1: [5, 2], 2: [7] }, 'id too large': { 1: [Number.MAX_SAFE_INTEGER, 1] }, 'both forms': { 1: [5], 10001: 15 },
    'too many': { 1: Array(5001).fill(1) }, 'too many in all': { 1: Array(2501).fill(1), 2: [3000, ...Array(2500).fill(1)] },
  };
  for (const [name, ranks] of Object.entries(wrong)) assert.deepEqual(await decoded(ranks), { ok: false, error: 'broken' }, name);
  assert.equal(Object.keys((await decoded({ 1: Array(5000).fill(1) })).gear.skillRanks).length, 5000);
});
