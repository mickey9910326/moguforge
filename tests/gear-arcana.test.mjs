import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { STATS } from '../public/_shared/gear/info.js';

const ids = [1, 2, 3, 4, 6, 7, 8, 9, 10];

test('headline follows the arcana', () => {
  assert.deepEqual(ids.map((id) => arcanaOf(id).headline[0]), ['attackMax', 'magicAttack', 'magicAttack', 'attackMax', 'attackMax', 'attackMax', 'alchemyFire', 'attackMax', 'attackMax']);
  assert.equal(arcanaOf(8).headline.length, 4);
  for (const id of ids) for (const key of arcanaOf(id).headline) assert.ok(STATS.some((s) => s.key === key), key);
});

test('an arcana without a definition, or a hostile id, has the panel and nothing else', () => {
  for (const id of [undefined, null, 5, 99, 'constructor', '__proto__']) {
    assert.deepEqual(arcanaOf(id), { headline: ['attackMax', 'attackMin'], others: [], rates: null, circles: null, sync: null, derived: [], command: null, highlights: ['balance'], color: null, emblem: null });
  }
});

test('every arcana skill with a talent skill names rows of its own arcana', () => {
  for (const id of ids.filter((i) => arcanaOf(i).rates)) {
    const { rates } = arcanaOf(id);
    const arcanaSkills = rates.filter((r) => r.borrows);
    assert.ok(arcanaSkills.length && ![7, 9].includes(id) || rates.filter((r) => r.skill >= 59000).every((r) => r.borrows));
    for (const { borrows } of arcanaSkills) for (const key of borrows.from) assert.ok(rates.some((r) => r.key === key && r.skill < 59000), key);
  }
});

test('every definition is in the index, and nothing outside this folder names a single arcana', () => {
  const dir = new URL('../public/_shared/gear/', import.meta.url);
  const files = readdirSync(new URL('arcana/', dir)).filter((f) => f !== 'index.js');
  assert.equal(files.length, ids.length);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /[cC]lassId\s*[!=]==?\s*\d/, f);
  }
});
