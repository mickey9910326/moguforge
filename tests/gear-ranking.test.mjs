// The extra equipment sets put on one after the other and ranked by the skills of the arcana. Made-up items and characters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allArcana, arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { createFolds } from '../public/_shared/gear/folds.js';
import { compareSets, fitsWeapon } from '../public/_shared/gear/ranking.js';
import { rateRows } from '../public/_shared/gear/rates.js';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, tables } from './fixtures/gear/fake.mjs';

const SWORD = 1000001, GREATSWORD = 1200001, STAFF = 1230031, WAND = 1650001, HANDLE = 1070001, GUN = 1270001, KNUCKLE = 1260001, LANCE = 1250001, BOW = 1040001, CYLINDER = 1060000, HARP = 45145;
const data = tables({
  gear_item_name: [{ item_id: SWORD, local_name: '單手劍甲' }, { item_id: GREATSWORD, local_name: '雙手劍乙' }, { item_id: STAFF, local_name: '集魔杖丙' }, { item_id: 77, local_name: '好鞋子' }],
  skill_rank: [rank(59028, 15, { var3: 10 }, '1000%'), rank(20019, 18, { var13: 700, var18: 0 }, '700%'), rank(59026, 15, { var2: 5, var6: 5, var7: 5 }, '500%'), rank(20002, 18, { var1: 500, var4: 20 }, '500%'),
    rank(54307, 15, { var8: 600, var2: 100, var9: 100 }, '600% 100%'), rank(59124, 15, { var4: 0.05 }, '5%')],
  arcana_level: [{ class_id: 1, arcana_level: 0 }],
});
const TEN = [10, 0, 0, 0, 0, 0]; // attributes that give no damage
const panel = () => ({ charType: 10002, level: 1, limits: { critical: 20, balance: 20, str: 0, int: 0, dex: 0, will: 0, luck: 0 },
  parts: { str: TEN, int: TEN, dex: TEN, will: TEN, luck: TEN, attackMax: [0], attackMin: [0], balance: [0], critRate: [0], base: { life: 0, mana: 0, stamina: 0 }, weaponAttack: {} } });
const weapon = (id, attackMin, attackMax, more = {}) => ({ id, attackMin, attackMax, balance: 50, metadata: '', ...more });
const set = (index, ...items) => ({ index, items: items.map(([slot, item]) => ({ slot, item })) });
const RANKS = { 59028: 15, 20019: 18, 59026: 15, 20002: 18, 54307: 15, 59124: 15 };
const knight = (main, sets, active = -1, classId = 1) => normalizeGear({ v: 1, ...character(classId, [held(10, main.id, main.metadata, main)], { ranks: RANKS }), panel: panel(), extraSets: { active, sets } });
const item = (c, key) => c.items.find((i) => i.key === key);
const order = (i) => i.entries.map((e) => e.index);

test('the sets are put on one by one, and the best comes first', () => {
  const c = compareSets(knight(weapon(SWORD, 100, 200), [set(7, [5, weapon(SWORD, 300, 400)]), set(2, [5, weapon(GREATSWORD, 50, 100)])]), data);
  assert.deepEqual(c.sets.map((s) => [s.index, s.name, s.active, s.weapon]), [[-1, '原裝備', true, '單手劍甲'], [2, '第 3 組', false, '雙手劍乙'], [7, '第 8 組', false, '單手劍甲']]);
  assert.deepEqual(order(item(c, 'rush')), [7, -1, 2]);
  const [first, second] = item(c, 'rush').entries;
  // The average at 50 balance times 1000% and the 700% of 猛擊; no critical, no other damage.
  assert.deepEqual([first.score, second.score], [350 * 17, 150 * 17]);
  assert.deepEqual([first.gap, Math.round(second.gap * 10) / 10], [0, -57.1]);
  assert.equal(item(c, 'rush').trial, true);
});

test('the index has the critical, the extra damage, that of the weapon and the final one', () => {
  const lines = (metadata, more) => weapon(SWORD, 100, 100, { metadata, prefixEffects: [{ code: 19, value: 40 }, { code: 30, value: 0 }], ...more });
  const c = compareSets(knight(weapon(SWORD, 100, 100), [set(0, [5, lines('IMRBT:1:6;IMRBV:1:20;')])]), data);
  const { parts, score } = item(c, 'rush').entries[0];
  assert.deepEqual([parts.attack, parts.rate, parts.weaponExtra, parts.critRate], [100, 1700, 20, 40]);
  const expected = 100 * 17 * (1 + parts.critRate / 100 * parts.critDamage / 100) * (1 + (parts.extraDamage + parts.arcanaDamage) / 100) * 1.2 * parts.final;
  assert.ok(Math.abs(score - expected) < 1e-6);
});

