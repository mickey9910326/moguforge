import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sharpnessOf, withSharpness } from '../public/_shared/gear/sharpness.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const data = buildGearData({ gear_item_name: [{ item_id: 1, local_name: '弓' }, { item_id: 2, local_name: '長袍' }] });
const gear = (lp = 'LP:1:5;', classId = 4) => ({ v: 1, profile: { multiClass: { currentClassId: classId, classes: [] } }, items: [
  { pocket: 10, item: { id: 1, metadata: lp, suffixEffects: [{ code: 109, value: 3 }] } },
  { pocket: 11, item: { id: 1, metadata: 'LP:1:9;' } },
  { pocket: 9, item: { id: 2, metadata: 'LP:1:2;' } }] });
const modelOf = (g, ui = freshUi()) => buildModel(g, data, ui);

test('one more column of the source table: each item has its own and its enchants, and they add up', () => {
  const g = gear();
  const { groups, column } = withSharpness(modelOf(g).table.groups, g, data, 'I');
  const at = (pocket) => groups.flatMap((x) => x.rows).find((r) => r.pocket === pocket)?.stats.sharpness;
  assert.deepEqual([at(10), at(9), at(8), column.value, sharpnessOf(g, data, 'I').value], [8, 2, undefined, 10, 10]);
  assert.equal(groups.reduce((n, x) => n + (x.sum.sharpness ?? 0), 0), column.value);
  assert.deepEqual([column.label, column.after], ['銳利', 'armorPierce']);
});

test('a worn item without a row in the table still counts in the column', () => {
  const g = gear();
  const groups = modelOf(g).table.groups.map((x) => ({ ...x, rows: x.rows.filter((r) => r.pocket !== 9) }));
  const out = withSharpness(groups, g, data, 'I').groups;
  assert.equal(out.reduce((n, x) => n + (x.sum.sharpness ?? 0), 0), 10);
});

test('the page has it in the table, the stats and the overview', () => {
  const ui = { ...freshUi(), isOpen: () => true, open: new Set(['weapon']) };
  const model = modelOf(gear(), ui);
  const { total, stats } = renderSections(model, ui);
  assert.match(total, /防禦<br>貫通<\/th><th scope="col">銳利<\/th>/);
  assert.match(stats, /<span>銳利<\/span><b>10<\/b>/);
  assert.deepEqual(overviewOf(model).cells.at(-1), { label: '銳利', value: '10', note: '' });
});

test('a main hand without the number in the code: it cannot be told, which is not 0', () => {
  const ui = { ...freshUi(), isOpen: () => true, open: new Set(['weapon']) };
  const model = modelOf(gear(''), ui);
  assert.deepEqual(overviewOf(model).cells.at(-1), { label: '銳利', value: '—', note: '代碼沒有主手的銳利' });
  const { column, groups } = withSharpness(model.table.groups, model.gear, data, 'I');
  assert.deepEqual([column.value, groups.find((g) => g.id === 'weapon').rows[0].stats.sharpness], [null, null]);
});

test('every arcana with an attack has it in the overview, and the other weapon set has its own number', () => {
  for (const id of [6, 7, 8, 9]) assert.equal(overviewOf(modelOf(gear('LP:1:5;', id))).cells.at(-1).label, '銳利', String(id));
  assert.equal(overviewOf(modelOf(gear(), { ...freshUi(), weaponSet: 'II' })).cells.at(-1).value, '11');
});
