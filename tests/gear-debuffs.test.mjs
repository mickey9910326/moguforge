// 螺旋勾拳, 死神烙印 and 海德拉鍊成. Codes and tables are made up; the vars are those of tw v175. Expected values are worked out by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isCylinder } from '../public/_shared/gear/cylinder.js';
import { bestDebuffs, debuffRows } from '../public/_shared/gear/debuffs.js';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { character, circle, circlesOf, glove, held, rank, reforge, set, setItem, tables } from './fixtures/gear/fake.mjs';

const [KNUCKLE, CHAIN, LONG_CHAIN, CYLINDER, SWORD] = [1260001, 1290001, 1290021, 1060001, 1000059];
const [UPPER, MARK, HYDRA] = [24201, 27010, 35024];
const RANKS = { [UPPER]: 18, [MARK]: 18, [HYDRA]: 15 };
const data = tables({
  skill_rank: [
    rank(UPPER, 18, { var3: 103, var4: 23, var6: 80, var7: 300000, var11: 22, var12: 11 }), rank(UPPER, 0, { var3: 49, var4: 5, var6: 60, var7: 300000, var11: 22, var12: 11 }),
    rank(MARK, 18, { var3: 200000, var9: 53 }), rank(MARK, 17, { var3: 200000, var9: 51 }),
    rank(HYDRA, 15, { var3: 30000, var8: 105, var9: 31, var11: 300000, var12: 22, var13: 11 }), rank(HYDRA, 6, { var3: 20000 }),
  ],
  metalware_ability: [reforge(1, 'SkillVar3:24201', 1), reforge(2, 'SkillVar4:24201', 1), reforge(3, 'SkillVar6:24201', 1), reforge(4, 'SkillVar9:27010', 0.25),
    reforge(5, 'SkillVar3:27010', 15000, 0.001), reforge(6, 'SkillVar8:35024', 1), reforge(7, 'SkillVar9:35024', 0.5), reforge(8, 'SkillVar3:35024', 1)],
  magic_circle_ability: [{ ...circle(317, MARK, 3, 1500), description: 'x [*1.5]秒 (*1等級)' }],
  title: [{ title_id: 14022, effect: ': : SetParamOnEquip(Dex, +5);\n: : SetSkillVarOnEquip(title, 10000, 27010, 3);' },
    { title_id: 8155, effect: ': : SetSkillVarOnEquip(title, 5000, 27010, 3);\n: : SetSkillVarOnEquip(title, 0.1, 27002, 3);' }, { title_id: 1 }],
  set_element: [{ ...set(70, '死神烙印傷害值增加'), description: '死神烙印後,攻擊傷害增加3%' }], item_set_element: [setItem(80314, 70)],
});
const player = (items, more = {}) => character(3, items, { ranks: RANKS, magicCircles: circlesOf(), ...more });
const read = (gear, options) => Object.fromEntries(debuffRows(gear, data, options).map((r) => [r.skill, r]));
const values = (row) => Object.fromEntries(row.numbers.map((n) => [n.key, n.value]));
const partsOf = (row, key) => row.numbers.find((n) => n.key === key).parts;

test('the uppercut: rank and reforges, with fixed numbers and percents apart', () => {
  const row = read(player([held(10, KNUCKLE), glove([1, 8], [2, 5], [3, 15])]))[UPPER];
  assert.deepEqual(values(row), { defence: 111, defencePercent: 22, protection: 28, protectionPercent: 11, duration: 300, chance: 95 });
  assert.deepEqual(partsOf(row, 'defence'), [['技能', 103], ['細工', 8]]);
  assert.deepEqual([row.available, row.missing, row.assumed], [true, [], false]);
});

test('the mark: weapon, titles and circles add time, and the set is a number of its own', () => {
  const gear = player([held(10, LONG_CHAIN), held(8, 80314), glove([4, 20], [5, 3])], { magicCircles: circlesOf([317, 10]) });
  gear.profile.titles = { titleId: 14022, optionTitleId: 8155 };
  const row = read(gear)[MARK];
  assert.deepEqual(values(row), { damage: 58, setDamage: 3, duration: 285 });
  assert.deepEqual(partsOf(row, 'duration'), [['技能', 200], ['細工', 45], ['武器', 10], ['稱號', 10], ['第二稱號', 5], ['魔法陣', 15]]);
  assert.equal(values(read(gear, { circles: 'none' })[MARK]).duration, 270);
  assert.deepEqual(values(read(player([held(10, CHAIN)]))[MARK]), { damage: 53, duration: 200 });
});

test('the hydra: how long the poison stays does not count as the time of the debuff', () => {
  const row = read(player([held(10, CYLINDER), glove([6, 20], [7, 15], [8, 20])]))[HYDRA];
  assert.deepEqual(values(row), { defence: 125, defencePercent: 22, protection: 38.5, protectionPercent: 11, duration: 300 });
});

