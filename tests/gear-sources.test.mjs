import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lacksArcanaDamage, weaponPockets, itemEffects, totemList, sumEffects } from '../public/_shared/gear/sources.js';

test('weapon sets pair 10+14 and 11+13', () => {
  assert.deepEqual([weaponPockets('I'), weaponPockets('II')], [[10, 12, 14], [11, 13]]);
});

test('item values: attack, balance and critical rate only count on weapons, magic defence is in the metadata', () => {
  const item = { id: 1, attackMin: 26, attackMax: 158, balance: -5, critical: 50, defense: 3, protection: -2, metadata: 'MDEF:f:18;MPROT:f:12.5;' };
  assert.deepEqual(sumEffects(itemEffects({ pocket: 10, item }, {}).base), {
    attackMin: 26, attackMax: 158, balance: -5, critRate: 50, defense: 3, protection: -2, magicDefense: 18, magicProtection: 12.5 });
  assert.deepEqual(sumEffects(itemEffects({ pocket: 5, item }, {}).base), { defense: 3, protection: -2, magicDefense: 18, magicProtection: 12.5 });
});

test('enchant lines of both slots add up by param code', () => {
  const e = itemEffects({ pocket: 17, item: {
    id: 1, prefixEffects: [{ code: 153, value: 0 }, { code: 10, value: 20 }, { code: 16, value: 16 }], suffixEffects: [{ code: 10, value: -5 }, { code: 241, value: 3 }] } });
  assert.deepEqual(sumEffects(e.enchant), { str: 15, attackMax: 16, alchemyFire: 3, alchemyWater: 3, alchemyWind: 3, alchemyEarth: 3 });
  assert.deepEqual(e.unmapped, []);
});

