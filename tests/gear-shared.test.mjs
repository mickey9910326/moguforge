// A made-up character that mogugi checks its copy of these modules against. Do not change the files by hand:
// when a calculation changes on purpose, update expected.json and tell mogugi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { packRanks } from '../public/_shared/gear/ranks.js';

const read = (name) => readFileSync(new URL(`fixtures/gear/shared/${name}`, import.meta.url), 'utf8');

test('the shared character gives the agreed totals with both weapon sets', async () => {
  const { ok, gear } = await decodeGear(read('code.txt').trim());
  assert.ok(ok);
  const data = buildGearData(JSON.parse(read('tables.json')));
  const expected = JSON.parse(read('expected.json'));
  for (const weaponSet of ['I', 'II']) {
    const { totals } = sourceTable(gear, data, { weaponSet });
    assert.deepEqual(Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v.value])), expected[weaponSet], weaponSet);
  }
});

// code-packed.txt is code.txt with its skillRanks through packRanks().
test('the shared character with packed skill ranks is the same character', async () => {
  const [plain, packed] = await Promise.all(['code.txt', 'code-packed.txt'].map((name) => decodeGear(read(name).trim())));
  assert.ok(packed.ok);
  assert.deepEqual(packed.gear, plain.gear);
  const raw = JSON.parse(inflateRawSync(Buffer.from(read('code-packed.txt').trim().split(':')[2], 'base64url')));
  assert.deepEqual(raw.skillRanks, packRanks(plain.gear.skillRanks));
  assert.ok(Object.values(raw.skillRanks).every(Array.isArray));
});
