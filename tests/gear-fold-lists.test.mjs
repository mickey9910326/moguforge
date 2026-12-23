// Long lists of a source start folded at every width, with the sum in sight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { detailOf } from '../public/_shared/gear/detail.js';
import { createFolds, FOLDED_LISTS, listFold } from '../public/_shared/gear/folds.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const code = readFileSync(new URL('../public/_shared/gear/examples/gunslinger.txt', import.meta.url), 'utf8').trim();
const { gear } = await decodeGear(code);
const classId = gear.profile.multiClass.classes[0].classId;
const data = buildGearData({
  skill: [{ skill_id: 10001, local_name: '甲技能' }], skill_rank: [{ skill_id: 10001, skill_level: 1, race: 'base', bonus_str: 3 }],
  farm_facility: [{ facility_id: gear.farm[0].facility, item_id: 7 }], arcana: [{ class_id: classId, local_name: '甲秘法' }],
});
const render = (open, selected = 'p:10', g = gear) => { const ui = { ...freshUi(), selected, img: () => null, isOpen: (id) => open.includes(id) }; return renderSections(buildModel(g, data, ui), ui); };

test('five sources are folded until the player opens them, at every width, and the choice is kept', () => {
  assert.deepEqual(FOLDED_LISTS, ['skill', 'talent', 'arcana', 'farm', 'totem']);
  const kept = {};
  const storage = { getItem: () => kept.v ?? null, setItem: (_, v) => { kept.v = v; } };
  for (const id of FOLDED_LISTS) for (const narrow of [true, false]) assert.equal(createFolds(storage).isOpen(listFold(id), narrow), false);
  createFolds(storage).set(listFold('skill'), true);
  assert.deepEqual(['skill', 'farm'].map((id) => createFolds(storage).isOpen(listFold(id), false)), [true, false]);
});

test('the details of skills show the sum, and each skill when unfolded', () => {
  const g = { ...gear, skillRanks: { 10001: 1 } };
  const [shut, open] = [render([], 'group:skill', g).detail, render([listFold('skill')], 'group:skill', g).detail];
  assert.match(shut, /<h3>合計<\/h3>[^]*力量/);
  assert.match(shut, /data-fold="list-skill" aria-expanded="false">各項（1）/);
  assert.ok(!shut.includes('甲技能'));
  assert.match(open, /data-fold="list-skill" aria-expanded="true">各項（1）[^]*甲技能/);
});

test('farm and totem are one button each among the other sources, like the skills', () => {
  const { sources } = render([listFold('farm'), listFold('totem')]);
  for (const [id, name] of [['skill', '技能加成'], ['farm', '農場物品'], ['totem', '圖騰']]) {
    assert.match(sources, new RegExp(`<button type="button" class="g-item" data-select="group:${id}" aria-pressed="false"><span>${name}</span><b>(\\d+ 項|—)</b></button>`));
  }
  assert.ok(!/data-fold|data-select="(farm|totem):|data-act="add-farm"|合計|g-lists/.test(sources), 'the list is in the details');
});

test('the details of farm and totem show the sum, and each item when unfolded; adding to the farm stays in sight', () => {
  for (const id of ['farm', 'totem']) {
    const [shut, open] = [render([], `group:${id}`).detail, render([listFold(id)], `group:${id}`).detail];
    assert.match(shut, new RegExp(`<h3>合計</h3>[^]*data-fold="list-${id}" aria-expanded="false">各項（\\d+）`));
    const count = Number(/各項（(\d+)）/.exec(open)[1]);
    assert.equal(open.split('aria-expanded="true">各項')[1].split('data-act')[0].match(/class="g-pair"/g).length, count);
    assert.equal(shut.includes('data-act="add-farm"'), id === 'farm');
  }
  const ui = { ...freshUi(), selected: 'group:farm', img: () => null, isOpen: () => false, addingFarm: true };
  assert.ok(renderSections(buildModel(gear, data, ui), ui).detail.includes('data-form="farm"'));
});

test('a farm row that does not count, a pet house slot and what has no stat say so', () => {
  const group = { id: 'farm', name: '農場物品', sum: { str: 5 }, rows: [
    { label: '農場', name: '甲', stats: { str: 5 }, unmapped: 1 }, { label: '農場（有更高的，未生效）', name: '乙', stats: {}, unmapped: 0, covered: true },
    { label: '寵物小屋（沒有寵物）', name: '丙', stats: {}, unmapped: 0 }, { label: '寵物小屋', name: null, itemId: 7, stats: { dex: 3 }, unmapped: 0 }] };
  const { rows } = detailOf('group:farm', gear, data, { weaponSet: 'I', groups: [group], unmet: new Set() }).sections.find((x) => x.list === 'farm');
  assert.deepEqual(rows, [
    { label: '甲', value: '力量 +5', note: '另有 1 項效果不在素質欄位裡' }, { label: '乙', value: '—', note: '有更高的，未生效' },
    { label: '丙', value: '—', note: '寵物小屋（沒有寵物）' }, { label: '#7', value: '敏捷 +3', note: '寵物小屋' }]);
});

test('a list without rows has nothing to unfold and says why', () => {
  const of = (id, g) => render([], `group:${id}`, { ...gear, ...g }).detail;
  for (const [id, g, why] of [['totem', { totems: undefined }, '代碼沒有圖騰資料'], ['totem', { totems: [] }, '沒有會加素質的項目'], ['farm', { farm: undefined }, '代碼沒有農場資料']]) {
    const s = of(id, g);
    assert.ok(!s.includes('data-fold') && s.includes(why), why);
  }
  assert.ok(of('farm', { farm: undefined }).includes('data-act="add-farm"'));
});
