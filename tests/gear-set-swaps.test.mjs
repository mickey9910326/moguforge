// The ticks, the titles and the echo stones of the extra equipment sets, as they come out of a code (made-up values only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { setsToCompare, wearSet } from '../public/_shared/gear/extra-sets.js';
import { unreadKeys } from '../public/_shared/gear/keys.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { compareSets } from '../public/_shared/gear/ranking.js';
import { reforgeTotals } from '../public/_shared/gear/rates.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderPage } from '../public/_shared/gear/view.js';
import { problemsOf } from '../tools/gear-examples.mjs';
import { held, rank, reforge } from './fixtures/gear/fake.mjs';

const extra = (extraSets) => normalizeGear({ v: 1, items: [], extraSets }).extraSets;
/** What is left of one field of a set, or of the sets. */
const field = (key, value) => extra({ active: 0, sets: [{ index: 0, items: [], [key]: value }] }).sets[0][key];
const own = (value) => extra({ active: 0, ownTitles: value, sets: [] }).ownTitles;
const stone = (slot, id = 53935) => ({ slot, item: { id, metadata: 'MIESBG:4:30;' } });

const EXAMPLE = {
  active: 1, ownTitles: { titleId: 101, optionTitleId: 201 },
  sets: [
    { index: 0, swap: 96, items: [{ slot: 5, item: { id: 1 } }], titles: {}, echoSwap: 0, echoStones: [] },
    { index: 1, swap: 0, items: [], titles: { titleId: 102, optionTitleId: 0 }, echoSwap: 5, echoStones: [stone(2)] },
  ],
};

test('the ticks, titles and echo stones come through as they are', async () => {
  assert.deepEqual(extra(EXAMPLE), EXAMPLE);
  const { gear } = await decodeGear(await encodeGear({ v: 1, items: [], extraSets: EXAMPLE }));
  assert.deepEqual(gear.extraSets, EXAMPLE);
  assert.deepEqual(problemsOf({ v: 1, items: [], skillRanks: {}, extraSets: EXAMPLE }), []);
});

test('all of them are optional', () => {
  const old = { active: 0, sets: [{ index: 0, items: [] }] };
  assert.deepEqual(extra(old), old);
});

test('ticks that cannot be are not read', () => {
  for (const [key, most] of [['swap', 511], ['echoSwap', 7]]) {
    for (const good of [0, 1, most]) assert.equal(field(key, good), good);
    for (const bad of [-1, most + 1, 1.5, '1', null, true, [], {}]) assert.equal(field(key, bad), undefined, `${key} ${JSON.stringify(bad)}`);
  }
});

test('titles are both or none', () => {
  const both = { titleId: 0, optionTitleId: 70000 };
  assert.deepEqual([field('titles', both), own(both)], [both, both]);
  assert.deepEqual(field('titles', {}), {}, 'none set in this set');
  assert.equal(own({}), undefined, 'the own titles are always known in full');
  for (const bad of [null, 5, 'x', [], { titleId: 1 }, { optionTitleId: 1 }, { titleId: 1, optionTitleId: '2' }, { titleId: -1, optionTitleId: 0 }, { titleId: 1.5, optionTitleId: 0 }, { name: 'x' }]) {
    assert.deepEqual([field('titles', bad), own(bad)], [undefined, undefined], JSON.stringify(bad));
  }
  assert.deepEqual(field('titles', { ...both, name: 'x' }), both);
});

test('one echo stone that cannot be read leaves the list unread: an empty slot would mean it was taken off', () => {
  assert.deepEqual(field('echoStones', []), []);
  for (const bad of [null, 5, {}, [null], [stone(3)], [stone(-1)], [stone('1')], [stone(0), { slot: 1 }], [stone(0), stone(1, 'x')], [stone(1), stone(1)]]) {
    assert.equal(field('echoStones', bad), undefined, JSON.stringify(bad));
  }
  assert.deepEqual(field('echoStones', [{ ...stone(0), owner: 'x' }]), [stone(0)]);
});

