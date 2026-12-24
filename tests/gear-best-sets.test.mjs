// The numbers of the skills take the best of all extra equipment sets and of both weapon sets. Made-up items and characters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allArcana } from '../public/_shared/gear/arcana/index.js';
import { pickCircles } from '../public/_shared/gear/circles.js';
import { setsToCompare, wearSet } from '../public/_shared/gear/extra-sets.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { rateRows } from '../public/_shared/gear/rates.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { byKey, character, held, rank, reforge, tables } from './fixtures/gear/fake.mjs';

const SWORD = 1000001, GREATSWORD = 1200001, STAFF = 1230031;
const data = tables({
  gear_item_name: [{ item_id: SWORD, local_name: '單手劍甲' }, { item_id: GREATSWORD, local_name: '雙手劍乙' }, { item_id: STAFF, local_name: '集魔杖丙' }],
  skill_rank: [rank(59028, 15, { var3: 10 }, '1000%'), rank(20019, 18, { var13: 700, var18: 0 }, '700%'), rank(59026, 15, { var2: 5, var6: 5, var7: 5 }, '500%'), rank(20002, 18, { var1: 500, var4: 20 }, '500%'),
    rank(22001, 18, { var1: 300 }, '300%'), rank(20012, 18, { var4: 400 }, '400%'), rank(59024, 15, { var2: 6, var5: 1 }, '600%'), rank(59025, 15, { var7: 7, var10: 1, var12: 1 }, '700%'), rank(59023, 15, { var1: 1 }, '100%')],
  metalware_ability: [reforge(1, 'SkillVar3:59028', 10), reforge(2, 'SkillVar2:59026', 10)],
  arcana_level: [{ class_id: 1, arcana_level: 0 }],
});
const RUSH = 1, LIGHTNING = 2;
const sword = (id, ability, level) => ({ id, metadata: '', ...(level && { metalware: [{ id: ability, level }] }) });
const set = (index, ...items) => ({ index, items: items.map(([slot, item]) => ({ slot, item })) });
const RANKS = { 59028: 15, 20019: 18, 59026: 15, 20002: 18 };
const knight = (items, extraSets, classId = 1) => normalizeGear({ v: 1, ...character(classId, items.map(([pocket, item]) => held(pocket, item.id, '', item)), { ranks: RANKS }), ...(extraSets && { extraSets }) });
const modelOf = (gear, ui) => buildModel(gear, data, { ...freshUi(), isOpen: () => true, ...ui });
const from = (r) => r.from && [r.from.name, r.from.weaponSet];
const rate = (r) => (r.borrowed ? r.combined : r.total);

test('each skill takes the set with its highest rate', () => {
  const gear = knight([[10, sword(SWORD)]], { active: -1, sets: [set(1, [5, sword(SWORD, RUSH, 5)]), set(3, [5, sword(GREATSWORD, LIGHTNING, 9)])] });
  const rows = byKey(modelOf(gear).rates);
  assert.deepEqual([from(rows.rush), rows.rush.total], [['第 2 組', 'I'], 1050]);
  assert.deepEqual([from(rows.lightning), rows.lightning.from.weapon, rows.lightning.from.active], [['第 4 組', 'I'], '雙手劍乙', false]);
  assert.deepEqual(from(rows.bash), ['原裝備', 'I']);
});

test('every rate is the highest of all sets worked out one by one', () => {
  const gear = knight([[10, sword(SWORD, RUSH, 2)], [11, sword(GREATSWORD, LIGHTNING, 4)]],
    { active: 2, sets: [set(0, [5, sword(STAFF, RUSH, 20)]), set(2, [5, sword(SWORD, RUSH, 2)]), set(5, [5, sword(SWORD, RUSH, 7)], [1, sword(9, LIGHTNING, 3)])] });
  const model = modelOf(gear);
  const circles = pickCircles(gear, data, model.arcana, 'auto');
  const single = setsToCompare(gear.extraSets).flatMap((index) => ['I', 'II'].flatMap((weaponSet) => {
    const { gear: worn } = wearSet(gear, data, index);
    const main = worn.items.find((e) => e.pocket === (weaponSet === 'I' ? 10 : 11))?.item.id;
    return [SWORD, GREATSWORD].includes(main) ? [byKey(rateRows(worn, data, { weaponSet, circles }))] : [];
  }));
  assert.ok(single.length > 5);
  const alone = model.rates.filter((r) => model.rates.filter((x) => (x.short ?? x.name) === (r.short ?? r.name)).length === 1);
  for (const r of alone) assert.equal(rate(r) ?? 0, Math.max(...single.map((rows) => rate(rows[r.key]))), r.key);
  const hits = (rows) => rows.filter((r) => (r.short ?? r.name) === '閃電雷擊').reduce((n, r) => n + rate(r), 0);
  assert.equal(hits(model.rates), Math.max(...single.map((rows) => hits(Object.values(rows)))));
});

