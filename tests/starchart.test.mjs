import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SIZE, SKILLS } from '../public/_shared/starchart/layout.js';
import { buildRules, change, countOf, emptyChart, problems, refusal, repaired, skillTypes, styleOf, sums, withSlot } from '../public/_shared/starchart/model.js';
import { chartsOfGear, decodeChart, encodeChart } from '../public/_shared/starchart/share.js';
import { createState, SHARED } from '../public/_shared/starchart/state.js';
import { renderBoard, renderEffects, renderProblems, renderSummary, renderTip } from '../public/_shared/starchart/view.js';
import { ASTROLOGY_SLOTS } from '../public/_shared/gear/keys.js';
import { ASTROLOGY, codeOf } from './fixtures/gear/code.mjs';
import { decodeGear } from '../public/_shared/gear/codec.js';

const T = JSON.parse(readFileSync(new URL('./fixtures/starchart/tables.json', import.meta.url), 'utf8'));
const rules = buildRules(T.astrologist_effect, T.astrologist_effect_skill, T.astrologist_skill_type);
const chartOf = (bySkill) => ({ slots: SKILLS.map(({ skill, stars }) => stars.map((_, i) => bySkill[skill]?.[i] ?? 0)) });
const at = (skill) => SKILLS.findIndex((s) => s.skill === skill);

// A full chart with the colours, rings and points of a screenshot of the game: 30, 22, 31 and 21 points, 干擾, 53 of 53. Which effects are in it is made up.
const SHOT = chartOf({
  27200: [29, 11, 20, 24], 27201: [38, 25, 29, 16, 24, 11, 12], 27202: [24, 36, 40, 29, 31, 11], 27203: [11, 12, 20, 29, 24, 36, 40],
  27204: [36, 31, 32, 34, 41, 37, 20], 27205: [25, 26, 16, 31, 20, 27, 28], 27206: [40, 31, 16, 18, 20, 14, 32], 27208: [4, 6, 5], 27210: [25, 26, 29, 27, 28],
});

test('the slots are those of the code of mogugi, on the board, and as many as 命運星盤 allows at rank 1', () => {
  assert.deepEqual(SKILLS.map((s) => [s.skill, s.stars.length]), ASTROLOGY_SLOTS);
  assert.equal(SKILLS.flatMap((s) => s.stars).length, 53);
  assert.ok(SKILLS.flatMap((s) => s.stars).flat().every((v) => v > 0 && v < SIZE));
  for (const t of T.astrologist_skill_type) assert.equal(SKILLS[at(t.skill_id)].stars.length, t.effect_count);
});

test('points and style of a full chart are those the game shows', () => {
  assert.equal(countOf(SHOT), 53);
  assert.deepEqual(styleOf(rules, SHOT), { scores: { 1: 30, 2: 22, 3: 31, 4: 21 }, types: [3] });
  assert.deepEqual(problems(rules, SHOT), []);
  assert.deepEqual([27201, 27203, 27206, 27210].map((s) => skillTypes(rules, SHOT, at(s))), [[2], [4], [4], [3]], 'the forced type wins');
});

test('an empty chart has only the points of the skills', () => {
  assert.deepEqual(styleOf(rules, emptyChart()), { scores: { 1: 4, 2: 2, 3: 1, 4: 1 }, types: [1] });
  assert.deepEqual(skillTypes(rules, emptyChart(), at(27208)), []);
});

test('an effect is refused with the reason', () => {
  const i = at(27201);
  const no = (chart, id, slot = 6) => refusal(rules, chart, i, slot, id);
  assert.equal(no(emptyChart(), 11), null);
  assert.deepEqual(no(emptyChart(), 12), { why: 'before', id: 11 });
  assert.deepEqual(no(emptyChart(), 1), { why: 'skill' });
  assert.deepEqual(no(chartOf({ 27201: [11] }), 11), { why: 'twice' });
  assert.deepEqual(no(chartOf({ 27201: [37] }), 38), { why: 'block', id: 37 });
  assert.equal(no(chartOf({ 27201: [37] }), 38, 0), null, 'in place of the one it is at odds with');
  assert.deepEqual(no(emptyChart(), 27), { why: 'style', type: 3 });
  assert.equal(no(emptyChart(), 10), null, 'an empty chart is 攻擊');
});

