// A code is text pasted from anyone: whatever it holds, the page must neither run it, hang nor crash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { ASTROLOGY, codeOf } from './fixtures/gear/code.mjs';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';

const EVIL = '<img src=x onerror=alert(1)>';
const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '雙槍' }],
  skill: [{ skill_id: 54303, local_name: '十字槍擊' }],
  skill_rank: [{ skill_id: 54303, skill_level: 15, race: 'base', var2: 1300, bonus_str: 1, effect_description: '1300%' }],
  metalware_ability: [{ ability_id: 5430302, name: '十字槍擊', ability_code: 'SkillVar2:54303', initial_value: 5, value_per_level: 5, standard: 1 }],
  optionset: [{ optionset_id: 1, local_name: '遺物', description: 'x{0}' }],
});
const full = () => ({
  v: 1, capturedAt: '2026-12-22', mogugi: '0.9', name: '測試',
  panel: { charType: 10002, level: 200, cumulatedLevel: 5, dualWield: false, parts: { str: [1000, null, 0, 0, 40, 0], base: { life: 5 }, weaponAttack: { melee: [1, 2] } }, limits: { str: 950 } },
  profile: { titles: { titleId: 1, optionTitleId: 0 }, talent: { grandmasterTalentId: 17, ownedTitleIds: [1, 2] }, multiClass: { currentClassId: 7, classes: [{ classId: 7, exp: 5, arcanaLevel: 1, awakeningExp: 0 }] } },
  items: [{ pocket: 10, item: { id: 1, attackMax: 5, enchantPrefix: 3, metalware: [{ id: 5430302, level: 2 }, { id: 0, level: 3, code: 155, skill: 54303, var: 2 }], prefixEffects: [{ code: 16, value: 5, condSkill: 54303, condRank: 1 }],
    suffixEffects: [], blessEffects: [{ code: 16, value: 1 }], artisanEffects: [{ code: 16, value: 1 }], upgradeEffects: [{ code: 94, value: 1 }, { code: 94, value: 2 }], fireEffects: [{ code: 10, value: 3, cond: { func: 6, a: 7, b: 1 } }], metadata: 'EHLV:4:7;' } }, { pocket: 32, item: { id: 2, relicEffects: [{ code: 1, value: 20 }], metadata: 'IMROM:4:1;' } },
  { pocket: 62, item: { id: 53934, awakening: [{ code: 155, level: 3, skill: 54303, var: 2 }] } }],
  farm: [{ facility: 2, text: '' }], ogham: [{ kind: 1, level: 2, slot: 1, options: [5] }], totems: [{ pocket: 3, item: { id: 9, attackMax: 3 } }],
  skillRanks: { 54303: 15 }, egoWeapons: [{ pocket: 10, type: 1, options: '101:5' }],
});
/** The same in the second version of the format. */
const newer = () => {
  const { mogugi, ...rest } = full();
  return { ...rest, v: 2, source: { app: 'mogugi', version: mogugi }, astrology: structuredClone(ASTROLOGY), pets: [{ race: 524, level: 3 }, { race: 169 }], livingTraits: [[101, 3]] };
};
const render = (gear) => {
  const g = normalizeGear(gear);
  return ['p:10', 'p:32', 'p:62', 'ogham:1', 'totem:0', 'group:talent'].map((selected) => {
    const u = { ...freshUi(), selected, open: new Set(['weapon', 'skill', 'talent', 'arcana', 'totem']) };
    return renderPage(buildModel(g, data, u), u);
  }).join('');
};
/** Every path to a value or container inside an object. */
function paths(value, at = []) {
  const below = value && typeof value === 'object' ? Object.keys(value).flatMap((k) => paths(value[k], [...at, k])) : [];
  return at.length ? [at, ...below] : below;
}
const replaced = (path, value, make = full) => {
  const g = make();
  const parent = path.slice(0, -1).reduce((o, k) => o[k], g);
  parent[path.at(-1)] = value;
  return g;
};

test('a proper code passes through unchanged', () => {
  const { mogugi, ...rest } = full();
  assert.deepEqual(normalizeGear(full()), { ...rest, source: { app: 'mogugi', version: mogugi } });
  assert.deepEqual(normalizeGear(newer()), newer());
});

test('any value replaced by the wrong type still renders, and nothing in it becomes HTML', () => {
  const wrong = [EVIL, null, {}, [], [null], 5, true, 'constructor', '__proto__', { toString: 1 }, [[]], [EVIL], -1, 1.5];
  for (const path of paths(full()).filter((p) => p[0] !== 'v')) {
    for (const value of wrong) {
      // A list as a rank means the packed form, and a wrong one of those is refused as a whole.
      if (path[0] === 'skillRanks' && path.length === 2 && Array.isArray(value)) {
        assert.throws(() => normalizeGear(replaced(path, value)), /broken/);
        continue;
      }
      let html;
      try { html = render(replaced(path, value)); } catch (e) { assert.fail(`${path.join('.')} = ${JSON.stringify(value)}: ${e.message}`); }
      assert.ok(!html.includes('<img src=x'), `${path.join('.')} = ${JSON.stringify(value)}`);
    }
  }
});

