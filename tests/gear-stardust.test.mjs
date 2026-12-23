import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { detailOf } from '../public/_shared/gear/detail.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { supportList } from '../public/_shared/gear/stardust.js';

const data = buildGearData({
  gear_item_name: [{ item_id: 3620000, local_name: '星塵' }],
  skill: [{ skill_id: 58100, local_name: '爆破' }],
  skill_rank: [{ skill_id: 58100, race: 'base', skill_level: 10, effect_description: '使用單一攻擊技能時, 以一定機率發動支援攻擊\\n額外傷害 20%\\n發動機率 14%' }],
});
const items = [{ pocket: 54, item: { id: 3620000 } }];
const full = { grade: 15, levels: Array(15).fill(10), supportDamage: 10 };
const detail = (stardust, d = data) => detailOf('p:54', { items, ...(stardust && { stardust }) }, d, { weaponSet: 'I', groups: [] });
const rows = (d) => d.sections.flatMap((s) => s.rows);
const at = (d, label) => rows(d).find((r) => r.label === label);

test('the parts of the field are kept each on its own, and a wrong one is dropped', () => {
  const read = (stardust) => normalizeGear({ v: 1, stardust }).stardust;
  assert.deepEqual(read({ ...full, owner: 'x' }), full);
  assert.deepEqual(read({ supportDamage: 0 }), { supportDamage: 0 }, 'an older code');
  assert.deepEqual(read({ grade: 0, levels: [] }), { grade: 0, levels: [] });
  for (const grade of [-1, 16, 1.5, '3']) assert.deepEqual(read({ grade, supportDamage: 0 }), { supportDamage: 0 });
  for (const levels of ['x', [11], [-1], [1, '2'], [1.5], Array(16).fill(1)]) assert.deepEqual(read({ grade: 3, levels }), { grade: 3 });
  assert.deepEqual(read({ grade: 15, enabled: [5, 2, 5] }), { grade: 15, enabled: [2, 5] });
  assert.deepEqual(read({ grade: 15, enabled: [] }), { grade: 15, enabled: [] }, 'all off is not the same as not read');
  for (const enabled of [[3], [0], ['1'], 5, null]) assert.deepEqual(read({ grade: 15, enabled }), { grade: 15 });
  for (const bad of [undefined, 5, [], {}, { grade: 'x' }]) assert.equal(read(bad), undefined);
});

test('each effect has its name, level and what it does at that level', () => {
  const list = supportList(full, data);
  assert.deepEqual(list.map((e) => e.name), ['爆破', '閃焰', '疾風', '追逐者', '籠罩', '智慧爆破', '智慧閃焰', '智慧疾風', '智慧追逐者', '智慧籠罩', '動力爆破', '動力閃焰', '動力疾風', '動力追逐者', '動力籠罩']);
  const text = Object.fromEntries(list.map((e) => [e.name, e.text]));
  assert.equal(text.爆破, '使用單一攻擊技能時, 以一定機率發動支援攻擊、額外傷害 20%、發動機率 14%');
  assert.equal(text.閃焰, null, 'the table does not have it');
  assert.equal(text.智慧爆破, '爆破發動機率增加 16%');
  assert.equal(text.智慧疾風, '疾風冷卻時間減少 20 秒、額外效果發動率增加 2.8%');
  assert.equal(text.智慧籠罩, '籠罩持續時間增加 2.5 秒、籠罩傷害反射率增加 140%');
  assert.equal(text.動力爆破, '爆破傷害增加 25%');
  assert.equal(text.動力疾風, '疾風傷害增加 4200、疾風反擊距離增加 5.5 公尺');
  assert.equal(supportList({ levels: [1, 1, 1, 1, 1, 1, 0] }, data)[5].text, '爆破發動機率增加 7%');
  assert.equal(supportList({ levels: [1, 1, 1, 1, 1, 1, 0] }, data)[6].text, null, 'level 0 does nothing');
});

test('the detail of the stardust lists its grade, its effects and the bonus, and does not guess the switches', () => {
  const d = detail(full);
  assert.deepEqual([d.label, d.name, d.sub], ['星塵', '星塵', '15 級']);
  assert.equal(at(d, '支援效果傷害').value, '×1.2');
  assert.equal(at(d, '形象的支援傷害加成').value, '+10%');
  assert.equal(at(d, '啟用（爆破、閃焰、籠罩）').value, '未讀到');
  assert.equal(at(d, '動力爆破').value, 'Lv.10');
  assert.equal(rows(detail({ ...full, grade: 10, levels: Array(10).fill(5) })).filter((r) => /^Lv/.test(r.value)).length, 10);
});

test('what the code lacks is said, and is not 0', () => {
  for (const stardust of [undefined, { supportDamage: 0 }]) assert.match(JSON.stringify(detail(stardust)), /代碼沒有星塵的等級，請用新版 mogugi 重新複製/);
  assert.equal(at(detail(undefined), '形象的支援傷害加成').value, '未讀到');
  assert.equal(at(detail({ supportDamage: 0 }), '形象的支援傷害加成').value, '沒有');
  assert.match(JSON.stringify(detail({ grade: 0, levels: [], supportDamage: 0 })), /沒有星塵/);
  assert.match(JSON.stringify(detail({ grade: 3 })), /代碼沒有支援效果的等級/);
});

test('the three effects with a switch tell whether it is on, the others have none', () => {
  const d = detail({ ...full, enabled: [2, 5] });
  assert.deepEqual(['爆破', '閃焰', '疾風', '追逐者', '籠罩', '智慧爆破'].map((n) => at(d, n).value), ['Lv.10・未啟用', 'Lv.10・啟用', 'Lv.10', 'Lv.10', 'Lv.10・啟用', 'Lv.10']);
  assert.equal(at(d, '啟用（爆破、閃焰、籠罩）'), undefined);
  assert.equal(at(detail({ ...full, enabled: [] }), '籠罩').value, 'Lv.10・未啟用');
  assert.equal(at(detail(full), '爆破').value, 'Lv.10', 'not read: neither on nor off');
});