test('the metadata of the stones is looked at like that of the items', () => {
  const sets = (metadata) => ({ active: 0, sets: [{ index: 0, items: [], echoStones: [{ slot: 0, item: { id: 53935, metadata } }] }] });
  assert.deepEqual(unreadKeys({ extraSets: sets('XYZ:4:3;') }), [{ key: 'XYZ', items: 1, values: ['3'] }]);
  assert.deepEqual(problemsOf({ v: 1, items: [], skillRanks: {}, extraSets: sets('OWNER:s:x;') }), ['額外裝備欄有清單外的 metadata']);
});

// Putting a set on by its ticks.
const data = buildGearData({
  skill: [{ skill_id: 23002, local_name: '精通格鬥' }], skill_rank: [rank(23002, 18, { var1: 13, var2: 26 }, '')], metalware_ability: [reforge(1, 'SkillVar2:23002', 1)],
  title: [{ title_id: 101, local_name: '原稱號', effect: ': : SetParamOnEquip(Str, +5);' }, { title_id: 102, local_name: '組稱號', effect: ': : SetParamOnEquip(Str, +30);' }, { title_id: 201, local_name: '原第二', effect: '' }],
});
const SWORD = 1000001, SHIELD = 1400003, PUPPET = 1640001, GREATSWORD = 1200001;
const bits = (...slots) => slots.reduce((n, s) => n | (1 << s), 0);
const inSlot = (slot, id) => ({ slot, item: { id } });
/** Everything read, unless more says otherwise with undefined; old() is a set of a code from before the ticks. */
const set = (index, swap, items = [], more = {}) => ({ index, items, swap, titles: {}, echoSwap: 0, echoStones: [], ...more });
const old = (index, items) => ({ index, items });
const wearing = (items, extraSets, more = {}) => normalizeGear({ v: 1, items, extraSets, ...more });
const worn = (r) => Object.fromEntries(r.gear.items.map((e) => [e.pocket, e.item.id]));
const whys = (r) => r.uncertain.map((u) => u.why);
const both = (r) => [worn(r), whys(r)];

test('a ticked slot is put on or taken off, and one without a tick is left alone whatever it holds', () => {
  const gear = wearing([held(5, 1), held(6, 2), held(7, 3), held(8, 4)], { active: -1, sets: [set(0, bits(0, 1), [inSlot(0, 101), inSlot(2, 103)])] });
  assert.deepEqual(both(wearSet(gear, data, 0)), [{ 5: 101, 7: 3, 8: 4 }, []]);
});

test('back from the set in use, in its four cases', () => {
  // Slot 0 ticked with an item, 1 ticked and empty, 2 empty without a tick, 3 with an item and no tick.
  const gear = wearing([held(5, 101), held(6, 102), held(7, 3), held(8, 4)], { active: 0, sets: [set(0, bits(0, 1), [inSlot(0, 1), inSlot(3, 104)]), set(1, bits(3), [inSlot(3, 204)])] });
  assert.deepEqual(both(wearSet(gear, data, -1)), [{ 5: 1, 7: 3, 8: 4 }, []]);
  assert.deepEqual(both(wearSet(gear, data, 1)), [{ 5: 1, 7: 3, 8: 204 }, []]);
});

test('hands follow the ticks only', () => {
  const from = (items, ...rest) => wearSet(wearing(items, { active: -1, sets: [set(0, ...rest)] }), data, 0);
  const own = [held(10, SWORD), held(12, SHIELD)];
  assert.deepEqual(both(from(own, bits(5), [inSlot(5, GREATSWORD)])), [{ 10: GREATSWORD, 12: SHIELD }, []], 'no tick on the off hand');
  assert.deepEqual(both(from(own, bits(5, 6), [inSlot(5, PUPPET)])), [{ 10: PUPPET }, []]);
  assert.deepEqual(both(from(own, 0, [inSlot(0, 1)])), [{ 10: SWORD, 12: SHIELD }, []], 'a set without weapons is no doubt');
  assert.deepEqual(both(from([held(12, SHIELD), held(14, PUPPET)], bits(6))), [{}, []], 'both pockets of the off hand');
  assert.deepEqual(both(from([held(12, SHIELD), held(14, PUPPET)], bits(6), [inSlot(6, SHIELD + 1)])), [{ 12: SHIELD + 1 }, []]);
  const back = (swap) => wearSet(wearing(own, { active: 0, sets: [set(0, swap, [inSlot(5, SWORD + 1)])] }), data, -1);
  assert.deepEqual([both(back(bits(5, 6))), both(back(bits(5)))], [[{ 10: SWORD + 1 }, []], [{ 10: SWORD + 1, 12: SHIELD }, []]]);
});

