import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateFormula, rateRows } from '../public/_shared/gear/rates.js';
import { mergeFormulas, buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { byKey, character, circle, circlesOf, erg, ergs, glove, held, rank, reforge, relic, relicOption, rune, set, setItem, tables } from './fixtures/gear/fake.mjs';
import { ALL_OPEN } from './fixtures/gear/fake.mjs';

// tw v176 numbers, texts shortened.
const rows = {
  skill_rank: [rank(20017, 18, { var3: 295, var6: 200, var8: 10, var10: 400, var11: 1.2 }, '衝擊傷害295%'), rank(54303, 15, { var2: 1300 }, '1300%'), rank(54304, 15, { var2: 400 }, '400%'), rank(21016, 15, { var2: 800 }, '傷害800%'),
    rank(59101, 15, { var16: 10, var17: 15 }, '1000% 1500%'), rank(59102, 15, { var11: 20 }, '2000%'), rank(59103, 15, { var9: 30 }, '3000%'), rank(59104, 15, { var12: 12 }, '15% 1200%'),
    rank(59105, 15, { var11: 5, var16: 0 }, '500%'), rank(59106, 15, { var5: 10, var10: 0.3, var11: 6, var15: 5 }, '1000%')],
  metalware_ability: [reforge(1, 'SkillVar3:20017', 4), reforge(2, 'SkillVar6:20017', 2.5), reforge(3, 'SkillVar11:20017', 0.03, 100), reforge(4, 'SkillVar8:20017', -1), { ability_id: 5, ability_code: 'SkillVar10:20017', name: 'x', initial_value: 100, value_per_level: 20, standard: 0.01 }],
  ogham_ability: [rune(1, 'SkillVar19:59106', 0.2, '湮滅[*100] %')],
  erg_weapon_ability: [erg(17, { base_var1: 50 }, 1)],
  optionset: [relicOption(73018, 59106, 11, 1), relicOption(73017, 59105, 16, 100)],
  magic_circle_ability: [circle(295, 54303, 2, 5), circle(208, 20018, 3, 0.3)],
  set_element: [set(57), set(172, '憤怒衝擊強化')], item_set_element: [setItem(9, 57)],
  arcana_level: [{ class_id: 6, arcana_level: 10, var1: 200, var4: 35, var11: 20, description: '騎槍才能武器最大傷害 {0}增加\\n爆裂槍兵技能的最終傷害增加{3}%\\n湮滅一槍主要目標物最終傷害增加{10}%' }],
};
const data = tables(rows);
const ranks = { 20017: 18, 54303: 15, 54304: 15, 21016: 15, 59101: 15, 59102: 15, 59103: 15, 59104: 15, 59105: 15, 59106: 15 };
const lancer = (items, more = {}) => character(6, items, { ranks, ...more });

test('the charge multiplies its rate by the part for the main target and the part for riding', () => {
  const { charge } = byKey(rateRows(lancer([held(10, 1250005, ergs(17, true), { metalware: [{ id: 1, level: 20 }, { id: 2, level: 19 }] }), { pocket: 7, item: { id: 8, metadata: '', metalware: [{ id: 3, level: 20 }] } }]), data, {}));
  // (295 + 80 + 50) x 1.35 x (200% + 47.5%) x 1.4 of the distance x (1.2 + 0.6)
  assert.deepEqual([charge.reforge, charge.erg, charge.weapon, charge.factors.map((f) => f.times), charge.total], [80, 50, 35, [2.475, 1.4, 1.8], 3578.48]);
  assert.equal(rateFormula(charge), '（技能 295＋細工 80＋聚能 50）× 武器 1.35 × 主要目標 2.475（技能 200＋細工 47.5） × 衝擊距離 1.4（技能 40） × 搭乘 1.8（技能 120＋細工 60）');
  assert.equal(byKey(rateRows(lancer([{ pocket: 6, item: { id: 9, metadata: '' } }]), data, {})).charge.sets, 15);
});

test('the distance reforge is in metres, each worth 10%', () => {
  const { charge } = byKey(rateRows(lancer([glove([5, 20])]), data, {}));
  assert.deepEqual(charge.factors[1], { name: '衝擊距離', parts: [['技能', 40], ['細工', 48]], times: 1.88, assumed: false, missing: [] });
});

test('the two sync numbers of 湮滅一槍 add up', () => {
  const r = byKey(rateRows(lancer([], { arcanaLevel: 10 }), data, {}));
  assert.deepEqual([r.annihilateStab.sync, r.annihilateStab.total], [[55], 1550]);
  assert.ok(Math.abs(r.annihilateBurst.combined - (3150 + r.charge.total) * 1.55) < 0.02);
});

test('arcana skills deal the damage of their talent skill too, with the sync on both', () => {
  const r = byKey(rateRows(lancer([], { arcanaLevel: 10 }), data, {}));
  assert.deepEqual([r.crush.total, r.crush.borrowed.total, r.crush.combined], [2700, 1755, 4455]); // 2000 and 1300, x 1.35
  assert.deepEqual([r.blade.total, r.bladeNext.total, r.storm.combined, r.rush.combined], [1350, 2025, 4590, 2700]);
  assert.deepEqual([r.charge.total, r.charge.sync, r.overStab.total, r.overBurst.total, r.overBurst.combined], [991.2, [], 675, 0, 1338.12]);
});

test('the explosion of 湮滅一槍 is taken with everything full, and says that its relic is not in it', () => {
  const r = byKey(rateRows(lancer([relic(32, 73018, 3), relic(33, 73017, 700)], { ogham: [{ slot: 1, kind: 1, options: [1] }] }), data, {}));
  assert.deepEqual([r.annihilateBurst.base, r.annihilateBurst.relic, r.annihilateBurst.ogham, r.annihilateBurst.total], [3150, 0, 20, 3170]);
  assert.equal(r.annihilateBurst.missing.length, 1); // how a code holds the number of this relic is not known
  assert.deepEqual([r.annihilateStab.relic, r.overStab.relic, r.overBurst.relic], [0, 0, 700]);
  assert.match(mergeFormulas(Object.values(r)), /湮滅一槍（大爆發）＝本身 3170%＋騎槍衝擊 991.2%＝<b>4161.2%<\/b>/);
});

test('a missing number of a factor leaves the rate open and is named', () => {
  const d = tables({ ...rows, skill_rank: rows.skill_rank.map((r) => (r.skill_id === 20017 ? { ...r, var11: undefined } : r)) });
  const r = byKey(rateRows(lancer([]), d, {}));
  assert.deepEqual([r.charge.total, r.charge.missing, r.overBurst.combined], [null, ['技能 #20017 的數值'], null]);
});

test('the page tells what the numbers take for granted, and the command gets what the code tells', () => {
  const ui = { ...freshUi(), img: () => '', fieldFolds: ALL_OPEN };
  const items = [held(10, 1250005, 'IMRBT:1:6;IMRBV:f:84;LP:1:2;', { special: { type: 1024, level: 7 }, metalware: [{ id: 1, level: 12 }, { id: 4, level: 5 }] }), relic(32, 73018, 3), glove()];
  const m = buildModel(lancer(items, { magicCircles: circlesOf([295, 10], [208, 10]), ogham: [] }), data, ui);
  const v = m.values;
  assert.deepEqual([v.weaponBonus, v.specialR, v.weaponCharge, v.reforgeCharge, v.reforgeCooldown, v.reforgeTarget, v.relicHeat, v.relicCrush, v.circleCross, v.circleRage, v.setRage, v.sharpness], [84, 74, 35, 12, 5, 0, '0', 0, 50, 3, 0, 2]);
  assert.equal(v.chainCard, '35.5');
  assert.match(renderSections(m, ui).rates, /計算條件：主要目標、/);
});
