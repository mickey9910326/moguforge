// Long lists of a source start folded at every width, with the sum in sight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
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

test('farm and totem lists show the sum and a way to unfold; adding to the farm stays in sight', () => {
  const [shut, open] = [render([]).sources, render([listFold('farm'), listFold('totem')]).sources];
  for (const id of ['farm', 'totem']) assert.match(shut, new RegExp(`data-fold="list-${id}" aria-expanded="false">各項（\\d+）`));
  assert.ok(!/\d+ 個</.test(shut + open), 'the button has the number, the title does not');
  assert.ok(!/data-select="(farm|totem):/.test(shut) && shut.includes('data-act="add-farm"') && shut.includes('合計'));
  assert.ok(/data-select="totem:0"/.test(open));
});

test('a list without rows has nothing to unfold and says why', () => {
  const s = render([], 'p:10', { ...gear, totems: undefined }).sources;
  assert.ok(!s.includes('data-fold="list-totem"') && s.includes('代碼沒有圖騰資料'));
});
