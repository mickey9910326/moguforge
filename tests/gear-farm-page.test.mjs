import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMeta } from '../public/_shared/gear/meta.js';
import { farmList, farmTotal } from '../public/_shared/gear/farm.js';
import { buildGearData } from '../public/_shared/gear/data.js';

const data = {
  farm: {
    facilities: { 1217: 5030525, 20: 5030001, 21: 5030002, 30: 5030465 },
    items: { 5030525: [{ stat: 'stamina', value: 15 }], 5030001: [{ stat: 'attackMax', value: 20 }], 5030002: [{ stat: 'attackMax', value: 5 }] },
  },
  names: { 5030525: '羅西尼特別模型' },
};
const gear = (...farm) => ({ v: 1, items: [], farm });
const rossini = (text) => ({ facility: 1217, text });

test('metadata text: KEY:type:value, values may hold colons, junk is skipped', () => {
  assert.deepEqual(parseMeta('EST:1:5;MEMO:s:a:b;;bad;X:1', /./), { EST: '5', MEMO: 'a:b' });
  assert.deepEqual(parseMeta(undefined, /./), {});
  assert.equal(parseMeta('__proto__:1:5', /./).EST, undefined);
});

test('two Rossini models: best value per stat, different stats both count', () => {
  const list = farmList(gear(rossini('EDX:1:6;EDXL:1:6;EAT:1:4;EATL:1:4;ETL:1:10;EST_AD:1:0;'), rossini('EST:1:5;ECD:1:5;EAT:1:1;ETL:1:10;')), data, []);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, '羅西尼特別模型');
  assert.deepEqual(farmTotal(list), { stamina: 15, dex: 6, attackMax: 4, str: 5, critDamage: 5 });
});

// Two characters agree on this: with sums, one of them has 30 life, mana and stamina too much.
test('of ordinary models only the highest value of a stat counts; special models add to it', () => {
  const d = { farm: { facilities: { 1: 11, 2: 12, 3: 13, 1217: 5030525 }, items: { ...data.farm.items, 11: [{ stat: 'stamina', value: 30 }, { stat: 'will', value: 10 }], 12: [{ stat: 'stamina', value: 100 }], 13: [{ stat: 'stamina', value: 20 }] } }, names: data.names };
  const list = farmList(gear({ facility: 1, text: '' }, { facility: 2, text: '' }, { facility: 3, text: '' }, rossini('')), d, []);
  assert.deepEqual(farmTotal(list), { will: 10, stamina: 115 });
  assert.deepEqual(list.map((r) => r.covered), [false, false, true, false]);
});

// The game text of the models: a kind does not stack with itself, special models, dolls and actors together stack with ordinary ones.
const model = (facility_id, local_name, text, special = 1) => ({ facility_id, kit_item_id: facility_id + 1000, local_name, additional_bonus_id: 1, additional_bonus_raw: special ? 'ex1' : '1', description: text });
const built = (rows, sets = []) => buildGearData({ farm_facility: rows, farm_set_bonus: sets, gear_item_name: rows.map((r) => ({ item_id: r.kit_item_id, local_name: r.local_name, description: r.description })) });
const placed = (...ids) => gear(...ids.map((facility) => ({ facility, text: '' })));

test('special models, dolls and actors share one highest, which adds to ordinary models', () => {
  const d = built([
    model(1, '一般甲模型', '[*力量: +10]\\n(無法重複套用)', 0), model(2, '一般乙模型', '[*力量: +3]\\n(無法重複套用)', 0),
    model(3, '特別甲特別模型', '[*力量: +5]\\n(與一般模型的能力值重複套用, 特別模型間能力值無法重複)'), model(4, '特別乙', '[*力量: +4]\\n(無法重複套用)'),
    model(5, '托爾維斯', '[*力量: +6]\\n(與一般模型能力值重複套用,臨時演員模型之間能力值無法疊加)'),
    model(6, '熊熊人形模偶', '[*力量: +2]\\n(可和一般\\人形模偶重複套用能力值, 人形模偶能力值不可重複)'),
    model(7, '佩洛姆人形模偶', '[*力量: +1]\\n(與一般模型的能力值重複套用,特別模型間能力值無法重複)')]);
  assert.deepEqual(farmTotal(farmList(placed(1, 2, 3, 4, 5, 6, 7), d)), { str: 10 + 6 });
});

