import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateFormula, rateRows } from '../public/_shared/gear/rates.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { byKey, character, circle, circlesOf, erg, ergs, glove, held, rank, reforge, relic, relicOption, rune, set, setItem, tables } from './fixtures/gear/fake.mjs';
import { ALL_OPEN } from './fixtures/gear/fake.mjs';

// tw v176 numbers, texts shortened.
const SYNC = '近距離才能武器最大傷害{0}增加\\n安裝近距離才能武器時魔法攻擊力的{5}%\\n最小傷害/ 最大傷害 (最多 50)\\n近距離才能的單手佩戴武器時,猛擊傷害增加{12}%\\n使用近距離才能的雙手武器時,重擊傷害增加{13}%';
const data = tables({
  skill_rank: [rank(20019, 18, { var11: 20, var13: 700, var18: 10 }, '1打擊傷害620% 5打擊傷害700%'), rank(20002, 18, { var1: 900, var4: 20 }, '傷害900% 20%'), rank(22001, 18, { var1: 500 }, '500%'), rank(20012, 18, { var4: 350 }, '傷害350%'),
    rank(59024, 15, { var2: 10, var5: 8 }, '1000% 800%'), rank(59025, 15, { var7: 15, var10: 6.75, var12: 5 }, '1500% 675% 500%'), rank(59026, 15, { var2: 18, var6: 6, var7: 16.8 }, '1800% 600% 1680%'), rank(59028, 15, { var3: 6 }, '600%'),
    rank(59023, 15, { var3: 12 }, '1200%')],
  metalware_ability: [reforge(1, 'SkillVar1:20002', 10), reforge(2, 'SkillVar4:20012', 4)],
  ogham_ability: [rune(1, 'SkillVar3:59028', 0.25, '破陣[*100] %')],
  erg_weapon_ability: [erg(12, { base_var1: 25, add_var2: 60 }), erg(12, { base_var1: 75 }, 1), erg(15, { base_var1: 80, add_var2: 15 }), erg(15, { base_var1: 150 }, 1)],
  optionset: [relicOption(73003, 59026, 2, 100)],
  magic_circle_ability: [circle(209, 20019, 12, 4), circle(204, 20002, 1, 10)],
  set_element: [set(145, '猛擊強化'), set(194, '強化猛擊'), set(11, '強化重擊'), set(28, '旋風擺蓮腿強化')], item_set_element: [setItem(9, 145), setItem(8, 11), setItem(1200058, 11), setItem(7, 28)],
  arcana_level: [{ class_id: 1, arcana_level: 10, var1: 200, var6: 10, var13: 15, var14: 10, description: SYNC }, { class_id: 1, arcana_level: 7, var1: 200, description: '近距離才能武器最大傷害值增加{0}' }],
});
const ranks = { 20019: 18, 20002: 18, 22001: 18, 20012: 18, 59023: 15, 59024: 15, 59025: 15, 59026: 15, 59028: 15 };
const knight = (items, more = {}) => character(1, items, { ranks, arcanaLevel: 10, ...more });
const ONE = 1010101; // 靈魂解放者單手鎚
const TWO = 1200085; // 靈魂解放者雙手劍
const both = [held(10, ONE, ergs(12, true)), held(12, 1000059, ergs(12, true))];

test('one-handed weapons raise 猛擊, both hands together, and the sync with them', () => {
  const r = byKey(rateRows(knight([...both, glove()], { magicCircles: null }), data, { manual: { circleBash: 40 } }));
  // (700 + 40 + 75 x 2) x (1 + 10% x 2 + 15%) x 1.1 of the set x 1.1 of the stacked hits
  assert.deepEqual([r.bash.erg, r.bash.sets, r.bash.factors.map((f) => f.times)], [150, 10, [1.35, 1.1]]);
  assert.ok(Math.abs(r.bash.total - 1453.815) < 0.01);
  assert.equal(rateFormula(r.bash), '（技能 700＋魔法陣 40＋聚能 150）× 套裝 1.1 × 猛擊傷害 1.35（同步 15＋武器 20） × 猛擊疊加 1.1（技能 10）');
  assert.deepEqual([r.smash.erg, r.smash.total], [120, 1122]);
  assert.ok(Math.abs(r.rush.combined - r.bash.total - 600) < 0.01);
});

test('two-handed weapons raise 重擊, with the sync of their own', () => {
  const r = byKey(rateRows(knight([held(10, TWO, ergs(15, true)), glove([1, 10])]), data, {}));
  assert.deepEqual([r.smash.reforge, r.smash.erg, r.smash.factors.map((f) => f.times), r.smash.total], [100, 150, [1.3, 1.2, 1.1], 1973.4]);
  assert.deepEqual([r.bash.total, r.leap.total, r.lightning.combined], [847, 423.5, 3773.4]);
  const before = byKey(rateRows(knight([held(10, TWO)], { arcanaLevel: 7 }), data, {}));
  assert.deepEqual(before.smash.factors.map((f) => f.times), [1.2, 1.2, 1.1]); // the level does not speak of it yet
});

