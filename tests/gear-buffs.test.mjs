// A code made with buffs on has their attack in the numbers of the panel. The page takes it out of the unknown difference again; the code itself stays as the game had it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withoutBuffs } from '../public/_shared/gear/buffs.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const table = (own, gap) => ({ totals: { attackMin: { value: own[0] }, attackMax: { value: own[1] } }, unclassified: { attackMin: gap[0], attackMax: gap[1], str: 3 } });
const states = { song: { id: 680, params: 'MCMBAMAX:f:33;MCMBAMIN:f:20;' }, potion: { id: 63, params: '' }, roar: { id: 900206, params: '' }, awake: { id: 516, params: 'SOP_DMG_MINMAX:4:15;' },
  keen: { id: 511, params: 'SSAD:4:12;' }, seed: { id: 1225, params: 'MCDSPA:4:40;' }, paw: { id: 914, params: 'MCMAB:4:55;' }, sun: { id: 1035, params: '' }, eclipse: { id: 1037, params: '' } };
const gearWith = (...names) => ({ v: 2, conditions: names.map((n) => states[n]) });
/** The gap of a panel of (own + points) × rate over what the sources give. */
const read = (names, own, rate, points, dolls = [0, 0]) => {
  const gap = [0, 1].map((i) => (own[i] + dolls[i] + points[i]) * rate[i] - own[i] - dolls[i]);
  return withoutBuffs(gearWith(...names), table(own, gap), { attackMin: dolls[0], attackMax: dolls[1] });
};

test('each buff is taken out by what it does: 1755 panels of 14 logs of 2026-12 hold to this', () => {
  const cases = [
    [['song'], [1.2, 1.33], [0, 0], ['戰場的序曲 33%']],
    [['roar'], [1.35, 1.35], [0, 0], ['戰吼 35%']],
    [['awake'], [1.15, 1.15], [0, 0], ['覺醒 15%']],
    [['keen'], [1.12, 1.12], [0, 0], ['銳利 12%']],
    [['seed'], [1, 1], [40, 40], ['種子燃燒 40 點']],
    [['paw'], [1, 1], [55, 55], ['肉球的庇護 55 點']],
    [['sun'], [1, 1], [0, 40], ['太陽 40 點']],
    [['eclipse'], [1, 1], [0, 40], ['日蝕 40 點']],
  ];
  for (const [names, rate, points, on] of cases) assert.deepEqual(read(names, [500, 900], rate, points), { on, gaps: { attackMin: 0, attackMax: 0 } }, names[0]);
});

test('the potion raises the percents, not the points, and the buffs multiply each other', () => {
  const rate = [20, 33].map((song) => (1 + song / 100 * 1.195) * (1 + 0.12 * 1.2) * (1 + 0.35 * 1.2));
  assert.deepEqual(read(['song', 'potion', 'keen', 'roar', 'seed'], [500, 900], rate, [40, 40]),
    { on: ['戰場的序曲 33%', '攻擊力增加', '戰吼 35%', '銳利 12%', '種子燃燒 40 點'], gaps: { attackMin: 0, attackMax: 0 } });
});

test('what no source explains stays, without the buffs on it, and dolls that are out are no unknown', () => {
  assert.deepEqual(withoutBuffs(gearWith('awake'), table([500, 900], [650 * 1.15 - 500, 907 * 1.15 - 900])).gaps, { attackMin: 150, attackMax: 7 });
  assert.deepEqual(read(['song', 'seed'], [500, 900], [1.2, 1.33], [40, 40], [30, 60]).gaps, { attackMin: 0, attackMax: 0 });
  assert.deepEqual(withoutBuffs(gearWith('awake'), table([500, 900], [null, 135])).gaps, { attackMin: null, attackMax: 0 });
});

test('nothing is said without a buff on the attack or without numbers of the panel', () => {
  for (const gear of [{ v: 2 }, gearWith(), gearWith('potion'), { v: 2, conditions: [{ id: 747, params: '' }] }]) assert.equal(withoutBuffs(gear, table([500, 900], [5, 6])), null);
  assert.equal(withoutBuffs(gearWith('song'), table([500, 900], [null, null])), null);
});

test('a code of before metaRule 3 has no numbers, and none are guessed', () => {
  const old = { v: 2, conditions: [{ id: 680, params: '' }, { id: 63, params: '' }, states.seed] };
  assert.deepEqual(withoutBuffs(old, table([500, 900], [300, 500])), { on: ['戰場的序曲', '攻擊力增加', '種子燃燒 40 點'], gaps: null });
  assert.deepEqual(withoutBuffs({ v: 2, conditions: [{ id: 680, params: 'MCMBAMAX:f:33;' }] }, table([500, 900], [300, 500])).gaps, null, 'half of it is not enough');
  assert.deepEqual(withoutBuffs({ v: 1, conditions: [states.sun] }, table([500, 900], [0, 40])).gaps, { attackMin: 0, attackMax: 0 }, 'the game says 40 for all');
});

test('the page shows the difference without the buffs and names them; the table of the model stays as it was', () => {
  const data = buildGearData({ arcana: [{ class_id: 7, local_name: '幻變槍手' }] });
  const section = (conditions, rate) => {
    const ui = { ...freshUi(), img: () => '' };
    const gear = { v: 2, panel: { charType: 10002, level: 200, parts: {}, limits: {} }, profile: { multiClass: { currentClassId: 7, classes: [] } }, skillRanks: {}, items: [], farm: [], conditions };
    const model = buildModel(gear, data, ui);
    model.table = { ...model.table, ...table([500, 900], [500 * rate - 500, 907 * rate - 900]), totals: { ...model.table.totals, attackMin: { value: 500 }, attackMax: { value: 900 } } };
    const kept = structuredClone(model.table.unclassified);
    const { total } = renderSections(model, ui);
    assert.deepEqual(model.table.unclassified, kept);
    return { total, first: /<tr class="g-check">.*?<td[^>]*>([^<]*)<\/td>/s.exec(total)[1] };
  };
  const now = section([states.awake, states.potion], 1.18);
  assert.equal(now.first, '7');
  assert.match(now.total, /<p class="g-note">產生代碼時身上有攻擊力增加、覺醒 15%，最大傷害與最小傷害的未知差值已經扣掉這些增益，其他欄位沒有扣。<\/p>/);
  const old = section([{ id: 516, params: '' }], 1.15);
  assert.equal(old.first, '143.05');
  assert.match(old.total, /<p class="g-note g-warn">產生代碼時身上有覺醒，但代碼沒有增益的數值，最大傷害與最小傷害的未知差值會不準：請用新版 mogugi 重新複製。<\/p>/);
  assert.ok(!section([], 1).total.includes('產生代碼時'));
});
