// Looking at another extra equipment set: only the equipment grid and the details change. Made-up items and characters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildModel, freshUi, nextUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, tables } from './fixtures/gear/fake.mjs';

const SWORD = 1000001, SHIELD = 46001, GREATSWORD = 1200001;
const data = tables({
  gear_item_name: [{ item_id: SWORD, local_name: '單手劍甲' }, { item_id: GREATSWORD, local_name: '雙手劍乙' }, { item_id: SHIELD, local_name: '盾牌丁' }, { item_id: 77, local_name: '好鞋子' }],
  skill_rank: [rank(59028, 15, { var3: 10 }, '1000%'), rank(20019, 18, { var13: 700, var18: 0 }, '700%')], arcana_level: [{ class_id: 1, arcana_level: 0 }],
});
data.optionsets[7] = { local_name: '鱷魚', description: '在幫助巨人時力量增加20', option_list: ': IsSupportRace(2) : SetParamOnEquip(Str, +20);' };
const ASKS = { enchantSuffix: 7, suffixEffects: [{ code: 10, value: 20, condSkill: 2 }] };
const set = (index, ...items) => ({ index, items: items.map(([slot, item]) => ({ slot, item: { metadata: '', ...item } })) });
const SETS = [set(1, [5, { id: GREATSWORD, attackMin: 5, attackMax: 9, ...ASKS }]), set(3, [5, { id: SWORD }]), set(4)];
const knight = (active = -1, sets = SETS) => normalizeGear({ v: 1, ...character(1, [held(10, SWORD, '', { attackMin: 1, attackMax: 2, ...ASKS }), held(12, SHIELD), held(7, 77)], { ranks: { 59028: 15 } }), ...(sets && { extraSets: { active, sets } }) });
const page = (gear, ui) => { const u = { ...freshUi(), isOpen: () => true, ...ui }; const model = buildModel(gear, data, u); return { model, s: renderSections(model, u) }; };
const options = (html) => [...html.matchAll(/<option value="([^"]*)"( selected)?>([^<]*)</g)].filter(([, v]) => v === '' || /^-?\d+$/.test(v)).map(([, value, on, text]) => [value, Boolean(on), text]);

test('the menu has the worn gear first, and the set in use is not in it twice', () => {
  assert.deepEqual(options(page(knight()).s.sources).map(([v, on]) => [v, on]), [['', true], ['1', false], ['3', false]]);
  const used = options(page(knight(3)).s.sources);
  assert.deepEqual(used.map(([v]) => v), ['', '-1', '1']);
  assert.match(used[0][2], /目前穿著（第 4 組，使用中）/);
  assert.match(used[2][2], /第 2 組・雙手劍乙/);
});

test('without sets, or without the one in use, there is no menu', () => {
  for (const gear of [knight(-1, null), knight('unread', SETS), knight(-1, [])]) {
    const { s } = page(gear, { detailSet: 1 });
    assert.ok(!s.sources.includes('data-gearset') && !s.detail.includes('g-looking') && s.detail.includes('單手劍甲'));
  }
});

test('only the grid and the details change with the set', () => {
  const [worn, other] = [page(knight()), page(knight(), { detailSet: 1 })];
  assert.deepEqual(Object.keys(worn.s).filter((id) => worn.s[id] !== other.s[id]), ['sources', 'detail']);
  assert.ok(other.s.sources.includes('雙手劍乙') && other.s.detail.includes('雙手劍乙') && !other.s.detail.includes('單手劍甲'));
  assert.ok(other.s.sources.includes('好鞋子'), 'what the set leaves out stays');
  assert.ok(!other.s.sources.includes('盾牌丁'));
});

test('the details say which set is looked at, with a way back', () => {
  const { s } = page(knight(), { detailSet: 1 });
  assert.match(s.detail.replace(/<[^>]*>/g, ''), /正在看第 2 組的裝備/);
  assert.ok(s.detail.includes('data-look=""'));
  const worn = page(knight()).s.detail;
  assert.match(worn.replace(/<[^>]*>/g, ''), /正在看目前穿著的裝備/);
  assert.ok(!worn.includes('data-look'));
});

test('the set in use and a number that is no set are the worn gear', () => {
  const worn = page(knight(3)).s.detail;
  for (const detailSet of [3, 9, 4]) assert.equal(page(knight(3), { detailSet }).s.detail, worn, detailSet);
});

test('what is taken for granted or missing about the set is told', () => {
  const { s } = page(knight(3, [set(1, [5, { id: SWORD }]), set(3, [7, { id: 5 }])]), { detailSet: 1 });
  assert.ok(s.detail.includes('沿用目前的'), 'an original that may be another item');
});

test('an off hand in the other pocket is found again', () => {
  const { model } = page(knight(), { selected: 'p:14' });
  assert.equal(model.selected, 'p:12');
});

test('a condition of an item of another set cannot be switched off there', () => {
  const off = { unmet: new Set(['10:s:0']) };
  assert.match(page(knight()).s.detail, /data-met="10:s:0" checked/);
  assert.match(page(knight(), off).s.detail, /data-met="10:s:0">/);
  const { s: { detail } } = page(knight(), { ...off, detailSet: 1 });
  assert.ok(!detail.includes('data-met') && detail.includes('在幫助巨人時力量增加20') && detail.includes('當作符合'));
  assert.match(detail, /力量<\/span><b>\+20/, 'what is switched off is the worn sword, not this one');
});

test('a set in use without any equipment is the own gear', () => {
  const { s } = page(knight(4), { detailSet: -1 });
  assert.ok(s.detail.includes('單手劍甲'));
});

test('the ranking links to the details of each set, and a new code starts at the worn gear', () => {
  const { s } = page(knight());
  assert.ok(['-1', '1', '3'].every((i) => s.compare.includes(`data-look="${i}"`)));
  assert.equal(nextUi({ ...freshUi(), detailSet: 1 }, true).detailSet, null);
  const source = readFileSync(new URL('../public/_shared/gear/page.js', import.meta.url), 'utf8');
  assert.match(source, /ui = \{ \.\.\.nextUi\(ui, keepDolls, gear\)/);
});
