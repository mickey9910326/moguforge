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
  assert.deepEqual(rows.map((r) => r.value), ['測試', '人類', '愛恨的終結', '無', '幻變槍手', '3/50', '10/10', '2/2', '3/500', '雙槍手', '1/12', '123/200', '1,123/40,000']);
  assert.deepEqual(rows.filter((r) => r.state).map((r) => [r.label, r.state]), [['當前秘法等級', 'short'], ['秘法同步等級', 'ok'], ['秘法覺醒等級', 'ok'], ['秘法綜合等級', 'short'], ['一代宗師戰鬥才能', 'short'], ['角色等級', 'short'], ['累積等級', 'short']]);
  const old = { ...gear, panel: { ...gear.panel, cumulatedLevel: 64811 } };
  assert.deepEqual(basicInfo(old, data).at(-1), { label: '累積等級', value: '64,934/40,000', state: 'ok' });
  assert.ok(basicInfo({ v: 1 }, data).every((r) => r.value === '—'));
});

test('sixteen groups in order; empty slots are listed with no value', () => {
  const t = table();
  assert.deepEqual(t.groups.map((g) => g.name), ['基礎值', '武器', '防具・飾品', '稱號', '遺物', '回音石', '歐甘符文', '威光・星塵', '農場物品', '圖騰', '技能被動', '才能等級加成', '秘法同步・覺醒', '武器傷害加成', '艾維卡', '素質換算']);
  assert.deepEqual([group(t, '遺物').rows.length, group(t, '回音石').rows.length, group(t, '歐甘符文').rows.length, group(t, '威光・星塵').rows.length], [4, 3, 5, 2]);
  assert.deepEqual(group(t, '遺物').rows[3].stats, {});
});

test('the ego weapon is its own row, the main hand carries its skill rates', () => {
  const rows = group(table(), '武器').rows;
  assert.deepEqual(rows.map((r) => [r.label, r.name, r.stats.attackMax]), [['主手', '雙槍', 60], ['副手', null, undefined], ['精靈武器', null, 15]]);
  assert.deepEqual(rows[0].rates, [{ name: '十字槍擊', value: 10 }]);
});

test('skill ranks add up to the current one; arcana takes the row of its level; both are in the base', () => {
  const t = table();
  const [skill, arcana] = t.lists;
  assert.deepEqual([skill.sum, arcana.rows[0].stats], [{ str: 3, life: 3 }, { life: 25, mana: 25, stamina: 50, str: 100 }]);
  // The code has a base of the server for strength only.
  assert.deepEqual(['技能加成', '秘法等級加成'].map((n) => group(t, '基礎值').rows.find((r) => r.name === n).stats), [{ str: 3 }, { str: 100 }]);
  assert.deepEqual([group(t, '基礎值').sum, group(t, '才能等級加成').sum], [{ str: 1000 }, { str: 130 }]);
});

test('totals: the base and the other sources, echo stone after the caps', () => {
  const t = table();
  assert.equal(t.totals.str.value, 1000 + 130 + 40 + 130);
  assert.equal(t.unclassified.str, 200 - 130);
  assert.deepEqual(group(t, '艾維卡').sum, { str: 40, life: 31, mana: 31, stamina: 25 });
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
  assert.deepEqual(group(sourceTable(g, d), '秘法同步・覺醒').sum, { alchemyFire: 16, alchemyWater: 16, alchemyWind: 16, alchemyEarth: 16 });
});

test('every column of the awakening table has its stat; the one without a column is said to be left out', () => {
  const row = { attack_min: 12, attack_max: 13, magic_damage: 14, alchemy_damage: 15, arcana_skill_bonus_damage: 23, healing: 92 };
  const d = buildGearData({ arcana_class_level: [{ level: 1, exp: 0 }], arcana_awakening_level: [{ awakening_level: 1, exp: 0 }], arcana_awakening_bonus: [{ class_id: 9, awakening_level: 1, ...row }] });
  const g = { v: 1, profile: { multiClass: { currentClassId: 9, classes: [{ classId: 9, exp: 1, awakeningExp: 1 }] } } };
  const t = sourceTable(g, d);
  assert.deepEqual(group(t, '秘法同步・覺醒').sum, { attackMin: 12, attackMax: 13, magicAttack: 14, alchemyFire: 15, alchemyWater: 15, alchemyWind: 15, alchemyEarth: 15, arcanaDamage: 2.3 });
  assert.equal(group(t, '秘法同步・覺醒').rows[0].unmapped, 1);
  assert.equal(t.totals.arcanaDamage.value, 2.3);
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
  assert.equal(b[1].sum.attackMax, 90);
  assert.deepEqual(a.toSpliced(1, 1), b.toSpliced(1, 1));
});