test('the hits of one use and what they borrow come from one set', () => {
  const gear = knight([[10, sword(SWORD)]], { active: -1, sets: [set(1, [5, sword(SWORD, LIGHTNING, 5)]), set(3, [5, sword(GREATSWORD)])] });
  const rows = byKey(modelOf(gear).rates);
  assert.equal(new Set(['lightning', 'lightningInfused', 'lightningFrozen'].map((key) => rows[key].from)).size, 1);
  assert.equal(rows.rush.borrowed.rows[0].key, 'bash');
});

test('the weapon has to fit, and with none the worn gear is told', () => {
  const gear = knight([[10, sword(SWORD)]], { active: -1, sets: [set(1, [5, sword(STAFF, RUSH, 20)])] });
  assert.deepEqual(from(byKey(modelOf(gear).rates).rush), ['原裝備', 'I']);
  const none = modelOf(knight([[10, sword(STAFF)], [11, sword(STAFF, RUSH, 1)]]), { weaponSet: 'II' });
  assert.deepEqual([byKey(none.rates).rush.from, byKey(none.rates).rush.total], [null, 1010]);
  assert.match(renderSections(none, { ...freshUi(), weaponSet: 'II' }).rates, /主手的武器都不合，用目前穿著的武器組 II 計算/);
});

test('of equal sets the own gear goes first, then the lowest number, then weapon set I', () => {
  const same = sword(SWORD, RUSH, 5);
  const sets = [set(6, [5, same]), set(2, [5, same])];
  assert.deepEqual(from(byKey(modelOf(knight([[10, sword(SWORD)]], { active: -1, sets })).rates).rush), ['第 3 組', 'I']);
  assert.deepEqual(from(byKey(modelOf(knight([[10, same], [11, same]], { active: -1, sets }), { weaponSet: 'II' }).rates).rush), ['原裝備', 'I']);
});

test('without extra sets only the two weapon sets are compared, whichever is chosen', () => {
  const gear = knight([[10, sword(SWORD)], [11, sword(SWORD, RUSH, 5)]]);
  for (const weaponSet of ['I', 'II']) {
    const rows = byKey(modelOf(gear, { weaponSet }).rates);
    assert.deepEqual([from(rows.rush), rows.rush.total, from(rows.bash)], [['目前穿著', 'II'], 1050, ['目前穿著', 'I']]);
  }
  const one = modelOf(knight([[10, sword(SWORD)]]));
  assert.ok(!renderSections(one, freshUi()).rates.includes('目前穿著'));
  assert.ok(!renderSections(modelOf(knight([[10, sword(SWORD)]], { sets: [set(1, [5, sword(SWORD, RUSH, 5)])] })), freshUi()).rates.includes('第 2 組'), 'the set in use was not read');
});

test('typed numbers count for every set', () => {
  const gear = knight([[10, sword(SWORD)]], { active: -1, sets: [set(1, [5, sword(SWORD, RUSH, 5)])] });
  assert.equal(byKey(modelOf(gear, { ranks: { 59028: 1 } }).rates).rush.rank, 1);
  assert.equal(byKey(modelOf(gear, { manual: { circleBash: 12 } }).rates).bash.circle, 12);
});

test('each number says which set and weapon it is of', () => {
  const gear = knight([[10, sword(SWORD)], [11, sword(GREATSWORD, LIGHTNING, 4)]], { active: -1, sets: [set(1, [5, sword(SWORD, RUSH, 5)])] });
  const model = modelOf(gear);
  const { rates, overview } = renderSections(model, freshUi());
  const row = (name) => rates.split('<tr>').find((r) => r.includes(name)).replace(/<[^>]*>/g, ' ');
  assert.match(row('破陣突圍'), /第 2 組・單手劍甲/);
  assert.match(row('閃電雷擊'), /原裝備・雙手劍乙・武器組 II\s*使用中/);
  assert.ok(overviewOf(model).rates.some((r) => r.name === '破陣突圍'));
  assert.ok(!/第 \d+ 組|原裝備|武器組/.test(overview), 'the overview does not say which gear');
});

test('every arcana with rates names the weapons they need', () => {
  for (const a of allArcana) assert.equal(Boolean(a.rates), Array.isArray(a.holds) && a.holds.length > 0, a.name);
});

test('a skill of another weapon does not take the wand', () => {
  const release = allArcana.find((a) => a.id === 3).rates.find((r) => r.key === 'release');
  assert.deepEqual(release.holds, ['chainBlade']);
});
