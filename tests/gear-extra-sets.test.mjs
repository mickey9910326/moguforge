// The extra equipment sets of a code (made-up items only), and the character with another set put on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { wearSet } from '../public/_shared/gear/extra-sets.js';
import { EXTRA_ITEM_UNUSED } from '../public/_shared/gear/keys.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderPage } from '../public/_shared/gear/view.js';
import { held, rank, reforge } from './fixtures/gear/fake.mjs';

const SWORD = 1000001, GREATSWORD = 1200001, WAND = 1650001, KNUCKLE = 1260001, SHURIKEN = 1280001, HANDLE = 1070001, SHIELD = 1400003, PUPPET = 1640001;
const extra = (extraSets) => normalizeGear({ v: 1, items: [], extraSets }).extraSets;
const inSlot = (slot, id, more = {}) => ({ slot, item: { id, ...more } });
const set = (index, ...items) => ({ index, items });
const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '衣服' }], skill: [{ skill_id: 23002, local_name: '精通格鬥' }], skill_rank: [rank(23002, 18, { var1: 13, var2: 26 }, '')],
  metalware_ability: [reforge(1, 'SkillVar2:23002', 1), reforge(2, 'SkillVar2:26000', 1), reforge(3, 'SkillVar2:23063', 1)],
});
const wearing = (items, extraSets, more = {}) => normalizeGear({ v: 1, items, extraSets, ...more });
/** { [pocket]: item id } of what is worn. */
const worn = ({ gear }) => Object.fromEntries(gear.items.map((e) => [e.pocket, e.item.id]));
const why = ({ uncertain }) => Object.fromEntries(uncertain.map((u) => [u.slot, u.why]));

test('the sets come through as they are, off or with one in use', () => {
  for (const active of [-1, 0, 7, 19]) {
    const sets = { active, sets: [{ index: 7, items: [inSlot(5, SWORD, { attackMax: 9, metadata: 'MDEF:f:1;' })], egoWeapons: [{ slot: 5, type: 1, options: '101:5' }] }, set(0)] };
    assert.deepEqual(extra(sets), sets);
  }
});

test('a code without them stays without them', async () => {
  const { gear } = await decodeGear(await encodeGear({ v: 1, items: [] }));
  assert.deepEqual(gear, { v: 2, items: [] });
  for (const wrong of [null, 5, 'x', [], {}, { active: 1 }, { active: 1, sets: {} }]) assert.equal(extra(wrong), undefined, JSON.stringify(wrong));
});

test('what is worn, and all that is counted, stays the same with the sets in the code', () => {
  const plain = { v: 1, items: [held(10, SWORD, '', { attackMax: 50 })] };
  const both = [plain, { ...plain, extraSets: { active: -1, sets: [set(1, inSlot(5, GREATSWORD, { attackMax: 99 }))] } }].map((g) => {
    const ui = freshUi();
    return renderPage(buildModel(normalizeGear(g), data, ui), ui);
  // The card of the skills that weaken a target compares the sets on purpose.
  }).map((page) => page.replace(/<section class="card g-debuffs"[\s\S]*?(?=<div class="g-mid">)/, '')
    .replace(/<label class="g-gearset">[\s\S]*?<\/label>|<p class="g-looking">[\s\S]*?<\/p>|<div class="g-lacks">[\s\S]*?<\/div>/g, '')); // the choice of the set to look at, and what the code lacks
  assert.ok(both[0].includes('g-mid') && !both[0].includes('螺旋勾拳'));
  assert.equal(both[1], both[0]);
});

test('a number of the game that cannot be is left out, never corrected', () => {
  for (const active of [-2, 20, 1.5, '1', null, 4294967295]) assert.deepEqual(extra({ active, sets: [] }), { sets: [] }, String(active));
  for (const index of [-1, 20, 0.5, '0', null, undefined]) assert.deepEqual(extra({ sets: [set(index, inSlot(0, 1))] }), { sets: [] }, String(index));
  assert.deepEqual(extra({ sets: [set(1, inSlot(0, 1)), set(2), set(1, inSlot(0, 2))] }), { sets: [set(2)] }, 'two sets of one number tell nothing');
  assert.deepEqual(extra({ sets: [null, 5, { index: 3 }, { index: 4, items: 'x' }] }), { sets: [] });
});

