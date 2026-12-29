// /music/ and /healing/: each has one part of 提升效益 of the gear page, with the same numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALC_KEY, createFolds } from '../public/_shared/gear/folds.js';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { calcRows } from './fixtures/gear/calc-rows.mjs';
import { ALL_OPEN, character, held, tables } from './fixtures/gear/fake.mjs';

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');
const [WAND, HARP] = [1650001, 45145];
const data = tables(calcRows);
const RANKS = Object.fromEntries([30006, 30008, 59000, 59001, 59009, 10006, 53101, 53103, 53106].map((id) => [id, 15]));
const gearOf = (classId, items) => {
  const gear = character(classId, items, { ranks: RANKS, arcanaLevel: 10 });
  Object.assign(gear.panel, { parts: { int: [1000, 0, 0, 0, 0, 0], base: { mana: 0 } }, limits: { int: 950 } });
  return gear;
};
const bishop = gearOf(2, [held(10, WAND), held(11, HARP)]);
const show = (gear, calc) => { const ui = { ...freshUi(), calc, isOpen: () => true }; const model = buildModel(gear, data, ui); return { model, sections: renderSections(model, ui), html: renderPage(model, ui) }; };
const cards = (html) => [...html.matchAll(/<section class="card [^"]*" id="gear-(\w+)">/g)].map((m) => m[1]);

test('each calculator has only its cards, and an element for every section that is drawn', () => {
  for (const [calc, want] of [['music', ['gains', 'rates', 'detail', 'procat']], ['debuff', ['gains', 'rates']]]) {
    const { html, sections } = show(bishop, calc);
    assert.deepEqual(cards(html), want, calc);
    assert.deepEqual([...html.matchAll(/data-section="(\w+)"/g)].map((m) => m[1]).sort(), Object.keys(sections).sort(), calc);
    assert.ok(!html.includes('data-gaintab=') && !html.includes('素質資訊是'), calc);
  }
});

test('the numbers are those of the gear page', () => {
  const both = show(bishop, null).model.gains;
  for (const calc of ['music', 'debuff']) {
    const [only, ...rest] = show(bishop, calc).model.gains;
    assert.equal(rest.length, 0);
    assert.ok(only.now.some(Number.isFinite));
    assert.deepEqual(only.now, both.find((p) => p.key === calc).now);
  }
});

test('the switch of the command does not name the card of the gear page', () => {
  const at = (calc) => { const ui = { ...freshUi(), calc, tried: true, trial: { on: ['play'], picks: {} }, gains: { ...freshUi().gains, play: '5' }, fieldFolds: ALL_OPEN, isOpen: () => true }; return renderSections(buildModel(bishop, data, ui), ui).fields; };
  assert.match(at(null), /提升效益修改後<\/button>[\s\S]*提升效益修改後，原本/);
  assert.match(at('music'), /修改後的裝備<\/button>[\s\S]*"[^"]*修改後，原本/);
  assert.ok(!at('music').includes('提升效益'));
});

test('without the weapon or with another arcana it says why there is nothing', () => {
  const onlyWand = show(gearOf(2, [held(10, WAND)]), 'music').html;
  assert.deepEqual(cards(onlyWand), ['rates']);
  assert.match(onlyWand, /主手都不是樂器/);
  for (const calc of ['music', 'debuff']) {
    const { html } = show(gearOf(7, [held(10, HARP)]), calc);
    assert.deepEqual(cards(html), ['rates']);
    assert.match(html, /只支援聖詠者/);
  }
});

test('the cards a calculator has folded are not those of the gear page', () => {
  const kept = {};
  const storage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  createFolds(storage, CALC_KEY).set('gains', false);
  assert.equal(createFolds(storage, CALC_KEY).isOpen('gains', false), false);
  assert.equal(createFolds(storage).isOpen('gains', false), true);
});

test('the home page and the nav link the pages, which stay hidden from search', () => {
  for (const [path, calc, title] of [['music', 'music', '音樂計算機'], ['healing', 'debuff', '治癒破防計算機']]) {
    const html = read(`${path}/index.html`);
    for (const text of [`<title>${title}‧魔古工坊</title>`, `<h1>${title}</h1>`, `<main class="gear" data-calc="${calc}">`, '<meta name="robots" content="noindex">']) assert.ok(html.includes(text), `${path}: ${text}`);
    assert.ok(html.includes(`<em-nav current="${path}">`), `${path}: nav item`);
    assert.ok(read('index.html').includes(`<a class="card tool" href="/${path}/">`), `${path}: home card`);
    assert.ok(read('_shared/nav.js').includes(`href: '/${path}/'`), `${path}: nav link`);
  }
});