test('a wrong source, star chart, pet or trait never costs the rest of the code, and nothing in it becomes HTML', async () => {
  const wrong = [EVIL, null, {}, [], [null], 5, true, 'constructor', '__proto__', -1, 1.5, 1e300];
  const { source, astrology, pets, livingTraits } = newer();
  const rest = { v: 2, name: '測試', items: [] };
  const bare = () => ({ ...newer(), panel: undefined, profile: undefined, farm: undefined, ogham: undefined, totems: undefined, skillRanks: undefined, egoWeapons: undefined, capturedAt: undefined, items: [] });
  const u = { ...freshUi(), isOpen: () => true };
  const inside = paths({ source, astrology, pets, livingTraits }).filter((p) => p[0] !== 'astrology' || p.length < 4 || p[2] === '0');
  for (const path of inside) {
    for (const value of wrong) {
      const r = await decodeGear(codeOf(replaced(path, value, bare)));
      assert.ok(r.ok, `${path.join('.')} = ${JSON.stringify(value)}`);
      const { source: s, astrology: a, pets: p, livingTraits: l, ...others } = r.gear;
      assert.deepEqual(others, rest);
      assert.ok(!renderPage(buildModel(r.gear, data, u), u).includes('<img src=x'), `${path.join('.')} = ${JSON.stringify(value)}`);
    }
  }
});

test('metadata naming object members finds nothing', () => {
  for (const word of ['constructor', '__proto__', 'toString']) {
    const g = full();
    g.items[1].item.metadata = `IMROM:4:${word};`;
    g.items[0].item.metadata = `EHTY:2:${word};EHLV:4:7;IMEET:1:${word};IMEEL:2:5;`;
    g.totems[0].item.metadata = `MIETBI:1:${word};MIETBV:1:5;`;
    assert.ok(!render(g).includes('native code'), word);
  }
});

test('huge ranks and levels cannot hang the page', () => {
  const g = normalizeGear({ ...full(), skillRanks: { 54303: 1e9, 1: Infinity, 2: 3.5, x: 4, 5: -1 } });
  assert.deepEqual(g.skillRanks, {});
  render(g);
});

test('a field of the wrong type counts as not read, not as empty', () => {
  const g = normalizeGear({ ...full(), items: 'x', farm: {}, totems: 5, skillRanks: [], profile: 'x' });
  for (const k of ['items', 'farm', 'totems', 'skillRanks', 'profile']) assert.ok(!(k in g), k);
});

test('decoding normalizes', async () => {
  const r = await decodeGear(await encodeGear({ ...full(), skillRanks: { 54303: EVIL }, items: [null] }));
  assert.deepEqual([r.ok, r.gear.skillRanks, r.gear.items], [true, {}, []]);
});

test('the rate table escapes the rank and level by itself too', () => {
  const g = full();
  g.skillRanks[54303] = EVIL;
  g.items[0].item.metalware[0].level = EVIL;
  const u = freshUi();
  assert.ok(!renderSections(buildModel(g, data, u), u).rates.includes('<img src=x'));
});

test('conditions and the blessing keep only what has the right shape', () => {
  const g = normalizeGear({ v: 1, conditions: [{ id: 1175, params: '6:f:36;', x: {} }, { id: '5' }, null, { id: 747, params: 3 }], blessing: 3 });
  assert.deepEqual(g, { v: 1, conditions: [{ id: 1175, params: '6:f:36;' }, { id: 747, params: '' }], blessing: 3 });
  for (const blessing of [5, -1, 1.5, '3', null]) assert.equal('blessing' in normalizeGear({ v: 1, blessing }), false);
});

test('the condition of an effect keeps only three numbers', () => {
  const effects = [{ code: 16, value: 1, cond: { func: 6, a: 87, b: 15, x: '<i>' } }, { code: 16, value: 1, cond: { func: '6', a: 87, b: 15 } }, { code: 16, value: 1, cond: 'x' }];
  const g = normalizeGear({ v: 1, profile: { supportRace: 2 }, items: [{ pocket: 5, item: { id: 1, prefixEffects: effects } }] });
  assert.deepEqual(g.items[0].item.prefixEffects, [{ code: 16, value: 1, cond: { func: 6, a: 87, b: 15 } }, { code: 16, value: 1 }, { code: 16, value: 1 }]);
  assert.deepEqual(g.profile, { supportRace: 2 });
  assert.equal('supportRace' in normalizeGear({ v: 1, profile: { supportRace: '2' } }).profile, false);
});

test('magic circle sets are kept whole or not at all', () => {
  const read = (sets) => normalizeGear({ v: 1, magicCircles: { sets, name: 'x' } }).magicCircles;
  const none = [null, null, null];
  const cell = { ability: 273, level: 10 };
  assert.deepEqual(read([[{ ...cell, maker: 'x', eid: 5 }, null, { ability: 0, level: 0 }], none, none, none]), { sets: [[cell, null, { ability: 0, level: 0 }], none, none, none] });
  for (const bad of [undefined, 'x', [], [none, none, none], [none, none, none, none, none], [none, none, none, [null, null]], [none, none, none, 5],
    ...[5, 'x', [], {}, { ability: 1 }, { ability: -1, level: 1 }, { ability: 1.5, level: 1 }, { ability: '1', level: 1 }].map((c) => [none, none, none, [c, null, null]])]) {
    assert.equal(read(bad), undefined, JSON.stringify(bad));
  }
  assert.equal(normalizeGear({ v: 1, magicCircles: 7 }).magicCircles, undefined);
});

test('the time of the magic circle sets is kept only as an ISO time; the sets stay either way', () => {
  const none = [null, null, null];
  const sets = [none, none, none, none];
  const read = (setsAt) => normalizeGear({ v: 1, magicCircles: { setsAt, sets } }).magicCircles;
  for (const good of ['2026-12-22T16:38:12+08:00', '2026-12-22T16:38:12', '2026-12-22T08:38:12Z']) assert.deepEqual(read(good), { setsAt: good, sets });
  for (const bad of [undefined, null, 5, '', '2026-12-22', '2026-12-22 16:38:12', '2026-13-22T16:38:12+08:00', '2026-12-22T25:38:12', '2026-12-22T16:38:12+08:00 x', '<b>', ['2026-12-22T16:38:12']]) {
    assert.deepEqual(read(bad), { sets }, JSON.stringify(bad));
  }
});