test('a set whose main hand does not fit the skill is left out of that ranking only', () => {
  const c = compareSets(knight(weapon(SWORD, 100, 200), [set(1, [5, weapon(STAFF, 900, 900)]), set(3, [7, { id: 77, metadata: '' }])]), data);
  assert.deepEqual(item(c, 'rush').unfit.map((e) => [e.index, e.weapon]), [[1, '集魔杖丙']]);
  assert.deepEqual(order(item(c, 'rush')), [-1, 3]);
  const none = compareSets(knight(weapon(STAFF, 1, 1), [set(1, [5, weapon(STAFF, 9, 9)])]), data);
  assert.deepEqual([order(item(none, 'rush')), item(none, 'rush').unfit.length], [[], 2]);
});

test('sets of the same score share their place', () => {
  const c = compareSets(knight(weapon(SWORD, 100, 200), [set(1, [5, weapon(SWORD, 100, 200)]), set(2, [5, weapon(SWORD, 10, 20)])]), data);
  assert.deepEqual(item(c, 'rush').entries.map((e) => e.place), [1, 1, 3]);
});

test('the set in use is worn as it is, and what it took off counts for the others', () => {
  const c = compareSets(knight(weapon(SWORD, 300, 300), [set(4, [5, weapon(SWORD, 100, 100)]), set(5, [7, { id: 77, metadata: '' }])], 4), data);
  assert.deepEqual(c.sets.filter((s) => s.active).map((s) => s.name), ['第 5 組']);
  assert.deepEqual(item(c, 'rush').entries.map((e) => [e.index, e.score]), [[4, 5100], [-1, 1700], [5, 1700]]);
});

test('uncertain slots are told, and so is what a number lacks', () => {
  const c = compareSets(knight(weapon(SWORD, 300, 300), [{ index: 0, items: [{ slot: 0, item: { id: 'x' } }, { slot: 5, item: weapon(SWORD, 1, 1) }] }]), data);
  assert.deepEqual(c.sets[1].uncertain, [{ slot: 0, why: 'unread' }]);
  const gear = knight(weapon(SWORD, 300, 300), [set(0, [5, weapon(SWORD, 1, 1)])]);
  delete gear.panel.limits.critical;
  const rush = item(compareSets(gear, data), 'rush');
  assert.deepEqual([rush.entries.length, rush.unknown.length, rush.unknown[0].missing.includes('暴擊率上限')], [0, 2, true]);
});

test('no sets, no arcana with a ranking, or no telling which one is in use', () => {
  const sets = [set(0, [5, weapon(SWORD, 1, 1)])];
  const { extraSets, ...old } = knight(weapon(SWORD, 1, 1), sets);
  assert.equal(compareSets(old, data), null);
  assert.equal(compareSets(knight(weapon(SWORD, 1, 1), sets, -1, 5), data), null, '聖盾守衛 has none');
  assert.equal(compareSets(knight(weapon(SWORD, 1, 1), sets, -1, 99), data), null);
  const unread = compareSets({ ...old, extraSets: { sets } }, data);
  assert.deepEqual([unread.items, unread.sets], [[], []]);
  assert.match(unread.reason, /哪一組/);
  assert.match(compareSets(knight(weapon(SWORD, 1, 1), []), data).reason, /沒有裝備/);
});

test('the choices of the player count, but a condition switched off only for the item it was on', () => {
  const line = { prefixEffects: [{ code: 16, value: 50, condSkill: 5 }] };
  const gear = knight(weapon(SWORD, 100, 100, line), [set(0, [5, weapon(SWORD, 100, 100, line)]), set(1, [7, { id: 77, metadata: '' }])]);
  const attack = (c) => Object.fromEntries(item(c, 'rush').entries.map((e) => [e.index, e.parts.attack]));
  const on = attack(compareSets(gear, data)), off = attack(compareSets(gear, data, { unmet: new Set(['10:p:0']) }));
  assert.deepEqual([off[0], off[1] === off[-1], off[-1] < on[-1]], [on[0], true, true]);
  const ranked = compareSets(gear, data, { ranks: { 59028: 14 } });
  assert.equal(item(ranked, 'rush').unknown.length, 3, 'no such rank in the tables');
});

test('the same question is not worked out twice', () => {
  const gear = knight(weapon(SWORD, 1, 1), [set(0, [5, weapon(SWORD, 1, 1)])]);
  const first = compareSets(gear, data, { manual: { sharpness: 1 } });
  assert.equal(compareSets(gear, data, { manual: { sharpness: 2 } }), first, 'a field of the command only');
  assert.notEqual(compareSets(gear, data, { manual: { circleBash: 2 } }), first);
});

