import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateFormula, rateNames, rateRows, rateSources } from '../public/_shared/gear/rates.js';
import { buildModel, freshUi, renderPage } from '../public/_shared/gear/view.js';
import { byKey, character, circle, circlesOf, erg, ergs, glove, held, rank, reforge, relic, relicOption, rune, set, setItem, tables } from './fixtures/gear/fake.mjs';

// tw v176 numbers, texts shortened.
const data = tables({
  skill_rank: [rank(35004, 18, { var2: 607 }, '60.7%'), rank(35008, 18, { var2: 335, var5: 5 }, '33.5%'), rank(35014, 15, { var2: 1305 }, '130.5%'), rank(35010, 15, { var4: 1.2 }, ''), rank(35022, 15, { var1: 25 }, '25%'),
    ...[35016, 35017, 35018].map((id) => rank(id, 15, { var1: 10 }, '')), rank(59140, 15, { var1: 0.1, var2: 0.1, var3: 0.1, var4: 0.1, var5: 0.05 }, '10% 5%'), rank(59142, 15, { var3: 3 }, '3%'),
    rank(59143, 15, { var7: 4.8, var18: 5 }, '480%'), rank(59144, 15, { var6: 30, var11: 3.75, var15: 9000 }, '900% 30%'), rank(59145, 15, { var11: 0.2, var16: 10800 }, '1080%')],
  metalware_ability: [reforge(1, 'SkillVar1:35016', 0.5), reforge(2, 'SkillVar5:35008', 0.2), reforge(3, 'SkillVar4:35010', 0.05, 100), reforge(4, 'SkillVar2:35014', 10, 0.1)],
  ogham_ability: [rune(1, 'SkillVar11:59145', 0.01, 'x[*100] %')],
  erg_weapon_ability: [erg(10, { base_var1: 50, add_var1: '300' }), erg(10, { base_var1: 6 }, 1)],
  optionset: [relicOption(73022, 59144, 4, 10), relicOption(73024, 59143, 7, 100)],
  magic_circle_ability: [circle(252, 35014, 2, 1)],
  set_element: [set(18, '強化水炮')], item_set_element: [setItem(8, 18)],
  arcana_level: [{ class_id: 8, arcana_level: 10, var1: 200, var7: 20, description: '4屬性鍊金術傷害增加{0}\\n化學狂歡後續爆炸傷害增加{6}%' }, { class_id: 8, arcana_level: 7, var1: 200, description: '4屬性鍊金術傷害增加{0}' }],
});
const ranks = { 35004: 18, 35008: 18, 35014: 15, 35010: 15, 35022: 15, 35016: 15, 35017: 15, 35018: 15, 59140: 15, 59142: 15, 59143: 15, 59144: 15, 59145: 15 };
const alchemist = (items, more = {}) => character(8, items, { ranks, arcanaLevel: 10, ...more });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.5, `${a} is not ${b}`);
const rows = (gear, more = {}) => byKey(rateRows(gear, data, more));

test('the talent skills have the mastery, the charges, the rain and the ergs', () => {
  const r = rows(alchemist([held(10, 1060011, ergs(10, true)), held(5, 8), glove([1, 20], [2, 5], [3, 5], [4, 20])]));
  near(r.water.total, 60.7 * 1.15 * 6.25 * 1.55 * 1.45 * 1.03 * 1.06);
  near(r.flamer.total, 63.5 * 5 * 1.65 * 6 * 1.03 * 1.06);
  near(r.heat.total, (130.5 + 30 + 100 + 20) * 1.65 * 1.25 * 4 * 1.03 * 1.06);
  assert.ok(rateFormula(r.heat).startsWith('（技能 130.5＋對應鋼瓶 30＋壓力 100＋細工 20）'));
});

test('without a cylinder erg 高壓火爆 is a quarter', () => {
  const r = rows(alchemist([held(10, 1060011)]));
  near(r.heat.total, 260.5 * 1.55 * 1.25 * 1.03);
});

test('the crystals and herbs of 元素組合 raise both parts of an arcana skill', () => {
  const r = rows(alchemist([held(10, 1060011), relic(32, 73024, 50)], { ogham: [{ slot: 1, kind: 1, level: 5, options: [1] }] }));
  const earth = 1 + 0.2 * (1 + 0.15 * 1.55);
  near(r.nightmare.combined, (r.flamer.total + 530 * 1.55 * 5 * 1.03) * earth);
  near(r.spiral.combined, (r.water.total + 1080 * 1.55 * 1.03) * (1 + 0.81 * (1 + 0.15 * 1.55)));
});

test('化學狂歡 has four more blasts, which the sync raises from the level that says so; the relic counts twice in the first', () => {
  const at = (arcanaLevel) => rows(alchemist([held(10, 1060011), relic(32, 73022, 300)], { arcanaLevel }));
  const fire = 1 + 0.15 * (1 + 0.15 * 1.55);
  const r = at(10);
  assert.deepEqual([r.carnival.relic, r.carnivalNext.relic], [600, 300]);
  near(r.carnival.combined, (r.heat.total + 1500 * 1.55 * 1.03) * fire);
  near(r.carnivalNext.combined, (r.heat.total + 1200 * 1.55 * 1.03) * fire * 1.44);
  near(at(7).carnivalNext.combined, (r.heat.total + 1200 * 1.55 * 1.03) * fire * 1.2);
});

test('an arcana skill is of the mean of the elements, so the talent part goes by the share of its own', () => {
  const totals = { alchemyFire: { value: 1500 }, alchemyWater: { value: 900 }, alchemyWind: { value: 800 }, alchemyEarth: { value: 800 } };
  const gear = alchemist([held(10, 1060011)]);
  const [plain, r] = [rows(gear), rows(gear, { totals })];
  near(r.spiral.borrowed.total, plain.spiral.borrowed.total * 0.9);
  near(r.carnival.borrowed.total, plain.carnival.borrowed.total * 1.5);
  assert.equal(r.water.total, plain.water.total);
  near(rows(gear, { totals: { ...totals, alchemyWind: { value: null } } }).spiral.combined, plain.spiral.combined);
});

test('a line in seconds is not among the rates, the rain is', () => {
  assert.equal(rateNames(8)['SkillVar5:35008'], undefined);
  assert.equal(rateNames(8)['SkillVar4:35010'], '造雨水炮傷害');
  assert.deepEqual(rateSources(8).relic({ skillId: 59144, variable: 4, value: 300 }).map((x) => x.name), ['化學狂歡']);
});

test('the page has the circle, one 化學狂歡 in the overview and no command', () => {
  const ui = { ...freshUi(), img: () => '', isOpen: () => true };
  const model = buildModel(alchemist([held(10, 1060011)], { magicCircles: circlesOf([252, 10]) }), data, ui);
  assert.equal(byKey(model.rates).heat.circle, 10);
  const html = renderPage(model, ui);
  assert.equal(html.split('<span>化學狂歡</span>').length, 2);
  assert.ok(html.includes('對應鋼瓶 +30%') && model.command === null && !html.includes('gear-command'));
});