test('set I lists both off hand pockets when both are filled', () => {
  const g = { ...gear, items: [...gear.items, { pocket: 12, item: { id: 3 } }, { pocket: 14, item: { id: 2 } }] };
  assert.deepEqual(group(table(g), '武器').rows.map((r) => r.label), ['主手', '副手（12）', '副手（14）', '精靈武器']);
});

test('a code with almost nothing still gives a table', () => {
  const t = table({ v: 1, items: [] });
  assert.equal(t.groups.length, 16);
  assert.deepEqual(group(t, '素質換算').sum, {});
  assert.deepEqual(group(t, '艾維卡').sum, {});
  assert.equal(t.totals.str.value, null);
});

test('dual guns: attributes, the damage of the weapon kind and the arcana sync are rows of their own', () => {
  const d = buildGearData({ arcana_level: [{ class_id: 7, arcana_level: 10, var1: 100 }], arcana_class_level: [{ level: 1, exp: 0 }] });
  const g = { v: 1, panel: { charType: 10001, limits: {}, parts: { attackMax: [0, 20, 60, 26], attackMin: [0, 0, 0, 13], str: [410, 0, 0, 0, 0, 0], int: [210, 0, 0, 0, 0, 0], dex: [10, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0], luck: [10, 0, 0, 0, 0, 0], weaponAttack: { melee: [13, 26], dualGun: [30, 178] } } },
    profile: { multiClass: { currentClassId: 7, classes: [{ classId: 7, exp: 1, arcanaLevel: 10 }] } }, items: [{ pocket: 10, item: { id: 1270029, attackMax: 60 } }] };
  const t = sourceTable(g, d);
  assert.deepEqual([group(t, '武器傷害加成').sum, group(t, '秘法同步・覺醒').sum], [{ attackMin: 30, attackMax: 178 }, { attackMax: 100 }]);
  assert.deepEqual([t.totals.attackMax.value, t.totals.attackMin.value], [60 + 178 + 100 + 150, 30 + 120]);
  assert.deepEqual([t.unclassified.attackMax, t.unclassified.attackMin], [20, 0]);
});

test('a total says when the tables lack the erg or the arcana sync', () => {
  const erg = { weapon_set_id: 1, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 20 };
  const sync = { class_id: 7, arcana_level: 10, var1: 100 };
  const g = { v: 1, panel: { charType: 10001, limits: {}, parts: { attackMax: [0, 0, 0, 0], attackMin: [0, 0, 0, 0], str: [410, 0, 0, 0, 0, 0], int: [210, 0, 0, 0, 0, 0], dex: [10, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0], luck: [10, 0, 0, 0, 0, 0] } },
    profile: { multiClass: { currentClassId: 7, classes: [{ classId: 7, exp: 1, arcanaLevel: 10 }] } }, items: [{ pocket: 10, item: { id: 1270029, metadata: 'IMEET:1:1;IMEEL:2:50;IMEWSI:2:1;' } }] };
  const of = (ergs, syncs, gear = g) => { const { totals } = sourceTable(gear, buildGearData({ erg_weapon_ability: ergs, arcana_level: syncs })); return [totals.attackMax.partial, totals.attackMin.partial, totals.magicAttack.partial]; };
  const { base_var1, ...noValue } = erg;
  const { var1, ...noSync } = sync;
  assert.deepEqual(of([erg], [sync]), [undefined, undefined, undefined]);
  assert.deepEqual(of([noValue], [sync]), ['缺遊戲資料', '缺遊戲資料', undefined]);
  assert.deepEqual(of([], [sync]), ['缺遊戲資料', '缺遊戲資料', undefined]);
  assert.deepEqual([of([erg], [noSync]), of([erg], [])], Array(2).fill(['缺遊戲資料', undefined, undefined]));
  // Without an erg or an arcana level there is nothing to lack.
  assert.deepEqual(of([], [], { ...g, items: [{ pocket: 10, item: { id: 1270029 } }], profile: { multiClass: { currentClassId: 7, classes: [] } } }), [undefined, undefined, undefined]);
});