test('a slot that cannot be is ignored; one whose item cannot be read is marked', () => {
  assert.deepEqual(extra({ sets: [set(0, inSlot(9, 1), inSlot(-1, 1), inSlot('5', 1), null, inSlot(3, 2))] }), { sets: [set(0, inSlot(3, 2))] });
  assert.deepEqual(extra({ sets: [set(0, inSlot(1, 'x'), { slot: 2 }, inSlot(3, 2), inSlot(3, 4), inSlot(4, 5))] }), { sets: [{ ...set(0, inSlot(4, 5)), unread: [1, 2, 3] }] });
});

test('an ego weapon needs its item', () => {
  const ego = (slot, type = 1) => ({ slot, type, options: '' });
  assert.deepEqual(extra({ sets: [{ ...set(0, inSlot(5, 1)), egoWeapons: [ego(5), ego(6), ego(12), { slot: 5 }] }] }).sets[0].egoWeapons, [ego(5)]);
  assert.deepEqual(extra({ sets: [{ ...set(0, inSlot(5, 1)), egoWeapons: [ego(5), ego(5, 2)] }] }).sets[0].egoWeapons, []);
});

test('the fields left out of the items of a set change no number', () => {
  const unused = Object.fromEntries(EXTRA_ITEM_UNUSED.map((k) => [k, 7]));
  const pages = [{}, unused].map((more) => {
    const ui = { ...freshUi(), selected: 'p:10' };
    return renderPage(buildModel(normalizeGear({ v: 1, items: [held(10, SWORD, '', { attackMax: 50, ...more })] }), data, ui), ui);
  });
  assert.equal(pages[1], pages[0]);
});

test('from off, the set goes over what is worn and its empty slots change nothing', () => {
  const r = wearSet(wearing([held(5, 1), held(7, 2), held(32, 9), held(10, SWORD), held(12, SHIELD)], { active: -1, sets: [set(3, inSlot(0, 101), inSlot(5, WAND), inSlot(6, 1400004), inSlot(8, 108))] }), data, 3);
  assert.deepEqual(worn(r), { 5: 101, 7: 2, 10: WAND, 12: 1400004, 17: 108, 32: 9 });
  assert.deepEqual([r.uncertain, r.assumed], [[], []]);
  assert.equal(r.gear.extraSets, undefined);
});

test('from another set, what that one took off comes back first', () => {
  const gear = wearing([held(5, 101), held(6, 102), held(10, WAND)], { active: 0, sets: [set(0, inSlot(0, 1), inSlot(1, 2), inSlot(5, SWORD)), set(1, inSlot(0, 201))] });
  const r = wearSet(gear, data, 1);
  assert.deepEqual([worn(r)[5], worn(r)[6]], [201, 2]);
  assert.deepEqual(worn(wearSet(gear, data, -1)), { 5: 1, 6: 2, 10: SWORD });
  assert.deepEqual(wearSet(gear, data, -1).uncertain, []);
});

test('the set in use is what is worn', () => {
  const gear = wearing([held(5, 101), held(7, 3)], { active: 0, sets: [set(0, inSlot(0, 1))] });
  const r = wearSet(gear, data, 0);
  assert.deepEqual([worn(r), r.uncertain], [{ 5: 101, 7: 3 }, []]);
  assert.deepEqual(wearSet(wearing([held(5, 1)], { active: -1, sets: [] }), data, -1).uncertain, []);
});

test('worn over an empty slot of the set in use: it may be of that set, so it stays and is marked', () => {
  const gear = wearing([held(5, 101), held(7, 3), held(8, 4)], { active: 0, sets: [set(0, inSlot(0, 1)), set(1, inSlot(3, 204))] });
  const r = wearSet(gear, data, 1);
  assert.deepEqual([worn(r), why(r)], [{ 5: 1, 7: 3, 8: 204 }, { 2: 'original' }]);
});

