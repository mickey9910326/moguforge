import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { pickCircles } from '../public/_shared/gear/circles.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { rateRows } from '../public/_shared/gear/rates.js';
import { circleFields } from '../public/_shared/gear/procat.js';

// tw v175 rows.
const row = (ability_id, skill_id, ability_code, description, type = 2) => ({ ability_id, type, skill_id, ability_code, description });
const ABILITIES = [
  row(102, undefined, 'modify(def, *-1); modify(protect, *-1);', '讓半徑3m範圍內的敵人防禦和保護減少 [*1] (*1等級)', 1),
  row(216, 23028, 'addskillvar(23028, var8, *1);', '暴風防護魔法保護 [*1] 增加 (*1等級)'),
  row(264, 53001, 'addskillvar(53001, var4, *5);', '旋律衝擊傷害增加 [*5]% (*1等級)'),
  row(273, 54101, 'addskillvar(54101, var1, *4);', '第二幕 : 激增的憤怒1擊傷害值倍率增加 [*4]%  (*1等級)'),
  row(276, 54104, 'addskillvar(54104, var2, *20);', '第六幕 : 誘惑的圈套技能範圍半徑增加[*0.2]m  (*1等級)'),
  row(277, 54105, 'addskillvar(54105,var1,*8)', '第七幕 : 狂亂的奔走傷害值倍率增加[*8]%  (*1等級)'),
  row(295, 54303, 'addskillvar(54303, var2, *5);', '十字槍擊傷害值倍率增加 [*5]% (*1等級)'),
  row(299, 54307, 'addskillvar(54307, var8, *5);', '彈雨最大傷害值倍率限制增加 [*5]% (*1等級)'),
  row(301, 54402, 'addskillvar(54402, var1, *500);', '雙槍射擊持續時間增加 [*0.5]秒(*1等級)'),
];
const data = buildGearData({ magic_circle_ability: ABILITIES });
const at = (ability, level = 10) => ({ ability, level });
const NONE = [null, null, null];
const gear = (...sets) => ({ magicCircles: { sets } });
const gun = arcanaOf(7);
const puppet = arcanaOf(9);

test('the first set with a bonus for a skill of the arcana is used, and its values go to the fields', () => {
  const c = pickCircles(gear([at(216), null, null], [at(102), null, null], [null, at(295), at(301, 8)], [at(299), null, null]), data, gun);
  assert.deepEqual([c.chosen, c.auto], [2, 2]);
  assert.deepEqual(c.values, { circleCross: 50, circleBulletCap: 0, circleCharge: 0, circleRetreat: 0, circleFrenzy: 4 });
  assert.deepEqual(c.sets.map((s) => s.relevant), [false, false, true, true]);
  assert.deepEqual(c.sets[2].cells, [null, { id: 295, level: 10, text: '十字槍擊傷害值倍率增加 50%' }, { id: 301, level: 8, text: '雙槍射擊持續時間增加 4秒' }]);
  assert.deepEqual(c.missing, []);
});

test('the same sets give the puppeteer another choice; a range bonus counts as about the arcana but raises no rate', () => {
  const g = gear([at(295), null, null], [at(276), null, null], [at(273), at(277), null], NONE);
  const c = pickCircles(g, data, puppet);
  assert.equal(c.chosen, 1);
  assert.deepEqual(c.values, { circleAct1: 0, circleAct2: 0, circleAct4: 0, circleAct7: 0, circleShock: 0 });
  assert.deepEqual(pickCircles(g, data, puppet, 2).values, { circleAct1: 0, circleAct2: 40, circleAct4: 0, circleAct7: 80, circleShock: 0 });
});

test('a circle of the talent skill that an arcana skill deals counts as about the arcana', () => {
  const c = pickCircles(gear([at(295), null, null], [at(264), null, null], NONE, NONE), data, puppet);
  assert.deepEqual([c.auto, c.values.circleShock], [1, 50]);
});

test('ground circles are never about an arcana', () => {
  const c = pickCircles(gear(NONE, [at(102), at(102), null], NONE, NONE), data, gun);
  assert.deepEqual([c.chosen, c.auto, c.values.circleCross, c.missing], [null, null, 0, []]);
  assert.equal(pickCircles(gear(NONE, [at(102), at(102), null], NONE, NONE), data, gun, 1).values.circleCross, 0);
});

test('the player may pick another set or none', () => {
  const g = gear([at(295), null, null], [at(299), null, null], NONE, NONE);
  assert.deepEqual([pickCircles(g, data, gun, 1).chosen, pickCircles(g, data, gun, 1).auto, pickCircles(g, data, gun, 1).values.circleBulletCap], [1, 0, 50]);
  const none = pickCircles(g, data, gun, 'none');
  assert.deepEqual([none.chosen, none.values.circleCross], [null, 0]);
});

test('a code without circles stays with the hand-filled fields; empty sets are really 0', () => {
  assert.equal(pickCircles({}, data, gun), null);
  assert.equal(pickCircles(gear([at(295), null, null]), data, arcanaOf(5)), null); // takes no circles
  const c = pickCircles(gear(NONE, NONE, NONE, NONE), data, gun);
  assert.deepEqual([c.chosen, c.values.circleCross, c.missing], [null, 0, []]);
});

test('an ability that is not in the tables is not 0', () => {
  const c = pickCircles(gear([at(295), at(999), null]), data, gun);
  assert.deepEqual(c.sets[0].cells[1], { id: 999, level: 10, text: null });
  assert.deepEqual([c.values, c.missing], [{ circleCross: 50 }, ['魔法陣 #999']]);
  const lost = pickCircles(gear([at(295), null, null]), buildGearData({}), gun);
  assert.deepEqual([lost.chosen, lost.values, lost.missing], [null, {}, ['魔法陣 #295']]);
  assert.deepEqual(pickCircles(gear([at(295), null, null]), buildGearData({}), gun, 'none').missing, []);
});

test('the rates take the circle until the player types one, and say what is missing', () => {
  const g = { profile: { multiClass: { currentClassId: 7 } }, ...gear([at(295), at(999), null]) };
  const d = buildGearData({ magic_circle_ability: ABILITIES, skill_rank: [{ skill_id: 54303, skill_level: 15, race: 'base', var2: 1300, effect_description: '1300%' }] });
  const circles = pickCircles(g, d, gun);
  const rates = (manual) => Object.fromEntries(rateRows(g, d, { circles, manual }).map((r) => [r.key, r]));
  assert.deepEqual([rates().cross.circle, rates().cross.total, rates({ circleCross: 5 }).cross.total], [50, 1350, 1305]);
  assert.deepEqual([rates().cross.missing, rates().charge.missing.includes('魔法陣 #999'), rates({ circleCharge: 0 }).charge.missing.includes('魔法陣 #999')], [[], true, false]);
  assert.ok(!rates().artillery.missing.includes('魔法陣 #999'));
});

test('the command gets the values that are known', () => {
  const c = pickCircles(gear([at(295), at(999), null]), data, gun);
  assert.deepEqual(circleFields(c), { circleCross: { value: 50, detail: '魔法陣第 1 組' } });
  assert.deepEqual(circleFields(pickCircles(gear(NONE), data, gun)).circleCross, { value: 0, detail: '沒有使用魔法陣' });
  assert.deepEqual(circleFields(null), {});
});