test('armour pierce adds the server part, and says when the code has none', () => {
  const g = (more) => ({ v: 1, panel: { parts: { dex: [310, 0, 0, 0, 0, 0], ...more } } });
  const pierce = (t) => group(t, '素質換算').rows.at(-1).label;
  const old = table(g({})), now = table(g({ armorPierce: [4] }));
  assert.deepEqual([old.totals.armorPierce.value, now.totals.armorPierce.value], [20, 24]);
  assert.deepEqual([pierce(old), pierce(now)], ['代碼沒有這一項，當作 0', '']);
});

test('skills that raise a stat by themselves are read from the text of the current rank', () => {
  const rank = (skill_id, skill_level, effect_description) => ({ skill_id, skill_level, race: 'base', effect_description });
  const d = buildGearData({ skill: [{ skill_id: 20001, local_name: '防禦' }], skill_rank: [
    rank(20001, 16, '基本防禦 +34\\n防禦成功時防禦增加 90, 保護增加 45'), rank(20001, 17, '基本防禦 +38\\n防禦成功時防禦增加 100, 保護增加 45'),
    rank(59023, 15, '基本防禦+15\\n維持防禦最多3秒'), rank(23002, 18, '近距離攻擊最大傷害額外增加26點\\n生命值+180'),
    rank(27209, 15, '最大魔法值+25'), rank(27211, 15, '最大魔法值+150'), rank(58002, 10, '防禦315增加')] });
  const t = sourceTable({ v: 1, skillRanks: { 20001: 16, 59023: 15, 23002: 18, 27209: 15, 27211: 15, 58002: 10 } }, d);
  assert.deepEqual(group(t, '技能被動').sum, { defense: 49, life: 180, mana: 175 });
  assert.equal(group(t, '技能被動').rows[0].name, '防禦');
  assert.deepEqual(group(sourceTable({ v: 1 }, d), '技能被動').sum, {});
  assert.ok(group(sourceTable({ ...gear, skillRanks: { 20001: 16 } }, d, { weaponSet: 'I' }), '技能被動').rows.every((r) => r.label === '技能'));
});

test('armour mastery counts for the armour worn, damage absorption always', () => {
  const rank = (skill_id, skill_level, effect_description) => ({ skill_id, skill_level, race: 'base', effect_description });
  const d = buildGearData({ skill_rank: [rank(58003, 10, '保護15增加\\n魔法保護58增加'),
    rank(23019, 15, '輕盔甲裝備時\\n防禦 20 增加\\n保護 5 增加\\n魔法防禦 16 增加\\n魔法保護 3 增加\\n可套用2個飾品'),
    rank(23018, 15, '重盔甲裝備時\\n防禦 40 增加\\n保護 10 增加\\n魔法防禦 20 增加\\n魔法保護 5 增加\\n[敏捷 10% 減少]')] });
  const worn = (id) => group(sourceTable({ v: 1, skillRanks: { 58003: 10, 23018: 15, 23019: 15 }, items: [{ pocket: 5, item: { id } }] }, d), '技能被動').sum;
  assert.deepEqual(worn(2201156), { defense: 20, protection: 20, magicDefense: 16, magicProtection: 61 });
  assert.deepEqual(worn(2220003), { defense: 40, protection: 25, magicDefense: 20, magicProtection: 63 });
  assert.deepEqual(worn(2200076), { protection: 15, magicProtection: 58 });
});

// One giant fits exactly: (1614.75 + 302 + 447) / 10 leaves a whole number.
test('heavy armour takes a tenth of the base, talent and eweca dexterity', () => {
  const d = buildGearData({ skill_rank: [{ skill_id: 23018, skill_level: 15, race: 'base', effect_description: '重盔甲裝備時\\n防禦 40 增加\\n[敏捷 10% 減少]' }] });
  const g = { v: 1, skillRanks: { 23018: 15 }, panel: { parts: { dex: [1615, 0, 0, 0, 447, 0] } }, items: [{ pocket: 5, item: { id: 2220003 } }] };
  assert.deepEqual(group(sourceTable(g, d), '技能被動').sum, { defense: 40, dex: -206.2 });
  assert.equal(group(sourceTable({ ...g, items: [] }, d), '技能被動').sum.dex, undefined);
});

