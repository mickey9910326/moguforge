// The damage an arcana sync level adds to skills. Texts and numbers of arcana_level, tw v175.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { rateFormula, rateRows } from '../public/_shared/gear/rates.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { buildModel, freshUi, mergeFormulas, renderSections } from '../public/_shared/gear/view.js';

const rank = (skill_id, vars, effect_description) => ({ skill_id, skill_level: 15, race: 'base', ...vars, effect_description });
const ARCHER = { class_id: 4, arcana_level: 10, var4: 20, var8: 30, var9: 15, description: '三重極限傷害增加{3}%\\n流水射擊充電最大時傷害增加{7}%\\n\\n弓術才能及秘術遊俠技能傷害增加{8}%\\n' };
const GUNNER = { class_id: 7, arcana_level: 10, var4: 10, var8: 15, description: '幻變槍手技能傷害增加{3}%\\n迅捷連射傷害增加{7}%\\n' };
const tables = (...arcana_level) => buildGearData({ arcana_level, skill_rank: [
  rank(21002, { var1: 500 }, '傷害 500%'), rank(59061, { var5: 32.8 }, '3280%'), rank(59062, { var2: 3 }, '300%'), rank(59064, { var3: 15, var4: 44 }, '1500% 4400%'),
  rank(54303, { var2: 1300 }, '1300%'), rank(59121, { var3: 6 }, '600%'), rank(54306, { var2: 192, var3: 4 }, '768%'), rank(59122, { var3: 5 }, '500%')] });
const gear = (classId, arcanaLevel = 10) => ({ v: 1, profile: { multiClass: { currentClassId: classId, classes: [{ classId, arcanaLevel }] } },
  skillRanks: { 21002: 15, 59061: 15, 59062: 15, 59064: 15, 54303: 15, 59121: 15, 54306: 15, 59122: 15 }, items: [] });
const rowsOf = (g, data) => Object.fromEntries(rateRows(g, data, {}).map((r) => [r.key, r]));

test('archer: 15% on every skill, more on the two that are named, one after the other', () => {
  const r = rowsOf(gear(4), tables(ARCHER));
  assert.deepEqual([r.magnum.sync, r.magnum.total], [[15], 575]);
  assert.deepEqual([r.boundary.sync, r.boundary.total], [[15], 345]);
  assert.deepEqual([r.triple.sync, r.triple.total, r.tripleFinal.total], [[20, 15], 2070, 6072]);
  assert.equal(rateFormula(r.triple), '（技能 1500）× 同步 1.2 × 同步 1.15');
});

test('archer: the 30% of the full charge is not on the magnum shot it borrows', () => {
  const { stream } = rowsOf(gear(4), tables(ARCHER));
  assert.deepEqual([stream.sync, stream.total, stream.borrowed.total, stream.combined], [[30, 15], 4903.6, 575, 5478.6]);
});

test('gunslinger: an arcana skill has the 10% on the talent skill in it too, the talent skill alone does not', () => {
  const r = rowsOf(gear(7), tables(GUNNER));
  assert.deepEqual([r.cross.sync, r.cross.total], [[], 1300]);
  assert.deepEqual([r.artillery.sync, r.artillery.total, r.artillery.borrowed.total, r.artillery.combined], [[10], 660, 1430, 2090]);
  assert.deepEqual([r.cannon.borrowed.each, r.cannon.borrowed.total, r.cannon.combined], [192, 844.8, 1394.8]);
  assert.match(mergeFormulas([r.cannon]), /本身 550%＋衝射 192% × 4 發 × 同步 1\.1＝<b>1394\.8%/);
  assert.match(mergeFormulas([r.artillery]), /本身 660%＋十字槍擊 1300% × 同步 1\.1＝<b>2090%/);
});

test('a level whose text does not say it adds nothing; a level the tables lack is said', () => {
  const low = rowsOf(gear(4), tables({ ...ARCHER, description: '三重極限傷害增加{3}%\\n' }));
  assert.deepEqual([low.magnum.sync, low.magnum.total, low.magnum.missing, low.triple.sync], [[], 500, [], [20]]);
  const none = rowsOf(gear(4), tables());
  assert.deepEqual([none.magnum.total, none.magnum.missing], [500, ['秘法同步等級的數值']]);
  assert.deepEqual(rowsOf(gear(7), tables()).cross.missing, []);
  assert.deepEqual(rowsOf(gear(4, 0), tables()).magnum.missing, []);
});

test('the table has a column of its own for it, and the overview the finished number', () => {
  const ui = { ...freshUi(), isOpen: () => true };
  const model = buildModel(gear(4), tables(ARCHER), ui);
  const { rates } = renderSections(model, ui);
  assert.match(rates, /<th scope="col">秘法<br>同步<\/th>/);
  assert.match(rates, /<td>×1\.3<br>×1\.15<\/td>/);
  const counts = [...rates.matchAll(/<tr>.*?<\/tr>/gs)].map((m) => [...m[0].matchAll(/<t[hd][ >]/g)].length);
  assert.equal(new Set(counts).size, 1, 'as many cells as heads');
  assert.equal(overviewOf(model).rates.find((r) => r.name === '流水射擊').value, '5478.6%');
});

test('壯麗終曲 has its sync number in that column, not as the base of the skill', () => {
  const ui = freshUi();
  const sync = { class_id: 9, arcana_level: 10, var13: 500, description: '壯麗終曲回聲人偶攻擊時\\n追加角色傷害{12}%\\n' };
  const row = /<tr><th scope="row"><span class="g-skill">壯麗終曲.*?<\/tr>/s.exec(renderSections(buildModel(gear(9), tables(sync), ui), ui).rates)[0];
  assert.match(row, /<td class="g-wide">—<\/td>/);
  assert.match(row, /<td>500%<\/td>/);
});