test('without the ticks of one set only the step of that set is guessed', () => {
  const gear = (a, b) => wearing([held(5, 101), held(7, 3)], { active: 0, sets: [set(0, a, [inSlot(0, 1)]), set(1, b, [inSlot(3, 204)])] });
  assert.deepEqual(both(wearSet(gear(undefined, bits(3)), data, 1)), [{ 5: 1, 7: 3, 8: 204 }, ['original']]);
  assert.deepEqual(both(wearSet(gear(undefined, bits(2, 3)), data, 1)), [{ 5: 1, 8: 204 }, []], 'what is taken off is no doubt any more');
  assert.deepEqual(both(wearSet(gear(bits(0), undefined), data, 1)), [{ 5: 1, 7: 3, 8: 204 }, []]);
});

test('an item that cannot be read only matters with a tick', () => {
  const gear = (a, b) => wearing([held(5, 101), held(8, 4)], { active: 0, sets: [set(0, a, [inSlot(0, 'x')]), set(1, b, [inSlot(3, 'x')])] });
  assert.deepEqual(both(wearSet(gear(bits(0), bits(3)), data, 1)), [{}, ['unread', 'unread']]);
  assert.deepEqual(both(wearSet(gear(0, 0), data, 1)), [{ 5: 101, 8: 4 }, []]);
});

// Echo stones: 53934 red, 53935 blue, 53936 yellow, 53937 silver, 53938 black; 3610000 + n has the colour n % 5.
const [RED, BLUE, YELLOW, SILVER, BLACK] = [53934, 53935, 53936, 53937, 53938];
const other = (id) => id - 53934 + 3610000;
const stones = (echoSwap, ...cells) => ({ echoSwap, echoStones: cells.map(([slot, id]) => stone(slot, id)) });
const wears = (...ids) => ids.flatMap((id, i) => (id ? [held(62 + i, id)] : []));

test('stones are put on, taken off or left alone', () => {
  const to = (more, ...ids) => both(wearSet(wearing(wears(...ids), { active: -1, sets: [set(0, 0, [], more)] }), data, 0));
  assert.deepEqual(to(stones(1, [0, other(RED)]), RED, BLUE, BLACK), [{ 62: other(RED), 63: BLUE, 64: BLACK }, []]);
  assert.deepEqual(to(stones(2), RED, BLUE, BLACK), [{ 62: RED, 64: BLACK }, []]);
  assert.deepEqual(to(stones(0, [0, YELLOW]), RED, BLUE, BLACK), [{ 62: RED, 63: BLUE, 64: BLACK }, []]);
  assert.deepEqual(to(stones(1, [0, YELLOW]), RED, BLUE, BLACK), [{ 62: YELLOW, 63: BLUE, 64: BLACK }, []], 'no other of its colour');
  assert.deepEqual(to(stones(4, [2, YELLOW]), RED), [{ 62: RED, 64: YELLOW }, []]);
});

test('a stone takes the place of the one of its colour, and that is undone the same way', () => {
  const third = set(0, 0, [], stones(4, [2, other(RED)]));
  assert.deepEqual(both(wearSet(wearing(wears(RED, BLUE, BLACK), { active: -1, sets: [third] }), data, 0)), [{ 62: other(RED), 63: BLUE, 64: BLACK }, []]);
  const used = { active: 0, sets: [set(0, 0, [], stones(4, [2, RED])), set(1, 0, [], stones(1, [0, SILVER]))] };
  const gear = wearing(wears(other(RED), BLUE, BLACK), used);
  assert.deepEqual(both(wearSet(gear, data, -1)), [{ 62: RED, 63: BLUE, 64: BLACK }, []]);
  assert.deepEqual(both(wearSet(gear, data, 1)), [{ 62: SILVER, 63: BLUE, 64: BLACK }, []]);
});