test('an off hand over an empty slot of the set in use is of that set', () => {
  const leave = (...own) => wearSet(wearing([held(10, SWORD), held(12, SHIELD)], { active: 0, sets: [set(0, ...own), set(1, inSlot(5, WAND))] }), data, 1);
  assert.deepEqual([worn(leave(inSlot(5, SWORD))), why(leave(inSlot(5, SWORD)))], [{ 10: WAND }, { 6: 'offGone' }]);
  assert.deepEqual([worn(leave(inSlot(5, GREATSWORD))), why(leave(inSlot(5, GREATSWORD)))], [{ 10: WAND }, {}], 'the own weapon took both hands');
});

test('without the set in use in the code all that is worn may be of it, and an empty slot is no doubt', () => {
  const r = wearSet(wearing([held(5, 101)], { active: 4, sets: [set(1, inSlot(3, 204))] }), data, 1);
  assert.deepEqual(why(r), { 0: 'original' });
});

test('a slot that could not be read is marked', () => {
  const sets = [set(0, inSlot(0, 'x')), set(1, inSlot(3, 'x'))];
  const r = wearSet(wearing([held(5, 101), held(8, 4)], { active: 0, sets }), data, 1);
  assert.deepEqual([worn(r), why(r)], [{ 8: 4 }, { 0: 'unread', 3: 'unread' }]);
});

test('no answer without the sets, the set, or the number in use', () => {
  assert.equal(wearSet(wearing([]), data, 0), null);
  assert.equal(wearSet(wearing([], { active: -1, sets: [set(1)] }), data, 0), null);
  assert.equal(wearSet(wearing([], { sets: [set(1)] }), data, 1), null);
});

test('the off hand goes to its pocket: 14 for puppets, arrows and scores, 12 for the others', () => {
  const to = (id) => Object.keys(worn(wearSet(wearing([held(12, SHIELD)], { active: -1, sets: [set(0, inSlot(5, SWORD), inSlot(6, id))] }), data, 0))).map(Number);
  for (const id of [PUPPET, 1420001, 45001, 61000]) assert.deepEqual(to(id), [10, 14], String(id));
  for (const id of [SHIELD, 1460011, SWORD]) assert.deepEqual(to(id), [10, 12], String(id));
});

test('a weapon for both hands takes the off hand off', () => {
  for (const id of [GREATSWORD, 1230001, KNUCKLE, SHURIKEN, 1290001, 1270001, 1250001]) {
    const r = wearSet(wearing([held(10, HANDLE), held(14, PUPPET)], { active: -1, sets: [set(0, inSlot(5, id))] }, { egoWeapons: [{ pocket: 14, type: 1, options: '' }] }), data, 0);
    assert.deepEqual([worn(r), r.uncertain, r.gear.egoWeapons], [{ 10: id }, [], []], String(id));
  }
});

test('any other weapon leaves it, which is certain only for the same kind of weapon', () => {
  const from = (main, off, next) => wearSet(wearing([held(10, main), held(off === PUPPET ? 14 : 12, off)], { active: -1, sets: [set(0, inSlot(5, next))] }), data, 0);
  assert.deepEqual([worn(from(SWORD, SHIELD, 1000002)), why(from(SWORD, SHIELD, 1000002))], [{ 10: 1000002, 12: SHIELD }, {}]);
  assert.deepEqual([worn(from(HANDLE, PUPPET, SWORD)), why(from(HANDLE, PUPPET, SWORD))], [{ 10: SWORD, 14: PUPPET }, { 6: 'offHand' }]);
});

test('an off hand put on next to a weapon for both hands is marked', () => {
  const r = wearSet(wearing([held(10, GREATSWORD)], { active: -1, sets: [set(0, inSlot(6, SHIELD))] }), data, 0);
  assert.deepEqual([worn(r), why(r)], [{ 10: GREATSWORD, 12: SHIELD }, { 5: 'offHand' }]);
});