test('pet house slots say in the table whether a pet rests there', () => {
  const d = buildGearData({ farm_facility: [{ facility_id: 600, kit_item_id: 54585, local_name: '雲朵坐墊(2階段)', description: '* 休息中效果\\n- 力量 +2, 生命值 +10' }] });
  const g = { v: 1, items: [], farm: [{ facility: 600, text: 'PHSLOT2:s:1,2;' }] };
  assert.deepEqual(group(sourceTable(g, d), '農場物品').rows.map((r) => r.label), ['寵物小屋（沒有寵物）', '寵物小屋']);
  assert.deepEqual(group(sourceTable(g, d), '農場物品').sum, { life: 10 });
});

test('the stage of the blessing is typed in: each stage gives one of every attribute', () => {
  const g = { v: 1, items: [], panel: { parts: { str: [10, 0, 0, 0, 0, 0] } } };
  const d = buildGearData({});
  const five = { str: 3, int: 3, dex: 3, will: 3, luck: 3 };
  assert.deepEqual(group(sourceTable(g, d, { blessing: 3 }), '布蘿妮的祝福').sum, five);
  assert.equal(sourceTable(g, d, { blessing: 3 }).totals.str.value - sourceTable(g, d).totals.str.value, 3);
  for (const blessing of [undefined, null, 0, 5, -1, 1.5, '3']) assert.equal(group(sourceTable(g, d, { blessing }), '布蘿妮的祝福'), undefined);
});

const MEDAL = { id: 1175, params: '6:f:36;15:f:42;20:f:4;11:f:1' };

test('the event medal gives what its numbers say; conditions of sets and titles are counted there', () => {
  const d = buildGearData({ character_condition: [{ condition_id: 1175, local_name: '遠征勳章' }, { condition_id: 747, local_name: '優質戰鬥服務' }] });
  const conditions = [MEDAL, { id: 747, params: '' }, { id: 324, params: '' }, { id: 388, params: 'MAXDMGINC:4:50;' }, { id: 629, params: 'value:f:1;' }];
  const g = group(sourceTable({ v: 1, conditions }, d), '活動增益');
  assert.deepEqual(g.rows.map((r) => [r.name, r.stats]), [
    ['遠征勳章', { str: 36, int: 36, dex: 36, will: 36, luck: 36, attackMax: 42, protection: 4, extraDamage: 1 }], ['優質戰鬥服務', {}]]);
});

test('the battle service multiplies the finished damage on its own and is not extra damage', () => {
  const t = (conditions, d = buildGearData({})) => sourceTable({ v: 1, conditions }, d);
  const on = t([MEDAL, { id: 747, params: '' }]);
  assert.equal(on.totals.extraDamage.value, 1);
  assert.deepEqual(on.finalDamage, [{ name: '優質戰鬥服務', percent: 1 }]);
  assert.equal(group(on, '活動增益').rows[1].finalDamage, 1);
  assert.deepEqual(t([MEDAL]).finalDamage, []);
});

test('every number of the event medal that is a stat of ours counts, the others are noted, copies count once', () => {
  const all = Array.from({ length: 32 }, (_, i) => `${i + 1}:f:1;`).join('');
  const [row, ...more] = group(sourceTable({ v: 1, conditions: [{ id: 1175, params: all }, { id: 1175, params: all }] }, buildGearData({})), '活動增益').rows;
  assert.equal(more.length, 0);
  assert.deepEqual(row.stats, { str: 2, int: 2, dex: 2, will: 2, luck: 2, life: 2, mana: 2, stamina: 2, extraDamage: 1, critRate: 1, attackMax: 1, magicAttack: 1,
    alchemyFire: 1, alchemyWater: 1, alchemyWind: 1, alchemyEarth: 1, defense: 1, protection: 1, magicDefense: 1, magicProtection: 1 });
  assert.equal(row.unmapped, 3); // music twice, speed; drops and exp are no stats
  assert.equal(group(sourceTable({ v: 1, conditions: [{ id: 1175, params: '6:f:x;15:f:;' }, { id: 5, params: '' }] }, buildGearData({})), '活動增益'), undefined);
});

test('the blessing in the code wins over the typed one', () => {
  const d = buildGearData({});
  assert.deepEqual(group(sourceTable({ v: 1, blessing: 3 }, d, { blessing: 4 }), '布蘿妮的祝福').rows[0], { label: '', name: '第 3 階', stats: { str: 3, int: 3, dex: 3, will: 3, luck: 3 } });
  assert.equal(group(sourceTable({ v: 1, blessing: 0 }, d, { blessing: 4 }), '布蘿妮的祝福'), undefined);
});

test('farm rows say when a higher model covers them', () => {
  const t = table();
  assert.ok(group(t, '農場物品').rows.every((r) => typeof r.covered === 'boolean'));
});