test('the smash set of the armour adds to the weapon, the one of the weapon itself multiplies', () => {
  const smash = (...items) => { const { sets, factors, total } = byKey(rateRows(knight(items), data, {})).smash; return [sets, factors.map((f) => f.times), total]; };
  const armour = { pocket: 6, item: { id: 8, metadata: '' } };
  assert.deepEqual(smash(held(10, 1200007), armour), [0, [1.3, 1.3, 1.1], 1673.1]); // 15% of each; two hands; stacked hits
  assert.deepEqual(smash(held(10, 1200058)), [15, [1.15, 1.3, 1.1], 1702.06]);
});

test('the older set of 旋風擺蓮腿 adds 30 points to the rate', () => {
  const { windmill } = byKey(rateRows(knight([{ pocket: 6, item: { id: 7, metadata: '' } }]), data, {}));
  assert.deepEqual([windmill.setAdd, windmill.total, rateFormula(windmill)], [30, 583, '（技能 500＋套裝 30）× 猛擊疊加 1.1（技能 10）']);
});

test('what 注魔 adds stands in rows of its own, without the relic, and the overview adds it up', () => {
  const gear = knight([relic(32, 73003, 800)]);
  const r = byKey(rateRows(gear, data, {}));
  assert.deepEqual([r.lightning.total, r.lightningInfused.total, r.lightningFrozen.total, r.iceTick.total, r.guard.total], [2600, 600, 1680, 1500, 1200]);
  const ui = { ...freshUi(), img: () => '' };
  const { overview } = renderSections(buildModel(gear, data, ui), ui);
  assert.ok(overview.includes('<span>閃電雷擊</span><b>5870%</b>')); // 2600 + 900 x 1.1 + 600 + 1680
  assert.ok(!overview.includes('注魔') && !overview.includes('旋風擺蓮腿'));
});

test('the sync adds 200 to the maximum damage of a melee weapon and turns magic attack into damage up to 50', () => {
  const magic = (n) => ({ parts: {}, charType: 10002, level: 1, limits: {}, int: 5 * n, magicAttackMod: 0 });
  const of = (items, more) => sourceTable(knight(items, more), data, {});
  const sync = (t) => t.groups.find((g) => g.id === 'arcana').rows[0]?.stats;
  assert.deepEqual(sync(of([held(10, ONE)])), { attackMax: 200 });
  assert.equal(sync(of([held(10, 1250005)])), undefined);
  const row = (n, items = [held(10, ONE)]) => of([...items, { pocket: 5, item: { id: 5, metadata: '', prefixEffects: [{ code: 53, value: n }] } }], { panel: magic(0) }).groups.find((g) => g.id === 'converted').rows.find((x) => x.label === '魔法攻擊力')?.stats;
  assert.deepEqual([row(300), row(900), row(900, [held(10, 1230010)])], [{ attackMax: 30, attackMin: 30 }, { attackMax: 50, attackMin: 50 }, undefined]);
});

test('the command tells the hands apart, and with two weapons the panel is left to the player', () => {
  const ui = { ...freshUi(), img: () => '', fieldFolds: ALL_OPEN };
  const special = { type: 1024, level: 7 };
  const metadata = 'IMRBT:1:6;IMRBV:f:56;';
  const panel = { charType: 9002, level: 1, parts: {}, limits: {}, str: 100, int: 100, dex: 100, will: 100, luck: 100 };
  const of = (items) => buildModel(knight(items, { panel, magicCircles: circlesOf([209, 10], [204, 2]) }), data, ui);
  const dual = of([held(10, ONE, metadata + ergs(12), { special }), held(12, 1000059, 'IMRBT:1:6;IMRBV:f:84;', { special: { type: 1024, level: 6 } })]);
  const v = dual.values;
  assert.deepEqual([v.elf, v.giant, v.human, v.rightTwo, v.rightOne, v.leftOne], [1, 0, 0, 0, 1, 1]);
  assert.deepEqual([v.weaponBonus, v.leftWeaponBonus, v.specialR, v.leftSpecialR, v.ergSmash, v.leftErgSmash, v.soulBash, v.leftSoulBash, v.circleBash, v.circleSmash], [56, 84, 50, 42, 60, 0, 10, 10, 40, 20]);
  for (const f of ['attackMax', 'attackMin', 'balance', 'armorPierce', 'leftMax', 'leftMin', 'leftAddMax', 'leftAddMin']) assert.ok(!(f in dual.auto), f);
  const html = renderSections(dual, ui).fields;
  assert.ok(html.includes('右手：武器裝備等級額外傷害％') && html.includes('左手：武器裝備等級額外傷害％') && html.includes('最大攻擊力（雙持時僅持右手）</span><small class="g-warn">請自填'));
  const single = of([held(10, TWO, metadata, { special })]);
  assert.deepEqual([single.values.rightTwo, single.values.rightOne, single.values.leftOne, single.values.specialR, single.values.soulSmash, single.values.soulLeap, single.values.leftMax], [1, 0, 0, 74, 20, 10, 0]);
});
