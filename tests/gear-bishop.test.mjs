// 聖詠者: the songs and the healing with the discord, side by side, each with the weapon it needs. Codes and tables are made up;
// the vars are those of tw v175. Expected values are worked out by hand; the ones marked (game) are from a tooltip of the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { pickCircles } from '../public/_shared/gear/circles.js';
import { setsToCompare, wearSet } from '../public/_shared/gear/extra-sets.js';
import { TOTEM_KEYS } from '../public/_shared/gear/keys.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { withPartColumn } from '../public/_shared/gear/part-column.js';
import { partOf } from '../public/_shared/gear/party.js';
import { supportOf } from '../public/_shared/gear/support.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { weaponUse } from '../public/_shared/gear/weapon-use.js';
import { byKey, character, circle, circlesOf, erg, glove, held, rank, reforge, relic, relicOption, rune, set, setItem, tables } from './fixtures/gear/fake.mjs';

const WAND = 1650001;
const INSTRUMENT = 45145;
const SWORD = 1000059;

const SYNC = { class_id: 2, arcana_level: 10, var1: 10, var3: 300, var5: 7, var10: 3, var15: 50, var17: 200, var20: 10, description: '生命的帳幕傷害減少率 : {CV0}%' };
const RANKS = { 30006: 18, 30008: 15, 10003: 15, 53200: 15, 10006: 15, 53101: 15, 53103: 15, 53106: 15, 59000: 15, 59001: 15, 59002: 15, 59004: 15, 59005: 15, 59009: 15, 35130: 1 };
const rows = () => ({
  arcana: [{ class_id: 2, local_name: '聖詠者' }],
  arcana_level: [SYNC],
  skill_rank: [
    rank(30006, 18, { var1: 97, var2: 5, var3: 106 }), rank(30006, 15, { var1: 78, var2: 5, var3: 91 }), rank(30008, 15, { var1: 205, var9: 227 }),
    rank(10003, 15, { var9: 15 }), rank(53200, 15, { var1: 15 }), rank(10006, 15, { var5: 10, var6: 30 }),
    rank(53101, 15, { var3: 30000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 30000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }),
    rank(53106, 15, { var3: 120000, var5: 12, var6: 9 }),
    rank(59000, 15, { var1: 800, var2: 7, var4: 700 }), rank(59000, 4, { var1: 250, var2: 2 }), rank(59001, 15, { var1: 500, var2: 3, var11: 250 }), rank(59001, 1, { var1: 200, var2: 0.5 }), rank(59002, 15, { var1: 50, var4: 300000 }),
    rank(59005, 15, { var1: 75, var2: 25, var3: 75, var4: 25, var10: 10000 }), rank(59004, 15, { var6: 200, var10: 15000, var11: 0.2 }), rank(35130, 1, { var4: 75000, var5: 10 }), rank(59009, 15, { var5: 7, var6: 180000, var11: 0.005, var12: 0.001, var14: 200, var15: 500 }),
  ],
  skill: Object.keys(RANKS).map((id) => ({ skill_id: Number(id), local_name: `技能${id}` })),
  metalware_ability: [
    reforge(1, 'SkillVar1:30006', 1), reforge(2, 'SkillVar1:30008', 2.5), reforge(3, 'SkillVar7:10003', 1), reforge(4, 'SkillVar6:10006', 1), reforge(5, 'SkillVar3:53101', 5),
    reforge(6, 'SkillVar3:10006', 1), reforge(7, 'SkillVar2:10006', 1), reforge(8, 'SkillVar5:53103', 1), reforge(9, 'SkillVar5:53106', 1)],
  magic_circle_ability: [circle(266, 53101, 3, 500), circle(271, 53106, 3, 1200)].map((c) => ({ ...c, description: c.skill_id === 53101 ? 'x [*0.5]秒 (*1等級)' : 'x [*1.2]秒 (*1等級)' })),
  title: [
    { title_id: 10089, local_name: '組隊治癒大師', effect_description: '治癒效果 10%用來治療負傷\\n治癒效果增加 20% \\n[力量減少 10 ]' },
    { title_id: 9180, local_name: '歐哈德', effect: ': : SetParamOnEquip(musicbuff_bonus, +11);: : SetSkillVarOnEquip(title, 20, 59002, 1);',
      effect_description: '基本效果\\n音樂增益技能效果增加11\\n音樂增益技能持續時間增加12\\n\\n聖詠者獎勵效果\\n音樂增益技能效果增加2\\n音樂增益技能持續時間增加8\\n治癒效果7%用來治療負傷\\n治癒效果增加20%\\n\\n幻變槍手獎勵效果\\n音樂增益技能效果增加99' },
    { title_id: 10700, local_name: '戰場的序曲大師', effect_description: '戰場的序曲技能效果增加 8' },
  ],
  erg_weapon_ability: [erg(20, { base_var1: 20, add_var1: '30,30', add_var2: 20, add_var3: 20 }), erg(20, { base_var1: 1.5 }, 1)],
  set_element: [set(16, '強化治癒'), set(113), set(115), set(119)],
  item_set_element: [setItem(2400488, 16), setItem(2400079, 113), setItem(2400079, 119), setItem(2200204, 115), setItem(2300281, 115)],
  ego_ability: [
    { ego_ability_id: 200101, local_name: '精靈養成', description: '武器治癒生命值恢復增加[*2]', max_level: 5 },
    { ego_ability_id: 200102, local_name: '精靈打磨', description: '武器治癒,組隊治癒獎勵增加[*1%]', max_level: 5 },
    { ego_ability_id: 200103, local_name: '精靈控制', description: '治癒,組隊治癒最大恢復量增加主人魔力(基礎)的[2%](最多[*3])', max_level: 5 },
    { ego_ability_id: 200303, local_name: '實體化增益持續強化', description: '持續時間增加[*3]秒', max_level: 5 },
    { ego_ability_id: 200304, local_name: '實體化增益效果強化', description: '治癒額外獎勵 [*3%] 增加', max_level: 5 }],
  optionset: [{ ...relicOption(73004, 59001, 14, 100), option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.01, 59001, 14, 100);' }, { ...relicOption(73005, 59004, 10, 0.001), option_list: ': : SetSkillVarOnEquip(relic_of_murias, 500, 59004, 10, 0.001);' }, { ...relicOption(73006, 59005, 10, 0.001), option_list: ': : SetSkillVarOnEquip(relic_of_murias, 500, 59005, 10, 0.001);' }],
  ogham_ability: [rune(1, 'SkillVar3:30006', 10, 'x[*1]'), rune(2, 'SkillVar1:59002', 10, 'x[*1]')],
  talent: [{ talent_id: 7, local_name: '音樂' }],
  talent_title: [{ talent_title_id: 716, talent_id1: 7, talent_level1: 16 }],
  talent_level_bonus: [{ talent_id: 7, talent_level: 16, race_mask: 7, bonus: ': : SetParamOnEquip(musicbuff_duration, 30);' }],
  talent_grandmaster_bonus: [{ talent_id: 7, talent_level: 16, bonus: ': : SetParamOnEquip(musicbuff_duration, 30);: : SetParamOnEquip(musicbuff_bonus, 5);' }],
  character_condition: [{ condition_id: 435, local_name: '藥水', description: '音樂增益技能效果增加2.' }, { condition_id: 1175, local_name: '活動' }],
  farm_facility: [[1, 101, 'a'], [2, 102, 'b'], [3, 103, 'ex1']].map(([facility_id, kit_item_id, additional_bonus_raw]) => ({ facility_id, kit_item_id, additional_bonus_raw, additional_bonus_id: 1 })),
  gear_item_name: [[101, '音樂增益技能效果 +3'], [102, '音樂技能效果 +4'], [103, '音樂增益技能效果 +2']].map(([item_id, text]) => ({ item_id, local_name: `模型${item_id}`, description: `[*${text}]` })),
});
const data = tables(rows());
const bishop = (items, more = {}) => character(2, items, { ranks: RANKS, arcanaLevel: 10, ...more });
const TOTALS = { int: { value: 2835 }, magicAttack: { value: 1000 } };
/** The part of the weapon in the main hand. */
const read = (gear, { weaponSet = 'I', totals = TOTALS, tablesOf = data, circles } = {}) => ['music', 'debuff'].map((key) => partOf(key, gear, tablesOf, { weaponSet, totals, circles: circles ?? pickCircles(gear, tablesOf, arcanaOf(2)) })).find(Boolean) ?? null;
const healed = (made) => byKey(made.rows)['heal:none'].values;
const part = (made, name) => made.makeup.find((m) => m.name === name)?.parts;

test('weapons are told apart by id, new ones and old ones', () => {
  assert.deepEqual([40090, 40821, 1650001, 1650006].map(weaponUse), Array(4).fill('healingWand'));
  assert.deepEqual([40004, 40018, 45145, 143022, 1080048, 1080069].map(weaponUse), Array(6).fill('instrument'));
  // 5100369 is a material with healing_wand in its category; 1230010 a staff; 40038 another wand.
  assert.deepEqual([5100369, 1230010, 40038, SWORD, 1070014, 'constructor', undefined].map(weaponUse), Array(7).fill(null));
});

test('a part is only worked out with its own weapon in the main hand', () => {
  const gear = bishop([held(10, WAND), held(11, INSTRUMENT), held(12, INSTRUMENT)]);
  const at2 = (key, weaponSet) => partOf(key, gear, data, { weaponSet, totals: TOTALS })?.key ?? null;
  assert.deepEqual([at2('debuff', 'I'), at2('music', 'I'), at2('debuff', 'II'), at2('music', 'II')], ['debuff', null, null, 'music']);
  assert.deepEqual([read(bishop([held(10, SWORD), held(12, INSTRUMENT)])), read(bishop([]))], [null, null]);
});

/** The character of the iruneko sample 20260921_tw168_0x00005209_4, with the same sources. */
const healer = () => bishop([
  held(10, WAND, 'IMRBT:1:7;IMRBV:f:112;IMEET:1:1;IMEWSI:2:20;IMEEL:2:50;', {
    special: { type: 1024, level: 7 }, upgradeEffects: [{ code: 281, value: 20 }, { code: 281, value: 10 }], blessEffects: [{ code: 247, value: 40 }] }),
  { pocket: 6, item: { id: 9, metadata: '', metalware: [{ id: 1, level: 97 }, { id: 2, level: 19 }], suffixEffects: [{ code: 247, value: 7 }] } },
  held(7, 2400488)], {
  egoWeapons: [{ pocket: 10, type: 20, options: '101:5,102:5,103:5,303:5,304:5' }],
  totems: [{ item: { id: 5160467, metadata: 'IMITHE:f:10;' } }],
  panel: { charType: 10002, level: 1, parts: { base: { mana: 3237 } }, limits: {} },
  profile: { titles: { titleId: 10089, optionTitleId: 9180 }, multiClass: { currentClassId: 2, classes: [{ classId: 2, arcanaLevel: 10 }] } } });

test('the discord of 音波的洗禮 is the one of the tooltip (game)', () => {
  const made = read(healer());
  assert.deepEqual(made.missing, []);
  // Without magic attack 1181.7 and 1148.4, int 2835 x 10% = 283.5, less 323: 2290.6.
  assert.deepEqual(part(made, '不協和音的恢復量').map(([, v]) => v), [1181.7, 1148.4, 283.5, -323]);
  const none = byKey(made.rows)['discord:none'];
  assert.deepEqual(none.values, [3.09, 16, 13.45, 68]); // protection each layer and 5 layers, then defence: 15.45 and 67.27, rounded up
  assert.equal(none.note, '最多 5 層，180 秒');
});

test('the discord with 淨化的鼓動, with the ego weapon out, and with both', () => {
  const made = read(healer());
  const r = byKey(made.rows);
  // 淨化的鼓動 adds 20 to the 290% and 260%: 303 x 4.1 + 319 x 3.8 + 283.5 - 323 = 2415
  assert.deepEqual(r['discord:pulse'].values, [3.22, 17, 14.08, 71]);
  // the ego weapon multiplies by 1 + (10 + 5 x 3)%: (1181.7 + 1148.4) x 1.25 - 39.5 = 2873.125
  assert.deepEqual(r['discord:ego'].values, [3.67, 19, 16.37, 82]);
  // (1242.3 + 1212.2) x 1.25 - 39.5 = 3028.625
  assert.deepEqual(r['discord:both'].values, [3.83, 20, 17.14, 86]);
  assert.deepEqual(['pulse', 'ego'].map((k) => r[`discord:${k}`].note), ['治癒效果 +20%，持續 15 秒', '治癒量 ×1.25，持續 90 秒']);
  assert.ok(!made.leftOut.join().includes('淨化的鼓動') && !made.leftOut.join().includes('實體化'));
});

test('healing in the same four cases', () => {
  const r = byKey(read(healer()).rows);
  assert.deepEqual(['none', 'pulse', 'ego', 'both'].map((k) => r[`heal:${k}`].values), [
    [[842.4, 1251.9], [1000.8, 1220.4]], [[885.6, 1316.1], [1056.4, 1288.2]], [[1053, 1564.88], [1251, 1525.5]], [[1107, 1645.13], [1320.5, 1610.25]]]);
});

test('a case that cannot be worked out has no number and says why', () => {
  const ego = (change, tablesOf) => { const gear = healer(); change(gear); const r = byKey(read(gear, { tablesOf }).rows); return [r['discord:ego'].values, r['discord:both'].values, r['heal:both'].values, r['discord:ego'].note, r['discord:pulse'].values[3]]; };
  const none = [Array(4).fill(null), Array(4).fill(null), [[null, null], [null, null]]];
  // Without the ego weapon 淨化的鼓動 still counts: 273 x 4.05 + 294 x 3.75 - 39.5 = 2168.65, x 0.005 + 2 = 12.84, x 5 = 64.2
  assert.deepEqual(ego((g) => { g.egoWeapons = []; }), [...none, '主手不是精靈治癒魔杖', 65]);
  assert.deepEqual(ego((g) => { g.egoWeapons[0].type = 1; }).slice(0, 4), [...none, '主手不是精靈治癒魔杖']);
  assert.deepEqual(ego((g) => { delete g.egoWeapons; }).slice(0, 4), [...none, '代碼沒有精靈武器的資料']);
  // The ego weapon has to be level 21 to come out; a code without the level is taken as it was.
  for (const level of [1, 20]) assert.deepEqual(ego((g) => { g.egoWeapons[0].level = level; }).slice(0, 4), [...none, `精靈等級 ${level}，達 21 才能實體化`]);
  assert.deepEqual([21, 100].map((level) => ego((g) => { g.egoWeapons[0].level = level; })), Array(2).fill(ego(() => {})));
  const unchecked = (level) => { const gear = healer(); gear.egoWeapons[0].level = level; return read(gear).notes.join('').includes('沒有檢查'); };
  assert.deepEqual([unchecked(undefined), unchecked(20), unchecked(21)], [true, false, false]);
  const cut = (table, id, key) => { const all = rows(); all[table] = all[table].filter((x) => x[key] !== id); return tables(all); };
  assert.deepEqual(ego(() => {}, cut('ego_ability', 200304, 'ego_ability_id')).slice(0, 4), [...none, '缺精靈能力的數值']);
  assert.deepEqual(ego(() => {}, cut('skill_rank', 35130, 'skill_id')).slice(0, 4), [...none, '缺技能的數值']);
  const noPulse = byKey(read(healer(), { tablesOf: cut('skill_rank', 59004, 'skill_id') }).rows);
  assert.deepEqual([noPulse['discord:pulse'].values, noPulse['discord:pulse'].note, noPulse['discord:both'].values, noPulse['discord:ego'].values[3]], [Array(4).fill(null), '缺技能的數值', Array(4).fill(null), 82]);
});

test('an intellect that may be over its cap is told', () => {
  assert.deepEqual(read(healer(), { totals: { ...TOTALS, int: { value: 2835, capUnknown: true } } }).missing, ['智力的上限']);
});

test('the source table has the healing of every source, and only for the weapon set with the wand', () => {
  const gear = healer();
  gear.items[0].item.metadata += 'IMDEET:1:1;IMDEEL:2:50;';
  gear.items.push(held(11, INSTRUMENT));
  gear.totems.push({ item: { id: 5160468, metadata: 'MIETBI:1:49;MIETBV:2:3;' } });
  const u = { ...freshUi(), open: new Set(['weapon', 'armour', 'title', 'totem']) };
  const model = buildModel(gear, data, u);
  const debuff = byKey(model.party).debuff;
  const { groups, columns } = withPartColumn(model.table.groups, model.partColumn);
  const sums = Object.fromEntries(groups.filter((g) => g.sum.healing).map((g) => [g.id, g.sum.healing]));
  // the wand 10 + quality 112 + holy water 40, polish 5, special upgrade 16, erg 20 + 1.5; the shoes or gloves 7; both titles 20; 10 + 3
  assert.deepEqual(sums, { weapon: 204.5, armour: 7, title: 40, totem: 13 });
  assert.equal(columns[0].value, 264.5);
  const weapon = groups.find((g) => g.id === 'weapon').rows.filter((r) => r.stats.healing).map((r) => [r.label, r.stats.healing]);
  assert.deepEqual(weapon, [['主手', 162], ['聚能', 21.5], ['特殊改造', 16], ['精靈武器', 5]]);
  assert.ok(!renderSections(model, u).total.includes('缺數值，沒有計入'), 'the special upgrade has a number here');
  // What the upgrades add is for one skill only, so it is not in the column.
  assert.equal(part(debuff.groups[0], '治癒效果').reduce((n, [, v]) => n + v, 0), 294.5);
  const total = renderSections(model, u).total;
  assert.ok(total.includes('治癒<br>效果') && total.includes('<td>264.5%</td>') && total.includes('武器改造'));
  const music = renderSections(buildModel(gear, data, { ...u, weaponSet: 'II' }), { ...u, weaponSet: 'II' }).total;
  assert.ok(!music.includes('治癒<br>效果'));
  assert.equal(model.table.groups.some((g) => 'healing' in g.sum), false, 'the table itself stays as it is');
});

test('healing has the magic attack in it, from the least to the most', () => {
  const [heal, party] = healed(read(healer()));
  // most: ⌊(⌊106 + 97 + 10 + 1000 x 0.015⌋ + 15 + 20 + 5) x 1.2⌋ = 321, x 3.9; least: ⌊97 + 107 + 12⌋ = 216, x 3.9
  assert.deepEqual(heal, [842.4, 1251.9]);
  // most: ⌊227 + 57.5 + 20⌋ + 15 + 20 = 339, x 3.6; least: ⌊205 + 57.5 + 16⌋ = 278, x 3.6
  assert.deepEqual(party, [1000.8, 1220.4]);
});

test('dark erg, runes, awakening and a dropped material count in the healing', () => {
  const gear = healer();
  gear.items[0].item.metadata += 'IMDEET:1:1;IMDEEL:2:50;';
  gear.ogham = [{ slot: 1, kind: 1, level: 5, options: [1] }];
  const [heal, party] = healed(read(gear));
  assert.equal(heal[1], Math.round((Math.floor((228 + 10 + 40) * 1.2)) * 391.5) / 100); // ⌊333.6⌋ x 3.915
  assert.equal(party[1], 1225.49); // 339 x 3.615 = 1225.485
  const awake = tables({ ...rows(), arcana_awakening_level: [{ awakening_level: 50, exp: 0 }], arcana_awakening_bonus: [{ class_id: 2, awakening_level: 50, healing: 200 }] });
  const old = healer();
  old.profile.multiClass.classes[0].awakeningExp = 5;
  assert.equal(healed(read(old, { tablesOf: awake }))[0][1], 1316.1); // 321 x 4.1
});

/** [least, most] of 治癒之手 and 救贖的迴聲 in the four cases, of an ordinary heal without 生命的溫度. */
const strongHeals = (made) => ['none', 'pulse', 'ego', 'both'].map((k) => ['hand', 'echo'].map((skill) => byKey(made.rows)[`${skill}:${k}`].values[0]));
test('治癒之手 and 救贖的迴聲 in the four cases, from the healing with its magic attack and one share of the intellect', () => {
  // The least of 治癒之手 is from ⌊(216 + 20 of the erg + 5 of the wand) x 1.2⌋ = 289: 800 + 7 x 289 x 3.9 + 283.5 = 8973.2; the most 800 + 7 x 1251.9 + 283.5 = 9846.8
  // 500 + 3 x 1000.8 + 283.5 = 3785.9 and 500 + 3 x 1220.4 + 283.5 = 4444.7
  assert.deepEqual(strongHeals(read(healer())), [
    [[8973, 9846], [3785, 4444]], [[9377, 10296], [3952, 4648]], [[10945, 12037], [4536, 5360]], [[11451, 12599], [4745, 5614]]]);
});

test('the least of 治癒之手 has the erg and the wand but not the ego weapon and the rune, and the other heals keep theirs', () => {
  const least = (change) => { const gear = healer(); change(gear); const made = read(gear); return [strongHeals(made)[0][0][0], ...healed(made).map((v) => v[0])]; };
  assert.deepEqual(least(() => {}), [8973, 842.4, 1000.8]);
  assert.deepEqual(least((g) => { g.egoWeapons[0].options = '101:5,102:5,303:5,304:5'; g.ogham = [{ slot: 1, kind: 1, level: 5, options: [1] }]; }), [8973, 842.4, 1000.8]);
  // without the set ⌊216 + 20 + 5⌋ = 241: 800 + 7 x 241 x 3.9 + 283.5 = 7662.8
  assert.deepEqual(least((g) => { g.items = g.items.filter((e) => e.pocket !== 7); }), [7662, 842.4, 1000.8]);
});

test('a critical raises only the healing in the two, and 5 layers of 生命的溫度 raise all of it', () => {
  const r = byKey(read(healer()).rows);
  const both = (key) => [r[key].values, r[`${key}:warm`].values];
  // critical: 7889.7 and 8763.3 x 1.5 + 1083.5 = 12918.05 and 14228.45; 5 layers: all x 1.35, 8973.2 to 12113.82
  assert.deepEqual(both('hand:none'), [[[8973, 9846], [12918, 14228]], [[12113, 13293], [17439, 19208]]]);
  // 3002.4 and 3661.2 x 1.5 + 783.5 = 5287.1 and 6275.3
  assert.deepEqual(both('echo:none'), [[[3785, 4444], [5287, 6275]], [[5110, 6000], [7137, 8471]]]);
  // with both buffs 289 x 4.1 x 1.25 = 1481.125 and 321 x 4.1 x 1.25 = 1645.125, 278 x 3.8 x 1.25 = 1320.5 and 339 x 3.8 x 1.25 = 1610.25
  assert.deepEqual(both('hand:both'), [[[11451, 12599], [16635, 18357]], [[15459, 17009], [22457, 24782]]]);
  assert.deepEqual(both('echo:both'), [[[4745, 5614], [6725, 8029]], [[6405, 7579], [9079, 10839]]]);
  assert.deepEqual([r['hand:none'], r['hand:none:warm']].map((x) => x.stat), ['溫度 0 層', '溫度 5 層']);
  const gear = healer();
  gear.items.push(relic(32, 73004, 6));
  // the relic and the layers one after the other: 4444.7 and 6275.3, x 1.06 x 1.35
  assert.deepEqual(byKey(read(gear).rows)['echo:none:warm'].values.map((v) => v[1]), [6360, 8979]);
});

test('生命的溫度 has the share of the sync level, and no numbers at a level without it', () => {
  const at = (change) => read(healer(), { tablesOf: tables({ ...rows(), arcana_level: [{ ...SYNC, ...change }] }) });
  assert.deepEqual(byKey(at({ var5: 4 }).rows)['hand:none:warm'].values[0], [10767, 11816]); // x 1.2
  const tileOf = (made) => made.tiles.filter((t) => t.skill === 59000).map((t) => [t.value, t.marks])[0];
  assert.deepEqual(tileOf(at({ var5: 4 })), [11816, ['最大', '溫度 5 層']]);
  for (const var5 of [0, undefined, null]) {
    const made = at({ var5 });
    assert.deepEqual(tileOf(made), [9846, ['最大']]);
    assert.deepEqual([made.rows.filter((r) => r.key.endsWith(':warm')).length, byKey(made.rows)['hand:none'].stat, byKey(made.rows)['hand:none'].values[1]], [0, undefined, [12918, 14228]]);
    assert.ok(!(made.notes.join('') + made.leftOut.join('') + made.makeup.map((m) => m.note).join('')).includes('溫度'));
  }
});

test('治癒之手 and 救贖的迴聲 at a lower rank, and with a relic', () => {
  const low = healer();
  low.skillRanks = { ...low.skillRanks, 59000: 4, 59001: 1 };
  assert.deepEqual(strongHeals(read(low))[0], [[2787, 3037], [983, 1093]]); // 250 + 2 x 1127.1 + 283.5, 200 + 0.5 x 1000.8 + 283.5
  const gear = healer();
  gear.items.push(relic(32, 73004, 6));
  const made = read(gear);
  assert.deepEqual(strongHeals(made)[0], [[8973, 9846], [4013, 4711]]); // all of 救贖的迴聲 x 1.06
  assert.match(made.makeup.find((m) => m.name === '技能59001').note, /×1\.06（遺物）/);
  assert.deepEqual(part(made, '技能59000'), [['技能', 800], ['技能30006 × 7', 8763.3], ['智力的 10%', 283.5]]);
  delete gear.items.at(-1).item.relicEffects;
  assert.deepEqual([read(gear).missing, strongHeals(read(gear))[0][1]], [['技能59001遺物的等級'], [3785, 4444]]);
});

test('without a number it needs a heal has none, and the page says which', () => {
  const none = [[null, null], [null, null]];
  for (const [key, name] of [['int', '智力'], ['magicAttack', '魔法攻擊力']]) {
    const made = read(healer(), { totals: { ...TOTALS, [key]: { value: null } } });
    assert.deepEqual([strongHeals(made), made.missing], [Array(4).fill(none), [name]]);
    assert.equal(made.makeup.some((m) => m.name === '技能59000'), false);
  }
  const lacks = rows();
  lacks.skill_rank = lacks.skill_rank.map((r) => (r.skill_id === 59000 ? { ...r, var2: null } : r));
  const made = read(healer(), { tablesOf: tables(lacks) });
  assert.deepEqual([strongHeals(made)[0], made.missing], [[[null, null], [3785, 4444]], ['技能59000的數值']]);
  assert.deepEqual(Object.values(made.figures).map((f) => f.missing), [[], []], 'the two large numbers do not need it');
  const unlearned = healer();
  unlearned.skillRanks = { ...unlearned.skillRanks, 59001: 0 };
  assert.deepEqual([strongHeals(read(unlearned))[0], read(unlearned).missing], [[[8973, 9846], [null, null]], []]);
  const noEgo = healer();
  noEgo.egoWeapons = [];
  assert.deepEqual(strongHeals(read(noEgo)).slice(2), [none, none]);
  const noSync = healer();
  delete noSync.profile.multiClass.classes[0].arcanaLevel;
  assert.ok(read(noSync).missing.includes('秘法同步等級的數值'));
});

test('the page says what of the two is measured, and that the rest is not', () => {
  const made = read(healer());
  assert.deepEqual(made.tables.filter((t) => ['hand', 'echo'].includes(t.id)).map((t) => [t.caption, t.head]), [['技能59000', ['一般', '暴擊']], ['技能59001', ['一般', '暴擊']]]);
  assert.equal(made.checked, '沒有增益時的生命的帳幕傷害減少率、技能59000與技能59001已和遊戲核對，技能59001的最小值除外；其他還沒和遊戲核對。');
  assert.match(supportOf()[0].text, /生命的帳幕傷害減少率、治癒之手與救贖的迴聲（最小值除外）已和遊戲核對/);
  assert.match(made.notes.join(''), /暴擊時[^。]*只有乘上治癒與組隊治癒的部分 ×1\.5。生命的溫度每層 \+7%/);
  assert.ok(!made.leftOut.join().includes('溫度'));
  const { s } = page([held(10, WAND)]);
  for (const html of [s.overview, s.rates]) for (const gone of ['未經台服實測', '韓國', '不含暴擊']) assert.ok(!html.includes(gone), gone);
});

test('each case of the two has its name once, with a line for each number of layers', () => {
  const { s } = page([held(10, WAND)]);
  const table = s.rates.match(/data-keep-scroll="hand"[\s\S]*?<\/table>/)[0];
  assert.deepEqual([...table.matchAll(/<tr( class="g-same")?><th scope="row">(.*?)<\/th>/g)].map(([, same, th]) => [Boolean(same), text(th.replace(/<small>.*?<\/small>/g, '')).trim()]), [
    [false, '兩者都開溫度 0 層'], [true, '溫度 5 層'], [false, '無增益溫度 0 層'], [true, '溫度 5 層'],
    [false, '技能59004溫度 0 層'], [true, '溫度 5 層'], [false, '技能35130溫度 0 層'], [true, '溫度 5 層']]);
});

test('the healing of the other skills', () => {
  const gear = healer();
  gear.items.push(relic(32, 73004, 6), relic(33, 73005, 1500));
  gear.ogham = [{ slot: 1, kind: 1, level: 5, options: [2] }];
  const { voice, pulse, sonic } = byKey(read(gear).rows);
  assert.deepEqual([voice.values, voice.note], [[120], '每秒，持續 300 秒']); // (50 + 10 + 20) x 1.5
  assert.deepEqual([pulse.values, pulse.note], [[200], '每秒，持續 16.5 秒']);
  assert.deepEqual([sonic.values, sonic.note], [[500], '被擊中的敵人周圍，生命比例最低的隊友']);
});

test('an unknown magic attack or intellect leaves out only what needs it', () => {
  const made = read(healer(), { totals: { int: { value: null }, magicAttack: { value: null } } });
  assert.deepEqual([...healed(made), byKey(made.rows)['discord:none'].values], [[null, null], [null, null], Array(4).fill(null)]);
  assert.deepEqual(made.missing, ['魔法攻擊力', '智力']);
});

const player = (more = {}) => bishop([
  held(10, INSTRUMENT, 'IMRBT:1:5;IMRBV:f:10;', { special: { type: 512, level: 8 }, upgradeEffects: [{ code: 113, value: 2 }] }),
  { pocket: 6, item: { id: 9, metadata: '', metalware: [{ id: 3, level: 5 }, { id: 4, level: 4 }, { id: 5, level: 2 }], suffixEffects: [{ code: 113, value: 3 }] } }],
{ magicCircles: circlesOf([266, 10]), metaRule: 2, ...more });

test('the songs by quality of the performance', () => {
  const made = read(player({ farm: [] }));
  assert.deepEqual(made.missing, []);
  assert.equal(part(made, '音樂技能效果').reduce((n, [, v]) => n + v, 0), 43); // 15 + 15 + 5 + 3 + 2 + 3 of the sync
  const r = byKey(made.rows);
  // 20 x 1.43 = 28.6; instrument 5.5% + 10% = x 1.155; 1, 1.1 and 1.3 + 0.04 by quality
  assert.deepEqual(r.battleMax.values, [33.03, 36.34, 44.26]);
  assert.deepEqual(r.battleMin.values, [33.03, 36.34, 44.26]);
  assert.deepEqual(r.battleCrit.values, [15.73, 17.3, 21.08]); // 11 x 1.43, without the instrument
  assert.deepEqual(r.battleExtra.values, [3.3, 3.63, 4.43]); // 10% of the maximum damage
  assert.deepEqual(r.vivaceMagic.values, [33.03, 36.34, 44.26]);
  assert.deepEqual(r.vivaceCast.values, [15.73, 17.3, 21.08]);
  assert.deepEqual(r.marchMove.values, [17.16, 18.88, 22.99]); // 12 x 1.43 = 17.16
  assert.deepEqual(r.marchPet.values, [12.87, 14.16, 17.25]);
});

test('how long the songs last: skill, reforges, circle and what all songs share', () => {
  const made = read(player());
  assert.deepEqual(made.durations.map((d) => [d.name, d.seconds]), [['技能53101', 345], ['技能53103', 330], ['技能53106', 420]]); // 30 + 10 + 5 + 300
  const profile = { titles: { titleId: 10700, optionTitleId: 9180 }, talent: { ownedTitleIds: [716], grandmasterTalentId: 7 }, multiClass: { currentClassId: 2, classes: [{ classId: 2, arcanaLevel: 10 }] } };
  const more = read(player({ profile, conditions: [{ id: 435 }, { id: 1175, params: '12:2:3;13:2:7;' }] }));
  // + 30 of the talent + 30 of the grandmaster + 20 of the title (12 + 8) + 7 of the event
  assert.deepEqual(more.durations.map((d) => d.seconds), [432, 417, 507]);
  // 43 + 13 of the title + 5 of the grandmaster + 2 + 3; only the overture has 8 more
  assert.equal(part(more, '音樂技能效果').reduce((n, [, v]) => n + v, 0), 66);
  assert.equal(byKey(more.rows).battleCrit.values[0], 19.14); // 11 x 1.74
  assert.equal(byKey(more.rows).vivaceCast.values[0], 18.26); // 11 x 1.66
});

test('sets, farm, charms and relics of the songs', () => {
  const gear = player({ farm: [{ facility: 1, text: '' }, { facility: 2, text: '' }, { facility: 3, text: '' }],
    totems: [{ item: { id: 5160412, metadata: 'IMITMBD:f:0.5;IMITMBF:2:12;' } }, { item: { id: 5160468, metadata: 'IMITMBB:2:4;' } }] });
  gear.items.push(held(5, 2200204), held(8, 2300281), held(7, 2400079));
  gear.items.push({ ...relic(32, 73004, 6), item: { ...relic(32, 73004, 6).item, suffixEffects: [{ code: 286, value: 3 }] } });
  gear.items.push({ pocket: 33, item: { id: 3600033, metadata: '', suffixEffects: [{ code: 286, value: 3 }] } }); // a relic that is off
  const made = read(gear);
  assert.deepEqual(part(made, '音樂技能效果').filter(([l]) => ['農場物品', '圖騰'].includes(l)), [['農場物品', 6], ['圖騰', 4]]); // ordinary 4 (not 3), special 2
  // The larger of the two pieces for the overture: 5. 11 x (1 + 0.53 + 0.05)
  assert.equal(byKey(made.rows).battleCrit.values[0], 17.38);
  assert.equal(byKey(made.rows).marchMove.values[0], 18.72); // 12 x 1.56
  assert.deepEqual(part(made, '戰場、活潑板攻擊加成'), [['特殊改造', 5.5], ['樂器品質', 10], ['遺物', 0.3], ['圖騰', 0.5]]);
  assert.deepEqual(made.durations.map((d) => d.seconds), [367, 352, 442]); // + 10 of the boots + 12 of the coin
});

/** Sums of the recording of 2026-12-24 with made-up sources: 180% music for the overture, 46% performance, 11.5% instrument. */
const recorded = (metadata = 'IMRBT:1:5;IMRBV:f:7;MBB:4:14;MBD:4:5;', farm = 'EMU:1:4;ETL:1:4;', more = {}) => bishop([
  held(10, INSTRUMENT, metadata, { special: { type: 512, level: 7 }, upgradeEffects: [{ code: 113, value: 127 }, { code: 114, value: 140 }] }),
  { pocket: 6, item: { id: 9, metadata: '', metalware: [{ id: 4, level: 16 }] } }],
{ magicCircles: circlesOf(), metaRule: 2, farm: [{ facility: 3, text: farm }], ...more });

test('the overture of a wonderful performance is the one of the recording (game)', () => {
  const made = read(recorded());
  assert.deepEqual(made.missing, []);
  const r = byKey(made.rows);
  // 20 x 2.8 x 1.46 x 1.115 = 91.1624, 11 x 2.8 x 1.46 = 44.968, a tenth of the first; the state had 91.162399, 44.967999 and 9.11624
  assert.deepEqual(['battleMax', 'battleMin', 'battleCrit', 'battleExtra'].map((k) => r[k].values[2]), [91.16, 91.16, 44.97, 9.12]);
  assert.equal(made.durations[0].seconds, 475);
});

test('the vivace and the march are those of the recording too (game)', () => {
  // The same but for the lines of the overture alone: 178% music and 25 seconds less, with 3 levels for the vivace and 1 for the march.
  const gear = recorded();
  gear.items[0].item.upgradeEffects = [{ code: 113, value: 125 }, { code: 114, value: 115 }];
  gear.items[1].item.metalware.push({ id: 8, level: 3 }, { id: 9, level: 1 });
  const made = read(gear);
  const r = byKey(made.rows);
  // 20 x 2.78 x 1.46 x 1.115 = 90.51124, (11 + 3) x 2.78 x 1.46 = 56.8232, 11 x 2.78 x 1.46 = 44.6468; the states had 90.511246, 56.8232, 44.646801 and 9.051124
  assert.deepEqual(['vivaceMagic', 'vivaceAlchemy', 'vivaceCast', 'vivaceAttack', 'vivaceExtra'].map((k) => r[k].values[2]), [90.51, 90.51, 56.82, 44.65, 9.05]);
  // (12 + 1) and 9 x 2.78, x 1.1 for an excellent and x 1.46 for a wonderful performance: 39.754, 27.522, 52.7644 and 36.5292
  assert.deepEqual([r.marchMove, r.marchPet].map((x) => x.values.slice(1)), [[39.75, 52.76], [27.52, 36.53]]);
  assert.deepEqual(made.durations.slice(1).map((d) => d.seconds), [450, 540]);
});

test('the upgrades of the instrument and the enhancement of a farm model are parts of their own, for all songs', () => {
  const [made, without] = [read(recorded()), read(recorded('IMRBT:1:5;IMRBV:f:7;', ''))];
  assert.deepEqual(part(made, '音樂技能效果').filter(([l]) => ['樂器', '農場物品'].includes(l)), [['農場物品', 6], ['樂器', 14]]); // the model gives 2 and was enhanced by 4
  assert.deepEqual(part(without, '音樂技能效果').filter(([l]) => ['樂器', '農場物品'].includes(l)), [['農場物品', 2]]);
  for (const [i, d] of made.durations.entries()) {
    assert.deepEqual(d.parts.filter(([l]) => l === '樂器'), [['樂器', 5]]);
    assert.equal(d.seconds - without.durations[i].seconds, 5);
  }
  assert.equal(byKey(made.rows).marchMove.values[0] - byKey(without.rows).marchMove.values[0] > 2.1, true); // 12 x 18%
});

test('two copies of a model do not add up their music, and an ordinary one adds to a special one', () => {
  const farm = (...list) => part(read(recorded('', '', { farm: list.map(([facility, text]) => ({ facility, text })) })), '音樂技能效果').find(([l]) => l === '農場物品')[1];
  assert.equal(farm([3, 'EMU:1:4;'], [3, 'EMU:1:1;']), 6);
  assert.equal(farm([3, 'EMU:1:4;'], [1, ''], [2, '']), 10);
  assert.equal(farm([999, 'EMU:1:3;'], [2, '']), 7); // a model the tables do not know is a special one when it was enhanced
});

test('a code from before all numbers went in says that the instrument may lack its upgrades', () => {
  const missing = (metaRule, metadata = '') => read(recorded(metadata, '', { metaRule })).missing;
  assert.deepEqual([missing(undefined), missing(2), missing(undefined, 'MBB:4:14;')], [['樂器改造的音樂效果'], [], []]);
});

test('the life barrier is worked out from the same healing as the discord', () => {
  const made = read(healer());
  const r = byKey(made.rows);
  // 40 + (2290.6, 2415, 2873.125 and 3028.625) x 0.005 + 2 of the wand
  assert.deepEqual(['none', 'pulse', 'ego', 'both'].map((k) => r[`barrier:${k}`].values[0]), [53.45, 54.08, 56.37, 57.14]);
  assert.equal(made.figures.barrier.value, 53.45);
  assert.equal(made.figures.healing.value, 260);
  const low = tables({ ...rows(), arcana_level: [{ ...SYNC, description: '' }] });
  assert.equal(read(healer(), { tablesOf: low }).figures.barrier.value, null, 'a sync level without it');
  const strong = healer();
  strong.items[0].item.metadata = strong.items[0].item.metadata.replace('f:112', 'f:99999');
  assert.equal(read(strong).figures.barrier.value, 90);
});

test('崩壞的波動 has the numbers of its text, with the seconds of a relic', () => {
  const gear = healer();
  assert.deepEqual(byKey(read(gear).rows).wave.values, [25, 75]);
  assert.match(byKey(read(gear).rows).wave.note, /^持續 10 秒；.*死亡之舞.*還算不出來$/);
  gear.items.push(relic(32, 73006, 2000));
  assert.match(byKey(read(gear).rows).wave.note, /^持續 12 秒/);
});

test('the healing and the discord come in the order the player asked for', () => {
  const made = read(healer());
  assert.deepEqual(made.tiles.map((t) => [t.name, ...t.marks]), [
    ['不協和音 保護', '全開', '5 層'], ['不協和音 保護', '平常', '5 層'], ['技能59005 保護', '10 秒'], ['技能59000', '最大', '溫度 5 層'], ['技能59001', '最大', '溫度 5 層'],
    ['技能30006', '最大'], ['技能30008', '最大'], ['技能59004', '每秒'], ['技能59002', '每秒']]);
  assert.deepEqual(made.tiles.slice(0, 3).map((t) => t.value), [20, 16, 25]);
  assert.deepEqual(made.tables.map((t) => t.rows.map((r) => r.key)), [
    ['discord:both', 'discord:none', 'discord:pulse', 'discord:ego'], ['wave'], ...['hand', 'echo'].map((k) => ['both', 'none', 'pulse', 'ego'].flatMap((c) => [`${k}:${c}`, `${k}:${c}:warm`])), ['heal:both', 'heal:none', 'heal:pulse', 'heal:ego'], ['pulse', 'voice', 'sonic'],
    ['barrier:both', 'barrier:none', 'barrier:pulse', 'barrier:ego']]);
  const plain = healer();
  plain.egoWeapons = [];
  assert.deepEqual([read(plain).tiles[0].value, read(plain).tiles[0].marks], [15, ['只有技能59004', '5 層']]); // (2168.65 x 0.001 + 0.8) x 5
});

test('the overview has the healing and the barrier, and the titles of the gear with the most healing', () => {
  const titled = (index, id, titleId) => ({ ...extra(index, [5, id]), swap: 32, titles: { titleId, optionTitleId: 0 }, echoSwap: 0, echoStones: [] });
  const TEN = [10, 0, 0, 0, 0, 0];
  const panel = { charType: 10002, level: 1, limits: { int: 0 }, parts: { str: TEN, int: [900, 0, 0, 0, 0, 0], dex: TEN, will: TEN, luck: TEN, base: { mana: 0 } } };
  const profile = { titles: { titleId: 10700, optionTitleId: 0 }, multiClass: { currentClassId: 2, classes: [{ classId: 2, arcanaLevel: 10 }] } };
  const { o, s, model } = page([held(10, INSTRUMENT)], { more: { panel, profile, ...extraSets(-1, titled(1, 1650002, 9180), titled(3, WAND, 10700)) } });
  assert.deepEqual(o.main.map((c) => [c.label, c.value]), [['治癒效果', '25%'], ['生命的帳幕傷害減少率', `${byKey(model.party.find((p) => p.key === 'debuff').groups[0].rows)['barrier:none'].values[0]}%`]]);
  assert.deepEqual(model.figures.map((f) => f.from.name), ['第 2 組', '第 4 組']);
  assert.deepEqual(o.titles, [['主稱號', '歐哈德'], ['第二稱號', '無']]);
  assert.ok(!/第 \d+ 組|原裝備|武器組/.test(s.overview), 'the overview does not say which gear');
  assert.deepEqual(o.cells, []);
  for (const gone of ['暴擊傷害', '平衡性', '銳利', '秘法額外傷害']) assert.ok(!text(s.overview).includes(gone), gone);
  assert.ok(text(s.stats).includes('暴擊傷害'), 'they stay in the stat panel');
  const none = page([held(10, SWORD)], { more: { profile } }).o;
  assert.deepEqual([none.main.map((c) => c.value), none.titles[0][1]], [['—', '—'], '戰場的序曲大師']);
});

test('the main hand in the overview is that of the gear with the most healing, whatever is worn', () => {
  const DARK = 'IMDEET:1:1;IMDEEL:1:5;';
  const weapon = (...args) => { const { o, s } = page(...args); assert.ok(s.overview.includes(`<p>${o.weapon.name}</p>`)); return [o.weapon.name, o.weapon.upgrades]; };
  const wand = [`#${WAND}`, '黑暗聚能 5 級'];
  // A set with an instrument is in use, and its entry holds the sword it took off.
  assert.deepEqual(weapon([held(10, INSTRUMENT)], { more: extraSets(0, extra(0, [5, SWORD]), extra(2, [5, WAND, DARK])) }), wand);
  for (const weaponSet of ['I', 'II']) assert.deepEqual(weapon([held(10, INSTRUMENT), held(11, WAND, DARK)], { ui: { weaponSet } }), wand, weaponSet);
  assert.deepEqual(weapon([held(10, INSTRUMENT, DARK), held(11, SWORD)]), [`#${INSTRUMENT}`, '黑暗聚能 5 級'], 'without a healing wand, what is worn');
});

test('the overview has the songs without what the player has no use for', () => {
  const { s, party } = page([held(10, INSTRUMENT)], { more: { magicCircles: undefined } });
  assert.deepEqual(party.music.groups[0].tiles.map((t) => t.name), ['技能53101\n最大傷害', '技能53103\n魔法攻擊力', '技能53103\n魔法施展速度', '技能53106\n移動速度']);
  assert.ok(!s.overview.includes('缺：魔法陣') && !s.rates.includes('缺：魔法陣') && s.rates.includes('代碼沒有魔法陣資料'));
});

test('the overview has no word on how the numbers are made or compared, the section below has', () => {
  const { s } = page([held(10, WAND), held(11, INSTRUMENT)]);
  const times = (html, words) => html.split(words).length - 1;
  assert.deepEqual([s.overview, s.rates].map((html) => times(html, '普通的演奏除外')), [0, 1]);
  assert.deepEqual([s.overview, s.rates].map((html) => times(html, '還沒和遊戲核對')), [0, 1]);
  for (const gone of ['演奏的數值與持續時間', '全開是', '只列基本量']) assert.ok(!s.overview.includes(gone), gone);
});

test('a sum of ratios that makes the best performance certain is told', () => {
  const withRatio = (id, level) => { const gear = player(); gear.items.push({ pocket: 16, item: { id: 8, metadata: '', metalware: [{ id, level }] } }); return read(gear); };
  assert.equal(read(player()).certain, null);
  assert.equal(withRatio(6, 12).certain, 'wonder');
  assert.equal(withRatio(6, 11).certain, null);
  assert.equal(withRatio(7, 35).certain, 'excellent');
  assert.deepEqual([withRatio(6, 12), withRatio(7, 35)].map((m) => m.tiles.every((t) => t.marks.includes('優秀'))), [false, true], 'the overview shows the numbers of that one');
});

test('what the code or the tables lack is said, not taken for 0', () => {
  const old = player({ magicCircles: undefined, ranks: { ...RANKS, 10003: undefined } });
  delete old.items[0].item.upgradeEffects;
  old.totems = [{ item: { id: 5160468, metadata: '' } }];
  assert.deepEqual(read(old).missing, ['裝備的改造效果', '農場的音樂加成（進一次自己的農場，再重新輸出代碼）', '圖騰的音樂效果']);
  const low = bishop([held(10, INSTRUMENT, '', { upgradeEffects: [{ code: 113, value: 1 }] })], { ranks: { 53101: 15 }, magicCircles: circlesOf() });
  assert.deepEqual(read(low).assumed, ['技能10003', '技能53200', '技能10006', '技能53103', '技能53106']);
});

/** The page of a character with everything unfolded; more: such as extraSets. */
const page = (items, { ui = {}, more = {} } = {}) => {
  const gear = { ...bishop(items), ...more };
  const u = { ...freshUi(), buffs: [], dolls: [], isOpen: () => true, ...ui }; // the numbers compared with the game are without the ticked buffs
  const model = buildModel(gear, data, u);
  return { model, o: overviewOf(model), s: renderSections(model, u), party: byKey(model.party) };
};
const extra = (index, ...items) => ({ index, items: items.map(([slot, id, metadata = '']) => ({ slot, item: { id, metadata } })) });
const extraSets = (active, ...sets) => ({ extraSets: { active, sets } });
const from = (g) => [g.from.name, g.from.weaponSet, g.from.worn, g.from.active];
/** Where a part has its numbers from, when all of them are of one gear. */
const at = ({ groups }) => { assert.ok(groups.length < 2); return groups[0] ? from(groups[0]) : null; };
const rowsIn = (part) => byKey(part.groups.flatMap((g) => g.rows));
/** The songs of every set with weapon set I, worked out one by one. */
const compareAll = ({ gear }) => Object.fromEntries(setsToCompare(gear.extraSets).map((index) => {
  const { gear: worn } = wearSet(gear, data, index);
  return [index, partOf('music', worn, data, { circles: pickCircles(worn, data, arcanaOf(2)), totals: sourceTable(worn, data).totals })];
}));
const text = (html) => html.replace(/<[^>]*>/g, '');

test('both parts are shown at once, each with the weapon set that holds its weapon', () => {
  const both = [held(10, WAND), held(11, INSTRUMENT)];
  for (const [weaponSet, music, debuff] of [['I', '素質資訊是武器組 I 的數字', ''], ['II', '', '素質資訊是武器組 II 的數字']]) {
    const { party, s } = page(both, { ui: { weaponSet } });
    assert.deepEqual([party.music, party.debuff].map(at), [['目前穿著', 'II', true, false], ['目前穿著', 'I', true, false]]);
    assert.deepEqual([party.music.groups[0].from.apart, party.debuff.groups[0].from.apart], [music, debuff]);
    for (const html of [s.overview, s.rates]) for (const t of ['<h3>音樂增益</h3>', '<h3>回復與破防</h3>']) assert.ok(html.includes(t), t);
    for (const t of ['武器組 I<', '武器組 II<', `>${music || debuff}<`]) assert.ok(s.rates.includes(t) && !s.overview.includes(t), t);
    assert.ok(s.rates.includes('天籟') && s.rates.includes('不協和音') && s.overview.includes('<span>聖詠者</span>'));
  }
});

test('a part has the same numbers whichever weapon set is chosen', () => {
  const gear = healer();
  gear.items.push(held(11, INSTRUMENT, 'IMRBT:1:5;IMRBV:f:10;'));
  const rowsOf = (weaponSet) => buildModel(gear, data, { ...freshUi(), weaponSet }).party.map((p) => p.groups.flatMap((g) => g.rows));
  assert.deepEqual(rowsOf('I'), rowsOf('II'));
  assert.ok(rowsOf('I').every((r) => r.length > 5));
});

test('with the same weapon in both sets the better one counts, whichever is chosen', () => {
  const twice = [held(10, INSTRUMENT), held(11, INSTRUMENT, 'IMRBT:1:5;IMRBV:f:10;')];
  const read2 = (weaponSet) => page(twice, { ui: { weaponSet } }).party.music;
  // The quality of the instrument is only in the damage and the magic attack, so of the equal rest weapon set I counts.
  for (const weaponSet of ['I', 'II']) {
    const { groups } = read2(weaponSet);
    assert.deepEqual(groups.map((g) => [g.from.weaponSet, g.rows.map((r) => r.key)[0], g.durations.length]), [['II', 'battleMax', 2], ['I', 'marchMove', 1]]);
  }
});

test('a part without its weapon has one line with the reason, and the other one is as usual', () => {
  const { party, s } = page([held(10, WAND), held(11, SWORD)]);
  assert.deepEqual([party.music.groups, party.music.reason], [[], '目前穿著的武器組 I、II 的主手都不是樂器。']);
  assert.ok(s.rates.includes('不協和音') && !s.rates.includes('天籟') && !s.rates.includes('魔法陣組合'));
  for (const html of [s.overview, s.rates]) assert.equal(html.split('主手都不是樂器').length, 2);
  const none = page([held(10, SWORD), held(12, INSTRUMENT)]);
  assert.deepEqual(none.model.party.map((p) => p.groups), [[], []]);
  assert.ok(none.s.overview.includes('主手都不是治癒魔杖') && none.s.overview.includes('生命的帳幕傷害減少率'));
  assert.equal(buildModel(character(8, [held(10, WAND)]), data, freshUi()).party, null, 'other arcanas have no parts');
});

test('a weapon that is not worn comes from the best extra set of the ranking, with the same numbers', () => {
  const sets = extraSets(-1, extra(1, [5, INSTRUMENT]), extra(3, [5, INSTRUMENT, 'IMRBT:1:5;IMRBV:f:10;']), extra(6, [5, WAND]));
  const TEN = [10, 0, 0, 0, 0, 0];
  const panel = { charType: 10002, level: 1, limits: { int: 0 }, parts: { str: TEN, int: [900, 0, 0, 0, 0, 0], dex: TEN, will: TEN, luck: TEN, base: { mana: 0 } } };
  const { party, model, s } = page([held(10, WAND)], { more: { ...sets, panel } });
  assert.deepEqual(at(party.debuff), ['原裝備', 'I', true, true]);
  assert.deepEqual(party.music.groups.map(from), [['第 4 組', 'I', false, false], ['第 2 組', 'I', false, false]], 'the march has no use for the quality');
  const ranked = Object.fromEntries(model.comparison.items.map((i) => [i.key, i.entries]));
  const values = rowsIn(party.music);
  assert.deepEqual([ranked.battle[0].name, ranked.battle[0].score], ['第 4 組', values.battleMax.values[2]]);
  for (const [key, row] of [['vivace', 'vivaceMagic'], ['march', 'marchMove']]) assert.equal(ranked[key][0].score, values[row].values[2]);
  assert.ok(ranked.discord[0].score > 0);
  assert.equal(ranked.discord.find((e) => e.name === '原裝備').score, rowsIn(party.debuff)['discord:pulse'].values[1]);
  assert.ok(s.rates.includes('第 4 組') && s.rates.includes('素質資訊是目前穿著的數字'));
});

test('of equal sets the lowest number is taken, and each song goes to its own best set before what is worn', () => {
  assert.equal(page([held(10, SWORD)], { more: extraSets(-1, extra(4, [5, INSTRUMENT]), extra(2, [5, INSTRUMENT])) }).party.music.groups[0].from.name, '第 3 組');
  // Set 5 has the pieces of 戰場的序曲 and set 6 those of 進行曲, which also last longer: made up like the rest.
  const sets = extraSets(-1, extra(4, [5, INSTRUMENT], [1, 2200204]), extra(5, [5, INSTRUMENT], [2, 2400079]));
  const { party, model, s, o } = page([held(10, INSTRUMENT)], { more: sets });
  const { groups } = party.music;
  assert.deepEqual(groups.map((g) => [g.from.name, g.durations.map((d) => d.skill)]), [['第 5 組', [53101]], ['原裝備', [53103]], ['第 6 組', [53106]]]);
  const all = compareAll(model);
  for (const g of groups) for (const d of g.durations) assert.equal(d.seconds, all[g.from.index].durations.find((x) => x.skill === d.skill).seconds);
  for (const [skill, row] of [[53101, 'battleMax'], [53103, 'vivaceMagic'], [53106, 'marchMove']]) {
    const best = Math.max(...Object.values(all).map((p) => byKey(p.rows)[row].values[2]));
    assert.equal(rowsIn(party.music)[row].values[2], best, skill);
  }
  // Only the speed of the player ranks the march, and that of the pets is of the same gear.
  assert.deepEqual(model.arcana.ranking.find((r) => r.key === 'march').keys, ['marchMove']);
  assert.equal(rowsIn(party.music).marchPet.values[2], byKey(all[groups[2].from.index].rows).marchPet.values[2]);
  for (const name of ['第 5 組', '原裝備', '第 6 組']) assert.ok(s.rates.includes(name) && !s.overview.includes(name), name);
  const songs = s.overview.split('<h3>音樂增益</h3>')[1].split('</section>')[0];
  assert.deepEqual([songs.split('<ul').length - 1, songs.split('<li>').length - 1, songs.split('不完整').length - 1], [1, 4, 1], 'one list, whatever gear they are of');
  assert.equal(s.rates.split('代碼沒有魔法陣資料').length, 2, 'said once for all songs');
  assert.ok(o.party[0].groups.every((g) => g.tiles.length));
});

test('what a song lacks is only told of the set it is taken from', () => {
  const { party } = page([held(10, INSTRUMENT)], { more: extraSets(-1, extra(4, [5, INSTRUMENT], [1, 2200204])) });
  assert.ok(party.music.groups.every((g) => g.makeup.length && !g.makeup.some((m) => m.name.includes('進行曲') && !g.durations.some((d) => d.skill === 53106))));
});

test('the set in use is named, and its originals can give the other part', () => {
  // The items of the set in use are the originals: the wand is what was taken off.
  const { party } = page([held(10, INSTRUMENT)], { more: extraSets(2, extra(2, [5, WAND])) });
  assert.deepEqual([at(party.music), at(party.debuff)], [['第 3 組', 'I', true, true], ['原裝備', 'I', false, false]]);
});

test('extra sets that do not help are told in the same line', () => {
  assert.equal(page([held(10, WAND)], { more: extraSets(-1, extra(1, [5, SWORD])) }).party.music.reason, '目前穿著的武器組 I、II 與額外裝備欄的主手都不是樂器。');
  assert.equal(page([held(10, WAND)], { more: extraSets(undefined, extra(1, [5, INSTRUMENT])) }).party.music.reason, '目前穿著的武器組 I、II 的主手都不是樂器。代碼沒有讀到使用中的是哪一組，無法還原各組的裝備。');
});

test('the source table has the healing of the chosen weapon set only, and says where else it is', () => {
  const total = (items, options) => text(page(items, options).s.total);
  const both = [held(10, WAND), held(11, INSTRUMENT)];
  assert.ok(total(both).includes('治癒效果是') && !total(both).includes('切換過去'));
  assert.ok(total(both, { ui: { weaponSet: 'II' } }).includes('治癒效果用武器組 I 計算，切換過去就會列出這一欄。'));
  assert.ok(total([held(10, INSTRUMENT)], { more: extraSets(-1, extra(1, [5, WAND])) }).includes('治癒效果用第 2 組計算，沒有列在這張表。'));
  assert.ok(!total([held(10, INSTRUMENT)]).includes('治癒效果用'));
});

test('the key of the music charm is one a code may hold', () => assert.ok(TOTEM_KEYS.test('IMITMBB')));

test('a skill without its numbers, not learned or not loaded, has no seconds instead of NaN', () => {
  const ui = { ...freshUi(), isOpen: () => true };
  const shownOf = (rowsOf) => Object.values(renderSections(buildModel(healer(), tables(rowsOf), ui), ui)).join('');
  for (const ids of [[59004], [59005], [59002], [59009], Object.keys(RANKS).map(Number)]) {
    const left = rows();
    left.skill_rank = left.skill_rank.filter((r) => !ids.includes(r.skill_id));
    assert.doesNotMatch(shownOf(left), /NaN|undefined/, String(ids));
  }
  assert.match(shownOf(rows()), /持續 10 秒/);
});
