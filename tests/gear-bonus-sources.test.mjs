import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import {
  metalwareList, setList, echoList, titleEffects, oghamList, relicList, egoList, talentList, blessEffects, artisanEffects, upgradeEffects, ergEffects,
} from '../public/_shared/gear/bonuses.js';

// Values are from tw v175.
const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '頭冠' }],
  metalware_ability: [{ ability_id: 3, name: '敏捷', ability_code: 'Dex', initial_value: 2.5, value_per_level: 2.5, standard: 1 },
    { ability_id: 1001, name: '最大攻擊力', ability_code: 'MWAttackMax', initial_value: 2, value_per_level: 2, standard: 1 },
    { ability_id: 13, name: '最大負傷率', ability_code: 'wAttMax', initial_value: 1.5, value_per_level: 1.5, standard: 1 },
    { ability_id: 5430302, name: '十字槍擊傷害值倍率', ability_code: 'SkillVar2:54303', initial_value: 5, value_per_level: 5, standard: 1 }],
  set_element: [{ set_element_id: 49, name: 'CriticalDamageUp', local_name: '暴擊傷害增加', threshold_points: 10, condition_id: 324 },
    { set_element_id: 180, name: 'MaxDamagePlus_50', local_name: '最大傷害值', threshold_points: 10, condition_id: 388 },
    { set_element_id: 179, name: 'MaxDamagePlus_25', local_name: '最大傷害值', threshold_points: 10, condition_id: 388 },
    { set_element_id: 246, name: 'all_alchemy_damage_15', local_name: '增加鍊金術傷害', threshold_points: 10, condition_id: 906 }],
  item_set_element: [{ item_id: 1, element_name: 'CriticalDamageUp', set_element_id: 49, points_min: 3, points_max: 3 },
    { item_id: 1, element_name: 'MaxDamagePlus_50', set_element_id: 180, points_min: 4, points_max: 4 },
    { item_id: 2, element_name: 'MaxDamagePlus_25', set_element_id: 179, points_min: 10, points_max: 10 },
    { item_id: 3, element_name: 'all_alchemy_damage', set_element_id: 246, points_min: 2, points_max: 5 }],
  title: [{ title_id: 5, local_name: '愛恨的終結', effect: ': : SetParamOnEquip(AttMax, +33);' }],
  ogham_script: [{ ogham_script_id: 12, short_name: '戈爾特' }],
  ogham_ability: [{ ogham_ability_id: 10, ability_code: 'dualgun_attack_max', value: 10, description: '雙槍最大傷害增加[*1] ' },
    { ogham_ability_id: 23, ability_code: 'alchemy_fire', value: 3, description: '火屬性鍊金術傷害增加[*1] ' },
    { ogham_ability_id: 119, ability_code: 'SkillVar5:59165', value: 0.03, description: '間奏斬擊傷害值倍率增加[*100] %' }],
  optionset: [{ optionset_id: 73020, local_name: '穆利亞斯的遺物', description: '毀滅砲擊傷害增加{0}%(上限400%)', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.4, 59122, 3, 100);' }],
  ego_ability: [{ ego_ability_id: 10101, ego_weapon_type: 1, local_name: '精靈養成', description: '武器攻擊力[*3]增加', max_level: 5 },
    { ego_ability_id: 10102, ego_weapon_type: 1, local_name: '精靈打磨', description: '武器暴擊傷害值[*3%]增加', max_level: 5 },
    { ego_ability_id: 10103, ego_weapon_type: 1, local_name: '精靈控制', description: '增加等同主人生命值(基本)[2%]的武器攻擊力(最大 [*5])', max_level: 5 },
    { ego_ability_id: 10202, ego_weapon_type: 1, local_name: '席捲', description: '猛擊傷害值[*4%]增加', max_level: 5 }],
  talent: [{ talent_id: 1, local_name: '近戰' }],
  talent_title: [{ talent_title_id: 10115, talent_id1: 1, talent_level1: 15 }, { talent_title_id: 10116, talent_id1: 1, talent_level1: 16 }],
  talent_level_bonus: [{ talent_id: 1, talent_level: 15, race_mask: 7, bonus: ': : SetParamOnEquip(Str, +110);' }, { talent_id: 1, talent_level: 16, race_mask: 7, bonus: ': : SetParamOnEquip(Str, +130);' }],
});

