import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { COMMANDS } from '../public/_shared/gear/commands.js';
import { autoFields } from '../public/_shared/gear/procat.js';
import { decodeGear, encodeGear } from '../public/_shared/gear/codec.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { sourceTable } from '../public/_shared/gear/total.js';

const CRITICAL = 23003;
const HALO = 3160099;
const crit = [[14, 140], [15, 150]].map(([skill_level, var1]) => ({ skill_id: CRITICAL, race: 'base', skill_level, var1 }));
const tables = {
  gear_item_name: [{ item_id: HALO, local_name: '不完美的空想王冠光環' }, { item_id: 1, local_name: '弓' }],
  skill: [{ skill_id: CRITICAL, local_name: '暴擊' }], skill_rank: crit,
};
const data = buildGearData(tables);
const zeros = Object.fromEntries(['str', 'int', 'dex', 'will', 'luck'].map((k) => [k, [10, 0, 0, 0, 0, 0]]));
const code = (more = {}) => ({
  v: 1, panel: { charType: 9002, level: 1, limits: {}, parts: { ...zeros, base: { life: 1, mana: 1, stamina: 1 } } },
  profile: { multiClass: { currentClassId: 4, classes: [] } }, skillRanks: { [CRITICAL]: 15 }, items: [], totems: [], ...more,
});
const table = (g, d = data) => sourceTable(g, d, {});
const bow = (g, d = data) => COMMANDS.archer.auto({ gear: g, data: d, weaponSet: 'I', manualFarm: [], table: table(g, d), circles: null });
const guns = (g) => autoFields(g, data, { weaponSet: 'I' });

test('the critical skill gives its critical damage, a figure of the rank and not a sum of the ranks', () => {
  assert.equal(table(code()).totals.critDamage.value, 150);
  assert.equal(table(code({ skillRanks: { [CRITICAL]: 14 } })).totals.critDamage.value, 140);
  const base = table(code()).groups.find((g) => g.id === 'base');
  const skill = base.rows.find((r) => r.id === 'skill');
  assert.deepEqual([skill.stats.critDamage, skill.children], [150, [{ label: '段位 1', name: '暴擊', stats: { critDamage: 150 } }]]);
  assert.equal(base.rows.at(-1).stats.critDamage, undefined, 'the server sends nothing to compare it with');
});

test('a critical damage without the skill says so', () => {
  assert.equal(table(code()).totals.critDamage.partial, undefined);
  assert.equal(table(code({ skillRanks: {} })).totals.critDamage.partial, undefined, 'not learned');
  assert.ok(table(code({ skillRanks: undefined })).totals.critDamage.partial);
  assert.ok(table(code(), buildGearData({ ...tables, skill_rank: [] })).totals.critDamage.partial);
});

test('the halo gives 3% arcana damage by its id, to the total and to both commands', () => {
  const g = code({ items: [{ pocket: 16, item: { id: HALO, metadata: 'LP:1:1;' } }] });
  assert.equal(table(g).totals.arcanaDamage.value, 3);
  assert.equal(bow(g).accessoryArcana.value, 3);
  assert.match(guns(g).arcanaBonus.detail, /裝備 3/);
  assert.equal(guns(g).arcanaBonus.value, 3);
  assert.equal(bow(code({ items: [{ pocket: 17, item: { id: 3160151 } }] })).accessoryArcana.value, 3);
  assert.equal(bow(code()).accessoryArcana.value, 0);
});

test('every accessory line of arcana damage is in the field, those of other places are not', () => {
  const line = (pocket) => ({ pocket, item: { id: 2, prefixEffects: [{ code: 288, value: 1 }] } });
  assert.equal(bow(code({ items: [line(16), line(17), line(5)] })).accessoryArcana.value, 2);
});

test('the holy water of the worn items goes in, but not of a relic that is off or of the other weapons', () => {
  const wet = (pocket, value, more) => ({ pocket, item: { id: 2, blessEffects: [{ code: 265, value }, { code: 16, value: 20 }], ...more } });
  const items = [wet(5, 3), wet(16, 4), wet(32, 2), wet(11, 4)];
  for (const auto of [bow(code({ items })), guns(code({ items }))]) assert.equal(auto.holyCrit.value, 7);
  assert.equal(guns(code({ items: [wet(32, 2, { metadata: 'IMROM:4:73012;' })] })).holyCrit.value, 2);
  assert.equal(guns(code()).holyCrit.value, 0);
  assert.equal(guns(code({ items: undefined })).holyCrit, undefined);
  assert.equal(table(code({ items: [wet(5, 3)] })).totals.critDamage.value, 153, 'the total has it once');
});

test('the bonus of the stardust shape is the number of the code: % for the archer, a switch for the guns', () => {
  const both = (stardust) => { const g = code({ stardust }); return [bow(g).dustShape?.value, guns(g).stardustShape?.value]; };
  assert.deepEqual(both({ supportDamage: 10 }), [10, 1]);
  assert.deepEqual(both({ supportDamage: 0 }), [0, 0]);
  assert.deepEqual([both(undefined), both({})], [[undefined, undefined], [undefined, undefined]], 'an older code does not tell');
});

test('the bonus of the shape comes through a code; a wrong one is as if not read', async () => {
  const back = await decodeGear(await encodeGear({ v: 1, stardust: { supportDamage: 10, name: 'x' } }));
  assert.deepEqual(back.gear.stardust, { supportDamage: 10 });
  assert.deepEqual(normalizeGear({ v: 1, stardust: { supportDamage: 0 } }).stardust, { supportDamage: 0 });
  for (const bad of [7, [10], {}, { supportDamage: '10' }, { supportDamage: -1 }, { supportDamage: 101 }, { supportDamage: null }]) {
    assert.equal(normalizeGear({ v: 1, stardust: bad }).stardust?.supportDamage, undefined, JSON.stringify(bad));
  }
});

test('code 254 of an older mogugi stands for an unread effect: the page says so and the player fills the field', () => {
  const g = code({ items: [{ pocket: 5, item: { id: 1, blessEffects: [{ code: 254, value: 3 }] } }, { pocket: 6, item: { id: 1, blessEffects: [{ code: 265, value: 4 }] } }] });
  assert.equal(guns(g).holyCrit, undefined);
  const ui = { ...freshUi(), img: () => '', selected: 'p:5' };
  assert.match(renderSections(buildModel(g, data, ui), ui).detail, /有 1 項效果讀不到，請用新版 mogugi 重新複製/);
});