test('with an off hand in both pockets it is not known which one a new one replaces', () => {
  const r = wearSet(wearing([held(10, SWORD), held(12, SHIELD), held(14, PUPPET)], { active: -1, sets: [set(0, inSlot(6, SHIELD))] }), data, 0);
  assert.deepEqual([worn(r), why(r)], [{ 10: SWORD, 12: SHIELD }, { 6: 'offPair' }]);
});

test('a set without any weapon: recordings differ on whether the own ones stay', () => {
  const r = wearSet(wearing([held(10, HANDLE), held(14, PUPPET)], { active: -1, sets: [set(0, inSlot(0, 1))] }), data, 0);
  assert.deepEqual([worn(r), why(r)], [{ 5: 1, 10: HANDLE, 14: PUPPET }, { 5: 'noWeapon', 6: 'noWeapon' }]);
});

test('ego weapons go with their items, and the other weapon set is left alone', () => {
  const gear = wearing([held(10, WAND), held(11, 1090020)], { active: 0, sets: [{ ...set(0, inSlot(5, SWORD)), egoWeapons: [{ slot: 5, type: 3, options: '101:1' }] }, { ...set(1, inSlot(5, 1000002)), egoWeapons: [{ slot: 5, type: 5, options: '' }] }] },
    { egoWeapons: [{ pocket: 10, type: 20, options: '' }, { pocket: 11, type: 19, options: '' }] });
  assert.deepEqual(wearSet(gear, data, 1).gear.egoWeapons, [{ pocket: 11, type: 19, options: '' }, { pocket: 10, type: 5, options: '' }]);
  assert.deepEqual(wearSet(gear, data, -1).gear.egoWeapons, [{ pocket: 11, type: 19, options: '' }, { pocket: 10, type: 3, options: '101:1' }]);
  assert.equal(wearSet({ ...gear, egoWeapons: undefined }, data, 1).gear.egoWeapons, undefined, 'unread stays unread');
});

const panel = (weaponAttack) => ({ charType: 10002, level: 1, lifeMax: 900, magicAttackMod: 40, dualWield: true, limits: { str: 950 },
  parts: { str: [100, 20, 0, 0, 5, 0], attackMax: [0, 5, 6, 26], critRate: [0, 1, 2], armorPierce: [0], base: { life: 5 }, weaponAttack } });
const line = (id, level) => ({ metalware: [{ id, level }] });

test('the weapon damage of the server is worked out again from the reforges', () => {
  const gear = wearing([held(6, 1, '', line(1, 5)), held(10, SWORD)], { active: -1, sets: [set(0, inSlot(1, 2, line(1, 17)))] }, { skillRanks: { 23002: 18 }, panel: panel({ melee: [13, 31], range: [1, 2] }) });
  const r = wearSet(gear, data, 0);
  assert.deepEqual(r.gear.panel.parts.weaponAttack, { melee: [13, 43], range: [1, 2] });
  assert.deepEqual([r.missing, r.assumed], [[], []]);
  assert.equal(sourceTable(r.gear, data).groups.find((g) => g.id === 'mastery').rows[0].stats.attackMax, 43);
  assert.deepEqual(gear.panel.parts.weaponAttack.melee, [13, 31], 'the character read from the code is not touched');
});

test('a reforge the tables lack makes the weapon damage incomplete', () => {
  const gear = wearing([held(10, SWORD)], { active: -1, sets: [set(0, inSlot(1, 2, line(99, 1)))] }, { panel: panel({ melee: [13, 26] }) });
  assert.deepEqual(wearSet(gear, data, 0).missing, ['武器傷害加成：細工 #99']);
});