test('from the set in use: a stone off comes back, an empty slot was empty, one without a tick is not the own one', () => {
  const back = (more, ...ids) => both(wearSet(wearing(wears(...ids), { active: 0, sets: [set(0, 0, [], more)] }), data, -1));
  assert.deepEqual(back(stones(7, [0, RED], [1, BLUE]), other(RED), other(BLUE), BLACK), [{ 62: RED, 63: BLUE }, []]);
  assert.deepEqual(back(stones(1, [0, RED], [1, YELLOW]), YELLOW, BLUE), [{ 62: RED, 63: BLUE }, []]);
  assert.deepEqual(back(stones(1, [0, RED]), null, BLUE), [{ 62: RED, 63: BLUE }, []], 'the set takes it off');
});

test('stones whose order no recording settles are marked', () => {
  // The third goes to the first place by its colour, and the first is to be taken off.
  const clash = set(0, 0, [], stones(5, [2, other(RED)]));
  assert.deepEqual(whys(wearSet(wearing(wears(RED, BLUE, BLACK), { active: -1, sets: [clash] }), data, 0)), ['echo']);
  // Two of one colour: nothing the set could have been leads to what is worn.
  const odd = wearSet(wearing(wears(RED, other(RED)), { active: 0, sets: [set(0, 0, [], stones(1, [0, BLUE]))] }), data, -1);
  assert.deepEqual(whys(odd), ['echo']);
});

test('stones that were not read stay and are marked, but not in a code from before them', () => {
  const to = (more) => both(wearSet(wearing(wears(RED), { active: -1, sets: [set(0, 1, [inSlot(0, 1)], more)] }), data, 0));
  const kept = { 5: 1, 62: RED };
  assert.deepEqual(to({ echoSwap: 1, echoStones: undefined }), [kept, ['echoUnread']]);
  assert.deepEqual(to({ echoStones: [stone(0)], echoSwap: undefined }), [kept, ['echoUnread']]);
  assert.deepEqual(to({ echoStones: undefined }), [kept, []], 'without a tick there is nothing to know');
  assert.deepEqual(both(wearSet(wearing(wears(RED), { active: -1, sets: [old(0, [inSlot(0, 1)])] }), data, 0)), [kept, []]);
});

test('the larger of the reforges and the stone counts anew, in the weapon damage too', () => {
  const awake = (level) => ({ awakening: [{ code: 155, level, skill: 23002, var: 2 }] });
  const table = buildGearData({ skill: [{ skill_id: 23002, local_name: '精通格鬥' }], skill_rank: [rank(23002, 18, { var1: 13, var2: 26 }, '')], metalware_ability: [reforge(1, 'SkillVar2:23002', 1)],
    metalware_realview: [{ ability_code: 'SkillVar2:23002', realview: 1 }] });
  const gear = wearing([held(6, 1, '', { metalware: [{ id: 1, level: 5 }] }), held(10, SWORD), held(62, RED)],
    { active: -1, sets: [set(0, 0, [], { echoSwap: 1, echoStones: [{ slot: 0, item: { id: other(RED), ...awake(17) } }] })] },
    { skillRanks: { 23002: 18 }, panel: { parts: { weaponAttack: { melee: [13, 31] } } } });
  const r = wearSet(gear, table, 0);
  const counted = reforgeTotals(r.gear, table, 'I')['SkillVar2:23002'];
  assert.equal(counted.echo, true);
  assert.deepEqual(r.gear.panel.parts.weaponAttack.melee, [13, 26 + counted.value]);
});

const OWN = { titleId: 101, optionTitleId: 201 }, OF_SET = { titleId: 102, optionTitleId: 0 };
const titled = (now, extraSets) => wearing([held(5, 1)], extraSets, { profile: { titles: now }, panel: { parts: { str: [100, 0] } } });
const title = (gear, index) => { const r = wearSet(gear, data, index); return [r.gear.profile.titles, whys(r)]; };