test('reforge value = first level + step per level; skill lines and wound rate are not stats', () => {
  const list = metalwareList({ metalware: [{ id: 3, level: 17 }, { id: 1001, level: 20 }, { id: 5430302, level: 3 }, { id: 13, level: 1 }, { id: 0, level: 4 }] }, data);
  assert.deepEqual(list.map((r) => [r.name, r.level, r.value, r.effects]), [
    ['敏捷', 17, 42.5, [{ stat: 'dex', value: 42.5 }]], ['最大攻擊力', 20, 40, [{ stat: 'attackMax', value: 40 }]],
    ['十字槍擊傷害值倍率', 3, 15, []], ['最大負傷率', 1, 1.5, []], [null, 4, null, []]]);
});

test('holy water', () => {
  assert.deepEqual(blessEffects({ blessEffects: [{ code: 16, value: 25 }, { code: 247, value: 9 }] }),
    { effects: [{ stat: 'attackMax', value: 25 }], unmapped: [{ code: 247, value: 9 }] });
});

test('artisan upgrades, upgrades and holy fire: lines of one code add up', () => {
  assert.deepEqual(upgradeEffects({ upgradeEffects: [{ code: 94, value: 2 }, { code: 94, value: 3 }, { code: 94, value: 5 }, { code: 226, value: 25 }], fireEffects: [{ code: 16, value: 3 }] }),
    { effects: [{ stat: 'alchemyFire', value: 2 }, { stat: 'alchemyFire', value: 3 }, { stat: 'alchemyFire', value: 5 }, { stat: 'attackMax', value: 3 }], unmapped: [{ code: 226, value: 25 }], inactive: [], open: [] });
  assert.deepEqual(artisanEffects({ artisanEffects: [{ code: 22, value: 9 }, { code: 16, value: 12 }, { code: 14, value: 22 }] }).effects,
    [{ stat: 'balance', value: 9 }, { stat: 'attackMax', value: 12 }, { stat: 'luck', value: 22 }]);
  assert.deepEqual(artisanEffects({}).effects, []);
});

test('a condition on an upgrade line is judged like one of an enchant', () => {
  const item = { artisanEffects: [{ code: 16, value: 12, cond: { func: 6, a: 7, b: 100 } }] };
  assert.deepEqual(artisanEffects(item, { panel: { level: 200 } }).effects, [{ stat: 'attackMax', value: 12 }]);
  const low = artisanEffects(item, { panel: { level: 50 } });
  assert.deepEqual([low.effects, low.inactive.length], [[], 1]);
});

test('basic effect of the erg, by weapon set', () => {
  const erg = (set, value) => ({ weapon_set_id: set, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: value });
  const d = buildGearData({ erg_weapon_ability: [erg(1, 20), erg(4, 150), erg(8, 20), erg(10, 50), erg(19, 20), { ...erg(1, 30), is_dark: 1 }] });
  const of = (set, more = '') => ergEffects({ metadata: `IMEET:1:1;IMEEL:2:50;IMEWSI:2:${set};${more}` }, d);
  assert.deepEqual(of(1, 'IMDEET:1:1;IMDEEL:2:50;'), { level: 50, effects: [{ stat: 'attackMin', value: 20 }, { stat: 'attackMax', value: 20 }], unmapped: [] });
  assert.deepEqual(of(8).effects, [{ stat: 'magicAttack', value: 20 }]);
  assert.deepEqual(of(10).effects.map((e) => e.value), [50, 50, 50, 50]);
  assert.deepEqual([of(4).effects, of(4).unmapped.length, of(19).effects, of(19).unmapped.length], [[], 1, [], 1]);
  assert.equal(ergEffects({ metadata: '' }, d), null);
});

