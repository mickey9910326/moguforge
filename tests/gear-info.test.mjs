import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATS, panelStats, headline } from '../public/_shared/gear/info.js';

const panel = {
  level: 200, lifeMax: 7935.9, manaMax: 5908, staminaMax: 5406.5,
  str: 1740.5, strMod: 383, strTotal: 1899, dexTotal: 1900, intTotal: 700, willTotal: 800, luckTotal: 900,
  attackMin: 100, attackMax: 200,
  parts: { attackMin: [100, 700, 400, 21], attackMax: [200, 1500, 800, 40], weaponAttack: { melee: [21, 40], dualGun: [30, 48] } },
  balance: 30, balanceTotal: 84,
  magicAttackMod: 85, defenseMod: 10, protectionMod: 11, magicDefenseMod: 40, magicProtectionMod: 15,
};

test('23 stats in the order the page shows them', () => {
  assert.deepEqual(STATS.map((s) => s.key), [
    'attackMax', 'attackMin', 'magicAttack', 'alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth',
    'critDamage', 'extraDamage', 'balance', 'armorPierce', 'str', 'int', 'dex', 'will', 'luck',
    'life', 'mana', 'stamina', 'defense', 'protection', 'magicDefense', 'magicProtection']);
  assert.deepEqual(STATS.filter((s) => s.unit === '%').map((s) => s.key), ['critDamage', 'extraDamage', 'balance']);
});

test('the five attributes and balance use the window totals', () => {
  const p = panelStats({ v: 1, panel });
  assert.deepEqual(['str', 'dex', 'int', 'will', 'luck', 'balance'].map((k) => p[k].value), [1899, 1900, 700, 800, 900, 84]);
  assert.deepEqual(['life', 'mana', 'stamina'].map((k) => p[k].value), [7935.9, 5908, 5406.5]);
});

test('codes without totals show unknown, never the old parts added up', () => {
  const { strTotal, balanceTotal, ...old } = panel;
  const p = panelStats({ v: 1, panel: old });
  assert.equal(p.str.value, null);
  assert.equal(p.balance.value, null);
  assert.equal(panelStats({ v: 1, panel: { ...panel, strTotal: null } }).str.value, null);
});

test('damage is unknown: the gear part leaves out the weapon type bonus and stays apart', () => {
  const p = panelStats({ v: 1, panel });
  assert.deepEqual(p.attackMax, { value: null, gearPart: 2500 });
  assert.deepEqual(p.attackMin, { value: null, gearPart: 1200 });
  assert.deepEqual(panelStats({ v: 1, panel: { ...panel, parts: null } }).attackMax, { value: null });
  assert.deepEqual(panelStats({ v: 1, panel: { ...panel, parts: { attackMax: [1, null, 3, 4] } } }).attackMax, { value: null });
});

test('five fields are equipment only; alchemy, pierce, crit and extra damage are unknown', () => {
  const p = panelStats({ v: 1, panel });
  for (const k of ['magicAttack', 'defense', 'protection', 'magicDefense', 'magicProtection']) assert.equal(p[k].equipOnly, true, k);
  assert.equal(p.magicAttack.value, 85);
  for (const k of ['alchemyFire', 'armorPierce', 'critDamage', 'extraDamage']) assert.equal(p[k].value, null, k);
});

test('no panel, null panel or no character snapshot give unknowns, not zeros', () => {
  for (const gear of [{ v: 1 }, { v: 1, panel: null }]) {
    assert.ok(STATS.every((s) => panelStats(gear)[s.key].value === null));
  }
  assert.equal(panelStats({ v: 1, panel: { level: 0, lifeMax: 25 } }).life.value, null);
});

test('headline follows the arcana', () => {
  assert.deepEqual(headline(2), ['magicAttack']);
  assert.deepEqual(headline(3), ['magicAttack']);
  assert.deepEqual(headline(8), ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth']);
  assert.deepEqual(headline(7), ['attackMax', 'attackMin']);
  assert.deepEqual(headline(undefined), ['attackMax', 'attackMin']);
});
