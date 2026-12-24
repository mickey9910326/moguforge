// 聖詠者: the weapon in the main hand tells the way of playing, and each has numbers of its own. Codes and tables are made up;
// the vars are those of tw v175. Expected values are worked out by hand; the ones marked (game) are from a tooltip of the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { pickCircles } from '../public/_shared/gear/circles.js';
import { TOTEM_KEYS } from '../public/_shared/gear/keys.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { styleOf } from '../public/_shared/gear/styles.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { weaponUse } from '../public/_shared/gear/weapon-use.js';
import { byKey, character, circle, circlesOf, erg, glove, held, rank, reforge, relic, relicOption, rune, set, setItem, tables } from './fixtures/gear/fake.mjs';

const WAND = 1650001;
const INSTRUMENT = 45145;
const SWORD = 1000059;
// The same change of hands as the one line in arcana/bishop.js.
const WEAPON_OF = { debuff: WAND, music: INSTRUMENT };

const SYNC = { class_id: 2, arcana_level: 10, var1: 10, var3: 300, var5: 7, var10: 3, var15: 50, var17: 200, var20: 10 };
const RANKS = { 30006: 18, 30008: 15, 10003: 15, 53200: 15, 10006: 15, 53101: 15, 53103: 15, 53106: 15, 59000: 15, 59001: 15, 59002: 15, 59004: 15, 59009: 15 };
const rows = () => ({
  arcana: [{ class_id: 2, local_name: '聖詠者' }],
  arcana_level: [SYNC],
  skill_rank: [
    rank(30006, 18, { var1: 97, var2: 5, var3: 106 }), rank(30006, 15, { var1: 78, var2: 5, var3: 91 }), rank(30008, 15, { var1: 205, var9: 227 }),
    rank(10003, 15, { var9: 15 }), rank(53200, 15, { var1: 15 }), rank(10006, 15, { var5: 10, var6: 30 }),
    rank(53101, 15, { var3: 30000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 30000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }),
    rank(53106, 15, { var3: 120000, var5: 12, var6: 9 }),
    rank(59000, 15, { var1: 800, var4: 700 }), rank(59001, 15, { var1: 500, var11: 250 }), rank(59002, 15, { var1: 50, var4: 300000 }),
    rank(59004, 15, { var6: 200, var10: 15000 }), rank(59009, 15, { var5: 7, var6: 180000, var11: 0.005, var12: 0.001, var14: 200, var15: 500 }),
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
    { ego_ability_id: 200103, local_name: '精靈控制', description: '治癒,組隊治癒最大恢復量增加主人魔力(基礎)的[2%](最多[*3])', max_level: 5 }],
  optionset: [{ ...relicOption(73004, 59001, 14, 100), option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.01, 59001, 14, 100);' }, { ...relicOption(73005, 59004, 10, 0.001), option_list: ': : SetSkillVarOnEquip(relic_of_murias, 500, 59004, 10, 0.001);' }],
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
const read = (gear, { weaponSet = 'I', totals = TOTALS, tablesOf = data, circles } = {}) => styleOf(gear, tablesOf, { weaponSet, totals, circles: circles ?? pickCircles(gear, tablesOf, arcanaOf(2)) });
const part = (made, name) => made.makeup.find((m) => m.name === name)?.parts;

test('weapons are told apart by id, new ones and old ones', () => {
  assert.deepEqual([40090, 40821, 1650001, 1650006].map(weaponUse), Array(4).fill('healingWand'));
  assert.deepEqual([40004, 40018, 45145, 143022, 1080048, 1080069].map(weaponUse), Array(6).fill('instrument'));
  // 5100369 is a material with healing_wand in its category; 1230010 a staff; 40038 another wand.
  assert.deepEqual([5100369, 1230010, 40038, SWORD, 1070014, 'constructor', undefined].map(weaponUse), Array(7).fill(null));
});

test('the main hand of the chosen weapon set decides, and nothing else is guessed', () => {
  const gear = bishop([held(10, WEAPON_OF.debuff), held(11, WEAPON_OF.music)]);
  assert.deepEqual([read(gear), read(gear, { weaponSet: 'II' })].map((s) => [s.key, s.name]), [['debuff', '破防'], ['music', '音樂']]);
  const sword = read(bishop([held(10, SWORD), held(12, INSTRUMENT)]));
  assert.deepEqual([sword.key, sword.name, sword.rows, sword.reason], [null, null, [], '主手不是治癒魔杖也不是樂器，看不出是破防還是音樂。']);
  assert.equal(read(bishop([])).reason, '主手沒有武器，看不出是破防還是音樂。');
  assert.equal(styleOf(character(8, [held(10, WAND)]), data, { totals: TOTALS }), null, 'other arcanas have no styles');
});

/** The character of the iruneko sample 20260921_tw168_0x00005209_4, with the same sources. */
const healer = () => bishop([
  held(10, WAND, 'IMRBT:1:7;IMRBV:f:112;IMEET:1:1;IMEWSI:2:20;IMEEL:2:50;', {
    special: { type: 1024, level: 7 }, upgradeEffects: [{ code: 281, value: 20 }, { code: 281, value: 10 }], blessEffects: [{ code: 247, value: 40 }] }),
  { pocket: 6, item: { id: 9, metadata: '', metalware: [{ id: 1, level: 97 }, { id: 2, level: 19 }], suffixEffects: [{ code: 247, value: 7 }] } },
  held(7, 2400488)], {
  egoWeapons: [{ pocket: 10, type: 20, options: '101:5,102:5,103:5' }],
  totems: [{ item: { id: 5160467, metadata: 'IMITHE:f:10;' } }],
  panel: { charType: 10002, level: 1, parts: { base: { mana: 3237 } }, limits: {} },
  profile: { titles: { titleId: 10089, optionTitleId: 9180 }, multiClass: { currentClassId: 2, classes: [{ classId: 2, arcanaLevel: 10 }] } } });

test('the discord of 音波的洗禮 is the one of the tooltip (game)', () => {
  const made = read(healer());
  assert.deepEqual(made.missing, []);
  // Without magic attack 1181.7 and 1148.4, int 2835 x 10% = 283.5, less 323: 2290.6.
  assert.deepEqual(part(made, '不協和音的恢復量').map(([, v]) => v), [1181.7, 1148.4, 283.5, -323]);
  const { defence, protection } = byKey(made.rows);
  assert.deepEqual([defence.values, protection.values], [[13.45, 68], [3.09, 16]]); // each layer; 5 layers: 67.27 and 15.45, rounded up
  assert.equal(defence.note, '最多 5 層，180 秒');
});

test('healing has the magic attack in it, from the least to the most', () => {
  const { heal, party } = byKey(read(healer()).rows);
  // most: ⌊(⌊106 + 97 + 10 + 1000 x 0.015⌋ + 15 + 20 + 5) x 1.2⌋ = 321, x 3.9; least: ⌊97 + 107 + 12⌋ = 216, x 3.9
  assert.deepEqual(heal.values, [842.4, 1251.9]);
  // most: ⌊227 + 57.5 + 20⌋ + 15 + 20 = 339, x 3.6; least: ⌊205 + 57.5 + 16⌋ = 278, x 3.6
  assert.deepEqual(party.values, [1000.8, 1220.4]);
});

test('dark erg, runes, awakening and a dropped material count in the healing', () => {
  const gear = healer();
  gear.items[0].item.metadata += 'IMDEET:1:1;IMDEEL:2:50;';
  gear.ogham = [{ slot: 1, kind: 1, level: 5, options: [1] }];
  const { heal, party } = byKey(read(gear).rows);
  assert.equal(heal.values[1], Math.round((Math.floor((228 + 10 + 40) * 1.2)) * 391.5) / 100); // ⌊333.6⌋ x 3.915
  assert.equal(party.values[1], 1225.49); // 339 x 3.615 = 1225.485
  const awake = tables({ ...rows(), arcana_awakening_level: [{ awakening_level: 50, exp: 0 }], arcana_awakening_bonus: [{ class_id: 2, awakening_level: 50, healing: 200 }] });
  const old = healer();
  old.profile.multiClass.classes[0].awakeningExp = 5;
  assert.equal(byKey(read(old, { tablesOf: awake }).rows).heal.values[1], 1316.1); // 321 x 4.1
});

test('the healing of the arcana skills says what is not in it', () => {
  const gear = healer();
  gear.items.push(relic(32, 73004, 6), relic(33, 73005, 1500));
  gear.ogham = [{ slot: 1, kind: 1, level: 5, options: [2] }];
  const { hand, echo, voice, pulse, sonic } = byKey(read(gear).rows);
  assert.deepEqual([hand.values, hand.note], [[null, 800], '另依治癒的回復量增加，還算不出來']);
  assert.deepEqual([echo.values, echo.note], [[null, 500], '另依組隊治癒的回復量增加，還算不出來；遺物 +6%']);
  assert.deepEqual([voice.values, voice.note], [[null, 120], '每秒，持續 300 秒']); // (50 + 10 + 20) x 1.5
  assert.deepEqual([pulse.values, pulse.note], [[null, 200], '每秒，持續 16.5 秒']);
  assert.deepEqual([sonic.values, sonic.note], [[null, 500], '被擊中的敵人周圍，生命比例最低的隊友']);
});

test('an unknown magic attack or intellect leaves out only what needs it', () => {
  const made = read(healer(), { totals: { int: { value: null }, magicAttack: { value: null } } });
  const { heal, defence } = byKey(made.rows);
  assert.deepEqual([heal.values, defence.values], [[null, null], [null, null]]);
  assert.deepEqual(made.missing, ['魔法攻擊力', '智力']);
});

const player = (more = {}) => bishop([
  held(10, INSTRUMENT, 'IMRBT:1:5;IMRBV:f:10;', { special: { type: 512, level: 8 }, upgradeEffects: [{ code: 113, value: 2 }] }),
  { pocket: 6, item: { id: 9, metadata: '', metalware: [{ id: 3, level: 5 }, { id: 4, level: 4 }, { id: 5, level: 2 }], suffixEffects: [{ code: 113, value: 3 }] } }],
{ magicCircles: circlesOf([266, 10]), ...more });

test('the songs by quality of the performance', () => {
  const made = read(player());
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
  assert.deepEqual(part(made, '樂器與遺物'), [['特殊改造', 5.5], ['樂器品質', 10], ['遺物', 0.3], ['圖騰', 0.5]]);
  assert.deepEqual(made.durations.map((d) => d.seconds), [367, 352, 442]); // + 10 of the boots + 12 of the coin
});

test('a sum of ratios that makes the best performance certain is told', () => {
  const withRatio = (id, level) => { const gear = player(); gear.items.push({ pocket: 16, item: { id: 8, metadata: '', metalware: [{ id, level }] } }); return read(gear); };
  assert.equal(read(player()).certain, null);
  assert.equal(withRatio(6, 12).certain, 'wonder');
  assert.equal(withRatio(6, 11).certain, null);
  assert.equal(withRatio(7, 35).certain, 'excellent');
});

test('what the code or the tables lack is said, not taken for 0', () => {
  const old = player({ magicCircles: undefined, ranks: { ...RANKS, 10003: undefined } });
  delete old.items[0].item.upgradeEffects;
  old.totems = [{ item: { id: 5160468, metadata: '' } }];
  assert.deepEqual(read(old).missing, ['裝備的改造效果', '圖騰的音樂效果', '魔法陣']);
  const low = bishop([held(10, INSTRUMENT, '', { upgradeEffects: [{ code: 113, value: 1 }] })], { ranks: { 53101: 15 }, magicCircles: circlesOf() });
  assert.deepEqual(read(low).assumed, ['技能10003', '技能53200', '技能10006', '技能53103', '技能53106']);
});

test('the overview and the sections show the style, and the general stats when there is none', () => {
  const page = (items, ui = {}) => { const gear = bishop(items); const u = { ...freshUi(), isOpen: () => true, ...ui }; const model = buildModel(gear, data, u); return { o: overviewOf(model), s: renderSections(model, u) }; };
  const both = [held(10, WAND), held(11, INSTRUMENT)];
  const debuff = page(both);
  assert.equal(debuff.o.style.name, '破防');
  assert.ok(debuff.s.overview.includes('<span>聖詠者・破防</span>') && debuff.s.overview.includes('<h3>回復與破防</h3>'));
  assert.ok(debuff.s.rates.includes('不協和音') && !debuff.s.rates.includes('這個秘法還沒支援'));
  const music = page(both, { weaponSet: 'II' });
  assert.ok(music.s.overview.includes('<span>聖詠者・音樂</span>') && music.s.overview.includes('<h3>音樂增益</h3>'));
  assert.ok(music.s.rates.includes('優秀') && music.s.rates.includes('天籟') && !music.s.rates.includes('不協和音'));
  const none = page([held(10, SWORD)]);
  assert.ok(none.s.overview.includes('<span>聖詠者</span>') && none.s.overview.includes('主手不是治癒魔杖也不是樂器') && none.s.overview.includes('魔法攻擊力'));
  assert.ok(none.s.rates.includes('主手不是治癒魔杖也不是樂器'));
});

test('the key of the music charm is one a code may hold', () => assert.ok(TOTEM_KEYS.test('IMITMBB')));
