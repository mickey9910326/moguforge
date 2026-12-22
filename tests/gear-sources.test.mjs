import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weaponPockets, itemEffects, totemList, sumEffects } from '../public/_shared/gear/sources.js';

test('weapon sets pair 10+14 and 11+13', () => {
  assert.deepEqual([weaponPockets('I'), weaponPockets('II')], [[10, 12, 14], [11, 13]]);
});

test('item values: attack and balance only count on weapons, magic defence is in the metadata', () => {
  const item = { id: 1, attackMin: 26, attackMax: 158, balance: -5, critical: 50, defense: 3, protection: -2, metadata: 'MDEF:f:18;MPROT:f:12.5;' };
  assert.deepEqual(sumEffects(itemEffects({ pocket: 10, item }).base), {
    attackMin: 26, attackMax: 158, balance: -5, defense: 3, protection: -2, magicDefense: 18, magicProtection: 12.5 });
  assert.deepEqual(sumEffects(itemEffects({ pocket: 5, item }).base), { defense: 3, protection: -2, magicDefense: 18, magicProtection: 12.5 });
});

test('enchant lines of both slots add up by param code', () => {
  const e = itemEffects({ pocket: 17, item: {
    id: 1, prefixEffects: [{ code: 153, value: 0 }, { code: 10, value: 20 }, { code: 16, value: 16 }], suffixEffects: [{ code: 10, value: -5 }, { code: 241, value: 3 }] } });
  assert.deepEqual(sumEffects(e.enchant), { str: 15, attackMax: 16, alchemyFire: 3, alchemyWater: 3, alchemyWind: 3, alchemyEarth: 3 });
  assert.deepEqual(e.unmapped, []);
});

test('conditional enchant lines need the skill rank', () => {
  const entry = { pocket: 6, item: { id: 1, prefixEffects: [{ code: 16, value: 15, condSkill: 54106, condRank: 15 }], suffixEffects: [{ code: 16, value: 60, condSkill: 54306, condRank: 18 }, { code: 5, value: 9, condSkill: 87, condRank: 1 }] } };
  const e = itemEffects(entry, { 54106: 15, 54306: 17 });
  assert.deepEqual(sumEffects(e.enchant), { attackMax: 15 });
  assert.deepEqual(e.inactive.map((x) => x.value), [60, 9]);
  const unread = itemEffects(entry, undefined);
  assert.deepEqual(sumEffects(unread.enchant), {});
  assert.equal(unread.unmapped.length, 3);
});

// Codes write every condition as condSkill; only the text of the enchant tells which kind it is.
const TEXTS = {
  7: { option_list: ': IsSupportRace(2) : SetParamOnEquip(Str, +20);\n: IsGreaterEqualSkillLv(35007,10) : SetParamOnEquip(AttMax, +29);',
    description: '巨人或者在幫助巨人時力量增加20\\n旋風衝擊等級為6級以上時增加最大傷害29' },
  8: { option_list: ':explolv>=15 : SetParamOnEquip(AttMax, +(8~15));\n: : SetParamOnEquip(AttMin, -2);', description: '探險等級在15級以上時,最大傷害值增加8~15\\n[最小傷害值減少2]' },
  9: { option_list: ': IsGreaterEqualSpecializationLv(10014, 8) : SetParamOnEquip(AttMax, +(13~15));', description: '力量團聚特性8等級以上時,最大傷害增加13~15' },
  10: { option_list: ': IsUsingTitle(43004) : SetParamOnEquip(Dex, 5);\n: IsLessEqualSkillLv(20002,4) : SetParamOnEquip(AttMax, 3);' },
};
const suffix = (id, line, ranks, unmet) => itemEffects({ pocket: 16, item: { id: 1, enchantSuffix: id, suffixEffects: [line] } }, ranks, { optionsets: TEXTS, unmet });

