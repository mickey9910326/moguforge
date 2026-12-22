import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATS, statTotals, headline } from '../public/_shared/gear/info.js';

const panel = {
  level: 200, lifeMax: 7935.9, str: 1740.5, strMod: 383, balance: 30, attackMax: 200, magicAttackMod: 85, defenseMod: 10,
  parts: {
    base: { life: 3622, mana: 3526, stamina: 3454.5, defense: 12, protection: 0 },
    attackMin: [5, 700, 400, 21], attackMax: [8, 1500, 800, 40], balance: [30, 40, 14],
    str: [1740.5, 383, 0, 0, 0, 0], int: [700, 1, 0, 0, 0, 0], dex: [1922, 1, 0, 0, 0, 0], will: [800, 1, 0, 0, 0, 0], luck: [900, 1, 0, 0, 0, 0],
  },
};

test('23 stats in the order the page shows them', () => {
  assert.deepEqual(STATS.map((s) => s.key), [
    'attackMax', 'attackMin', 'magicAttack', 'alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth',
    'critDamage', 'extraDamage', 'balance', 'armorPierce', 'str', 'int', 'dex', 'will', 'luck',
    'life', 'mana', 'stamina', 'defense', 'protection', 'magicDefense', 'magicProtection']);
  assert.deepEqual(STATS.filter((s) => s.unit === '%').map((s) => s.key), ['critDamage', 'extraDamage', 'balance']);
});

test('a stat is the character base plus the sources, not the server totals', () => {
  const s = statTotals({ v: 1, panel }, { str: 100, life: 50, balance: 4, defense: 3 });
  assert.deepEqual(s.str, { value: 1840.5, base: 1740.5 });
  assert.deepEqual(s.dex, { value: 1922, base: 1922 });
  assert.deepEqual(['life', 'mana', 'stamina', 'balance', 'defense', 'protection'].map((k) => s[k].value), [3672, 3526, 3454.5, 34, 15, 0]);
});

test('damage lacks the str and dex bonus and says so', () => {
  const s = statTotals({ v: 1, panel }, { attackMax: 1200, attackMin: 600 });
  assert.deepEqual(s.attackMax, { value: 1208, base: 8, withoutStatBonus: true });
  assert.deepEqual(s.attackMin, { value: 605, base: 5, withoutStatBonus: true });
});

test('an unread base gives unknown even when sources are known', () => {
  for (const gear of [{ v: 1 }, { v: 1, panel: null }, { v: 1, panel: { ...panel, parts: null } }, { v: 1, panel: { ...panel, parts: { str: [null, 1], base: {} } } }]) {
    const s = statTotals(gear, { str: 100, life: 50 });
    assert.deepEqual(s.str, { value: null, base: null });
    assert.equal(s.life.value, null);
  }
});

test('stats the game sends no base for are the sources alone, unknown without any', () => {
  const s = statTotals({ v: 1, panel }, { critDamage: 35 });
  assert.deepEqual(s.critDamage, { value: 35, sourcesOnly: true });
  for (const k of ['extraDamage', 'magicAttack', 'alchemyFire', 'armorPierce', 'magicDefense', 'magicProtection']) {
    assert.deepEqual(s[k], { value: null, sourcesOnly: true }, k);
  }
});

test('headline follows the arcana', () => {
  assert.deepEqual(headline(2), ['magicAttack']);
  assert.deepEqual(headline(3), ['magicAttack']);
  assert.deepEqual(headline(8), ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth']);
  assert.deepEqual(headline(7), ['attackMax', 'attackMin']);
  assert.deepEqual(headline(undefined), ['attackMax', 'attackMin']);
});
