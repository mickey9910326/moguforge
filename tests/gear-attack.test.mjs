import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weaponKind } from '../public/_shared/gear/weapon-kind.js';
import { alchemyShared, attributeAttack, balanceBonus } from '../public/_shared/gear/attack.js';

const near = (got, want) => { for (const k of ['attackMax', 'attackMin']) assert.ok(Math.abs(got[k] - want[k]) < 0.01, `${k} ${got[k]} ≠ ${want[k]}`); };

test('weapon kind goes by item id, old ids included', () => {
  assert.deepEqual([1270029, 1070014, 1090025, 40810, 40014, 40003, 1250001, undefined].map(weaponKind), ['dualGun', 'handle', 'melee', 'dualGun', 'range', 'range', 'lance', 'melee']);
});

// Client.exe v175, 0x140c2ee70 (max) and 0x140c30490 (min).
test('each kind of weapon takes its own attributes', () => {
  const t = { str: 2555, int: 2693, dex: 2413, will: 1710, luck: 1121 };
  near(attributeAttack('dualGun', t, 'human'), { attackMax: 1307, attackMin: 1045.6 });
  near(attributeAttack('handle', { ...t, str: 2880, dex: 2870 }, 'human'), { attackMax: 5730 / 3.5, attackMin: 1146 });
  near(attributeAttack('shuriken', t, 'elf'), { attackMax: 1061.25, attackMin: 849 });
  near(attributeAttack('range', t, 'elf'), { attackMax: 961.2, attackMin: 2403 / 3.5 });
  near(attributeAttack('range', t, 'giant'), { attackMax: 2555 / 3, attackMin: 511 });
  near(attributeAttack('chainBlade', t, 'human'), { attackMax: 1111 / 4 + 961.2, attackMin: 1111 / 5 + 2403 / 3.5 });
  near(attributeAttack('knuckle', t, 'human'), { attackMax: 1700 / 3, attackMin: 1700 / 3.5 });
  near(attributeAttack('melee', t, 'human'), { attackMax: 1018, attackMin: 2545 / 3 });
  near(attributeAttack('lance', t, 'human'), { attackMax: 1018, attackMin: 2545 / 3 });
});

test('an unknown attribute gives no damage part', () => {
  assert.equal(attributeAttack('dualGun', { str: 100, int: null }, 'human'), null);
});

// Both windows of 2026-12-22 show the shared part exactly: iruneko 20261222_character-window-formulas.md.
test('the part all elements share comes from life, mana and stamina up to their limits', () => {
  const limits = { life: 2375, mana: 2375, stamina: 2375 };
  assert.equal(alchemyShared({ life: 6617.49, mana: 5177, stamina: 4690 }, limits, { str: 214, int: 128 }), 983);
  assert.equal(alchemyShared({ life: 7088.61, mana: 5430, stamina: 5009 }, limits, { str: 447, int: 269 }), 1027);
  assert.equal(alchemyShared({ life: 100, mana: null, stamina: 1 }, limits, {}), null);
  // A black echo stone (95 of each pool) counts past the cap, as the innate values of the others do.
  const eweca = { str: 0, int: 0 };
  const [cap, below] = [2500 + limits.life, 3000];
  assert.equal(alchemyShared({ life: cap + 500, mana: cap + 500, stamina: below }, limits, eweca, { life: 95, mana: 95, stamina: 95 }), Math.trunc((2 * (cap + 95) + below) / 15));
});

test('dexterity gives at most 50 balance', () => {
  assert.deepEqual([balanceBonus(2413), balanceBonus(110), balanceBonus(10), balanceBonus(null)], [50, 22, 0, null]);
});