test('a style that is level with another does not count as met', () => {
  const tied = chartOf({ 27204: [18], 27206: [16] }); // 攻擊 4, 干擾 5
  assert.deepEqual(styleOf(rules, tied).types, [3]);
  const even = withSlot(withSlot(tied, at(27208), 0, 7), at(27200), 0, 24); // 幸運 5 as well
  assert.deepEqual(styleOf(rules, even).types, [3, 4]);
  assert.deepEqual(refusal(rules, even, at(27208), 1, 4), { why: 'style', type: 3 });
});

test('what no longer fits is told, and taken off only on request, with what depends on it', () => {
  const chart = chartOf({ 27201: [0, 12, 13, 29] });
  assert.deepEqual(problems(rules, chart).map((p) => [p.of, p.why]), [[12, 'before']]);
  assert.deepEqual(repaired(rules, chart).slots[at(27201)], [0, 0, 0, 29, 0, 0, 0]);
  assert.deepEqual(problems(rules, chartOf({ 27201: [11, 11] })).map((p) => [p.slot, p.why]), [[1, 'twice']]);
  assert.deepEqual(problems(rules, chartOf({ 27201: [44] })).map((p) => p.why), ['skill']);
});

test('what needs an effect comes off with it, also when another takes its place', () => {
  const i = at(27201);
  const chart = chartOf({ 27201: [13, 11, 12, 20, 29] });
  const off = change(rules, chart, i, 1, 0);
  assert.deepEqual([off.chart.slots[i], off.fallen], [[0, 0, 0, 20, 29, 0, 0], [12, 13]]);
  assert.deepEqual(problems(rules, off.chart), []);
  assert.deepEqual(change(rules, chart, i, 2, 0).chart.slots[i], [0, 11, 0, 20, 29, 0, 0]);
  assert.deepEqual(change(rules, chart, i, 1, 24).chart.slots[i], [0, 24, 0, 20, 29, 0, 0]);
  assert.deepEqual(change(rules, chart, i, 5, 24).fallen, []);
});

test('an effect that asks for a style no longer fits when the style changes, and is taken off on request', () => {
  const i = at(27201);
  assert.equal(refusal(rules, emptyChart(), i, 0, 10), null);
  const later = chartOf({ 27201: [10], 27204: [18, 25, 26], 27210: [25, 26, 29] });
  assert.deepEqual(styleOf(rules, later).types, [3]);
  assert.deepEqual(problems(rules, later).map((p) => [p.of, p.why, p.type]), [[10, 'style', 1]]);
  assert.deepEqual(repaired(rules, later), withSlot(later, i, 0, 0));
  assert.deepEqual(refusal(rules, later, at(27202), 0, 10), { why: 'style', type: 1 });
});

test('plain numbers of a skill are added up', () => {
  const of = (skill, ids) => sums(ids.map((id) => rules.effect(at(skill), id)));
  assert.deepEqual(of(27201, [11, 12, 13, 10, 20]), [{ label: '額外傷害', value: 10, unit: '%' }, { label: '冷卻時間', value: -2, unit: ' 秒' }]);
  assert.deepEqual(of(27208, [1, 2, 7]), [{ label: '額外傷害', value: 8, unit: '%' }, { label: '暴擊率', value: 5, unit: '%' }]);
});

test('a chart comes back from its link', () => {
  const text = encodeChart(SHOT);
  assert.equal(text.length, 56);
  assert.deepEqual(decodeChart(text), SHOT);
  assert.deepEqual(decodeChart(`https://mabinogi.moguforge.com/starchart/#${text}\n`), SHOT);
  for (const wrong of ['', 's1-', text.slice(0, -1), `${text}0`]) assert.equal(decodeChart(wrong), null, wrong);
});

