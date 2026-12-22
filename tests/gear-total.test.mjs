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
  assert.deepEqual(rows.filter((r) => r.state).map((r) => [r.label, r.state]), [['當前秘法等級', 'short'], ['秘法同步等級', 'ok'], ['秘法綜合等級', 'short'], ['一代宗師戰鬥才能', 'short'], ['角色等級', 'short'], ['累積等級', 'short']]);
  const old = { ...gear, panel: { ...gear.panel, cumulatedLevel: 64811 } };
  assert.deepEqual(basicInfo(old, data).at(-1), { label: '累積等級', value: '64,934/40,000', state: 'ok' });
  assert.ok(basicInfo({ v: 1 }, data).every((r) => r.value === '—'));
});

test('fifteen groups in order; empty slots are listed with no value', () => {
  const t = table();
  assert.deepEqual(t.groups.map((g) => g.name), ['武器', '防具・飾品', '稱號', '遺物', '回音石', '歐甘符文', '威光・星塵', '農場物品', '圖騰', '技能加成', '才能等級加成', '秘法等級加成', '武器傷害加成', '艾維卡', '素質換算']);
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
  assert.equal(t.totals.attackMax.value, 60 + 15 + 33 + 11 + (1300 - 10) / 2.5);
  assert.equal(t.totals.defense.value, null);
});

test('the attribute bonus is a source of its own and not part of the server sum', () => {
  const g = { v: 1, panel: { magicAttackMod: 88, limits: { str: 950, int: 950 }, parts: { base: { defense: 95 }, defense: [95, 69, 7], str: [2555, 0, 0, 0, 0, 0], int: [2693, 0, 0, 0, 0, 0] } }, items: [{ pocket: 5, item: { id: 3, defense: 60 } }] };
  const t = table(g);
  assert.deepEqual(group(t, '素質換算').sum, { attackMax: 976, attackMin: 813.33, magicAttack: 488, defense: 244, magicProtection: 122 });
  assert.equal(t.totals.defense.value, 95 + 60 + 244);
  assert.deepEqual([t.unclassified.defense, t.unclassified.magicAttack], [16, 88]);
});

test('relic enchants and holy water count when the relic has an arcana option', () => {
  const relic = (metadata) => ({ ...gear, items: [...gear.items, { pocket: 33, item: { id: 9, prefixEffects: [{ code: 16, value: 16 }], blessEffects: [{ code: 54, value: 2 }], metadata } }] });
  assert.deepEqual(group(table(relic('IMROM:4:73021;')), '遺物').sum, { attackMax: 16, magicProtection: 2 });
  assert.deepEqual(group(table(relic('')), '遺物').sum, {});
});

test('the alchemist awakening gives alchemy damage', () => {
  const d = buildGearData({ arcana_class_level: [{ level: 1, exp: 0 }], arcana_awakening_level: [{ awakening_level: 1, exp: 0 }], arcana_awakening_bonus: [{ class_id: 8, awakening_level: 1, alchemy_damage: 16 }] });
  const g = { v: 1, profile: { multiClass: { currentClassId: 8, classes: [{ classId: 8, exp: 1, awakeningExp: 1 }] } } };
  assert.deepEqual(group(sourceTable(g, d), '秘法等級加成').sum, { alchemyFire: 16, alchemyWater: 16, alchemyWind: 16, alchemyEarth: 16 });
});

// iruneko character-parameter.md: the window adds the grandmaster damage to the server sum.
test('the current grandmaster counts; its damage is not in the server sum, its magic attack is', () => {
  const d = buildGearData({ talent: [{ talent_id: 8, local_name: '人偶' }], talent_grandmaster_bonus: [
    { talent_id: 8, bonus: ': : SetParamOnEquip(marionette_life, 65);: : SetParamOnEquip(grandmasterbonus_attack_max, +30);: : SetParamOnEquip(grandmasterbonus_attack_min, +30);' },
    { talent_id: 2, bonus: ': : SetParamOnEquip(MagicAttack, +20);' }] });
  const g = (id) => ({ v: 1, panel: { magicAttackMod: 20, parts: { attackMax: [0, 10, 0, 0], attackMin: [0, 10, 0, 0] } }, profile: { talent: { grandmasterTalentId: id, ownedTitleIds: [] } } });
  const t = sourceTable(g(8), d);
  assert.deepEqual(group(t, '才能等級加成').rows.map((r) => [r.label, r.name, r.stats, r.unmapped]), [['一代宗師', '人偶', { attackMax: 30, attackMin: 30 }, 1]]);
  assert.deepEqual([t.totals.attackMax.value, t.unclassified.attackMax, t.unclassified.attackMin], [30, 10, 10]);
  const magic = sourceTable(g(2), d);
  assert.deepEqual([magic.totals.magicAttack.value, magic.unclassified.magicAttack], [20, 0]);
  assert.deepEqual(group(sourceTable(g(255), d), '才能等級加成').rows, []);
});

test('without the level or title tables the counts are unknown, not zero', () => {
  const by = Object.fromEntries(basicInfo(gear, buildGearData({})).map((r) => [r.label, r.value]));
  assert.deepEqual([by['秘法綜合等級'], by['當前秘法等級'], by['一代宗師戰鬥才能']], ['—', '—', '—']);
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
  assert.equal(t.groups.length, 15);
  assert.deepEqual(group(t, '素質換算').sum, {});
  assert.deepEqual(group(t, '艾維卡').sum, {});
  assert.equal(t.totals.str.value, null);
});

test('dual guns: attributes, the damage of the weapon kind and the arcana sync are rows of their own', () => {
  const d = buildGearData({ arcana_level: [{ class_id: 7, arcana_level: 10, var1: 100 }], arcana_class_level: [{ level: 1, exp: 0 }] });
  const g = { v: 1, panel: { charType: 10001, limits: {}, parts: { attackMax: [0, 20, 60, 26], attackMin: [0, 0, 0, 13], str: [410, 0, 0, 0, 0, 0], int: [210, 0, 0, 0, 0, 0], dex: [10, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0], luck: [10, 0, 0, 0, 0, 0], weaponAttack: { melee: [13, 26], dualGun: [30, 178] } } },
    profile: { multiClass: { currentClassId: 7, classes: [{ classId: 7, exp: 1, arcanaLevel: 10 }] } }, items: [{ pocket: 10, item: { id: 1270029, attackMax: 60 } }] };
  const t = sourceTable(g, d);
  assert.deepEqual([group(t, '武器傷害加成').sum, group(t, '秘法等級加成').sum], [{ attackMin: 30, attackMax: 178 }, { attackMax: 100 }]);
  assert.deepEqual([t.totals.attackMax.value, t.totals.attackMin.value], [60 + 178 + 100 + 150, 30 + 120]);
  assert.deepEqual([t.unclassified.attackMax, t.unclassified.attackMin], [20, 0]);
});

test('armour pierce adds the server part, and says when the code has none', () => {
  const g = (more) => ({ v: 1, panel: { parts: { dex: [310, 0, 0, 0, 0, 0], ...more } } });
  const pierce = (t) => group(t, '素質換算').rows.at(-1).label;
  const old = table(g({})), now = table(g({ armorPierce: [4] }));
  assert.deepEqual([old.totals.armorPierce.value, now.totals.armorPierce.value], [20, 24]);
  assert.deepEqual([pierce(old), pierce(now)], ['代碼沒有這一項，當作 0', '由代碼帶入']);
});
