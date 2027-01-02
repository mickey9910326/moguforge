// The adjustments of a shared gear: they have to give the same page again, also after a table got more steps. Gear and tables are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAdjust, packAdjust, readAdjust } from '../public/_shared/gear/adjust.js';
import { mostOf, pickStep, tryOut } from '../public/_shared/gear/gains.js';
import { buildModel, freshUi, nextUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, reforge, tables } from './fixtures/gear/fake.mjs';

const RAW = {
  arcana: [{ class_id: 2, local_name: '聖詠者' }],
  arcana_level: [{ class_id: 2, arcana_level: 10, var1: 10, var5: 7, description: '' }],
  skill_rank: [
    rank(30006, 14, { var1: 70, var2: 5, var3: 80 }), rank(30006, 15, { var1: 78, var2: 5, var3: 91 }), rank(30008, 15, { var1: 205, var9: 227 }), rank(59000, 15, { var1: 800, var2: 7 }), rank(59001, 15, { var1: 500, var2: 3 }),
    rank(59009, 15, { var6: 180000, var11: 0.005, var12: 0.001, var15: 500 }), rank(10006, 15, { var5: 10, var6: 30 }),
    rank(53101, 15, { var3: 300000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 300000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }), rank(53106, 15, { var3: 300000, var5: 10, var6: 9 })],
  metalware_ability: [reforge(1, 'SkillVar1:30006', 1), reforge(2, 'SkillVar1:30008', 2.5), reforge(3, 'SkillVar6:10006', 1)],
};
const data = tables(RAW);
const RANKS = Object.fromEntries([30006, 30008, 59000, 59001, 59009, 10006, 53101, 53103, 53106].map((id) => [id, 15]));
const gear = () => character(2, [
  held(10, 1650001, '', { blessEffects: [{ code: 247, value: 9 }], special: { type: 512, level: 6 } }), held(11, 45145),
  { pocket: 6, item: { id: 9, metadata: '', blessEffects: [{ code: 12, value: 1000 }, { code: 53, value: 500 }], metalware: [{ id: 1, level: 10 }, { id: 2, level: 10 }] } },
], { ranks: RANKS, arcanaLevel: 10 });

const build = (ui) => buildModel(gear(), data, ui);
const rowsIn = (model) => model.gains.flatMap((p) => p.sources).filter((r) => r.steps);
const find = (model, id) => rowsIn(model).find((r) => r.id === id);
const html = (ui) => { const s = renderSections(build(ui), ui); return [s.overview, s.gains, s.rates]; };
const overTheWire = (adjust) => readAdjust(JSON.parse(JSON.stringify(adjust)));
const pick = (ui, id, label) => { const row = find(build(ui), id); return { ...ui, trial: pickStep(ui.trial, row, row.steps.findIndex((s) => s.label === label)) }; };
/** A row that can go up, and the ui with it one step below the most. */
const raised = (ui = freshUi()) => {
  const row = rowsIn(build(ui)).find((r) => !r.choice && !r.fixed && mostOf(r) - r.at >= 2);
  return { row, ui: { ...ui, trial: pickStep(ui.trial, row, mostOf(row) - 1) } };
};

test('everything that was changed comes back', () => {
  let ui = { ...freshUi(), weaponSet: 'II', ranks: { 30006: 14 }, blessing: 2, circles: 'none', buffs: ['potion'], dolls: [], gains: { ...freshUi().gains, music: '3' }, unmet: new Set(['a:1']), curiosity: 4 };
  ui = raised(ui).ui;
  ui.trial = tryOut(tryOut(ui.trial, 'music', true), 'ego', true);
  const { ui: back, lost } = applyAdjust(freshUi(), overTheWire(packAdjust(ui, build(ui))), build);
  assert.deepEqual(lost, []);
  for (const key of ['weaponSet', 'ranks', 'blessing', 'circles', 'buffs', 'dolls', 'gains', 'unmet', 'curiosity']) assert.deepEqual(back[key], ui[key], key);
  assert.deepEqual([...back.trial.on].sort(), [...ui.trial.on].sort());
  assert.deepEqual(html(back), html(ui));
  assert.notDeepEqual(html(back), html(freshUi()));
});

