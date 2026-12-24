import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weaponHand } from '../public/_shared/gear/weapon-hand.js';
import { weaponKind } from '../public/_shared/gear/weapon-kind.js';
import { weaponOwn } from '../public/_shared/gear/rates.js';
import { magicShare, syncBonus } from '../public/_shared/gear/attack.js';
import { circleLevelFields, readTemplate, weaponFields } from '../public/_shared/gear/procat-shared.js';
import { buildGearData } from '../public/_shared/gear/data.js';

test('one hand, two hands, wand and staff go by the id, with the older and the odd ids listed', () => {
  assert.deepEqual([1000059, 1010101, 1020011, 1200007, 1210067, 1220018].map(weaponHand), ['one', 'one', 'one', 'two', 'two', 'two']);
  assert.deepEqual([1050002, 1230010, 41233, 40011, 40038].map(weaponHand), ['wand', 'staff', 'two', 'one', 'wand']);
  assert.deepEqual([1210022, 1010018, 1000004, 1650001].map(weaponHand), ['one', 'wand', 'two', 'wand']); // the prefix says otherwise
  assert.deepEqual([1010046, 1250005, 1260020, 1270029, 1040001, 1, undefined].map(weaponHand), Array(7).fill(null));
  assert.equal(weaponKind(1230010), 'melee', 'the kinds of the damage formulas stay as they are');
});

test('own numbers of a weapon can come from several attributes', () => {
  assert.deepEqual(weaponOwn(1260020), { pounding: 80, dropkick: 15, chainDamage: 50 });
  assert.deepEqual(weaponOwn(1230039), { intermediate: 35, advanced: 30, thunder: 10 });
  assert.deepEqual(weaponOwn(1270029), { bullet: 20, charge: 20 });
  assert.deepEqual(weaponOwn(1), {});
});

test('the sync adds magic attack to every weapon and melee damage to melee weapons', () => {
  assert.deepEqual(syncBonus({ kind: 'magic', column: 'var19' }, 'melee', { var19: 250 }), { attack: 0, alchemy: 0, magic: 250, missing: false });
  const melee = { kind: 'melee', hands: ['one', 'two'], column: 'var1', share: { column: 'var6', text: /魔法攻擊力的\{5\}%.*最多 (\d+)/ } };
  assert.equal(syncBonus(melee, 'melee', { var1: 200 }, 'one').attack, 200);
  assert.deepEqual([syncBonus(melee, 'melee', { var1: 200 }, 'staff'), syncBonus(melee, 'melee', null, 'two').missing], [{ attack: 0, alchemy: 0, magic: 0, missing: false }, true]);
  const row = { var6: 10, description: '魔法攻擊力的{5}% 傷害 (最多 50)' };
  assert.deepEqual([magicShare(melee, row, 'one', 300), magicShare(melee, row, 'one', 900), magicShare(melee, row, 'wand', 900), magicShare(melee, { ...row, description: '' }, 'one', 900), magicShare(melee, row, 'one', null)],
    [30, 50, null, null, null]);
});

test('a template gives its fields and keeps the digits of its numbers', () => {
  const { TEMPLATE, FIELDS } = readTemplate('!x\n【說明：1】\n　次數：4\n沒有數字\n％：00.50', 'useIt:m* rate:a?', { rate: '名稱' });
  assert.deepEqual(TEMPLATE, ['!x', '【說明：1】', ['　次數', 'useIt'], '沒有數字', ['％', 'rate']]);
  assert.deepEqual(FIELDS, { useIt: { from: 'manual', default: '4', common: true }, rate: { from: 'auto', default: '00.50', ask: true, label: '名稱' } });
  assert.throws(() => readTemplate('a：1', 'a:m b:m'), /b:m/);
});

test('a special upgrade without a figure is left to the player, and circles are told by their level', () => {
  const data = buildGearData({});
  assert.deepEqual(weaponFields({ id: 1200007, metadata: 'IMRBT:1:6;IMRBV:f:84;', special: { type: 1024, level: 7 } }, data), { weaponBonus: { value: 84, detail: '#1200007' }, specialR: { value: 74, detail: '#1200007 特殊改造 R7' }, specialS: { value: 0, detail: '#1200007 特殊改造 R7' } });
  assert.deepEqual(weaponFields({ id: 1, metadata: '', special: { type: 1024, level: 7 } }, data), {});
  assert.deepEqual(circleLevelFields({ values: { a: 40, b: 8 } }, { b: 12 }, { x: ['a', 4], y: ['b', 4], z: ['c', 4] }), { x: { value: 10, detail: '魔法陣 +40%，每級 4%' }, y: { value: 3, detail: '魔法陣 +12%，每級 4%' } });
});