test('a set effect counts from the models placed and competes with ordinary models', () => {
  const animals = [1096, 1097, 1098, 1099].map((id) => model(id, `動物${id}`, id === 1096 ? '[*幸運 +10]\\n(無法重複)' : '[*敏捷: +10]\\n(無法重複)', 0));
  const d = built(animals, [{ set_bonus_id: 5, local_name: '動物模型', set_effect: '<SetEffectList SetFacility="1096, 1097, 1098, 1099">\r\n<SetEffect Count="4" MoveSpeed="2" />\r\n<SetEffect Count="2" Luck="20" />\r\n</SetEffectList>' }]);
  assert.deepEqual(farmTotal(farmList(placed(1096, 1097, 1098, 1099), d)), { dex: 10, luck: 20 });
  assert.deepEqual(farmTotal(farmList(placed(1096, 1096), d)), { luck: 10 });
  assert.deepEqual(farmList(placed(1096, 1097, 1098, 1099), d).find((r) => r.key === 'set:5').unmapped, ['MoveSpeed +2']);
});

test('the goddess statue adds its first line on top of the models', () => {
  const statue = { facility_id: 693, kit_item_id: 5030010, local_name: '女神像', description: '說明\\n[防禦: +1,魔法防禦: +1,保護: +1,魔法保護: +1,戰鬥經驗值: +1%]\\n使用時\\n[防禦: +5,魔法防禦: +5]' };
  const d = buildGearData({ farm_facility: [statue, model(1, '憤怒模型', '[*防禦: +3]', 0)], gear_item_name: [{ item_id: 5030010, local_name: '浪漫農場女神像' }, { item_id: 1001, local_name: '憤怒模型', description: '[*防禦: +3]' }] });
  assert.deepEqual(farmTotal(farmList(placed(693, 1), d)), { defense: 4, magicDefense: 1, protection: 1, magicProtection: 1 });
});

const house = (facility_id, local_name, effects) => ({ facility_id, kit_item_id: facility_id + 1000, local_name, description: `床\\n\\n* 可以休息的寵物類型\\n- 小型\\n\\n* 休息中效果\\n- ${effects}` });
const houses = built([
  house(602, '雲朵坐墊(4階段)', '力量 +2, 生命值 +10, 敏捷 +5, 音樂增益技能效果 +1'), house(616, '馬廄(4階段)', '意志 +2, 生命值 +15, 力量 +5, 魔法攻擊力 +5'),
  model(1, '一般模型', '[*力量: +4, 最大生命值: +30]\\n(無法重複套用)', 0)]);
const pet = (n) => `PHSLOT${n}:s:10010000,490122,220;`;
const resting = gear({ facility: 602, text: `${pet(1)}${pet(2)}PHSLOT3_PREV:s:10010000;${pet(4)}COMPLT:b:true;` }, { facility: 616, text: pet(2) + pet(3) }, { facility: 1, text: '' });

test('pet houses list every slot; those with a pet add to the models, the highest of each stat once', () => {
  const list = farmList(resting, houses);
  const pets = list.filter((r) => r.pet);
  assert.deepEqual(pets.map((r) => r.pet.resting), [true, true, false, true, false, true, true, false]);
  assert.deepEqual(pets.map((r) => r.covered), [true, true, false, false, false, false, false, false]);
  assert.deepEqual(pets[2], { key: 'pet:602:3', itemId: 1602, name: '雲朵坐墊(4階段) 第 3 格：敏捷 +5', effects: [], unmapped: [], covered: false, pet: { resting: false } });
  assert.deepEqual(farmTotal(list), { str: 4 + 5, life: 30 + 15 });
});