test('shuriken and chain blade reforges are taken to work alike', () => {
  const gear = wearing([held(10, SHURIKEN)], { active: -1, sets: [set(0, inSlot(1, 2, line(2, 3))), set(1, inSlot(1, 2))] }, { panel: panel({ melee: [13, 26], shuriken: [10, 20] }) });
  const r = wearSet(gear, data, 0);
  assert.deepEqual([r.gear.panel.parts.weaponAttack.shuriken, r.missing, r.assumed], [[10, 23], [], ['武器傷害加成的細工']]);
  assert.deepEqual(wearSet(gear, data, 1).assumed, []);
});

test('the server sends the knuckle damage only with a knuckle in hand', () => {
  const sets = { active: -1, sets: [set(0, inSlot(5, KNUCKLE)), set(1, inSlot(5, SWORD))] };
  const attack = panel({ melee: [13, 26], knuckle: [0, 0] });
  assert.deepEqual(wearSet(wearing([held(10, SWORD)], sets, { panel: attack }), data, 0).missing, ['武器傷害加成：精通拳套']);
  assert.deepEqual(wearSet(wearing([held(10, KNUCKLE)], sets, { panel: panel({ melee: [13, 26], knuckle: [10, 20] }) }), data, 0).missing, []);
  assert.deepEqual(wearSet(wearing([held(10, KNUCKLE)], sets, { panel: attack }), data, 1).missing, []);
});

test('a code without the weapon damage says so', () => {
  assert.deepEqual(wearSet(wearing([held(10, SWORD)], { active: -1, sets: [set(0, inSlot(0, 1))] }), data, 0).missing, ['武器傷害加成']);
});

test('sums of the server for the old gear are gone, and the parts that are not of the gear stay', () => {
  const items = [held(5, 1), held(10, SWORD)];
  const extraSets = { active: -1, sets: [set(0, inSlot(0, 2))] };
  const { gear } = wearSet(wearing(items, extraSets, { panel: panel({ melee: [13, 26] }) }), data, 0);
  const { unclassified, totals } = sourceTable(gear, data);
  for (const stat of ['str', 'attackMax', 'critRate', 'magicAttack', 'life']) assert.equal(unclassified[stat], null, stat);
  assert.equal(totals.str.value, 105);
  assert.deepEqual([gear.panel.level, gear.panel.charType, gear.panel.limits.str, gear.panel.parts.armorPierce], [1, 10002, 950, [0]]);
});

test('whatever a code holds there, putting a set on does not crash', () => {
  const good = () => ({ v: 1, items: [held(10, SWORD), held(12, SHIELD)], panel: panel({ melee: [1, 2] }), egoWeapons: [],
    extraSets: { active: 0, ownTitles: { titleId: 1, optionTitleId: 2 }, sets: [
      { ...set(0, inSlot(5, WAND, line(1, 1))), egoWeapons: [{ slot: 5, type: 1, options: '1:1' }], swap: 32, titles: { titleId: 3, optionTitleId: 0 }, echoSwap: 5, echoStones: [{ slot: 2, item: { id: 53935, metadata: 'MIESBG:4:30;', awakening: [{ code: 155, level: 1, skill: 23002, var: 2 }] } }] },
      { ...set(1, inSlot(0, 1), inSlot(6, PUPPET)), swap: 65, titles: {}, echoSwap: 1, echoStones: [{ slot: 0, item: { id: 53934 } }] }] } });
  const paths = (v, at = []) => (v && typeof v === 'object' ? Object.keys(v).flatMap((k) => [[...at, k], ...paths(v[k], [...at, k])]) : []);
  for (const path of paths(good().extraSets)) {
    for (const value of ['<img src=x>', null, {}, [], [null], -1, 1.5, true, '__proto__', 1e308]) {
      const raw = good();
      path.slice(0, -1).reduce((o, k) => o[k], raw.extraSets)[path.at(-1)] = value;
      const gear = normalizeGear(raw);
      for (const index of [-1, 0, 1]) {
        const r = wearSet(gear, data, index);
        const ui = freshUi();
        if (r) assert.ok(!renderPage(buildModel(r.gear, data, ui), ui).includes('<img src=x>'), path.join('.'));
      }
    }
  }
});
