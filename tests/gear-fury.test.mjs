import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateRows } from '../public/_shared/gear/rates.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { byKey, character, circlesOf, circle, erg, ergs, glove, held, rank, reforge, relic, relicOption, rune, set, setItem, tables } from './fixtures/gear/fake.mjs';
import { ALL_OPEN } from './fixtures/gear/fake.mjs';

// tw v176 numbers, texts shortened.
const LEVEL_10 = '精通連續技能的連續技傷害增加量提升{6}% (上限 {7}%)';
const data = tables({
  skill_rank: [rank(24001, 18, { var1: 30 }, '連續技傷害增加 30%'), rank(24101, 18, { var1: 460 }, '460%'), rank(24102, 18, { var1: 400, var5: 175 }, '400%'), rank(24202, 18, { var1: 700 }, '700%'), rank(59181, 15, { var7: 3, var11: 1 }, '100% 300%'), rank(24201, 18, { var1: 690 }, '690%'), rank(24302, 18, { var1: 1000 }, '1000%'),
    rank(59180, 15, { var10: 5, var11: 5, var13: 1 }, '500%'), rank(59182, 15, { var5: 5, var10: 1 }, '500%'), rank(59187, 15, { var10: 10, var11: 15, var14: 1.5 }, '1000% 1500%')],
  metalware_ability: [reforge(1, 'SkillVar1:24101', 3), reforge(2, 'SkillVar1:24001', 1)],
  ogham_ability: [rune(1, 'SkillVar14:59180', 0.4, '連鎖[*100] %')],
  erg_weapon_ability: [erg(7, { add_var2: 100 }), erg(7, { base_var1: 7.5 }, 1)],
  optionset: [relicOption(73180, 59180, 11, 100)],
  magic_circle_ability: [circle(254, 24101, 1, 2)],
  set_element: [set(143, '精通連續'), set(87, '連續攻擊發動機率增加')], item_set_element: [setItem(9, 143), setItem(8, 87)],
  arcana_level: [{ class_id: 10, arcana_level: 10, var7: 50, var8: 70, description: LEVEL_10 }],
});
const ranks = { 24001: 18, 24101: 18, 24102: 18, 24202: 18, 59181: 15, 24201: 18, 24302: 18, 59180: 15, 59182: 15, 59187: 15 };
const fury = (items, more = {}) => character(10, items, { ranks, arcanaLevel: 10, ...more });

test('精通連續技能 multiplies the fist skills with its rank, sync, reforge, erg and set together', () => {
  const r = byKey(rateRows(fury([held(10, 1, ergs(7, true)), glove([1, 20], [2, 10])]), data, {}));
  assert.deepEqual(r.punch.factors.map((f) => f.times), [2.81, 1.075, 1.15]); // 30 + 50 of the sync, no more than 70, + 10 + 100 + 1 of the set
});

test('an arcana skill adds the fist skill to its own rate; only the last hit of 連鎖重擊 does', () => {
  const r = byKey(rateRows(fury([held(10, 1), glove([1, 20]), relic(32, 73180, 300)]), data, {}));
  assert.deepEqual([r.chain.relic, r.chainLast.relic, r.chain.combined], [0, 300, null]);
  assert.equal(r.chain.total, 575); // 15% of 絕對狂怒
  assert.ok(Math.abs(r.chainLast.combined - r.chainLast.total - r.punch.total) < 0.02);
  assert.ok(Math.abs(r.finalLast.combined - 1725 - r.uppercut.total * 1.5) < 0.02);
  assert.ok(Math.abs(r.final.combined - 1150 - r.uppercut.total * 1.5) < 0.02);
});

test('a knuckle adds what the tw files give it to 精通連續技能', () => {
  const r = byKey(rateRows(fury([held(10, 1260020)]), data, {}));
  assert.deepEqual(r.punch.factors[0].parts, [['技能', 30], ['同步', 40], ['武器', 50]]);
  assert.equal(r.punch.total, 1163.8); // 460 x 2.2 x 1.15
});

test('導電拳擊 is taken fully charged, and 迴旋落擊 hits three times with the fist skill once', () => {
  const r = byKey(rateRows(fury([held(10, 1)]), data, {}));
  assert.equal(r.charging.total, 1368.5); // 400 x 1.75 x 1.7 x 1.15
  assert.deepEqual([r.whirl.total, r.whirl.combined], [1035, 2403.5]);
});

test('the command takes levels, and the damage a knuckle has by itself is left to the player', () => {
  const ui = { ...freshUi(), img: () => '', fieldFolds: ALL_OPEN };
  const model = buildModel(fury([held(10, 1, ergs(7, true)), glove([1, 20], [2, 10])], { magicCircles: circlesOf([254, 10]) }), data, ui);
  const v = model.values;
  assert.deepEqual([v.punchReforge, v.masteryReforge, v.punchCircle, v.ergChain, v.darkErg, v.comboSet, v.chainRelic], [20, 10, 10, 100, 7.5, 0, 0]);
  assert.ok(!('weaponChain' in model.auto));
  assert.ok(renderSections(model, ui).fields.includes('武器精通連續技加算倍率％</span><small class="g-warn">請自填'));
});