test('the charts of a gear code', async () => {
  const read = async (more) => chartsOfGear((await decodeGear(codeOf({ v: 2, astrology: ASTROLOGY, ...more }))).gear);
  const charts = await read({});
  assert.deepEqual(charts.map((c) => [c.index, c.active]), [[0, true], [1, false]]);
  assert.deepEqual(charts[0].chart.slots, ASTROLOGY.charts[0]);
  assert.deepEqual(await read({ astrology: undefined }), []);
});

test('four charts are kept, a shared one only once it is saved, and every change can be undone', () => {
  const kept = {};
  const storage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  const state = createState(storage);
  assert.equal(state.canUndo, false);
  state.share(SHOT);
  assert.equal(state.at, SHARED);
  assert.deepEqual(createState(storage).charts, Array(4).fill(emptyChart()));
  state.saveTo(1);
  const again = createState(storage);
  assert.equal(again.at, 1);
  assert.deepEqual(again.chart, SHOT);
  state.take([{ index: 1, chart: emptyChart() }, { index: 3, chart: SHOT }], 3);
  assert.equal(countOf(state.charts[1]), 0);
  state.undo();
  assert.deepEqual([state.at, state.charts[1], countOf(state.charts[3])], [1, SHOT, 0]);
});

test('storage that is broken or missing gives empty charts', () => {
  for (const s of [null, { getItem: () => '{"at":9,"charts":[1,"x"]}', setItem() {} }, { getItem: () => 'x', setItem() { throw new Error(); } }]) {
    const state = createState(s);
    state.edit(SHOT);
    assert.deepEqual(state.chart, SHOT);
  }
});

test('the page tells what cannot be placed, and escapes what comes from the tables', () => {
  const img = (kind, id) => `${kind}/${id}`;
  const view = { rules, chart: emptyChart(), at: at(27201), slot: 0 };
  assert.match(renderEffects(view, img), /data-effect="12" aria-pressed="false" aria-disabled="true"[\s\S]*?要先放「傷害增加LV\.1」/);
  assert.equal(renderBoard(view).match(/data-star=/g).length, 53);
  assert.match(renderBoard({ ...view, chart: SHOT }), /<line /);
  assert.match(renderBoard({ ...view, chart: SHOT }), /core-3\.webp/, 'the middle has the colour of the style');
  assert.doesNotMatch(renderBoard(view) + renderBoard({ ...view, chart: SHOT }) + renderSummary({ ...view, chart: SHOT }, img), /undefined|NaN/);
  const tip = (chart, slot, held) => renderTip({ rules, chart }, view.at, slot, held);
  assert.match(tip(SHOT, 5, true), /傷害增加LV\.1[\s\S]*額外傷害值: 5%[\s\S]*data-drop="1,5"/);
  assert.doesNotMatch(tip(SHOT, 5, false), /data-drop/, 'a button only where the pointer can get to it');
  assert.match(tip(chartOf({ 27201: [12] }), 0, true), /要先放「傷害增加LV\.1」/);
  assert.match(tip(emptyChart(), 0, true), /空格/);
  const only = renderEffects({ ...view, type: 3 }, img);
  assert.deepEqual([...only.matchAll(/<h3 data-type="(\d)"/g)].map((m) => m[1]), ['3']);
  assert.equal(only.match(/data-effect=/g).length, rules.choices[view.at].filter((e) => e.type === 3).length);
  assert.ok(rules.choices.every((list) => [1, 2, 3, 4].every((t) => list.some((e) => e.type === t))), 'no type is empty for a skill');
  assert.equal(renderProblems({ rules, chart: SHOT }), '');
  const hostile = buildRules([{ ...T.astrologist_effect[0], local_name: '<img onerror=x>' }], [], T.astrologist_skill_type);
  assert.doesNotMatch(renderEffects({ ...view, rules: hostile, at: at(27208) }, img), /<img onerror/);
});