test('a set has its own titles or keeps the own ones', () => {
  const sets = [set(0, 0, [], { titles: OF_SET, ...stones(0) }), set(1, 0, [], { titles: {}, ...stones(0) }), set(2, 0, [], { titles: { titleId: 0, optionTitleId: 201 }, ...stones(0) })];
  const off = titled(OWN, { active: -1, sets });
  assert.deepEqual([0, 1, 2].map((i) => title(off, i)), [[OF_SET, []], [OWN, []], [{ titleId: 0, optionTitleId: 201 }, []]]);
  const used = titled(OF_SET, { active: 0, ownTitles: OWN, sets });
  assert.deepEqual([-1, 0, 1].map((i) => title(used, i)), [[OWN, []], [OF_SET, []], [OWN, []]]);
  assert.deepEqual(sourceTable(wearSet(off, data, 0).gear, data).totals.str.value - sourceTable(wearSet(off, data, 1).gear, data).totals.str.value, 25);
});

test('own titles that cannot be told are taken to be those worn now, with a mark', () => {
  const used = (more, now = OWN) => titled(now, { active: 0, sets: [set(0, 0, [], { titles: undefined, ...more }), set(1, 0), set(2, 0, [], { titles: OF_SET })] });
  assert.deepEqual([-1, 1, 2].map((i) => title(used({}), i)), [[OWN, ['titles']], [OWN, ['titles']], [OF_SET, []]]);
  assert.deepEqual(title(used({ titles: {} }), -1), [OWN, []], 'the set in use has none, so these are the own ones');
  const unread = titled(OWN, { active: -1, sets: [set(0, 0, [], { titles: undefined })] });
  assert.deepEqual(title(unread, 0), [OWN, ['titlesUnread']]);
  assert.deepEqual(title(titled(OWN, { active: -1, sets: [old(0, [inSlot(0, 2)])] }), 0), [OWN, []], 'a code from before them');
});

test('a set of titles or stones alone is one to compare and to look at', () => {
  const only = (more, swap = 0) => setsToCompare(extra({ active: -1, sets: [set(3, swap, [], more)] }));
  assert.deepEqual([only({ titles: OF_SET }), only(stones(0, [1, RED])), only(stones(2))], [[-1, 3], [-1, 3], [-1, 3]]);
  assert.deepEqual([only({ titles: {}, ...stones(0) }), only({}, 511)], [null, null]);
  const gear = titled(OWN, { active: -1, sets: [set(3, 0, [], { titles: OF_SET, ...stones(0) })] });
  const ui = { ...freshUi(), detailSet: 3 };
  assert.ok(renderPage(buildModel(gear, data, ui), ui).includes('第 4 組'));
});

const compared = (gear) => {
  gear.profile.multiClass = { currentClassId: 7, classes: [{ classId: 7 }] };
  const ui = { ...freshUi(), isOpen: () => true };
  ui.open.add('setItems');
  return { list: compareSets(gear, data, ui), gear };
};
test('the comparison says which titles and stones a set has, keeps or takes off', () => {
  const gear = wearing([held(5, 1), held(7, 3), ...wears(RED, BLUE)], { active: -1, sets: [set(0, bits(2), [], { titles: OF_SET, ...stones(3, [0, other(RED)]) }), set(1, 0, [inSlot(0, 9)], { titles: {}, ...stones(0) })] }, { profile: { titles: OWN } });
  const { sets } = compared(gear).list;
  const [own, first, second] = sets;
  assert.deepEqual([own, first, second].map((s) => s.titles), [{ names: ['原稱號', '原第二'], kept: false }, { names: ['組稱號', '無'], kept: false }, { names: ['原稱號', '原第二'], kept: true }]);
  assert.deepEqual(first.stones.map((s) => [s.name, s.kept, s.off]), [['力量 30 級', false, false], ['', false, true], ['', false, false]]);
  assert.deepEqual(second.stones.map((s) => s.kept), [true, true, false]);
  assert.deepEqual([first.equipment[2].off, first.equipment[1].off, second.equipment[0].own], [true, false, false]);
});

test('a code from before them shows neither', () => {
  const { list } = compared(wearing([held(5, 1)], { active: -1, sets: [old(0, [inSlot(0, 2)])] }, { profile: { titles: OWN } }));
  assert.ok(list.sets.every((s) => s.titles === null && s.stones === null));
});
