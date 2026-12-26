// The page shows numbers and what the player has to do. Where a number comes from and how sure it is belong in comments and the notes of the project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderPage } from '../public/_shared/gear/view.js';
import { ALL_OPEN } from './fixtures/gear/fake.mjs';

const REMOVED = ['推定', '待驗', '由代碼帶入', '輸出代碼當下的狀態', '依目前算出的五維', '未計入</small>', '未對面板', 'Wiki', '獨立乘區', '假設已裝填', '點來源可展開', '自動：', '最大～最小', '最大、最小傷害', '依玩家實測', '沒有實測資料'];
const data = buildGearData({});
const sample = async (name) => (await decodeGear(readFileSync(new URL(`./fixtures/gear/examples/${name}.txt`, import.meta.url), 'utf8').trim())).gear;

// Without examples of real players yet: bare characters, so all of the page that does not need data.
for (const id of [1, 3, 6, 8, 10]) {
  test(`no notes about sources and certainty on the page of arcana ${id}`, () => {
    const gear = { v: 1, items: [{ pocket: 10, item: { id: 1230039, metadata: '' } }], profile: { titles: {}, multiClass: { currentClassId: id, classes: [{ classId: id, arcanaLevel: 10 }] } } };
    const ui = { ...freshUi(), img: () => null, isOpen: () => true, fieldFolds: ALL_OPEN };
    const html = renderPage(buildModel(gear, data, ui), ui).replace(/ title="[^"]*"/g, '');
    assert.deepEqual([...REMOVED, '範本', '參考', '驗證過'].filter((word) => html.includes(word)), []);
    assert.ok(html.includes('未計入：'));
    // The player asked for this one: where the formulas are from, and what is not sure, by name.
    assert.equal(html.split('倍率的算法依據韓服的計算工具，數值用台服的，還沒和台服的實際傷害核對。').length, 2);
    assert.equal(html.split('算法依據韓服工具，還沒和實際傷害核對。').length, 2);
    const { unsure, differs } = arcanaOf(id);
    for (const name of [...unsure, ...differs]) assert.ok(html.includes(name), name);
  });
}

for (const name of ['gunslinger', 'puppeteer', 'archer']) {
  test(`no notes about sources and certainty on the page of ${name}`, async () => {
    const gear = await sample(name);
    const ui = { ...freshUi(), img: () => null, isOpen: () => true, fieldFolds: ALL_OPEN };
    ui.open = new Set(buildModel(gear, data, ui).table.groups.map((g) => g.id));
    // A title is only seen on hovering.
    const html = renderPage(buildModel(gear, data, ui), ui).replace(/ title="[^"]*"/g, '');
    assert.deepEqual([...REMOVED, '韓服', '還沒和實際傷害核對'].filter((word) => html.includes(word)), []); // their formulas are not from there
    assert.ok(html.includes('遊戲改版後可能失真') && html.includes('<th scope="row">未知差值</th>') && !html.includes('未歸類'));
  });
}

test('what the rates leave out is said once, below the table', async () => {
  const gear = await sample('archer');
  const ui = { ...freshUi(), img: () => null, isOpen: () => true };
  const html = renderPage(buildModel(gear, data, ui), ui);
  assert.equal(html.split('倍率未經實際傷害驗證').length, 2);
  assert.match(html, /未計入：額外傷害、[^<]*精通鍊金術/);
});

test('the largest and the smallest damage from attributes are a row each', async () => {
  const gear = await sample('gunslinger');
  const { rows } = sourceTable(gear, data, {}).groups.find((g) => g.id === 'converted');
  const of = (name) => rows.filter((r) => r.name === name);
  assert.deepEqual([of('最大傷害').length, of('最小傷害').length, of('最大、最小傷害').length], [1, 1, 0]);
  assert.deepEqual([Object.keys(of('最大傷害')[0].stats), Object.keys(of('最小傷害')[0].stats)], [['attackMax'], ['attackMin']]);
});

test('a special upgrade without a number still says so in the table', () => {
  const gear = { v: 1, items: [{ pocket: 10, item: { id: 1, metadata: 'EHLV:4:7;EHTY:2:1024;' } }] };
  const ui = { ...freshUi(), img: () => null, isOpen: () => true, open: new Set(['weapon']) };
  assert.match(renderPage(buildModel(gear, data, ui), ui), /特殊改造<\/small>R7<small class="g-warn">缺數值，沒有計入/);
});