test('an untouched page stays as it is', () => {
  const start = freshUi();
  const { ui, lost } = applyAdjust(start, overTheWire(packAdjust(start, build(start))), build);
  assert.deepEqual(lost, []);
  assert.deepEqual(ui, { ...start, shared: true });
});

test('what is tried on another weapon comes back with that weapon', () => {
  let ui = pick(freshUi(), 'top:song:weapon', '靈魂解放者里拉');
  const own = rowsIn(build(ui)).find((r) => r.id.includes('@') && r.steps.length > 1);
  ui = { ...ui, trial: pickStep(ui.trial, own, own.place ? 0 : 1) };
  assert.equal(find(build(freshUi()), own.id), undefined);
  const adjust = overTheWire(packAdjust(ui, build(ui)));
  assert.equal(adjust.trial.length, 2);
  adjust.trial.reverse(); // the weapon last: its rows are only there once it is on
  const { ui: back, lost } = applyAdjust(freshUi(), adjust, build);
  assert.deepEqual(lost, []);
  assert.deepEqual(html(back), html(ui));
});

/** The page after a change of the tables: the steps of a row are other ones. */
const later = (id, change) => (ui) => {
  const model = build(ui);
  return { ...model, gains: model.gains.map((p) => ({ ...p, sources: p.sources.map((r) => (r.id === id ? { ...r, steps: change(r.steps) } : r)) })) };
};

test('a step is found by its label when its place has moved', () => {
  const { row, ui } = raised();
  const adjust = overTheWire(packAdjust(ui, build(ui)));
  const { ui: back, lost } = applyAdjust(freshUi(), adjust, later(row.id, (steps) => [{ label: '新的一階' }, ...steps]));
  assert.deepEqual([lost, back.trial.picks[row.id]], [[], mostOf(row)]);
});

test('a step that is gone is told by the name of its row and changes nothing', () => {
  const { row, ui } = raised();
  const gone = row.steps[mostOf(row) - 1].label;
  const { ui: back, lost } = applyAdjust(freshUi(), overTheWire(packAdjust(ui, build(ui))), later(row.id, (steps) => steps.filter((s) => s.label !== gone)));
  assert.deepEqual([lost, back.trial.on], [[row.name], []]);
});

test('the most of then is not the most of now', () => {
  const { row } = raised();
  const ui = { ...freshUi(), trial: tryOut(freshUi().trial, row.id, true) }; // ticked: the most, without a place of its own
  const { ui: back } = applyAdjust(freshUi(), overTheWire(packAdjust(ui, build(ui))), later(row.id, (steps) => [...steps, { label: '更高一階' }]));
  assert.equal(back.trial.picks[row.id], mostOf(row));
});

test('what is not known any more is left out', () => {
  const adjust = overTheWire({ v: 1, buffs: ['potion', 'nothing'], dolls: [999999], trial: [{ id: 'top:nothing', name: '某項', place: 1, label: 'x' }, { id: 'nothing', name: '另一項' }] });
  const { ui, lost } = applyAdjust(freshUi(), adjust, build);
  assert.deepEqual([ui.buffs, ui.trial.on, lost], [['potion'], [], ['某項', '另一項']]);
  assert.doesNotThrow(() => html(ui));
});

test('a gear without the card of the gains keeps the rest', () => {
  const other = (ui) => buildModel(character(7, []), data, ui);
  const packed = packAdjust({ ...freshUi(), weaponSet: 'II' }, other(freshUi()));
  assert.deepEqual([packed.weaponSet, packed.trial], ['II', []]);
  const { ui, lost } = applyAdjust(freshUi(), readAdjust({ v: 1, weaponSet: 'II', trial: [{ id: 'top:weapon', name: '武器', place: 1, label: 'x' }] }), other);
  assert.deepEqual([ui.weaponSet, lost], ['II', ['武器']]);
  assert.equal(ui.selected, 'p:11', 'the details are of the weapon in use');
});

test('dolls chosen from all of them are listed again', () => {
  assert.equal(applyAdjust(freshUi(), readAdjust({ v: 1, dolls: [1], dollsAll: true }), build).ui.dollsAll, true);
});