test('of the reforges together and the echo stone the higher one counts', () => {
  const stone = (level) => ({ pocket: 62, item: { id: 53934, metadata: '', awakening: [{ code: 155, level, skill: HYDRA, var: 9 }] } });
  const at = (level) => partsOf(read(player([held(10, CYLINDER), glove([7, 10]), stone(level)]))[HYDRA], 'protection');
  assert.deepEqual([at(15), at(4)], [[['技能', 31], ['回音石', 7.5]], [['技能', 31], ['細工', 5]]]);
});

test('with another weapon only the reason is given, and the set that would do', () => {
  const rows = read(player([held(10, SWORD), held(11, CHAIN), glove([1, 8])]));
  assert.deepEqual([UPPER, MARK, HYDRA].map((s) => [rows[s].available, rows[s].reason, rows[s].otherSet, rows[s].numbers.length]),
    [[false, '主手不是拳套', null, 0], [false, '主手不是鎖鏈鐮刃', 'II', 0], [false, '主手不是鋼瓶', null, 0]]);
  assert.equal(read(player([held(10, SWORD), held(11, CHAIN)]), { weaponSet: 'II' })[MARK].available, true);
  assert.equal(read(player([]))[HYDRA].reason, '主手沒有武器，需要鋼瓶');
  assert.equal(read({ v: 1 })[UPPER].available, false);
});

test('only the weapon set in use counts', () => {
  const other = { pocket: 11, item: { id: KNUCKLE, metadata: '', metalware: [{ id: 1, level: 8 }] } };
  const gear = player([held(10, KNUCKLE), other]);
  assert.deepEqual([values(read(gear)[UPPER]).defence, values(read(gear, { weaponSet: 'II' })[UPPER]).defence], [103, 111]);
});

test('a skill not learnt, the practice rank and a rank without the effect', () => {
  const at = (id, ranks) => player([held(10, id)], { ranks });
  assert.equal(read(at(KNUCKLE, { [MARK]: 18 }))[UPPER].reason, '還沒學會這個技能');
  assert.deepEqual([read(at(KNUCKLE, { [UPPER]: 0 }))[UPPER].rank, values(read(at(KNUCKLE, { [UPPER]: 0 }))[UPPER]).defence], [0, 49]);
  assert.equal(read(at(CYLINDER, { [HYDRA]: 6 }))[HYDRA].reason, '這個段位還沒有減益效果');
});

test('what the code or the tables lack is said', () => {
  const old = player([held(10, CHAIN), glove([99, 1])], { magicCircles: undefined });
  delete old.skillRanks;
  old.profile.titles = { titleId: 555 };
  const row = read(old)[MARK];
  assert.deepEqual([row.rank, row.assumed, row.missing], [18, true, ['細工 #99', '稱號 #555', '魔法陣']]);
  const none = debuffRows(player([held(10, KNUCKLE)]), tables({}))[0];
  assert.deepEqual([none.available, none.reason], [false, '沒有這個技能的資料']);
});

test('of several gears the best is taken for each skill on its own', () => {
  const candidates = [
    { label: '目前', weaponSet: 'I', gear: player([held(10, SWORD)]) },
    { label: '一', weaponSet: 'I', gear: player([held(10, KNUCKLE), glove([1, 10])]) },
    { label: '二', weaponSet: 'II', gear: player([held(11, KNUCKLE), glove([2, 1])]) },
    { label: '三', weaponSet: 'I', gear: player([held(10, CHAIN), glove([4, 1])]) },
    { label: '四', weaponSet: 'I', gear: player([held(10, CHAIN), glove([4, 1], [5, 3])]) },
  ];
  const best = bestDebuffs(candidates, data);
  // Protection goes before defence, and time decides between equals.
  assert.deepEqual(best.map((r) => r.from?.label ?? null), ['二', '四', null]);
  assert.deepEqual([values(best[0]).protection, values(best[1]).duration, best[2].reason], [24, 245, '主手不是鋼瓶']);
  assert.deepEqual(bestDebuffs([], data), []);
});

test('cylinders by item id', () => {
  assert.deepEqual([40258, 40285, 45201, 153039, 1060001].map(isCylinder), Array(5).fill(true));
  assert.deepEqual([40338, 40594, KNUCKLE, SWORD, undefined].map(isCylinder), Array(5).fill(false));
});

test('the card is on the page of every arcana, with values or the reason', () => {
  for (const id of [1, 2, 6, 99]) {
    const gear = player([held(10, KNUCKLE), held(11, CYLINDER)]);
    gear.profile.multiClass.currentClassId = id;
    const ui = { ...freshUi(), img: () => 'x.png' };
    const model = buildModel(gear, data, ui);
    const html = renderSections(model, ui).debuffs;
    for (const text of ['螺旋勾拳', '<b>103</b>', '<b>22%</b>', '<b>5 分</b>', '拳套・3 段', '主手不是鎖鏈鐮刃', '武器組 II 的主手是鋼瓶']) assert.ok(html.includes(text), text);
    assert.match(renderPage(model, ui), /破防數值<span class="g-tag">試算<\/span>/);
  }
});
