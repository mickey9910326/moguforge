import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATS, attributeTotal, converted, displayed, statTotals, unclassified, headline, raceOf, ewecaPart } from '../public/_shared/gear/info.js';

const panel = {
  level: 200, lifeMax: 7935.9, str: 1740.5, strMod: 383, balance: 30, attackMax: 200, magicAttackMod: 85, defenseMod: 10,
  limits: { str: 950, int: 950, dex: 950, will: 950, luck: 950, balance: 4 },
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

test('damage is the base plus the sources', () => {
  const s = statTotals({ v: 1, panel }, { attackMax: 1200, attackMin: 600 });
  assert.deepEqual(s.attackMax, { value: 1208, base: 8 });
  assert.deepEqual(s.attackMin, { value: 605, base: 5 });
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
  for (const k of ['extraDamage', 'magicAttack', 'armorPierce', 'magicDefense', 'magicProtection']) {
    assert.deepEqual(s[k], { value: null, sourcesOnly: true }, k);
  }
});

// Character of 2026-10-31 in iruneko character-parameter.md; the totals are the in-game window.
test('attribute formula matches the game window: uncapped, over the cap, over cap + 300', () => {
  assert.equal(attributeTotal([1886, 403, 0, 0, 447, 130], 2450), 2866);
  assert.equal(attributeTotal([2425, 370, 0, 0, 269, 0], 2450), 2719);
  assert.equal(attributeTotal([2009, 370, 0, 0, 447, 94], 2450), 2844);
  assert.equal(attributeTotal([10, -50, 0, 0, 0, 0], 2450), 0);
});

test('eweca counts in the attribute totals and may pass the cap by at most 300', () => {
  const withEweca = (str, limits = panel.limits) => ({ v: 1, panel: { ...panel, limits, parts: { ...panel.parts, str } } });
  const total = (str, sources, condition = {}, limits) => statTotals(withEweca(str, limits), { str: sources }, { condition }).str;
  assert.deepEqual(total([1886, 0, 0, 0, 447, 0], 403, { str: 130 }), { value: 2866, base: 1886 });
  assert.equal(total([2425, 0, 0, 0, 269, 0], 370).value, 2719);
  assert.equal(total([2009, 0, 0, 0, 447, 0], 441, { str: 94 }).value, 2844);
  assert.equal(total([1000, 5, 0, 0, null, 0], 100).value, 1100);
  assert.deepEqual(total([1000, 0, 0, 0, 447, 0], 100, {}, null), { value: 1547, base: 1000 });
  assert.deepEqual(total([1400, 0, 0, 0, 447, 0], 0, {}, null), { value: 1847, base: 1400, capUnknown: true });
});

// iruneko analysis 20261222_character-window-formulas.md: window (y) minus the server's base parts.
test('defence and magic grow with the attributes as in the game window', () => {
  const of = (str, int, will, dex = null) => converted({ str: { value: str }, int: { value: int }, will: { value: will }, dex: { value: dex } });
  assert.deepEqual(of(2880, 2719, 2163, 2870), { defense: 287, magicDefense: 215, magicProtection: 135, magicAttack: 541, armorPierce: 190 });
  assert.deepEqual(of(2555, 2693, 1710, 2413), { defense: 254, magicDefense: 170, magicProtection: 134, magicAttack: 536, armorPierce: 160 });
  assert.deepEqual(of(null, 5, null), { magicProtection: 0, magicAttack: 0 });
});

// The window showed 1710 for 1710.5 and 7088 for 7088.6.
test('shown stats lose their fraction, damage percentages keep it', () => {
  assert.deepEqual([displayed('will', 1710.5), displayed('life', 7088.6), displayed('balance', 83.9), displayed('extraDamage', 3.5), displayed('attackMin', 1145.9999999)], [1710, 7088, 83, 3.5, 1146]);
});

test('attributes are capped at 1500 + limit; echo stone values go on top of the cap', () => {
  const s = statTotals({ v: 1, panel }, { dex: 700 }, { condition: { dex: 94, str: 130 } });
  assert.deepEqual(s.dex, { value: 2544, base: 1922 });
  assert.equal(s.str.value, 1870.5);
});

test('balance is capped at 80 + limit', () => {
  assert.equal(statTotals({ v: 1, panel }, { balance: 90 }).balance.value, 84);
});

test('without limits only values that may be over the cap are marked', () => {
  const s = statTotals({ v: 1, panel: { ...panel, limits: null } }, { balance: 60, luck: 10 });
  assert.deepEqual(s.balance, { value: 90, base: 30, capUnknown: true });
  assert.deepEqual(s.dex, { value: 1922, base: 1922, capUnknown: true });
  assert.deepEqual(s.luck, { value: 910, base: 900 });
});

test('unclassified is the server sum minus ours, before any cap', () => {
  const gear = { v: 1, panel: { ...panel, dexMod: 1, parts: { ...panel.parts, defense: [12, 10, 3], dex: [2009, 370, 0, 0, 447, 94] } } };
  const u = unclassified(gear, { dex: 300, balance: 40, life: 4000, defense: 4 }, { condition: { dex: 94 } });
  assert.equal(u.dex, 70); // eweca 447 is a source of its own
  assert.equal(u.balance, 14);
  assert.equal(u.life, 313.9);
  assert.equal(u.defense, 9);
});

test('unclassified damage leaves out the melee part, which only some weapons use, and is unknown with two weapons', () => {
  const sources = { attackMax: 1540, attackMin: 700 };
  const u = unclassified({ v: 1, panel }, sources);
  assert.deepEqual([u.attackMax, u.attackMin], [760, 400]);
  const dual = unclassified({ v: 1, panel: { ...panel, dualWield: true } }, sources);
  assert.deepEqual([dual.attackMax, dual.attackMin], [null, null]);
});

test('magic stats have no base; magic defence and protection use the server parts', () => {
  const parts = { ...panel.parts, magicDefense: [40, 23], magicProtection: [15, 11] };
  const u = unclassified({ v: 1, panel: { ...panel, parts } }, { magicAttack: 80, magicDefense: 42 });
  assert.deepEqual([u.magicAttack, u.magicDefense, u.magicProtection], [5, 21, 26]);
});

test('codes without the four defence parts give no unclassified defence', () => {
  const u = unclassified({ v: 1, panel: { ...panel, protectionMod: 5, magicDefenseMod: 40, magicProtectionMod: 15 } }, { defense: 1 });
  for (const k of ['defense', 'protection', 'magicDefense', 'magicProtection']) assert.equal(u[k], null, k);
});

test('life max already holds the equipment part, so it is not added again', () => {
  const u = unclassified({ v: 1, panel: { ...panel, lifeMax: 3722, lifeMaxMod: 100 } }, { life: 100 });
  assert.equal(u.life, 0);
});

test('unclassified is unknown where the server sum is not readable', () => {
  const u = unclassified({ v: 1, panel }, { critDamage: 5 });
  for (const k of ['critDamage', 'extraDamage', 'alchemyFire', 'armorPierce', 'magicDefense', 'mana', 'protection']) assert.equal(u[k], null, k);
  assert.ok(Object.values(unclassified({ v: 1 }, { str: 5 })).every((v) => v === null));
});

test('headline follows the arcana', () => {
  assert.deepEqual(headline(2), ['magicAttack']);
  assert.deepEqual(headline(3), ['magicAttack']);
  assert.deepEqual(headline(8), ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth']);
  assert.deepEqual(headline(7), ['attackMax', 'attackMin']);
  assert.deepEqual(headline(undefined), ['attackMax', 'attackMin']);
});

test('race comes from panel.charType', () => {
  assert.deepEqual([8000, 8002, 9000, 9002, 10000, 10002, 7999, 8003, undefined].map((charType) => raceOf({ panel: { charType } })),
    ['giant', 'giant', 'elf', 'elf', 'human', 'human', null, null, null]);
  assert.equal(raceOf({}), null);
});

test('eweca is read from the code and is not part of the unclassified rest', () => {
  const g = { panel: { ...panel, parts: { ...panel.parts, str: [1800, 400, 0, 0, 447, 130] } } };
  assert.deepEqual(ewecaPart(g).str, 447);
  assert.equal(unclassified(g, { str: 380 }, { condition: { str: 130 } }).str, 20);
  assert.deepEqual(ewecaPart({}), { str: null, int: null, dex: null, will: null, luck: null, life: null, mana: null, stamina: null });
});

// Rank 1 and 7 of Shine of Eweca, highest race of each stat: the attributes are those of the codes.
test('eweca also gives life, mana and stamina, in proportion to what it gives to strength', () => {
  const pools = (str) => { const { life, mana, stamina } = ewecaPart({ panel: { parts: { str: [0, 0, 0, 0, str, 0] } } }); return [life, mana, stamina]; };
  assert.deepEqual([pools(447), pools(214), pools(0)], [[352, 352, 283], [169, 169, 135], [0, 0, 0]]);
});
