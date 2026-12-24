import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { arcanaRelics, relicList } from '../public/_shared/gear/bonuses.js';
import { RELICS } from '../public/_shared/gear/relics.js';
import { detailOf } from '../public/_shared/gear/detail.js';
import { sourceTable } from '../public/_shared/gear/total.js';

const option = (optionset_id, description, step, skill, variable, unit) => ({ optionset_id, description, option_list: `: : SetSkillVarOnEquip(relic_of_murias, ${step}, ${skill}, ${variable}, ${unit});` });
const data = buildGearData({
  optionset: [option(73025, '重拍強音角色傷害{0}% 增加', 0.7, 59161, 1, 100), option(73026, '第四幕{0}%', 0.02, 59165, 5, 100), option(73027, '壯麗終曲{0}%', 1.5, 59163, 13, 100),
    option(73015, '高潔誓約{0}(最多0.5)', 0.05, 59088, 8, 1), option(73005, '淨化的鼓動持續時間增加{0}秒(上限5秒)', 500, 59004, 10, 0.001), option(73019, '重裝武力{0}%', 0.3, 59121, 3, 100)],
  skill: [[59161, '重拍強音'], [59165, '間奏斬擊'], [59163, '壯麗終曲']].map(([skill_id, local_name]) => ({ skill_id, local_name })),
});
const relic = (pocket, id, value) => ({ pocket, item: { id: 3600007, metadata: `IMROM:4:${id};`, relicEffects: [{ code: 2558, value }] } });
const gear = (items, currentClassId = 9) => ({ v: 1, profile: { multiClass: { currentClassId, classes: [] } }, items });
const level = (id, value) => relicList(gear([relic(32, id, value)]), data)[0].level;

test('the level of a relic is its value in steps of its option', () => {
  assert.deepEqual([level(73027, 1350), level(73025, 700), level(73026, 20)], [9, 10, 10]);
});

test('a relic of seconds is in milliseconds in the code', () => {
  const of = (value) => { const [r] = relicList(gear([relic(32, 73005, value)]), data); return [r.value, r.level, r.text]; };
  assert.deepEqual(of(1500), [1.5, 3, '淨化的鼓動持續時間增加1.5秒(上限5秒)']);
  assert.deepEqual(of(5000).slice(0, 2), [5, 10]);
  assert.deepEqual(of(1.5)[1], null);
});

test('how a code holds a relic shown with a fraction is not known, so its number is not taken', () => {
  for (const value of [3, 5, 50, 150]) {
    const [r] = relicList(gear([relic(32, 73015, value)]), data);
    assert.deepEqual([r.value, r.level, r.text, r.enabled], [null, null, '高潔誓約?(最多0.5)', true]);
  }
});

test('a value that is no whole level from 1 to 10 has no level', () => {
  assert.deepEqual([level(73027, 1351), level(73027, 1650), level(73027, 0), level(73027, undefined), level(99999, 100)], [null, null, null, null, null]);
});

test('the three relics of the arcana in a fixed order; 0 without one, and one of another arcana is not among them', () => {
  const of = (g) => arcanaRelics(g, data).map((r) => [r.name, r.level]);
  assert.deepEqual(of(gear([relic(32, 73026, 20), relic(33, 73019, 300), relic(34, 73027, 1350)])), [['重拍強音', 0], ['間奏斬擊', 10], ['壯麗終曲', 9]]);
  assert.deepEqual(of(gear([relic(32, 73027, 1351)])), [['重拍強音', 0], ['間奏斬擊', 0], ['壯麗終曲', null]]);
  assert.deepEqual(of(gear([], 7)).map(([, l]) => l), [0, 0, 0]);
  for (const id of [null, 99, 'constructor']) assert.deepEqual(of(gear([], id)), []);
});

test('without the items nothing is told as 0, and without the game data a worn one has no level', () => {
  assert.deepEqual(arcanaRelics(gear(undefined), data).map((r) => r.level), [null, null, null]);
  assert.deepEqual(arcanaRelics(gear([relic(32, 73027, 1350)]), buildGearData({})).map((r) => r.level), [0, 0, null]);
});

test('every arcana has three relics of its own', () => {
  const ids = Object.values(RELICS).flat();
  assert.deepEqual([Object.keys(RELICS).length, ids.length, new Set(ids).size], [10, 30, 30]);
});

test('the detail of a relic tells its level, also for another arcana', () => {
  const g = gear([relic(32, 73019, 300)]);
  const d = detailOf('p:32', g, data, { weaponSet: 'I', groups: sourceTable(g, data, {}).groups, unmet: new Set() });
  assert.deepEqual([d.sub, d.sections[0].rows[0].text], ['10 級', '重裝武力300%']);
});
