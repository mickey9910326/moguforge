// The field `dolls` of a code: which bags of dolls the character has, and which are out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { DOLLS_MAX } from '../public/_shared/gear/keys.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';

const dollsOf = (dolls) => normalizeGear({ v: 2, dolls }).dolls;

test('dolls of a code: the bags on the character with doubles, and those that are out', async () => {
  const dolls = { owned: [2083, 5530175, 2083], active: [5530175] };
  assert.deepEqual(dollsOf({ ...dolls, name: '某人', eid: 1 }), dolls, 'nothing else of it is kept');
  assert.deepEqual(dollsOf({ owned: [], active: [] }), { owned: [], active: [] });
  assert.deepEqual(dollsOf({ owned: [2083], active: null }), { owned: [2083], active: null });
  assert.deepEqual(dollsOf({ owned: [2083, 2083], active: [2083, 2083] }), { owned: [2083, 2083], active: [2083, 2083] }, 'two of the same can be out');
  const { gear } = await decodeGear(await encodeGear(normalizeGear({ v: 2, dolls })));
  assert.deepEqual(gear.dolls, dolls);
});

test('dolls of a wrong form count as not read', () => {
  for (const owned of [undefined, null, {}, '2083', [0], [-1], [1.5], ['2083'], [2083, null], Array(DOLLS_MAX + 1).fill(2083)]) assert.equal(dollsOf({ owned, active: [] }), undefined, JSON.stringify(owned)?.slice(0, 40));
  for (const active of [undefined, 5, {}, ['5530175'], [0], Array(DOLLS_MAX + 1).fill(1)]) assert.deepEqual(dollsOf({ owned: [2083], active }), { owned: [2083] }, 'which one is out is a thing of its own');
  for (const dolls of [null, [], [2083], 'x', 1]) assert.equal(dollsOf(dolls), undefined);
  assert.ok(!('dolls' in normalizeGear({ v: 2 })));
});