// Newer codes keep only whether a slot is taken: the value held the id of the pet.
test('a pet slot counts by being filled; what is in it does not matter', () => {
  const older = gear({ facility: 602, text: `${pet(1)}${pet(2)}PHSLOT3_PREV:s:10010000;PHSLOT3:s:;${pet(4)}COMPLT:b:true;JBD:8:63900000000000;` },
    { facility: 616, text: `${pet(2)}${pet(3)}_LAST_COLLECT_TIME:8:63900000000000;` }, { facility: 1, text: 'JBD:8:0;' });
  const newer = gear({ facility: 602, text: 'PHSLOT1:s:1;PHSLOT2:s:1;PHSLOT3:s:;PHSLOT4:s:1;COMPLT:b:true;' }, { facility: 616, text: 'PHSLOT2:s:1;PHSLOT3:s:1;' }, { facility: 1, text: '' });
  const list = farmList(newer, houses);
  assert.deepEqual(list, farmList(older, houses));
  assert.deepEqual(list.filter((r) => r.pet).map((r) => r.pet.resting), [true, true, false, true, false, true, true, false]);
});

test('models without stats are not listed', () => {
  const list = farmList(gear({ facility: 20, text: '' }, { facility: 21, text: '' }, { facility: 30, text: '' }), data, []);
  assert.deepEqual(list.map((r) => r.itemId), [5030001, 5030002]);
  assert.deepEqual(farmTotal(list), { attackMax: 20 });
});

test('unknown enhancement keys are kept aside, not counted', () => {
  const [row] = farmList(gear(rossini('EMS:1:1;EMSL:1:1;EMA:1:2;EMAL:1:2;ETL:1:3;EXX_AD:1:3')), data, []);
  assert.deepEqual(row.unmapped, ['EMS:1']);
  assert.deepEqual(farmTotal([row]), { stamina: 15, magicAttack: 2 });
});

test('every enhancement potion has its key; music has no stat column and is told by its text', () => {
  // The potions of ItemDB are in the order of the keys in the client: luck, life, mana, stamina, maximum damage, critical damage, music.
  const [row] = farmList(gear({ facility: 999, text: 'ELK:1:1;ELF:1:2;EMN:1:3;ESM:1:4;EMU:1:5;ETL:1:15;' }), data, []);
  assert.deepEqual(farmTotal([row]), { luck: 1, life: 2, mana: 3, stamina: 4 });
  assert.deepEqual([row.unmapped, row.music], [['音樂技能效果 +5'], { kind: 'special', value: 5 }]);
});

test('an enhanced model the data does not know is still listed', () => {
  const list = farmList(gear({ facility: 999, text: 'EST:1:5' }), data, []);
  assert.equal(list[0].name, null);
  assert.deepEqual(farmTotal(list), { str: 5 });
});

test('manual rows count; missing or malformed farm data does not throw', () => {
  const manual = [{ name: '', effects: [{ stat: 'extraDamage', value: 4 }] }];
  assert.deepEqual(farmTotal(farmList({ v: 1, items: [] }, data, manual)), { extraDamage: 4 });
  assert.deepEqual(farmList({ v: 1, farm: [null, {}, { facility: 30, text: 5 }] }, data, []), []);
  assert.deepEqual(farmList({ v: 1, farm: 'x' }, data), []);
});

test('raw effects of a model are listed as unmapped, not summed', () => {
  const d = { farm: { facilities: { 1: 7 }, items: { 7: [{ raw: '移動速度 +1%' }, { stat: 'str', value: 3 }] } }, names: { 7: '模型' } };
  const list = farmList({ farm: [{ facility: 1, text: '' }, { facility: 1, text: '' }] }, d);
  assert.deepEqual(list[0].effects, [{ stat: 'str', value: 3 }]);
  assert.deepEqual(list[0].unmapped, ['移動速度 +1%']);
  assert.deepEqual(farmTotal(list), { str: 3 });
});
