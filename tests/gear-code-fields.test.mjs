// The combo card, the level of the ego weapons and the weapon set in use, which codes have from 2026-12-31 on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanGear } from '../src/gear/clean.js';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { wearSet } from '../public/_shared/gear/extra-sets.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { tables } from './fixtures/gear/fake.mjs';

const BONUS = [0, 10, 12, 13, 20, 29];
const card = (length) => BONUS.slice(0, length).map((bonus, i) => ({ skill: 54101 + i, bonus }));
const cardOf = (comboCard) => normalizeGear({ v: 2, comboCard }).comboCard;
const egosOf = (...levels) => levels.map((level, i) => ({ pocket: 10 + i, type: 1, options: '101:5', level }));

test('a combo card has 4 to 6 steps with the numbers of the game, or none when no card is in use', () => {
  for (const length of [4, 5, 6]) assert.deepEqual(cardOf(card(length)), card(length));
  assert.deepEqual(cardOf([]), []);
  assert.equal('comboCard' in normalizeGear({ v: 2 }), false);
  assert.deepEqual(cardOf(card(4).map((s) => ({ ...s, name: '某人', eid: 1 }))), card(4), 'nothing else of a step is kept');
});

test('one wrong step drops the card', () => {
  for (const wrong of [null, 5, {}, { skill: 54101 }, { bonus: 1 }, { skill: 0, bonus: 1 }, { skill: -30527, bonus: 1 }, { skill: 65536, bonus: 1 }, { skill: 1.5, bonus: 1 }, { skill: '54101', bonus: 1 }, { skill: 54101, bonus: -1 }, { skill: 54101, bonus: 1.5 }, { skill: 54101, bonus: '1' }]) {
    assert.equal(cardOf([...card(3), wrong]), undefined, JSON.stringify(wrong));
  }
  for (const list of [null, {}, 'x', 5, card(3), [...card(6), ...card(1)]]) assert.equal(cardOf(list), undefined);
});

test('ego weapons have a level of 1 to 100, and a wrong one is left out alone', () => {
  const read = (level) => {
    const gear = normalizeGear({ v: 2, egoWeapons: egosOf(level), extraSets: { sets: [{ index: 0, items: [{ slot: 5, item: { id: 1 } }], egoWeapons: [{ slot: 5, type: 1, options: '101:5', level }] }] } });
    return [gear.egoWeapons[0], gear.extraSets.sets[0].egoWeapons[0]];
  };
  for (const level of [1, 75, 100]) for (const ego of read(level)) assert.equal(ego.level, level);
  for (const level of [undefined, null, 0, -1, 101, 7.5, '75', true]) for (const ego of read(level)) assert.deepEqual(['level' in ego, ego.options], [false, '101:5'], String(level));
});

test('the level goes along when an extra set is put on', () => {
  const gear = normalizeGear({
    v: 2, items: [{ pocket: 10, item: { id: 1000001 } }], egoWeapons: egosOf(100),
    extraSets: { active: -1, sets: [{ index: 0, swap: 32, items: [{ slot: 5, item: { id: 1000002 } }], egoWeapons: [{ slot: 5, type: 3, options: '', level: 60 }] }] },
  });
  assert.deepEqual(wearSet(gear, tables({}), 0).gear.egoWeapons, [{ pocket: 10, type: 3, options: '', level: 60 }]);
});

test('the weapon set in use is 0 or 1', () => {
  const setOf = (weaponSet) => normalizeGear({ v: 2, panel: { level: 1, weaponSet } }).panel.weaponSet;
  assert.deepEqual([0, 1].map(setOf), [0, 1]);
  for (const wrong of [undefined, null, 2, -1, 0.5, '1', true]) assert.equal(setOf(wrong), undefined, String(wrong));
});

test('a share keeps the three', async () => {
  const gear = {
    v: 2, panel: { level: 1, weaponSet: 1 }, comboCard: card(6), egoWeapons: egosOf(75),
    extraSets: { sets: [{ index: 0, items: [{ slot: 5, item: { id: 1 } }], egoWeapons: [{ slot: 5, type: 1, options: '101:5', level: 60 }] }] },
  };
  const sent = (await decodeGear(await encodeGear(gear))).gear;
  for (const anonymous of [false, true]) {
    const { gear: kept } = await decodeGear(await encodeGear(cleanGear(sent, { anonymous })));
    assert.deepEqual([kept.comboCard, kept.panel.weaponSet, kept.egoWeapons, kept.extraSets.sets[0].egoWeapons], [gear.comboCard, 1, gear.egoWeapons, gear.extraSets.sets[0].egoWeapons]);
  }
  assert.deepEqual(cleanGear(normalizeGear({ v: 2, comboCard: [] }), { anonymous: true }).comboCard, []);
});

test('an older code reads as before', async () => {
  const { gear } = await decodeGear(readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8').trim());
  assert.deepEqual(['comboCard' in gear, 'weaponSet' in gear.panel, gear.egoWeapons.some((e) => 'level' in e)], [false, false, false]);
});
