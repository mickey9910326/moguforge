import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { basicInfo } from '../public/_shared/gear/basic.js';
import { sourceTable } from '../public/_shared/gear/total.js';

const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '雙槍' }, { item_id: 2, local_name: '大鐮' }, { item_id: 3, local_name: '衣服' }],
  title: [{ title_id: 5, local_name: '愛恨的終結', effect: ': : SetParamOnEquip(AttMax, +33);' }],
  arcana: [{ class_id: 7, local_name: '幻變槍手' }],
  talent: [{ talent_id: 1, local_name: '近距離戰鬥' }, { talent_id: 17, local_name: '雙槍手' }],
  talent_title: [{ talent_title_id: 10116, talent_id1: 1, talent_level1: 16 }],
  talent_level_bonus: [{ talent_id: 1, talent_level: 16, race_mask: 7, bonus: ': : SetParamOnEquip(Str, +130);' }],
  arcana_class_level: [{ level: 1, exp: 600 }, { level: 2, exp: 1206 }, { level: 3, exp: 0 }],
  arcana_awakening_level: [{ awakening_level: 1, exp: 700 }, { awakening_level: 2, exp: 0 }],
  arcana_class_level_bonus: [{ class_id: 7, level: 3, stat_bonus: '25|25|50|100|0|0|0|0' }],
  arcana_awakening_bonus: [{ class_id: 7, awakening_level: 2, attack_min: 11, attack_max: 11 }],
  skill: [{ skill_id: 54303, local_name: '十字槍擊' }],
  skill_rank: [{ skill_id: 54303, race: 'base', skill_level: 1, bonus_str: 1 }, { skill_id: 54303, race: 'base', skill_level: 2, bonus_str: 2, bonus_life: 3 }, { skill_id: 54303, race: 'base', skill_level: 3, bonus_str: 9 }],
  metalware_ability: [{ ability_id: 5430302, name: '十字槍擊傷害值倍率', ability_code: 'SkillVar2:54303', initial_value: 5, value_per_level: 5, standard: 1 }],
  ego_ability: [{ ego_ability_id: 10101, ego_weapon_type: 1, local_name: '精靈養成', description: '武器攻擊力[*3]增加', max_level: 5 }],
});
const gear = {
  v: 1, name: '測試',
  panel: { charType: 10002, level: 123, cumulatedLevel: 1000, limits: {}, parts: { str: [1000, 200, 0, 0, 40, 130], attackMax: [0, 100, 50, 0], base: {} } },
  profile: { titles: { titleId: 5, optionTitleId: 0 }, talent: { grandmasterTalentId: 17, ownedTitleIds: [10116] },
    multiClass: { currentClassId: 7, classes: [{ classId: 7, exp: 1206, arcanaLevel: 10, awakeningExp: 800 }] } },
  items: [{ pocket: 10, item: { id: 1, attackMax: 60, metalware: [{ id: 5430302, level: 2 }] } }, { pocket: 11, item: { id: 2, attackMax: 90 } },
    { pocket: 5, item: { id: 3, defense: 27 } }, { pocket: 43, item: { id: 3, defense: 2 } }, { pocket: 62, item: { id: 53934, metadata: 'MIESBG:4:30;MIESUI:s:129,;' } }],
  egoWeapons: [{ pocket: 10, type: 1, options: '101:5' }], skillRanks: { 54303: 2 },
};
const table = (g = gear, opt = {}) => sourceTable(g, data, { weaponSet: 'I', manualFarm: [], ...opt });
const group = (t, name) => t.groups.find((g) => g.name === name);

test('basic info rows, in the order of the design', () => {
  const rows = basicInfo(gear, data);
  assert.deepEqual(rows.map((r) => r.label), ['角色名稱', '種族', '稱號', '第二稱號', '當前秘法', '當前秘法等級', '秘法同步等級', '秘法覺醒等級', '秘法綜合等級', '當前一代宗師', '一代宗師戰鬥才能', '角色等級', '累積等級']);
  assert.deepEqual(rows.map((r) => r.value), ['測試', '人類', '愛恨的終結', '無', '幻變槍手', '3/50', '10/10', '2', '3/500', '雙槍手', '1/12', '123/200', '1,123/40,000']);
  assert.ok(basicInfo({ v: 1 }, data).every((r) => r.value === '—'));
});

test('thirteen groups in order; empty slots are listed with no value', () => {
  const t = table();
  assert.deepEqual(t.groups.map((g) => g.name), ['武器', '防具・飾品', '稱號', '遺物', '回音石', '歐甘符文', '威光・星塵', '農場物品', '圖騰', '技能加成', '才能等級加成', '秘法等級加成', '艾維卡']);
  assert.deepEqual([group(t, '遺物').rows.length, group(t, '回音石').rows.length, group(t, '歐甘符文').rows.length, group(t, '威光・星塵').rows.length], [4, 3, 5, 2]);
  assert.deepEqual(group(t, '遺物').rows[3].stats, {});
});

test('the ego weapon is its own row, the main hand carries its skill rates', () => {
  const rows = group(table(), '武器').rows;
  assert.deepEqual(rows.map((r) => [r.label, r.name, r.stats.attackMax]), [['主手', '雙槍', 60], ['副手', null, undefined], ['精靈武器', null, 15]]);
  assert.deepEqual(rows[0].rates, [{ name: '十字槍擊', value: 10 }]);
});

test('skill ranks add up to the current one; arcana takes the row of its level; both are already in the base', () => {
  const t = table();
  assert.deepEqual([group(t, '技能加成').inBase, group(t, '技能加成').sum], [true, { str: 3, life: 3 }]);
  assert.deepEqual([group(t, '秘法等級加成').inBase, group(t, '秘法等級加成').rows[0].stats], [true, { life: 25, mana: 25, stamina: 50, str: 100 }]);
  assert.deepEqual([group(t, '才能等級加成').inBase, group(t, '才能等級加成').sum], [false, { str: 130 }]);
});

test('totals: base + sources that are not in the base, echo stone after the caps', () => {
  const t = table();
  assert.equal(t.totals.str.value, 1000 + 130 + 40 + 130);
  assert.equal(t.unclassified.str, 200 - 130);
  assert.deepEqual([group(t, '艾維卡').sum, group(t, '艾維卡').inBase, group(t, '艾維卡').note], [{ str: 40 }, false, '由代碼帶入']);
  assert.equal(t.totals.attackMax.value, 60 + 15 + 33 + 11);
  assert.equal(t.totals.defense.value, null);
});

test('the other weapon set changes only 武器', () => {
  const a = table().groups, b = table(gear, { weaponSet: 'II' }).groups;
  assert.equal(b[0].sum.attackMax, 90);
  assert.deepEqual(a.slice(1), b.slice(1));
});

test('set I lists both off hand pockets when both are filled', () => {
  const g = { ...gear, items: [...gear.items, { pocket: 12, item: { id: 3 } }, { pocket: 14, item: { id: 2 } }] };
  assert.deepEqual(group(table(g), '武器').rows.map((r) => r.label), ['主手', '副手（12）', '副手（14）', '精靈武器']);
});

test('a code with almost nothing still gives a table', () => {
  const t = table({ v: 1, items: [] });
  assert.equal(t.groups.length, 13);
  assert.deepEqual(group(t, '艾維卡').sum, {});
  assert.equal(t.totals.str.value, null);
});
