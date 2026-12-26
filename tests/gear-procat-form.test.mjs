// The form of the command of 普洛貓: what the player has to fill in comes first, the rest is by the sections of the template.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { COMMANDS } from '../public/_shared/gear/commands.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { isOwn, OWN } from '../public/_shared/gear/procat-section.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const data = buildGearData({});
const CLASS = Object.fromEntries(Array.from({ length: 30 }, (_, id) => [arcanaOf(id).command, id]));
const empty = (name) => ({ v: 1, profile: { multiClass: { currentClassId: CLASS[name], classes: [] } } });
const sample = async (name) => (await decodeGear(readFileSync(new URL(`./fixtures/gear/examples/${name}.txt`, import.meta.url), 'utf8').trim())).gear;
const show = (gear, more = {}) => { const ui = { ...freshUi(), img: () => '', ...more }; const model = buildModel(gear, data, ui); return { model, html: renderSections(model, ui).fields }; };
const shownFields = (html) => [...html.matchAll(/data-field="(\w+)"/g)].map((m) => m[1]);
const opened = (procat) => ({ fieldFolds: Object.fromEntries([OWN, ...procat.GROUPS.map((g) => g.title)].map((t) => [t, true])) });
const cell = (html, field) => html.match(new RegExp(`<div class="g-field[^>]*data-cell="${field}".*?</div>`, 's'))[0];

for (const [name, procat] of Object.entries(COMMANDS)) {
  test(`${name}: every field that can be changed is in one group, in the order of the template`, () => {
    const wanted = Object.keys(procat.FIELDS).filter((f) => procat.FIELDS[f].from !== 'fixed');
    assert.deepEqual(procat.GROUPS.flatMap((g) => g.fields).sort(), [...wanted].sort());
    const titles = procat.GROUPS.map((g) => g.title);
    assert.equal(new Set(titles).size, titles.length);
    assert.ok(titles.every((t) => t && t.length <= 6 && !/[【】(（]/.test(t)), titles.join());
  });

  test(`${name}: with all open each field is there once, and those without an automatic number come first`, () => {
    const { model, html } = show(empty(name), opened(procat));
    const fields = shownFields(html);
    assert.deepEqual([...fields].sort(), procat.GROUPS.flatMap((g) => g.fields).sort());
    const own = fields.filter((f) => isOwn(f, model));
    assert.deepEqual(fields.slice(0, own.length), own);
  });
}

test('at first only what the player fills in is open; a folded group tells how many fields and changes it has', async () => {
  const gear = await sample('gunslinger');
  const { model, html } = show(gear);
  assert.ok(html.indexOf(OWN) < html.indexOf('data-fieldfold="面板"'));
  assert.deepEqual(shownFields(html).filter((f) => !isOwn(f, model)), []);
  assert.ok(shownFields(html).includes('useCross'));
  const group = (h, title) => h.match(new RegExp(`data-fieldfold="${title}" aria-expanded="(\\w+)".*?</h3>`, 's'));
  assert.match(group(html, '武器')[0], /aria-expanded="false"[\s\S]*<small>5 項<\/small>/);
  assert.match(group(show(gear, { manual: { specialR: 3, specialS: 4 } }).html, '武器')[0], /<small>5 項，改了 2 項<\/small>/);
  const open = show(gear, { fieldFolds: { 武器: true, [OWN]: false } }).html;
  assert.ok(shownFields(open).includes('specialR') && !shownFields(open).includes('useCross'));
});

test('a field that was changed is marked and has a button back to what it was', async () => {
  const gear = await sample('gunslinger');
  const all = opened(COMMANDS.gunslinger);
  const before = cell(show(gear, all).html, 'reforgeCross');
  assert.match(before, /data-reset="reforgeCross"[^>]* hidden/);
  assert.ok(!before.includes('g-mine'));
  const after = cell(show(gear, { ...all, manual: { reforgeCross: 3 } }).html, 'reforgeCross');
  assert.match(after, /^<div class="g-field g-mine"/);
  assert.match(after, /<button type="button"[^>]*data-reset="reforgeCross" aria-label="還原十字槍擊傷害倍率細工等級"/);
  assert.ok(!/data-reset="reforgeCross"[^>]* hidden/.test(after));
  assert.match(after, /<input type="number"[^>]*data-field="reforgeCross" value="3" aria-label="十字槍擊傷害倍率細工等級">/);
});

test('0 and 1 are a box to tick, and the changed skill of a template is picked by name', () => {
  const { html } = show(empty('archer'), opened(COMMANDS.archer));
  assert.match(cell(html, 'water'), /<input type="checkbox"[^>]*data-field="water" checked aria-label="物理攻擊水">/);
  assert.match(cell(html, 'shopService'), /type="checkbox"(?![^>]* checked)/);
  assert.match(cell(html, 'changed'), /<select[^>]*data-field="changed"[^>]*><option value="0" selected>無<\/option><option value="1">爆炎箭<\/option><option value="2">流水射擊<\/option><option value="3">三重極限<\/option><\/select>/);
  for (const f of ['seconds', 'overVital', 'support', 'farmRate', 'dustShape']) assert.match(cell(html, f), /type="number"/, f);
  assert.match(cell(show(empty('archer'), { ...opened(COMMANDS.archer), manual: { water: 2 } }).html, 'water'), /type="number"/, 'never hides a number that is no switch');
});