test('conditional enchant lines need the skill rank', () => {
  const entry = { pocket: 6, item: { id: 1, prefixEffects: [{ code: 16, value: 15, condSkill: 54106, condRank: 15 }], suffixEffects: [{ code: 16, value: 60, condSkill: 54306, condRank: 18 }, { code: 5, value: 9, condSkill: 87, condRank: 1 }] } };
  const e = itemEffects(entry, { skillRanks: { 54106: 15, 54306: 17 } });
  assert.deepEqual(sumEffects(e.enchant), { attackMax: 15 });
  assert.deepEqual(e.inactive.map((x) => x.value), [60, 9]);
  const unread = itemEffects(entry, {});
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
const suffix = (id, line, gear, unmet) => itemEffects({ pocket: 16, item: { id: 1, enchantSuffix: id, suffixEffects: [line] } }, gear, { optionsets: TEXTS, unmet });
const works = (id, line, gear) => { const e = suffix(id, line, gear); return e.open.length ? 'assumed' : e.enchant.length ? 'met' : e.inactive.length ? 'unmet' : 'unread'; };

test('a condition the code cannot tell counts, with its text, until the player says it is not met', () => {
  for (const [id, line, text] of [
    [7, { code: 10, value: 20, condSkill: 2 }, '巨人或者在幫助巨人時力量增加20'],
    [8, { code: 16, value: 13, condSkill: 87 }, '探險等級在15級以上時,最大傷害值增加8~15'],
    [10, { code: 11, value: 5, condSkill: 43004 }, 'IsUsingTitle(43004)'],
    [99, { code: 10, value: 20, condSkill: 2 }, '條件不明'],
    [99, { code: 10, value: 20, cond: { func: 20, a: 0, b: 0 } }, '條件不明'],
  ]) {
    const gear = { skillRanks: { 2: 0, 87: 1 } };
    const e = suffix(id, line, gear);
    assert.deepEqual([e.enchant.map((x) => x.value), e.inactive, e.unmapped, e.open], [[line.value], [], [], [{ key: '16:s:0', text, met: true }]]);
    const off = suffix(id, line, gear, new Set(['16:s:0']));
    assert.deepEqual([off.enchant, off.open[0].met], [[], false]);
  }
});

test('skill and trait conditions of an older code follow the text of the enchant', () => {
  const skill = { code: 16, value: 29, condSkill: 35007, condRank: 10 };
  assert.deepEqual([9, 10].map((r) => works(7, skill, { skillRanks: { 35007: r } })), ['unmet', 'met']);
  const upTo = { code: 16, value: 3, condSkill: 20002, condRank: 4 };
  assert.deepEqual([4, 5].map((r) => works(10, upTo, { skillRanks: { 20002: r } })), ['met', 'unmet']);
  const trait = { code: 16, value: 14, condSkill: 10014, condRank: 8 };
  assert.deepEqual([{ 58014: 10 }, { 58014: 7 }, { 10014: 18 }].map((skillRanks) => works(9, trait, { skillRanks })), ['met', 'unmet', 'unmet']);
  assert.equal(works(9, trait, {}), 'unread');
});

test('cond says what a condition is, whatever condSkill looks like', () => {
  const line = (func, a, b) => ({ code: 16, value: 1, condSkill: a, condRank: 1, cond: { func, a, b } });
  const cases = [
    [[14, 54106, 15 << 8], { skillRanks: { 54106: 15 } }, 'met'], [[14, 54106, 15 << 8], { skillRanks: { 54106: 14 } }, 'unmet'], [[14, 54106, 15 << 8], {}, 'unread'],
    [[13, 54106, 15 << 8], { skillRanks: { 54106: 16 } }, 'unmet'], [[15, 54106, 15 << 8], { skillRanks: {} }, 'met'],
    [[6, 87, 15], { panel: { exploLevel: 15 } }, 'met'], [[6, 87, 15], { panel: { exploLevel: 14 } }, 'unmet'], [[6, 87, 15], { panel: {} }, 'assumed'],
    [[7, 7, 20], { panel: { level: 21 } }, 'unmet'], [[4, 110, 100], { panel: { cumulatedLevel: 100 } }, 'unmet'], [[5, 110, 100], { panel: { cumulatedLevel: 99 } }, 'met'], [[8, 7, 5], { panel: { level: 5 } }, 'met'],
    [[6, 5000, 1], { panel: { level: 5 } }, 'assumed'],
    [[21, 2, 0], { profile: { supportRace: 2 } }, 'met'], [[21, 2, 0], { profile: { supportRace: 1 } }, 'unmet'], [[21, 2, 0], { profile: {} }, 'assumed'],
    [[21, 2, 0], { panel: { charType: 8002 } }, 'met'], [[21, 1, 0], { panel: { charType: 9001 } }, 'met'],
    [[30, 10014, 8 << 8], { skillRanks: { 58014: 8 } }, 'met'], [[30, 10014, 8 << 8], { skillRanks: { 58014: 7 } }, 'unmet'], [[30, 10020, 5 << 8], { skillRanks: { 58201: 5 } }, 'met'],
    [[16, 74, 0], { conditions: [{ id: 74 }] }, 'met'], [[16, 0, 0], { conditions: [{ id: 0 }] }, 'met'], [[16, 74, 0], { conditions: [] }, 'unmet'], [[16, 74, 0], {}, 'assumed'],
    [[17, 34, 0], { profile: { titles: { titleId: 34 } } }, 'met'], [[17, 34, 0], { profile: { titles: { titleId: 1, optionTitleId: 34 } } }, 'assumed'],
    [[17, 34, 0], { profile: { titles: { titleId: 1, optionTitleId: 2 } } }, 'unmet'], [[17, 34, 0], {}, 'assumed'],
    [[18, 12, 0], {}, 'assumed'], [[35, 1, 0], {}, 'assumed'],
  ];
  for (const [cond, gear, want] of cases) assert.equal(works(99, line(...cond), gear), want, JSON.stringify([cond, gear]));
});

test('code 265 is critical damage', () => {
  assert.deepEqual(sumEffects(itemEffects({ pocket: 5, item: { id: 1, prefixEffects: [{ code: 265, value: 3 }] } }, {}).enchant), { critDamage: 3 });
});

test('an unknown effect code is kept as unmapped', () => {
  assert.deepEqual(itemEffects({ pocket: 5, item: { id: 1, prefixEffects: [{ code: 9999, value: 3 }] } }, {}).unmapped, [{ code: 9999, value: 3 }]);
});

test('totems: native fields, metadata, charm slots and the charm bonus; effect cards are left out', () => {
  const list = totemList({ v: 1, totems: [
    { pocket: 113, item: { id: 1, attackMax: 10, metadata: 'IMITCD:f:7;IMITAKD:f:1.8;ITOTACT:b:true;' } },
    { pocket: 113, item: { id: 2, defense: 6, metadata: 'MDEF:f:22;ISBSTR:2:5;ISBMAGICDMG:2:20;IMITAAD:2:8;IMITBD:f:0.5;' } },
    { pocket: 113, item: { id: 3, metadata: 'EHTOPT2:2:6;EHTOPT6:2:18;EHTOPT8:2:2;MIETBI:2:59;MIETBV:2:3;' } },
    { pocket: 113, item: { id: 4, metadata: 'ITOTACT:b:true;ITOTOPGEN:b:true;' } },
  ] }, { 1: '硬幣' });
  assert.deepEqual(list.map((r) => [r.itemId, r.name, sumEffects(r.effects)]), [
    [1, '硬幣', { attackMax: 10, critDamage: 7, arcanaDamage: 1.8 }],
    [2, null, { defense: 6, magicDefense: 22, str: 5, magicAttack: 20, alchemyFire: 8, alchemyWater: 8, alchemyWind: 8, alchemyEarth: 8, extraDamage: 0.5 }],
    [3, null, { str: 6, life: 18, mana: 2, extraDamage: 3 }],
  ]);
});

// The values of the magic coin are of an auction record with its tooltip; no record of the alchemy one is known.
test('each coin of Bri Leith gives its three numbers', () => {
  const coin = (id, metadata, native = {}) => totemList({ v: 1, totems: [{ pocket: 115, item: { id, ...native, metadata } }] }, {})[0];
  assert.deepEqual(sumEffects(coin(5160409, 'IMITCD:f:7;IMITAKD:f:1.65;', { attackMax: 12 }).effects), { attackMax: 12, critDamage: 7, arcanaDamage: 1.65 });
  assert.deepEqual(sumEffects(coin(5160410, 'ISBMAGICDMG:2:6;IMITCD:f:1;IMITAKD:f:1.05;').effects), { magicAttack: 6, critDamage: 1, arcanaDamage: 1.05 });
  assert.deepEqual(sumEffects(coin(5160411, 'IMITAAD:2:8;IMITCD:f:10;IMITAKD:f:3;').effects),
    { alchemyFire: 8, alchemyWater: 8, alchemyWind: 8, alchemyEarth: 8, critDamage: 10, arcanaDamage: 3 });
  assert.equal(coin(5160412, 'IMITMBD:f:0.2;IMITMBF:2:1;IMITHE:f:12;').unmapped.length, 3);
});

test('totems also give the critical rate, the minimum damage and the defence of a badge', () => {
  const of = (item) => sumEffects(totemList({ v: 1, totems: [{ pocket: 115, item: { id: 1, ...item } }] }, {})[0].effects);
  assert.deepEqual(of({ critical: 10 }), { critRate: 10 });
  assert.deepEqual(of({ attackMin: 3, attackMax: 5 }), { attackMin: 3, attackMax: 5 });
  assert.deepEqual(of({ metadata: 'ISBDEFENSE:2:9;' }), { defense: 9 });
  assert.deepEqual(of({ defense: 9, metadata: 'ISBDEFENSE:2:9;' }), { defense: 9 });
});

test('a coin whose code lacks the arcana damage is told apart from one without it', () => {
  const code = (id, metadata) => ({ v: 1, totems: [{ pocket: 115, item: { id, metadata } }] });
  assert.equal(lacksArcanaDamage(code(5160409, 'IMITCD:f:7;')), true);
  assert.equal(lacksArcanaDamage(code(5160409, 'IMITCD:f:7;IMITAKD:f:1.8;')), false);
  assert.equal(lacksArcanaDamage(code(5160004, 'IMITBD:f:0.5;')), false);
});

test('code 288 is the extra damage of arcana skills', () => {
  assert.deepEqual(sumEffects(itemEffects({ pocket: 5, item: { id: 1, prefixEffects: [{ code: 288, value: 1 }] } }, {}).enchant), { arcanaDamage: 1 });
});

test('unknown charm bonuses are kept aside', () => {
  const [row] = totemList({ v: 1, totems: [{ pocket: 114, item: { id: 5, metadata: 'MIETBI:2:49;MIETBV:2:12;' } }] }, {});
  assert.deepEqual([row.effects, row.unmapped], [[], ['MIETBI 49:12']]);
});

test('missing or malformed lists do not throw', () => {
  assert.deepEqual(totemList({ v: 1 }, {}), []);
  assert.deepEqual(totemList({ v: 1, totems: [null, {}] }, {}), []);
  assert.deepEqual(itemEffects({ pocket: 5, item: { id: 1, prefixEffects: 'x' } }, {}).enchant, []);
});

// The badge writes its value twice: UCTVI3 5 is the number of the tooltip, ISBCRIDMG 0.05 the share.
test('the critical damage of an Alban badge is a share', () => {
  const [badge] = totemList({ v: 1, totems: [{ pocket: 114, item: { id: 53900, metadata: 'UCTCI3:4:5;ITOTACT:b:true;UCTCV3:4:7;UCTVI3:2:5;ISBCRIDMG:f:0.05;' } }] }, {});
  assert.deepEqual([badge.effects, badge.unmapped], [[{ stat: 'critDamage', value: 5 }], []]);
});