test('the rarity of worn gear raises the base life by a percentage; costumes do not count', () => {
  const armour = (pocket, metadata) => ({ pocket, item: { id: 3, metadata } });
  const t = table({ v: 1, panel: { parts: { base: { life: 3000, mana: 1000 } } }, items: [armour(5, 'IMRBT:1:4;IMRBV:f:11.2;'), armour(8, 'IMRBT:1:4;IMRBV:f:16.799999;'), armour(6, 'IMRBT:1:8;IMRBV:f:10;'), armour(43, 'IMRBT:1:4;IMRBV:f:50;'), armour(10, 'IMRBT:1:6;IMRBV:f:112;')] });
  const row = group(t, '防具・飾品').rows.find((r) => r.label === '裝備等級');
  assert.deepEqual(row.stats, { life: 840, mana: 100 });
  assert.deepEqual([t.totals.life.value, t.totals.mana.value], [3840, 1100]);
});

test('what missing attributes cost the parts made from them is shown as unclassified', () => {
  const limits = { str: 950, dex: 950, life: 2000, mana: 2000, stamina: 2000 };
  const t = table({ v: 1, panel: { level: 1, lifeMax: 1300, manaMax: 1000, staminaMax: 1000, limits, parts: { attackMax: [0, 0, 0, 0], attackMin: [0, 0, 0, 0], str: [500, 25, 0, 0, 0, 0], dex: [400, 15, 0, 0, 0, 0], base: { life: 1000, mana: 1000, stamina: 1000 } } } });
  assert.equal(t.totals.armorPierce.value, 26);
  assert.deepEqual([t.unclassified.armorPierce, t.unclassified.attackMax, t.unclassified.str, t.unclassified.alchemyFire], [1, 10, 25, 20]);
});

// Client.exe v175 0x140c2d230 (ego) and 0x140c31d50 (loaded bullets).
test('the client adds the ego weapon and loaded bullets to the damage, so the server sum lacks them', () => {
  const g = { ...gear, items: [{ pocket: 10, item: { id: 1270029, attackMax: 60, metadata: 'GBAMAX:2:5;GBAMIN:2:4;' } }], profile: undefined,
    panel: { ...gear.panel, parts: { ...gear.panel.parts, attackMax: [0, 100, 50, 0], attackMin: [0, 0, 20, 0] } } };
  const t = table(g);
  assert.deepEqual(group(t, '武器').rows.map((r) => [r.label, r.stats]), [
    ['主手', { attackMax: 60 }], ['副手', {}], ['精靈武器', { attackMax: 15, attackMin: 15 }], ['子彈', { attackMax: 5, attackMin: 4 }]]);
  assert.deepEqual([t.unclassified.attackMax, t.unclassified.attackMin], [90, 20]);
});

test('erg and artisan upgrades are rows of their own; upgrades count with the item', () => {
  const d = buildGearData({ erg_weapon_ability: [{ weapon_set_id: 1, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 20 }] });
  const g = { v: 1, panel: { parts: { attackMax: [0, 12, 40, 0], attackMin: [0, 0, 20, 0], luck: [0, 0, 0, 0, 22, 0] } }, items: [
    { pocket: 10, item: { id: 5, attackMax: 20, metadata: 'IMEET:1:1;IMEEL:2:50;IMEWSI:2:1;', artisanEffects: [{ code: 16, value: 12 }, { code: 14, value: 22 }], upgradeEffects: [{ code: 1, value: 60 }, { code: 226, value: 25 }] } },
    { pocket: 11, item: { id: 6, artisanEffects: [{ code: 16, value: 99 }] } },
    { pocket: 5, item: { id: 7, artisanEffects: [{ code: 10, value: 4 }] } }] };
  const t = sourceTable(g, d);
  assert.deepEqual(group(t, '武器').rows.filter((r) => ['主手', '聚能', '工匠改造'].includes(r.label)).map((r) => [r.label, r.stats, r.unmapped ?? 0]),
    [['主手', { attackMax: 20, life: 60 }, 1], ['聚能', { attackMin: 20, attackMax: 20 }, 0], ['工匠改造', { attackMax: 12, luck: 22 }, 0]]);
  assert.deepEqual(group(t, '防具・飾品').rows.filter((r) => r.label === '工匠改造').map((r) => r.stats), [{ str: 4 }]);
  assert.deepEqual([t.unclassified.attackMax, t.unclassified.attackMin], [0, 0]);
});
