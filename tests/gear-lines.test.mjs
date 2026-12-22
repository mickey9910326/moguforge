import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { echoList, metalwareList, setList } from '../public/_shared/gear/bonuses.js';
import { rateRows } from '../public/_shared/gear/rates.js';
import { sourceTable } from '../public/_shared/gear/total.js';

const metal = (ability_id, ability_code, name, step, standard = 1) => ({ ability_id, ability_code, name, initial_value: step, value_per_level: step, standard });
const tables = {
  metalware_ability: [metal(5430602, 'SkillVar2: 54306', '衝射每1發傷害值倍率', 1), metal(5430708, 'SkillVar8:54307', '彈雨最大傷害值倍率限制增加', 5), metal(2, 'Dex', '敏捷', 2.5)],
  metalware_realview: [{ ability_code: 'skillvar1:23016', local_name: '% 增加', description: '只在這張表 (每1等級增加 1.5%)', initial_value: 3, value_per_level: 3, standard: 0.5 }],
  skill_rank: [{ skill_id: 54307, skill_level: 15, race: 'base', var2: 100, var8: 600, var9: 120, effect_description: '100% 600% 120%' }],
  set_element: [{ set_element_id: 87, name: 'continuityattack_probability', local_name: '連續攻擊發動機率增加', threshold_points: 10, condition_id: 500 }],
  item_set_element: [{ item_id: 16985, set_element_id: 87, element_name: 'continuityattack_probability', points_min: 3, points_max: 5 }],
};
const data = buildGearData(tables);

test('old reforges carry code, skill and var in place of an id', () => {
  const list = metalwareList({ metalware: [{ id: 0, level: 20, code: 155, skill: 54306, var: 2 }, { id: 0, level: 2, code: 11, skill: 0, var: 0 }, { id: 0, level: 4, code: 9999, skill: 0, var: 0 }, { id: 0, level: 1, code: 155, skill: 1, var: 1 }] }, data);
  assert.deepEqual(list.map((r) => [r.name, r.code, r.value]), [['衝射每1發傷害值倍率', 'SkillVar2:54306', 20], ['敏捷', 'Dex', 5], [null, null, null], [null, 'SkillVar1:1', null]]);
  assert.deepEqual(list[1].effects, [{ stat: 'dex', value: 5 }]);
});

test('steps come from the realview table first', () => {
  const [r] = metalwareList({ metalware: [{ id: 0, level: 4, code: 155, skill: 23016, var: 1 }] }, data);
  assert.deepEqual([r.name, r.value, r.unit], ['只在這張表', 6, '%']);
});

const stone = (awakening) => ({ pocket: 63, item: { id: 53935, metadata: 'MIESBG:4:30;MIESUI:s:9,;', awakening } });

test('echo stone awakening is listed apart from the innate value', () => {
  const [e] = echoList({ items: [stone([{ code: 155, level: 20, skill: 54307, var: 8 }])] }, data);
  assert.deepEqual([e.innate, e.effects], [10, [{ stat: 'int', value: 10 }]]);
  assert.deepEqual(e.awakening.map((a) => [a.name, a.level, a.value]), [['彈雨最大傷害值倍率限制增加', 20, 100]]);
  assert.deepEqual(echoList({ items: [stone(undefined)] }, data)[0].awakening, []);
});

test('a rate takes the larger of the worn reforges and the echo stone', () => {
  const cap = (level) => rateRows({ profile: { multiClass: { currentClassId: 7 } }, skillRanks: { 54307: 15 },
    items: [stone([{ code: 155, level: 20, skill: 54307, var: 8 }]), { pocket: 6, item: { id: 1, metalware: [{ id: 5430708, level }] } }] }, data).find((r) => r.key === 'bulletCap');
  assert.deepEqual([cap(12).reforge, cap(12).reforgeLevel, cap(12).total], [100, 20, 700]);
  assert.deepEqual([cap(23).reforge, cap(23).reforgeLevel], [115, 23]);
});

test('a stat awakening is a plain source, before the caps', () => {
  const t = sourceTable({ panel: { parts: { dex: [100, 0, 0, 0, 0, 10] }, limits: {} }, items: [stone([{ code: 11, level: 2, skill: 0, var: 0 }])] }, data);
  assert.deepEqual(t.groups.find((g) => g.id === 'echo').rows[1].stats, { int: 10, dex: 5 });
  assert.equal(t.totals.dex.value, 105);
});

test('gaius set points are rolled as SI_CAP', () => {
  const items = [1, 2].map(() => ({ id: 16985, metadata: 'SI_CAP:4:5;' }));
  assert.deepEqual(setList(items, data).map((s) => [s.points, s.active]), [[10, true]]);
});
