// Which items are cylinders and what the main hand can do with them. Ids are those of the item table, tw v176.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castsAlchemy, castsArcanaAlchemy, isCylinder } from '../public/_shared/gear/cylinder.js';
import { debuffRows } from '../public/_shared/gear/debuffs.js';
import { fitsWeapon } from '../public/_shared/gear/ranking.js';
import { weaponUse } from '../public/_shared/gear/weapon-use.js';
import { character, held, rank, tables } from './fixtures/gear/fake.mjs';

const ids = (text) => text.split(' ').flatMap((range) => { const [from, to = from] = range.split('-').map(Number); return Array.from({ length: to - from + 1 }, (_, i) => from + i); });
const PLAIN = ids('40258 40284-40287 40296 40356 40371 40380-40383 40557 40733 40768-40772 40856 41084 41185 41232 41357-41358 41473 41478 41592 44041 45135-45139 45150-45151'
  + ' 45164-45165 45168-45169 45188-45189 45201-45202 46057 46114-46115 143007-143015 143039 153007-153015 153039 1060000-1060022 1060025-1060033');
const OLD = ids('40270 40585-40593 40629-40632 41049-41050 41482'); // spirit, demon and monster ones, without /cylinder_repairable/
const SHIELDS = ids('40817 40822 41142 41472 41474 41479 1440000-1440024 1440028-1440029');
const [TURRET, SPIRIT_TURRET] = [40338, 40594];
const OTHERS = [40257, 40259, 40288, 40339, 40584, 40594 + 1, 41051, 41480, 1050001, 1070001, 1260001, 1430000, 1450000, 'constructor', undefined, null];
const all = (list, f) => assert.deepEqual(list.filter((id) => !f(id)), []);
const none = (list, f) => assert.deepEqual(list.filter((id) => f(id)), []);

test('every kind of cylinder is one, and nothing else', () => {
  assert.deepEqual([PLAIN.length, OLD.length, SHIELDS.length], [99, 17, 33]);
  all([...PLAIN, ...OLD, ...SHIELDS, TURRET, SPIRIT_TURRET], isCylinder);
  none(OTHERS, isCylinder);
});

test('alchemy is cast with those of the main hand, not with turrets and shields', () => {
  all([...PLAIN, ...OLD], castsAlchemy);
  none([...SHIELDS, TURRET, SPIRIT_TURRET, ...OTHERS], castsAlchemy);
});

test('the skills of the arcana ask for /cylinder_repairable/ in the skill table, which the turret has and the old ones lack', () => {
  all([...PLAIN, TURRET], castsArcanaAlchemy);
  none([...OLD, ...SHIELDS, SPIRIT_TURRET, ...OTHERS], castsArcanaAlchemy);
});

test('the ranking and the hydra each use their own rule', () => {
  const data = tables({ skill_rank: [rank(35024, 15, { var8: 105, var9: 31, var11: 300000, var12: 22, var13: 11 })] });
  const hydra = (id) => debuffRows(character(8, [held(10, id)], { ranks: { 35024: 15 } }), data).find((r) => r.skill === 35024).available;
  const nightmare = (id) => fitsWeapon(id, ['cylinder']);
  assert.deepEqual([1060001, 40585, TURRET, SHIELDS[0]].map((id) => [hydra(id), nightmare(id)]), [[true, true], [true, false], [false, true], [false, false]]);
  assert.deepEqual([1060001, 40585, 1440000].map(weaponUse), ['cylinder', null, null]);
});