test('set points: fixed or rolled value plus added points, active at the threshold', () => {
  const list = setList([{ id: 1, metadata: 'IMSIUV49:4:7;IMSIUV180:4:5;' }], data);
  assert.deepEqual(list.map((s) => [s.name, s.points, s.active, s.effects]), [
    ['暴擊傷害增加', 10, true, [{ stat: 'critDamage', value: 7 }]], ['最大傷害值', 9, false, [{ stat: 'attackMax', value: 50 }]]]);
  const alchemy = setList([{ id: 3, metadata: 'SI_AAD:4:5;' }, { id: 3, metadata: 'SI_AAD:4:5;' }], data)[0];
  assert.deepEqual([alchemy.points, alchemy.active, alchemy.effects.length], [10, true, 4]);
  assert.equal(setList([{ id: 3, metadata: '' }], data)[0].points, null);
});

test('sets sharing a condition: only the largest counts', () => {
  const list = setList([{ id: 1, metadata: 'IMSIUV180:4:6;' }, { id: 2, metadata: '' }], data);
  assert.deepEqual(list.filter((s) => s.active).map((s) => s.effects[0].value), [50]);
});

test('echo stone innate value is 1 + every upgrade, by stone colour', () => {
  const echo = (pocket, id, ui) => ({ pocket, item: { id, metadata: `MIESBG:4:30;MIESUI:s:${ui};` } });
  const list = echoList({ items: [echo(62, 3610005, '129,'), echo(63, 53935, '1,2,3,'), echo(64, 53938, '9,')] });
  assert.deepEqual(list.map((e) => [e.pocket, e.level, e.innate, e.effects]), [
    [62, 30, 130, [{ stat: 'str', value: 130 }]], [63, 30, 7, [{ stat: 'int', value: 7 }]], [64, 30, 10, ['life', 'mana', 'stamina'].map((stat) => ({ stat, value: 10 }))]]);
});

test('titles, ogham and relics', () => {
  assert.deepEqual(titleEffects(5, data, 7), { name: '愛恨的終結', effects: [{ stat: 'attackMax', value: 33 }], unmapped: [] });
  assert.equal(titleEffects(undefined, data, 7), null);
  const [rune] = oghamList({ ogham: [{ kind: 12, level: 3, slot: 2, options: [10, 23, 119] }] }, data);
  assert.deepEqual([rune.slot, rune.name, rune.lines], [2, '戈爾特', ['雙槍最大傷害增加10', '火屬性鍊金術傷害增加3', '間奏斬擊傷害值倍率增加3 %']]);
  assert.deepEqual(rune.effects, [{ stat: 'alchemyFire', value: 3 }]);
  assert.deepEqual(relicList({ items: [{ pocket: 32, item: { id: 3600007, metadata: 'IMROM:4:73020;', relicEffects: [{ code: 2558, value: 400 }] } }] }, data),
    [{ pocket: 32, itemId: 3600007, name: '穆利亞斯的遺物', enabled: true, text: '毀滅砲擊傷害增加400%(上限400%)', skillId: 59122, variable: 3, value: 400, optionId: 73020, level: 10 }]);
});

test('ego weapon: level times the starred step; the share of a base stat stops at its maximum', () => {
  const gear = (life) => ({ panel: { parts: { base: { life } } }, egoWeapons: [{ pocket: 10, type: 1, options: '101:5,102:5,103:5,202:1' }, { pocket: 11, type: 1, options: '' }] });
  const [ego, empty] = egoList(gear(3000), data);
  assert.deepEqual(ego.effects, [{ stat: 'attackMax', value: 15 }, { stat: 'attackMin', value: 15 }, { stat: 'critDamage', value: 15 }, { stat: 'attackMax', value: 25 }, { stat: 'attackMin', value: 25 }]);
  assert.deepEqual(ego.rows.map((r) => [r.name, r.level, r.max]), [['精靈養成', 5, 5], ['精靈打磨', 5, 5], ['精靈控制', 5, 5], ['席捲', 1, 5]]);
  assert.equal(egoList(gear(500), data)[0].effects.at(-1).value, 10);
  assert.deepEqual(empty.effects, []);
});

test('each talent counts once, at its highest owned title', () => {
  const gear = { panel: { charType: 10002 }, profile: { talent: { ownedTitleIds: [10115, 10116, 99] } } };
  assert.deepEqual(talentList(gear, data), [{ talent: 1, name: '近戰', level: 16, effects: [{ stat: 'str', value: 130 }], unmapped: [] }]);
  assert.deepEqual(talentList({}, data), []);
});
