// The three skills that weaken a target, over the extra equipment sets put on by wearSet(). Items, characters and tables are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { debuffSets } from '../public/_shared/gear/debuff-sets.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, reforge, tables } from './fixtures/gear/fake.mjs';

const [KNUCKLE, CHAIN, CYLINDER, SWORD, GLOVE] = [1260001, 1290001, 1060001, 1000059, 77];
const [UPPER, MARK, HYDRA] = [24201, 27010, 35024];
const data = tables({
  gear_item_name: [{ item_id: KNUCKLE, local_name: '拳套甲' }],
  skill_rank: [rank(UPPER, 18, { var3: 103, var4: 23, var6: 80, var7: 300000, var11: 22, var12: 11 }), rank(MARK, 18, { var3: 200000, var9: 53 }),
    rank(HYDRA, 15, { var3: 30000, var8: 105, var9: 31, var11: 300000, var12: 22, var13: 11 })],
  metalware_ability: [reforge(1, 'SkillVar3:24201', 1), reforge(2, 'SkillVar4:24201', 1), reforge(4, 'SkillVar9:27010', 0.25), reforge(7, 'SkillVar9:35024', 0.5)],
});
const thing = (id, ...lines) => ({ id, metadata: '', metalware: lines.map(([r, level]) => ({ id: r, level })) });
const set = (index, ...items) => ({ index, items: items.map(([slot, item]) => ({ slot, item })) });
const RANKS = { [UPPER]: 18, [MARK]: 18, [HYDRA]: 15 };
const player = (worn, sets, active = -1, ranks = RANKS) => normalizeGear({ v: 1, ...character(3, worn, { ranks }), ...(sets && { extraSets: { ...(active !== null && { active }), sets } }) });
const read = (gear, options) => debuffSets(gear, data, options);
const from = (r) => r.from && [r.from.index, r.from.weaponSet];
const value = (r, key) => r.numbers.find((n) => n.key === key)?.value;

test('each skill takes its best set on its own', () => {
  const [upper, mark, hydra] = read(player([held(10, SWORD)], [
    set(0, [5, thing(KNUCKLE)], [1, thing(GLOVE, [1, 10])]), set(4, [5, thing(KNUCKLE)], [1, thing(GLOVE, [2, 2])]), set(6, [5, thing(CHAIN)], [1, thing(GLOVE, [4, 8])]), set(9, [5, thing(CHAIN)]),
  ])).rows;
  assert.deepEqual([from(upper), value(upper, 'protection'), value(upper, 'defence')], [[4, 'I'], 25, 103], 'protection first');
  assert.deepEqual([from(mark), value(mark, 'damage')], [[6, 'I'], 55]);
  assert.deepEqual([hydra.available, hydra.from, hydra.reason], [false, null, '各組的主手都不是鋼瓶']);
  assert.deepEqual([upper.from.name, upper.from.weapon, upper.from.active], ['第 5 組', '拳套甲', false]);
});

test('of equals the lowest number wins, the own gear before all sets, and the clothes of a set also count with the second weapon set', () => {
  const gear = player([held(10, SWORD), held(11, KNUCKLE)], [set(2, [7, thing(GLOVE)]), set(3, [1, thing(GLOVE, [2, 5])])]);
  assert.deepEqual([from(read(gear).rows[0]), value(read(gear).rows[0], 'protection')], [[3, 'II'], 28]);
  const same = player([held(10, KNUCKLE)], [set(2, [7, thing(GLOVE)])]);
  assert.deepEqual([from(read(same).rows[0]), read(same).rows[0].from.name, read(same).rows[0].from.active], [[-1, 'I'], '原裝備', true]);
  const two = player([held(10, KNUCKLE), held(11, KNUCKLE)], [set(2, [7, thing(GLOVE)])]);
  assert.deepEqual(from(read(two, { weaponSet: 'II' }).rows[0]), [-1, 'II']);
});

test('the set in use does not win against an equal set with a lower number', () => {
  const [upper] = read(player([held(10, KNUCKLE)], [set(1, [5, thing(KNUCKLE)]), set(3, [5, thing(CHAIN)]), set(4, [5, thing(SWORD)])], 4)).rows;
  assert.deepEqual([from(upper), upper.from.active], [[1, 'I'], false]);
});

test('the set in use is what is worn, and its items are the originals', () => {
  const gear = player([held(10, KNUCKLE)], [set(1, [5, thing(CHAIN)]), set(2, [7, thing(GLOVE)])], 1);
  const [upper, mark] = read(gear).rows;
  assert.deepEqual([from(upper), upper.from.name, upper.from.active], [[1, 'I'], '第 2 組', true]);
  assert.deepEqual([from(mark), mark.from.active], [[-1, 'I'], false]);
});

test('what is unsure about the set comes along, without the hands when the second weapon set is used', () => {
  const broken = { index: 5, items: [{ slot: 5, item: thing(KNUCKLE) }, { slot: 1, item: null }] };
  const [upper] = read(player([held(10, SWORD)], [broken])).rows;
  assert.deepEqual([from(upper), upper.from.uncertain], [[5, 'I'], [{ slot: 1, why: 'unread' }]]);
  const [other] = read(player([held(10, SWORD), held(11, KNUCKLE)], [set(5, [1, thing(GLOVE, [1, 1])])])).rows;
  assert.deepEqual([from(other), other.from.uncertain], [[5, 'II'], []]);
});

test('a reason that is not the weapon goes before it', () => {
  const [upper] = read(player([held(10, SWORD)], [set(1, [5, thing(KNUCKLE)])], -1, { [MARK]: 18 })).rows;
  assert.deepEqual([upper.available, upper.reason], [false, '還沒學會這個技能']);
});

test('without sets that can be put on the card shows what is worn', () => {
  for (const gear of [player([held(10, KNUCKLE)]), player([held(10, KNUCKLE)], [set(1, [1, thing(GLOVE)])], null), player([held(10, KNUCKLE)], [])]) assert.equal(read(gear), null);
});

const card = (gear) => { const ui = freshUi(); return renderSections(buildModel(gear, data, ui), ui).debuffs; };
test('the card says which set, and is as before for a code without sets', () => {
  const sets = [{ index: 5, items: [{ slot: 5, item: thing(KNUCKLE) }, { slot: 1, item: null }] }];
  const html = card(player([held(10, SWORD)], sets));
  for (const text of ['第 6 組', '拳套甲', '讀不到手部裝備', '各組的主手都不是鋼瓶', '分別挑出最高的一組', '相同時以編號低的為準']) assert.ok(html.includes(text), text);
  const plain = card(player([held(10, KNUCKLE)]));
  assert.ok(!/第 \d+ 組|原裝備|最高的一組/.test(plain) && plain.includes('主手不是鋼瓶'));
});
