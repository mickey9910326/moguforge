import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { setList } from '../public/_shared/gear/bonuses.js';
import { COMMANDS } from '../public/_shared/gear/commands.js';
import { detailOf } from '../public/_shared/gear/detail.js';
import { sourceTable } from '../public/_shared/gear/total.js';

const element = (set_element_id, name, local_name, condition_id) => ({ set_element_id, name, local_name, threshold_points: 10, condition_id });
const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '弓' }, { item_id: 5, local_name: '衣' }, { item_id: 9, local_name: '長袍' }],
  set_element: [element(20, 'magnumshot_enhance', '強化穿心箭', 147), element(14, 'icebolt_enhance', '強化冰矛', 140), element(50, 'bonusdamageup', '額外傷害增加', 160)],
  item_set_element: [{ item_id: 1, set_element_id: 20, element_name: 'magnumshot_enhance', points_min: 9, points_max: 9 }],
});
const wet = (code, value = 1, more) => ({ id: 5, blessEffects: [{ code, value }], ...more });
const of = (...items) => Object.fromEntries(setList(items, data).map((s) => [s.id, [s.points, s.active, s.holy]]));

test('holy water adds its point to the set, which can make it count', () => {
  assert.deepEqual(of({ id: 1 }), { 20: [9, false, 0] });
  assert.deepEqual(of({ id: 1 }, wet(271)), { 20: [10, true, 1] });
  assert.deepEqual(of(wet(266)), { 14: [1, false, 1] }, 'a set no item has');
  assert.deepEqual(of(wet(16, 20)), {}, 'other holy water has no points');
});

test('all fifteen kinds of points have their set', () => {
  const sets = { 108: 9, 266: 14, 267: 15, 268: 17, 269: 18, 270: 19, 271: 20, 272: 194, 273: 21, 274: 29, 275: 11, 276: 120, 277: 13, 278: 16, 279: 12 };
  for (const [code, id] of Object.entries(sets)) assert.deepEqual(setList([wet(Number(code))], data).map((s) => s.id), [id], code);
});

test('a relic that is off gives no point', () => {
  const relic = (metadata) => wet(271, 1, { relicEffects: [{ code: 1, value: 1 }], metadata });
  assert.deepEqual([of(relic('')), of(relic('IMROM:4:73012;'))], [{}, { 20: [1, false, 1] }]);
});

const gear = (items) => ({ v: 1, panel: { charType: 9002, level: 1, limits: {}, parts: {} }, profile: { multiClass: { currentClassId: 4, classes: [] } }, skillRanks: {}, items });
test('the details name the point as holy water, on the item and in the set, and the item has nothing uncounted', () => {
  const g = gear([{ pocket: 10, item: { id: 1 } }, { pocket: 5, item: wet(271) }]);
  const section = (sel, title) => detailOf(sel, g, data, { weaponSet: 'I', groups: [] }).sections.find((s) => s.title === title).rows;
  assert.deepEqual(section('p:5', '聖水'), [{ label: '套裝「強化穿心箭」', value: '+1' }]);
  for (const sel of ['p:5', 'p:10']) assert.deepEqual(section(sel, '套裝效果'), [{ label: '強化穿心箭', value: '10/10', note: '已生效・含聖水 1' }], sel);
  assert.equal(sourceTable(g, data, {}).groups.find((x) => x.id === 'armour').rows.find((r) => r.pocket === 5).unmapped, 0);
});

test('extra damage of sets and of the robe go to the archer command, the bullets to the one of the guns', () => {
  const robe = { pocket: 9, item: { id: 9, metadata: 'IMRBT:1:6;' } };
  const auto = (name, items, d = data) => { const g = gear(items); const table = sourceTable(g, d, {}); return COMMANDS[name].auto({ gear: g, data: d, weaponSet: 'I', manualFarm: [], table, circles: null }); };
  assert.deepEqual([auto('archer', [robe]).robeBonus.value, auto('archer', []).setBonus.value], [0, 0]);
  const table = { ...sourceTable(gear([robe]), data, {}) };
  table.groups.find((x) => x.id === 'armour').rows.find((r) => r.pocket === 9).stats.extraDamage = 4;
  assert.equal(COMMANDS.archer.auto({ gear: gear([robe]), data, weaponSet: 'I', manualFarm: [], table, circles: null }).robeBonus.value, 4);
  assert.deepEqual(auto('gunslinger', [{ pocket: 10, item: { id: 1, metadata: 'GBAMAX:2:5;GBAMIN:2:5;' } }]).bulletAttack, { value: 5, detail: '主手裝填的子彈所加的最大傷害' });
  assert.equal(auto('gunslinger', [{ pocket: 10, item: { id: 1 } }]).bulletAttack, undefined);
});
