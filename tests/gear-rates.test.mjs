import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { baseRate, rateFormula, rateRows } from '../public/_shared/gear/rates.js';
import { mergeFormulas } from '../public/_shared/gear/view.js';

// tw v175 rows, texts shortened.
const rank = (skill_id, skill_level, vars, effect_description) => ({ skill_id, skill_level, race: 'base', ...vars, effect_description });
const reforge = (ability_id, ability_code, step) => ({ ability_id, ability_code, name: ability_code, initial_value: step, value_per_level: step, standard: 1 });
const data = buildGearData({
  skill_rank: [
    rank(54303, 15, { var2: 1300 }, '傷害值倍率1300%'), rank(54303, 18, { var2: 1625 }, '傷害值倍率1625%'),
    rank(54307, 15, { var2: 100, var8: 600, var9: 120 }, '每1發傷害值倍率100%\\n每1發傷害值倍率增加120%\\n最大傷害值倍率限制600%'),
    rank(54306, 15, { var2: 192, var3: 4 }, '傷害值倍率768%'), rank(54305, 15, { var1: 4, var2: 300 }, '傷害值倍率1200%'),
    rank(59121, 15, { var3: 6 }, '以基本傷害的600% + 十字槍擊傷害'), rank(59122, 15, { var3: 4 }, '以基本傷害的500%'),
    rank(54103, 15, { var1: 840 }, '傷害值倍率840%'), rank(54103, 18, { var1: 1020 }, '傷害值倍率1020%'),
    rank(54105, 15, { var1: 2580, var5: 100 }, '首次被擊傷害值倍率2580%\\n之後被擊傷害值倍率100%'),
    rank(54101, 15, { var1: 392, var4: 392, var5: 560 }, '傷害值倍率1344%(392%+392%+560%)'),
  ],
  metalware_ability: [reforge(5410301, 'SkillVar1:54103', 5), reforge(5410501, 'SkillVar1:54105', 8), reforge(3006, 'marionette_smash_damage', 3), reforge(5430702, 'SkillVar2:54307', 1), reforge(5430708, 'SkillVar8:54307', 5)],
  erg_weapon_ability: [{ weapon_set_id: 4, is_dark: 1, erg_type_id: 1, erg_level: 38, base_var1: 266 }, { weapon_set_id: 4, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 150 },
    { weapon_set_id: 1, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 20, add_var2: 80 }, { weapon_set_id: 1, is_dark: 1, erg_type_id: 1, erg_level: 23, base_var1: 13.8 }],
  ogham_ability: [{ ogham_ability_id: 1520, ability_code: 'SkillVar1:54103', value: 10, description: '第四幕傷害值倍率增加[*1] %' }, { ogham_ability_id: 7, ability_code: 'SkillVar3:59121', value: 0.27, description: '重裝武力傷害值倍率增加[*100] %' }],
  optionset: [{ optionset_id: 73020, description: '重裝武力傷害增加{0}%', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.4, 59121, 3, 100);' }],
});
const by = (rows) => Object.fromEntries(rows.map((r) => [r.key, r]));
const worn = (pocket, metalware, metadata = '') => ({ pocket, item: { id: 1, metalware, metadata } });
const gun = {
  profile: { multiClass: { currentClassId: 7 } }, skillRanks: { 54303: 15, 54307: 15, 54306: 15, 54305: 15, 59121: 15, 59122: 15 },
  items: [worn(6, [{ id: 5430702, level: 12 }, { id: 5430708, level: 2 }]), worn(7, [{ id: 5430702, level: 5 }]), worn(11, [{ id: 5430702, level: 20 }]),
    { pocket: 10, item: { id: 1270029, metalware: [], metadata: 'IMEET:1:1;IMEEL:2:50;IMEWSI:2:1;IMDEET:1:1;IMDEEL:2:23;' } }, { pocket: 32, item: { id: 3600007, metadata: 'IMROM:4:73020;', relicEffects: [{ code: 2558, value: 400 }] } }],
  ogham: [{ kind: 1, slot: 1, options: [7] }],
};

test('base rates come from the official text of that rank', () => {
  assert.deepEqual(baseRate(data, 54303, 15), { hit: 1300 });
  assert.deepEqual(baseRate(data, 54307, 15), { hit: 100, cap: 600, chain: 120 });
  assert.deepEqual([baseRate(data, 54306, 15), baseRate(data, 54305, 15)], [{ hit: 192 }, { hit: 300 }]);
  assert.deepEqual([baseRate(data, 54103, 15), baseRate(data, 54103, 18)], [{ hit: 840 }, { hit: 1020 }]);
  assert.equal(baseRate(data, 59122, 15), null); // 400 is not in the text
  assert.equal(baseRate(data, 54303, 3), null);
});

test('gunslinger rows: reforge sums over worn items, circle on the cap row, relic and ogham by skill', () => {
  const rows = rateRows(gun, data, { weaponSet: 'I', manual: { circleBulletCap: 50 } });
  assert.deepEqual(rows.map((r) => r.key), ['cross', 'bulletHit', 'bulletCap', 'charge', 'retreat', 'artillery', 'cannon', 'scope', 'eye']);
  const r = by(rows);
  assert.deepEqual([r.bulletHit.reforge, r.bulletHit.reforgeLevel, r.bulletHit.circle, r.bulletHit.erg, r.bulletHit.total], [17, 17, 0, 13.8, 156.96]);
  assert.deepEqual([r.bulletCap.reforge, r.bulletCap.circle, r.bulletCap.total], [10, 50, 792]);
  assert.deepEqual([r.artillery.base, r.artillery.ogham, r.artillery.relic, r.artillery.total], [600, 27, 400, 1027]);
  assert.deepEqual([r.cannon.base, r.cannon.total], [null, null]);
});

test('the bonus of the gun itself multiplies the finished rate, the bullet cap included; erg is added', () => {
  const r = by(rateRows(gun, data, {}));
  assert.deepEqual([r.charge.erg, r.charge.weapon, r.charge.total], [80, 20, 326.4]); // (192 + 80) * 1.2
  assert.deepEqual([r.bulletHit.weapon, r.bulletCap.weapon, r.bulletCap.total], [20, 20, 732]); // (600 + 10) * 1.2
  assert.deepEqual([r.retreat.weapon, r.retreat.total], [0, 300]);
  const other = { ...gun, items: gun.items.map((e) => (e.pocket === 10 ? { ...e, item: { ...e.item, id: 1270001 } } : e)) };
  const o = by(rateRows(other, data, {}));
  assert.deepEqual([o.bulletHit.weapon, o.bulletHit.total, o.charge.total], [0, 130.8, 272]);
});

test('槍手之眼 raises the damage by 5% of the bullet cap, with what the gun multiplies by and without the sync', () => {
  const d = buildGearData({ skill_rank: [rank(54307, 15, { var2: 100, var8: 600, var9: 120 }, '100% 120% 600%'), rank(59124, 15, { var3: 1, var4: 0.05 }, '以100%的傷害攻擊目標 倍率限制的5%'), rank(59124, 14, { var3: 1, var4: 0.04 }, '100% 4%')],
    metalware_ability: [reforge(5430708, 'SkillVar8:54307', 5)], arcana_level: [{ class_id: 7, arcana_level: 10, var4: 10, description: '幻變槍手技能傷害增加{3}%' }] });
  const at = { ...gun, profile: { multiClass: { currentClassId: 7, classes: [{ classId: 7, arcanaLevel: 10 }] } }, skillRanks: { ...gun.skillRanks, 59124: 15 } };
  const eye = (gear, manual = {}) => by(rateRows(gear, d, { manual })).eye;
  assert.deepEqual([eye(at).total, eye(at).combined], [5, 36.6]); // (600 + 10) * 1.2 * 5%
  assert.equal(eye(at, { circleBulletCap: 50 }).combined, 39.6);
  assert.equal(eye({ ...at, skillRanks: { ...at.skillRanks, 59124: 14 } }).combined, 29.28);
});

test('every row lists what it is made of, and whether the game client shows how the parts combine', () => {
  const r = by(rateRows(gun, data, { manual: { circleBulletCap: 50 } }));
  assert.equal(rateFormula(r.charge), '（技能 192＋聚能 80）× 武器 1.2');
  assert.equal(rateFormula(r.bulletCap), '（技能 600＋細工 10＋魔法陣 50）× 武器 1.2');
  assert.equal(rateFormula(r.artillery), '技能 600＋歐甘 27＋遺物 400');
  assert.equal(rateFormula(r.retreat), '技能 300');
  assert.equal(rateFormula(r.cannon), null);
  assert.deepEqual([r.charge.fromClient, r.bulletHit.fromClient, r.bulletCap.fromClient, r.retreat.fromClient, r.cross.fromClient], [true, true, true, true, false]);
});

test('the gait of the puppeteer takes its ogham bonus', () => {
  const d = buildGearData({ skill_rank: [rank(59162, 15, { var1: 3 }, '300%')], ogham_ability: [{ ogham_ability_id: 2070, ability_code: 'SkillVar7:59162', value: 0.5, description: '律動步伐傷害值倍率增加[*100] %' }] });
  const g = { profile: { multiClass: { currentClassId: 9 } }, skillRanks: { 59162: 15 }, ogham: [{ kind: 1, slot: 1, options: [2070] }] };
  const r = by(rateRows(g, d, {})).gait;
  assert.deepEqual([r.ogham, r.total], [50, 350]);
});

test('the other weapon set brings its own reforges and no erg', () => {
  const r = by(rateRows(gun, data, { weaponSet: 'II' }));
  assert.deepEqual([r.bulletHit.reforge, r.bulletHit.erg], [37, 0]);
});

test('no rank in the code: the highest rank, marked as assumed; the player can pick another', () => {
  const g = { ...gun, skillRanks: undefined };
  assert.deepEqual([by(rateRows(g, data, {})).cross.base, by(rateRows(g, data, {})).cross.assumedRank], [1625, true]);
  const picked = by(rateRows(g, data, { ranks: { 54303: 15 } })).cross;
  assert.deepEqual([picked.base, picked.assumedRank], [1300, false]);
});

test('puppeteer: act 7 worked example from iruneko, act 2 reforge on every hit', () => {
  const g = { profile: { multiClass: { currentClassId: 9 } }, skillRanks: { 54103: 18, 54105: 15, 54101: 15 }, ogham: [{ options: [1520] }],
    items: [worn(10, [{ id: 5410501, level: 19 }, { id: 5410301, level: 9 }, { id: 3006, level: 20 }], 'IMEET:1:1;IMEEL:2:50;IMDEET:1:1;IMDEEL:2:38;IMEWSI:2:4;'), worn(17, [{ id: 5410301, level: 3 }])] };
  const r = by(rateRows(g, data, { weaponSet: 'I' }));
  assert.equal(r.act7First.total, 2580 + 152 + 266);
  assert.deepEqual([r.act7Rest.total, r.act7Rest.erg], [100, 0]);
  assert.deepEqual([r.act4.reforge, r.act4.ogham, r.act4.total], [60, 10, 1090]);
  assert.deepEqual([r.act2a.total, r.act2b.total, r.act2c.total], [452, 452, 620]);
  assert.equal(r.finale.total, null);
});

test('a handle raises the final damage of every hit of act 2; other handles do not', () => {
  const g = (id) => ({ profile: { multiClass: { currentClassId: 9 } }, skillRanks: { 54101: 15 }, items: [{ pocket: 10, item: { id, metalware: [{ id: 3006, level: 20 }], metadata: '' } }] });
  const r = by(rateRows(g(1070014), data, {}));
  assert.deepEqual([r.act2a.total, r.act2b.total, r.act2c.total], [542.4, 542.4, 744]); // iruneko: (392 + 60) and (560 + 60), times 1.2
  assert.equal(rateFormula(r.act2a), '（技能 392＋細工 60）× 武器 1.2');
  assert.equal(by(rateRows(g(1070002), data, {})).act2a.total, 452);
});

test('an active set raises the final damage of its skill, after everything else', () => {
  const set = (id, threshold_points) => ({ set_element_id: id, name: `set${id}`, local_name: `套裝${id}`, threshold_points, condition_id: id });
  const d = buildGearData({ skill_rank: [rank(54105, 15, { var1: 2580, var5: 100 }, '2580% 100%'), rank(54306, 15, { var2: 192, var3: 4 }, '768%')],
    set_element: [set(233, 5), set(125, 5), set(184, 5)], item_set_element: [[1, 233, 5], [1, 125, 5], [2, 184, 4]].map(([item_id, set_element_id, n]) => ({ item_id, set_element_id, element_name: `set${set_element_id}`, points_min: n, points_max: n })) });
  const of = (cls, skill, items) => rateRows({ profile: { multiClass: { currentClassId: cls } }, skillRanks: { [skill]: 15 }, items: items.map((id, i) => ({ pocket: 5 + i, item: { id, metadata: '' } })) }, d, {});
  const act7 = by(of(9, 54105, [1])).act7First;
  assert.deepEqual([act7.sets, act7.total, rateFormula(act7)], [10, 2838, '（技能 2580）× 套裝 1.1']);
  const charge = by(of(7, 54306, [1, 2])).charge; // 184 lacks a point
  assert.deepEqual([charge.sets, charge.total], [15, 220.8]);
  assert.equal(by(of(9, 54105, [2])).act7First.total, 2580);
});

test('a rate says which game data it lacks, instead of taking it as 0', () => {
  const erg = (rows) => ({ erg_weapon_ability: rows });
  const base = { skill_rank: [rank(54307, 15, { var2: 100, var8: 600, var9: 120 }, '100% 120% 600%'), rank(54306, 15, { var2: 192, var3: 4 }, '768%'), rank(54305, 15, { var1: 4, var2: 300 }, '1200%')], item_set_element: [{ item_id: 5, set_element_id: 1, points_min: 1, points_max: 1, element_name: 'x' }] };
  const full = [{ weapon_set_id: 1, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 20, add_var2: 80 }, { weapon_set_id: 1, is_dark: 1, erg_type_id: 1, erg_level: 23, base_var1: 13.8 }];
  const gunner = { ...gun, items: gun.items.filter((e) => e.pocket === 10), ogham: [] };
  const of = (more, g = gunner) => by(rateRows(g, buildGearData({ ...base, ...more }), {}));
  const lacks = (r) => [r.bulletHit.missing, r.bulletCap.missing, r.charge.missing, r.retreat.missing];
  assert.deepEqual(lacks(of(erg(full))), [[], [], [], []]);
  assert.deepEqual(lacks(of({})), [['黑暗聚能 23 級的數值'], [], ['聚能 50 級的數值'], []]);
  assert.deepEqual(lacks(of(erg(full.map(({ add_var2, base_var1, ...r }) => r)))), [['黑暗聚能 23 級的數值'], [], ['聚能 50 級的數值'], []]);
  // The column is there, only this level has no such effect.
  const low = { ...gunner, items: [{ pocket: 10, item: { id: 1270029, metadata: 'IMEET:1:1;IMEEL:2:10;IMEWSI:2:1;' } }] };
  assert.deepEqual(lacks(of(erg([...full, { weapon_set_id: 1, is_dark: 0, erg_type_id: 1, erg_level: 10, base_var1: 4 }]), low)), [[], [], [], []]);
  const all = (text) => [[text], [text], [text], [text]];
  assert.deepEqual(lacks(of(erg(full), { ...gunner, items: [...gunner.items, worn(6, [{ id: 5430702, level: 3 }])] })), all('細工 #5430702'));
  assert.deepEqual(lacks(of(erg(full), { ...gunner, ogham: [{ kind: 1, slot: 1, options: [7] }] })), all('歐甘 #7'));
  // A gun that is not in the table of v175 adds nothing of its own.
  const other = of(erg(full), { ...gunner, items: [{ pocket: 10, item: { ...gunner.items[0].item, id: 1270048 } }] });
  assert.deepEqual([lacks(other), other.charge.weapon], [[[], [], [], []], 0]);
});

test('a rate without the numbers of its skill says so; an unlearned skill lacks nothing', () => {
  const of = (rows, skillRanks) => { const r = by(rateRows({ profile: { multiClass: { currentClassId: 7 } }, skillRanks, items: [] }, buildGearData({ skill_rank: rows }), {})).retreat; return [r.total, r.missing]; };
  const row = rank(54305, 15, { var1: 4, var2: 300 }, '1200%');
  const { var2, ...noColumn } = row;
  const lacks = [null, ['技能 #54305 的數值']];
  assert.deepEqual(of([row], { 54305: 15 }), [300, []]);
  assert.deepEqual([of([noColumn], { 54305: 15 }), of([], { 54305: 15 }), of([], {})], [lacks, lacks, lacks]);
  assert.deepEqual(of([row], { 54305: 0 }), [null, []]);
});

test('unsupported arcana returns null', () => {
  assert.equal(rateRows({ profile: { multiClass: { currentClassId: 2 } } }, data, {}), null);
  assert.equal(rateRows({}, data, {}), null);
});

test('an arcana skill of the gunslinger adds the finished rate of a talent skill, all four bullets of it', () => {
  const r = by(rateRows(gun, data, {}));
  assert.equal(r.cross.borrowed, null);
  assert.deepEqual([r.artillery.borrowed.name, r.artillery.borrowed.total, r.artillery.combined], ['十字槍擊', 1300, 2327]);
  assert.deepEqual([r.cannon.borrowed.name, r.cannon.borrowed.total, r.cannon.combined], ['衝射', 1305.6, null]); // its own rate is not known here
  assert.deepEqual([r.scope.borrowed.name, r.scope.borrowed.total], ['退遠', 1200]);
  assert.deepEqual([r.cannon.borrowed.each, r.cannon.borrowed.hits, r.artillery.borrowed.hits], [326.4, 4, 1]);
});

const puppeteer = (more = {}) => ({ profile: { multiClass: { currentClassId: 9 } }, skillRanks: { 53001: 15, 54101: 15, 54102: 15, 54103: 15, 54105: 15, 59161: 15, 59162: 15, 59163: 15, 59164: 15, 59165: 15 }, ...more });
const puppetTables = {
  skill_rank: [rank(53001, 15, { var1: 5000, var4: 500 }, '傷害值 500%\\n2秒僵硬'), rank(54101, 15, { var1: 392, var4: 392, var5: 560 }, '傷害值倍率1344%(392%+392%+560%)'), rank(54102, 15, { var1: 480 }, '傷害值倍率480%'),
    rank(54103, 15, { var1: 840 }, '傷害值倍率840%'), rank(54105, 15, { var1: 2580, var5: 100 }, '2580% 100%'), rank(59161, 15, { var1: 5 }, '基本傷害的500%'), rank(59162, 15, { var1: 3 }, '基本傷害的300%'),
    rank(59164, 15, { var1: 6 }, '基本傷害的600%'), rank(59165, 15, { var5: 0.5 }, '傷害的50%')],
  metalware_ability: [reforge(5300104, 'SkillVar4:53001', 10)],
};

test('the puppeteer: added, all three hits of act 2, a share of act 4, and unknown while a part is unknown', () => {
  const r = by(rateRows(puppeteer({ items: [worn(6, [{ id: 5300104, level: 3 }])] }), buildGearData(puppetTables), { manual: { circleShock: 50 } }));
  assert.deepEqual([r.shock.base, r.shock.reforge, r.shock.circle, r.shock.total], [500, 30, 50, 580]);
  assert.deepEqual([r.strong.borrowed.name, r.strong.borrowed.total, r.strong.combined], ['第二幕（三段合計）', 1344, 1844]);
  assert.deepEqual([r.gait.borrowed.total, r.gait.combined], [480, 780]);
  assert.deepEqual([r.weave.borrowed.name, r.weave.borrowed.total, r.weave.combined], ['旋律衝擊', 580, 1180]);
  assert.deepEqual([r.interlude.borrowed.how, r.interlude.borrowed.total, r.interlude.combined], ['share', 840, 420]);
  assert.deepEqual([r.finale.borrowed.total, r.finale.combined, r.finale.missing], [7740, null, ['秘法同步等級的數值']]);
});

test('壯麗終曲: three puppets hit with act 7, the last one adds the arcana sync and the relic', () => {
  const gear = puppeteer({ profile: { multiClass: { currentClassId: 9, classes: [{ classId: 9, arcanaLevel: 10 }] } }, items: [{ pocket: 34, item: { id: 3600007, metadata: 'IMROM:4:73027;', relicEffects: [{ code: 1, value: 1350 }] } }] });
  const sync = { class_id: 9, arcana_level: 10, var13: 500, description: '壯麗終曲回聲人偶攻擊時\\n追加角色傷害{12}%\\n' };
  const tables = (row) => buildGearData({ ...puppetTables, arcana_level: [row], optionset: [{ optionset_id: 73027, description: '壯麗終曲回聲人偶攻擊角色傷害{0}% 增加', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 1.5, 59163, 13, 100);' }] });
  const { finale } = by(rateRows(gear, tables(sync), {}));
  assert.deepEqual([finale.base, finale.relic, finale.total, finale.borrowed.each, finale.borrowed.hits, finale.combined], [500, 1350, 1850, 2580, 3, 9590]);
  assert.match(mergeFormulas([finale]), /最後一下另加 1850%＋第七幕（首次被擊） 2580% × 3 下＝<b>9590%/);
  assert.match(mergeFormulas([finale]), /最後一下另加＝秘法同步 500＋遺物 1350/);
  // The number only counts when the text says what it is.
  assert.equal(by(rateRows(gear, tables({ ...sync, description: '' }), {})).finale.combined, null);
});

test('what the talent skill lacks is told on the arcana skill too', () => {
  const t = { ...puppetTables, skill_rank: puppetTables.skill_rank.filter((x) => x.skill_id !== 53001) };
  const r = by(rateRows(puppeteer(), buildGearData(t), {}));
  assert.deepEqual([r.weave.total, r.weave.borrowed.total, r.weave.combined, r.weave.missing, r.weave.borrowed.missing], [600, null, null, [], ['技能 #53001 的數值']]);
});
