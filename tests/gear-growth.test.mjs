import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownBase, TALENT_GROWTH } from '../public/_shared/gear/growth.js';

const of = (level, trainingTalent, exploLevel) => ownBase({ panel: { level, exploLevel }, profile: { trainingTalent } });

test('a level gives 0.75 of each attribute and 1 of each pool, and more by the training talent', () => {
  const { start, rows, missing } = of(3, 103, 1); // masterchef
  assert.deepEqual(start, { str: 55, int: 48, dex: 58, will: 57, luck: 47, life: 107, mana: 98, stamina: 102 });
  assert.deepEqual(rows.map(({ common, own, ...r }) => r), [{ label: '等級', level: 3, stats: { str: 2, int: 1.5, dex: 2.5, will: 1.5, luck: 1.5, life: 2, mana: 2, stamina: 2.5 } }, { label: '探險等級', level: 1, stats: {} }]);
  assert.deepEqual([rows[0].common.str, rows[0].own, rows[1].own], [1.5, { str: 0.5, dex: 1, stamina: 0.5 }, {}]);
  assert.deepEqual(missing, []);
});

test('an exploration level gives the same: from 1 to 4 strength, dexterity and will rose by 2.25 and luck by 3', () => {
  const gained = of(200, 22, 4).rows[1].stats;
  assert.deepEqual([gained.str, gained.int, gained.dex, gained.will, gained.luck], [2.25, 3, 2.25, 2.25, 3]);
});

test('what an old code lacks is told and not counted as 0', () => {
  assert.deepEqual(of(133, undefined, 15), { start: of(1).start, rows: [], missing: ['修練才能'] });
  assert.deepEqual(of(133, 0).missing, ['探險等級']);
  assert.deepEqual(of(133, 0).rows.map((r) => r.label), ['等級']);
  assert.deepEqual(ownBase({}).missing, ['修練才能', '等級', '探險等級']);
  assert.deepEqual(of(133, 99, 1).missing, ['修練才能']); // novice is not in the table
  assert.equal(TALENT_GROWTH.constructor, undefined);
});