test('a condition that is no skill is left open with its text, and counts until the player says it is not met', () => {
  for (const [id, line, text] of [
    [7, { code: 10, value: 20, condSkill: 2 }, '巨人或者在幫助巨人時力量增加20'],
    [8, { code: 16, value: 13, condSkill: 87 }, '探險等級在15級以上時,最大傷害值增加8~15'],
    [9, { code: 16, value: 14, condSkill: 10014, condRank: 8 }, '力量團聚特性8等級以上時,最大傷害增加13~15'],
    [10, { code: 11, value: 5, condSkill: 43004 }, 'IsUsingTitle(43004)'],
    [99, { code: 10, value: 20, condSkill: 2 }, '條件不明'],
  ]) {
    const e = suffix(id, line, { 2: 0, 87: 1, 10014: 18 });
    assert.deepEqual([e.enchant, e.inactive, e.unmapped, e.open], [[{ stat: { 10: 'str', 11: 'dex', 16: 'attackMax' }[line.code], value: line.value }], [], [], [{ key: '16:s:0', text, met: true }]]);
    const off = suffix(id, line, undefined, new Set(['16:s:0']));
    assert.deepEqual([off.enchant, off.open[0].met], [[], false]);
  }
});

test('skill conditions of an enchant follow its text', () => {
  const skill = { code: 16, value: 29, condSkill: 35007, condRank: 10 };
  assert.equal(suffix(7, skill, { 35007: 9 }).inactive.length, 1);
  assert.equal(suffix(7, skill, { 35007: 10 }).enchant.length, 1);
  const upTo = { code: 16, value: 3, condSkill: 20002, condRank: 4 };
  assert.deepEqual([suffix(10, upTo, { 20002: 4 }).enchant.length, suffix(10, upTo, { 20002: 5 }).inactive.length], [1, 1]);
});

test('code 265 is critical damage', () => {
  assert.deepEqual(sumEffects(itemEffects({ pocket: 5, item: { id: 1, prefixEffects: [{ code: 265, value: 3 }] } }).enchant), { critDamage: 3 });
});

test('an unknown effect code is kept as unmapped', () => {
  assert.deepEqual(itemEffects({ pocket: 5, item: { id: 1, prefixEffects: [{ code: 9999, value: 3 }] } }).unmapped, [{ code: 9999, value: 3 }]);
});

test('totems: native fields, metadata, charm slots and the charm bonus; effect cards are left out', () => {
  const list = totemList({ v: 1, totems: [
    { pocket: 113, item: { id: 1, attackMax: 10, metadata: 'IMITCD:f:7;IMITAKD:f:1.8;ITOTACT:b:true;' } },
    { pocket: 113, item: { id: 2, defense: 6, metadata: 'MDEF:f:22;ISBSTR:2:5;ISBMAGICDMG:2:20;IMITAAD:2:8;IMITBD:f:0.5;' } },
    { pocket: 113, item: { id: 3, metadata: 'EHTOPT2:2:6;EHTOPT6:2:18;EHTOPT8:2:2;MIETBI:2:59;MIETBV:2:3;' } },
    { pocket: 113, item: { id: 4, metadata: 'ITOTACT:b:true;ITOTOPGEN:b:true;' } },
  ] }, { 1: '硬幣' });
  assert.deepEqual(list.map((r) => [r.itemId, r.name, sumEffects(r.effects)]), [
    [1, '硬幣', { attackMax: 10, critDamage: 7 }],
    [2, null, { defense: 6, magicDefense: 22, str: 5, magicAttack: 20, alchemyFire: 8, alchemyWater: 8, alchemyWind: 8, alchemyEarth: 8, extraDamage: 0.5 }],
    [3, null, { str: 6, life: 18, mana: 2, extraDamage: 3 }],
  ]);
});

test('unknown charm bonuses and badge crit damage are kept aside', () => {
  const [row] = totemList({ v: 1, totems: [{ pocket: 114, item: { id: 5, metadata: 'ISBCRIDMG:f:0.05;MIETBI:2:49;MIETBV:2:12;' } }] }, {});
  assert.deepEqual([row.effects, row.unmapped], [[], ['ISBCRIDMG:0.05', 'MIETBI 49:12']]);
});

test('missing or malformed lists do not throw', () => {
  assert.deepEqual(totemList({ v: 1 }, {}), []);
  assert.deepEqual(totemList({ v: 1, totems: [null, {}] }, {}), []);
  assert.deepEqual(itemEffects({ pocket: 5, item: { id: 1, prefixEffects: 'x' } }).enchant, []);
});
