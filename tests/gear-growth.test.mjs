import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownBase, TALENT_GROWTH } from '../public/_shared/gear/growth.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';

const of = (level, profile) => ownBase({ panel: { level }, profile });

test('a level gives 0.75 of each attribute and 1 of each pool, and more by the training talent', () => {
  const { start, rows, missing } = of(3, { trainingTalent: 103, explorationLevel: 1 }); // masterchef
  assert.deepEqual(start, { str: 55, int: 48, dex: 58, will: 57, luck: 47, life: 107, mana: 98, stamina: 102 });
  assert.deepEqual(rows, [{ label: '等級', level: 3, stats: { str: 2, int: 1.5, dex: 2.5, will: 1.5, luck: 1.5, life: 2, mana: 2, stamina: 2.5 } }, { label: '探險等級', level: 1, stats: {} }]);
  assert.deepEqual(missing, []);
});

test('an exploration level gives the same: from 1 to 4 strength, dexterity and will rose by 2.25 and luck by 3', () => {
  const gained = of(200, { trainingTalent: 22, explorationLevel: 4 }).rows[1].stats;
  assert.deepEqual([gained.str, gained.int, gained.dex, gained.will, gained.luck], [2.25, 3, 2.25, 2.25, 3]);
});

test('what an old code lacks is told and not counted as 0', () => {
  assert.deepEqual(of(133, { explorationLevel: 15 }), { start: of(1, {}).start, rows: [], missing: ['修練才能'] });
  assert.deepEqual(of(133, { trainingTalent: 0 }).missing, ['探險等級']);
  assert.deepEqual(of(133, { trainingTalent: 0 }).rows.map((r) => r.label), ['等級']);
  assert.deepEqual(ownBase({}).missing, ['修練才能', '等級', '探險等級']);
  assert.deepEqual(of(133, { trainingTalent: 99, explorationLevel: 1 }).missing, ['修練才能']); // novice is not in the table
  assert.equal(TALENT_GROWTH.constructor, undefined);
});

test('the exploration level of the profile is a whole number', () => {
  assert.deepEqual(normalizeGear({ v: 1, profile: { explorationLevel: 50 } }).profile, { explorationLevel: 50 });
  assert.deepEqual(normalizeGear({ v: 1, profile: { explorationLevel: -1 } }).profile, {});
});