test('only an object of this version is read', () => {
  for (const bad of [null, undefined, [], 'x', 1, {}, { v: 2 }, { v: '1' }]) assert.equal(readAdjust(bad), null);
  assert.ok(readAdjust({ v: 1 }));
});

test('a field of the wrong kind is as if nobody had touched it', () => {
  const start = freshUi();
  const bad = { v: 1, weaponSet: 'III', ranks: { 30006: 'x', y: 3, 59000: 101 }, blessing: -1, circles: {}, buffs: 'x', dolls: 'x', gains: { music: 3, nothing: '1' }, unmet: {}, curiosity: 8, trial: {} };
  assert.deepEqual(applyAdjust(start, readAdjust(bad), build).ui, { ...start, shared: true });
  for (const circles of ['map', 4, -1, 1.5]) assert.equal(readAdjust({ v: 1, circles }).circles, 'auto', String(circles));
});

test('names of objects are no way in', () => {
  const read = readAdjust(JSON.parse('{"v":1,"__proto__":{"polluted":1},"ranks":{"__proto__":{"polluted":1}},"gains":{"__proto__":{"polluted":1},"constructor":"1"}}'));
  assert.equal({}.polluted, undefined);
  assert.equal(read.ranks.polluted, undefined);
  assert.deepEqual(applyAdjust(freshUi(), read, build).ui.gains, freshUi().gains);
});

test('a thing told twice is tried once', () => {
  assert.deepEqual(readAdjust({ v: 1, trial: [{ id: 'ego', name: 'a' }, { id: 'ego', name: 'b' }] }).trial, [{ id: 'ego', name: 'a' }]);
});

test('long lists and long texts are cut', () => {
  const long = 'x'.repeat(101);
  const read = readAdjust({
    v: 1, dolls: Array(501).fill(1), unmet: ['ok', long], gains: { music: long },
    trial: [{ id: long }, { id: 'a', name: long }, ...Array.from({ length: 300 }, (_, i) => ({ id: `t${i}`, name: 'n' }))],
  });
  assert.equal(read.dolls.length, 500);
  assert.deepEqual(read.unmet, ['ok']);
  assert.equal('music' in read.gains, false);
  assert.equal(read.trial.length, 200);
  assert.ok(read.trial.every((t) => t.id !== long && t.name.length <= 100));
});

test('the next gear takes over what the player set, but nothing of a share', () => {
  const own = { ...freshUi(), buffs: ['potion'], curiosity: 4, dolls: [5], blessing: 2, gainTab: 'music' };
  const picked = (ui) => [ui.buffs, ui.curiosity, ui.dolls, ui.blessing, ui.gainTab];
  assert.deepEqual(picked(nextUi(own, true)), [['potion'], 4, [5], 0, 'music']);
  assert.deepEqual(picked(nextUi(own, false)), [['potion'], 4, null, 0, 'music']);
  const { ui: shared } = applyAdjust(freshUi(), readAdjust({ v: 1, buffs: [], curiosity: 7, dolls: [298] }), () => ({}));
  assert.deepEqual([shared.buffs, shared.curiosity, shared.dolls], [[], 7, [298]]);
  assert.deepEqual(picked(nextUi({ ...shared, gainTab: 'music' }, true)), [freshUi().buffs, 0, null, 0, 'music']);
  assert.deepEqual(picked(nextUi(null, true)), picked(freshUi()));
});

test('the page starts at the weapon set in use, unless a share says another', () => {
  const start = (weaponSet) => { const ui = nextUi(null, false, { panel: { weaponSet } }); return [ui.weaponSet, ui.selected]; };
  assert.deepEqual([start(1), start(0), start(undefined)], [['II', 'p:11'], ['I', 'p:10'], ['I', 'p:10']]);
  assert.equal(JSON.stringify(nextUi(null, false, {})), JSON.stringify(freshUi()), 'an older code starts as before');
  const { ui } = applyAdjust(nextUi(null, false, { panel: { weaponSet: 1 } }), readAdjust({ v: 1, weaponSet: 'I' }), () => ({}));
  assert.deepEqual([ui.weaponSet, ui.selected], ['I', 'p:10']);
});
