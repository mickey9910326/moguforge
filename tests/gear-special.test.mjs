import { test } from 'node:test';
import assert from 'node:assert/strict';
import { specialUpgrade } from '../public/_shared/gear/special.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { autoFields } from '../public/_shared/gear/procat.js';
import { buildModel, freshUi, renderPage } from '../public/_shared/gear/view.js';

const R = 1024, S = 512;
const of = (id, type, level) => specialUpgrade({ id, special: { type, level } });
const stats = (u) => Object.fromEntries(u.effects.map((e) => [e.stat, e.value]));
const data = buildGearData({});

test('R: critical damage by the group the game gives the weapon', () => {
  assert.deepEqual(stats(of(1270029, R, 7)), { critDamage: 74 });
  assert.deepEqual(stats(of(1270029, R, 8)), { critDamage: 89 });
  assert.deepEqual(stats(of(1010101, R, 8)), { critDamage: 60 }, 'one-handed blunt');
  assert.deepEqual(stats(of(1020024, R, 1)), { critDamage: 6 }, 'one-handed axe');
  assert.deepEqual(stats(of(40716, R, 7)), { critDamage: 50 }, 'a two-handed scythe with the one-handed column');
  assert.deepEqual(stats(of(1230055, R, 5)), { critDamage: 50 }, 'wand');
});

test('S: damage and extra damage by group', () => {
  assert.deepEqual(stats(of(1270029, S, 7)), { attackMin: 78, attackMax: 155, extraDamage: 9 });
  assert.deepEqual(stats(of(1010101, S, 1)), { attackMin: 30, attackMax: 60, extraDamage: 2 });
  assert.deepEqual(stats(of(1020024, S, 7)), { attackMin: 70, attackMax: 140, extraDamage: 6 });
  assert.deepEqual(stats(of(1090020, S, 6)), { magicAttack: 230, extraDamage: 7 });
  assert.deepEqual(stats(of(1230055, S, 8)), { magicAttack: 310, extraDamage: 10 });
});

test('no figure: healing wands, instruments, cylinders, a missing level and unknown weapons are not guessed', () => {
  for (const [id, type, level] of [[1650001, S, 7], [1650001, R, 7], [1080048, R, 5], [1060031, S, 7], [40772, R, 7], [1270029, S, 8], [1270029, R, 9], [9999999, R, 7], [1270029, R, 1.5]]) {
    const u = of(id, type, level);
    assert.deepEqual([u.effects, u.known], [[], false], `${id} ${type} ${level}`);
  }
});

test('special comes first, then the metadata; a level without a type is not taken for R', () => {
  const item = { id: 1270029, metadata: 'EHLV:4:7;EHTY:2:1024;' };
  assert.deepEqual([specialUpgrade(item).label, stats(specialUpgrade(item))], ['R7', { critDamage: 74 }]);
  assert.equal(specialUpgrade({ ...item, special: { type: S, level: 6 } }).label, 'S6');
  const untyped = specialUpgrade({ id: 143022, metadata: 'EHLV:4:5;' });
  assert.deepEqual([untyped.type, untyped.known, untyped.effects], [null, false, []]);
  assert.equal(specialUpgrade({ id: 1270029, metadata: '' }), null);
  assert.equal(specialUpgrade({ id: 1270029, special: { type: 256, level: 0 } }), null);
});

test('special survives normalizing only when whole', () => {
  const item = (special) => normalizeGear({ v: 1, items: [{ pocket: 10, item: { id: 1, special } }] }).items[0].item;
  assert.deepEqual(item({ type: 512, level: 6, x: 'y' }).special, { type: 512, level: 6 });
  for (const bad of [{ type: '512', level: 6 }, 5, null, { level: 6 }]) assert.ok(!('special' in item(bad)));
});

const held = (pocket, id, type, level) => ({ pocket, item: { id, special: { type, level } } });
const sum = (gear, weaponSet) => sourceTable(gear, data, { weaponSet }).totals;

test('only the weapons of the chosen set count; two R weapons add up', () => {
  const gear = { v: 1, items: [held(10, 1070014, R, 7), held(11, 1090020, S, 6)] };
  assert.deepEqual([sum(gear, 'I').critDamage.value, sum(gear, 'I').extraDamage.value], [74, null]);
  assert.deepEqual([sum(gear, 'II').critDamage.value, sum(gear, 'II').extraDamage.value], [null, 7]);
  assert.equal(sum({ v: 1, items: [held(10, 1010101, R, 7), held(12, 1010101, R, 6)] }, 'I').critDamage.value, 92);
});

test('the Procat fields fill themselves, and stay open when the figure is not known', () => {
  const fields = (item) => autoFields({ v: 1, items: [{ pocket: 10, item }] }, data, { weaponSet: 'I', manualFarm: [] });
  const r = fields({ id: 1270029, special: { type: R, level: 7 } });
  assert.deepEqual([r.specialR.value, r.specialS.value], [74, 0]);
  const s = fields({ id: 1270029, special: { type: S, level: 6 } });
  assert.deepEqual([s.specialR.value, s.specialS.value], [0, 7]);
  const none = fields({ id: 1270029 });
  assert.deepEqual([none.specialR.value, none.specialS.value], [0, 0]);
  const unknown = fields({ id: 1270029, metadata: 'EHLV:4:7;' });
  assert.ok(!('specialR' in unknown) && !('specialS' in unknown));
});

test('the detail names the upgrade and what it gives', () => {
  const page = (item) => { const ui = { ...freshUi(), img: () => '', selected: 'p:10' }; return renderPage(buildModel({ v: 1, items: [{ pocket: 10, item }] }, data, ui), ui); };
  assert.match(page({ id: 1270029, special: { type: R, level: 7 } }), /<h3>特殊改造 R7<\/h3>[^]*?暴擊傷害[^]*?\+74%/);
  assert.match(page({ id: 1270029, special: { type: S, level: 7 } }), /<h3>特殊改造 S7<\/h3>[^]*?未對面板/);
  assert.match(page({ id: 143022, metadata: 'EHLV:4:5;' }), /類型不明/);
});