test('every ranking names rates its arcana has and weapons that are known', () => {
  const NAMES = { 1: ['破陣突圍', '閃電雷擊'], 2: ['音波的洗禮破保', '戰場的序曲最大傷害', '活潑板魔法攻擊力', '進行曲移動速度'], 3: ['火雷', '雷擊', '龍焰'], 4: ['流水射擊'], 6: ['超載爆發'], 7: ['毀滅砲擊', '槍手之眼'], 8: ['召喚噩夢'], 9: ['重拍強音'], 10: ['破敵猛擊'] };
  assert.deepEqual(Object.fromEntries(allArcana.filter((a) => a.ranking).map((a) => [a.id, a.ranking.map((r) => r.name)])), NAMES);
  for (const a of allArcana.filter((x) => x.ranking)) {
    for (const r of a.ranking) if (r.rows) for (const key of r.rows) assert.ok(a.rates.some((x) => x.key === key), key);
  }
  const fits = { 1: [SWORD, GREATSWORD], 3: [STAFF, 1050002], 4: [BOW], 6: [LANCE], 7: [GUN], 8: [CYLINDER], 9: [HANDLE], 10: [KNUCKLE] };
  const all = [...new Set(Object.values(fits).flat())];
  for (const [id, ids] of Object.entries(fits)) for (const r of arcanaOf(Number(id)).ranking) assert.deepEqual(all.filter((w) => fitsWeapon(w, r.holds)), all.filter((w) => ids.includes(w)), `${id} ${r.name}`);
  const [sonic, ...songs] = arcanaOf(2).ranking;
  assert.deepEqual([fitsWeapon(WAND, sonic.holds), fitsWeapon(HARP, sonic.holds), songs.every((s) => fitsWeapon(HARP, s.holds) && !fitsWeapon(WAND, s.holds))], [true, false, true]);
  assert.equal(fitsWeapon(undefined, ['one']), false);
});

test('槍手之眼 is ranked by its own percentage, whatever the gun deals', () => {
  const c = compareSets(knight(weapon(GUN, 1, 1), [set(0, [5, weapon(GUN, 900, 900)])], -1, 7), data);
  assert.deepEqual(item(c, 'eye').entries.map((e) => [e.score, e.place]), [[30, 1], [30, 1]]);
  assert.deepEqual([item(c, 'eye').trial, item(c, 'eye').unit], [false, '%']);
});

test('the page has the comparison only with the sets in the code', () => {
  const gear = knight(weapon(SWORD, 100, 200), [set(7, [5, weapon(SWORD, 300, 400)]), set(1, [5, weapon(STAFF, 1, 1)])]);
  const page = (g, more = {}) => { const ui = { ...freshUi(), ...more }; return renderPage(buildModel(g, data, ui), ui); };
  const html = page(gear);
  assert.match(html, /data-section="compare"/);
  assert.deepEqual([...html.matchAll(/class="g-head" data-fold="(\w+)"/g)].map((m) => m[1]).slice(-2), ['todo', 'compare'], 'at the very end');
  const start = createFolds(null);
  const first = renderPage(buildModel(gear, data, freshUi()), freshUi(), (id) => start.isOpen(id, false));
  assert.match(first, /<button type="button" data-fold="debug" aria-expanded="false" aria-controls="gear-debug-body">除錯<\/button><div id="gear-debug-body" hidden><section class="card g-compare"/, 'out of sight until the switch is pressed');
  assert.equal(first.slice(0, first.indexOf('data-fold="debug"')).includes('額外裝備欄比較'), false, 'nothing above points to it');
  assert.match(html, /aria-expanded="true" aria-controls="gear-debug-body">除錯<\/button><div id="gear-debug-body"><section/);
  for (const text of ['額外裝備欄比較', '試算', '破陣突圍', '第 8 組', '使用中', '武器不符', '平均傷害']) assert.ok(html.includes(text), text);
  const compared = html.slice(html.indexOf('data-section="compare"'));
  assert.ok(compared.indexOf('第 8 組') < compared.indexOf('原裝備'), 'the best one first');
  const { extraSets, ...old } = gear;
  assert.ok(!page(old).includes('gear-compare') && !page(old).includes('gear-debug'), 'no switch either');
  assert.ok(!('compare' in renderSections(buildModel(old, data, freshUi()), freshUi())));
  assert.ok(page(gear, { isOpen: () => true }).includes('單手劍甲'));
});

test('names from a code cannot bring HTML along', () => {
  const evil = tables({ gear_item_name: [{ item_id: SWORD, local_name: '<img src=x>' }] });
  const ui = { ...freshUi(), isOpen: () => true };
  assert.ok(!renderSections(buildModel(knight(weapon(SWORD, 1, 2), [set(0, [5, weapon(SWORD, 1, 1)])]), evil, ui), ui).compare.includes('<img src=x>'));
});

test('the page goes on folding when a card is not there', () => {
  const source = readFileSync(new URL('../public/_shared/gear/page.js', import.meta.url), 'utf8');
  assert.ok(!/if \(!head\) return/.test(source));
});
