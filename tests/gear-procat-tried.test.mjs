// The !music command with what is tried in 提升效益: the bot has to come to the numbers after the changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START_GAINS, START_TRIAL, pickStep, stepBy } from '../public/_shared/gear/gains.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, reforge, tables } from './fixtures/gear/fake.mjs';
import { perform, secondsOf, songsOf } from './fixtures/gear/procat-bot.mjs';

const [WAND, LYRE] = [1650001, 1080048];
const [MUSIC, TIME, ATTACK] = [113, 114, 286];
const title = (title_id, type, local_name, effect_description) => ({ title_id, type, local_name, effect_description, effect: '' });
const levels = (id, code, step, most, small = 0, standard = 1) => ({ ...reforge(id, code, step, standard), base_max_level: most, base_max_level_acc: small, limit_break: 1 });
const TABLES = {
  arcana: [{ class_id: 2, local_name: '聖詠者' }, { class_id: 1, local_name: '元素騎士' }],
  arcana_level: [{ class_id: 2, arcana_level: 10, var1: 10, var3: 300, var5: 7, var10: 3, description: '' }],
  skill_rank: [rank(10003, 15, { var9: 15 }), rank(53200, 15, { var1: 15 }), rank(10006, 15, { var5: 10, var6: 30 }),
    rank(53101, 15, { var3: 30000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 30000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }), rank(53106, 15, { var3: 120000, var5: 12, var6: 9 })],
  metalware_ability: [levels(1, 'SkillVar7:10003', 1, 20), levels(2, 'SkillVar6:10006', 1, 10, 3), levels(3, 'SkillVar5:53106', 1, 3), levels(4, 'SkillVar3:10006', 1, 6, 2), levels(5, 'SkillVar3:53101', 5000, 5, 0, 0.001),
    levels(6, 'SkillVar3:53103', 5000, 5, 0, 0.001), levels(7, 'SkillVar3:53106', 5000, 5, 0, 0.001), levels(8, 'SkillVar5:53103', 1, 3), levels(9, 'SkillVar5:10006', 1, 10, 3)],
  title: [title(1, 3, '戰場的序曲大師', '戰場的序曲技能效果增加 8'), title(2, 3, '進行曲大師', '進行曲技能效果增加 8'), title(3, 7, '歐哈德', '音樂增益技能效果增加13\\n音樂增益技能效果持續時間增加20'), title(4, 7, '樂師', '音樂增益技能效果增加5'), title(5, 3, '音樂家', '戰場的序曲技能效果增加 9\\n活潑板技能效果增加 9\\n進行曲技能效果增加 9')],
  optionset: [{ optionset_id: 21696, local_name: '純粹的' }, { optionset_id: 31792, local_name: '禮物' }],
};
const data = tables(TABLES);
const lines = (...values) => values.map(([code, value]) => ({ code, value }));
const lyre = (metalware, more = {}) => held(10, LYRE, 'MBB:4:14;MBD:5:5;IMRBT:1:5;IMRBV:f:3;', { metalware, upgradeEffects: lines([MUSIC, 5]), artisanEffects: lines([MUSIC, 2]), special: { type: 512, level: 5 }, ...more }).item;
const part = (id, more = {}) => ({ id, metadata: '', ...more });
const RANKS = Object.fromEntries([10003, 53200, 10006, 53101, 53103, 53106].map((id) => [id, 15]));
/** The march has a gear of its own. echo: levels of a stone. */
const bard = ({ sets = true, metalware = [{ id: 1, level: 15 }, { id: 2, level: 8 }, { id: 4, level: 2 }], more = {} } = {}) => {
  const items = [{ pocket: 10, item: lyre(metalware, { prefixEffects: lines([MUSIC, 9]), suffixEffects: lines([MUSIC, 2], [TIME, 10]) }) },
    { pocket: 5, item: part(9, { prefixEffects: lines([MUSIC, 8]), suffixEffects: lines([TIME, 15]), blessEffects: lines([MUSIC, 1]), metalware: [{ id: 5, level: 3 }] }) },
    { pocket: 7, item: part(9, { suffixEffects: lines([MUSIC, 4]), blessEffects: lines([MUSIC, 1]) }) },
    { pocket: 9, item: part(9, { prefixEffects: lines([MUSIC, 3]) }) },
    { pocket: 16, item: part(9, { prefixEffects: lines([MUSIC, 3]), metalware: [{ id: 2, level: 1 }] }) }];
  const gear = character(2, items, { arcanaLevel: 10, ranks: RANKS, totems: [], farm: [], ...more });
  gear.profile.titles = { titleId: 1, optionTitleId: 3 };
  if (sets) gear.extraSets = { active: -1, ownTitles: { titleId: 1, optionTitleId: 3 }, sets: [{ index: 0, titles: { titleId: 2, optionTitleId: 3 }, items: [{ slot: 2, item: part(9, { suffixEffects: lines([MUSIC, 4]), metalware: [{ id: 3, level: 1 }] }) }] }] };
  return gear;
};
const uiOf = (more) => ({ ...freshUi(), img: () => '', isOpen: () => true, gainTab: 'music', ...more });
const after = (gear, more = {}) => buildModel(gear, data, uiOf({ tried: true, ...more }));
const music = (model) => model.gains.find((p) => p.key === 'music');
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} is ${b}`);
/** What the bot makes of the command is what 提升效益 has after the changes. */
function same(model, what) {
  const p = music(model);
  const by = Object.fromEntries(p.columns.map((c, i) => [c.key, p.after[i]]));
  songsOf(model.values).forEach((v, i) => close(v, by[['battleMax', 'vivaceMagic', 'marchMove'][i]], `${what} ${i}`));
  const seconds = p.perform.find((r) => r.metric === 'seconds').after;
  close(secondsOf(model.values, 'battle'), seconds[p.columns.findIndex((c) => c.key === 'battleMax')], `${what} seconds`);
  close(perform(model.values), p.perform.find((r) => r.metric === 'wonder').after[0], `${what} ratio`);
}
const rowOf = (model, id) => music(model).sources.find((r) => r.id === id);
/** Rows taken to a place: 'most', 'none' or a number of steps. */
const trialOf = (gear, moves, more = {}) => Object.entries(moves).reduce((trial, [id, to]) => {
  const row = rowOf(after(gear, { ...more, trial }), id);
  assert.ok(row, id);
  return typeof to === 'number' ? stepBy(trial, row, to) : pickStep(trial, row, to === 'most' ? row.steps.length - 1 : 0);
}, START_TRIAL);
const changed = (a, b) => Object.fromEntries(Object.keys(b.values).filter((f) => Number(a.values[f]) !== Number(b.values[f])).map((f) => [f, b.values[f]]));

test('with nothing tried both commands are the same to the letter', () => {
  for (const gear of [bard(), bard({ sets: false }), bard({ more: { conditions: [{ id: 395, params: '' }] } })]) {
    for (const buffs of [freshUi().buffs, [], ['cardLovers', 'cardChariot', 'smallHorn']]) {
      const [now, tried] = [false, true].map((on) => after(gear, { tried: on, buffs }));
      assert.equal(tried.command, now.command);
      assert.deepEqual(tried.auto, now.auto);
      assert.deepEqual(tried.untold, []);
    }
  }
});

test('every row at its first, next and last step gives the bot what the page has', () => {
  for (const gear of [bard(), bard({ sets: false })]) {
    const start = after(gear);
    same(start, 'nothing');
    const rows = music(start).sources.filter((r) => r.group === 'top');
    assert.ok(rows.length > 20);
    for (const row of rows) for (const place of new Set([0, Math.min(row.at + 1, row.steps.length - 1), row.steps.length - 1])) {
      if (place === row.at) continue;
      const model = after(gear, { trial: pickStep(START_TRIAL, row, place) });
      same(model, `${row.id} at ${place}`);
      assert.ok(model.untold.length || !music(model).gained.some(Boolean) || model.command !== start.command, row.id);
    }
  }
});

test('many at once give the bot what the page has too', () => {
  for (const gear of [bard(), bard({ sets: false })]) for (const to of ['last', 'first']) {
    let trial = START_TRIAL;
    for (const { id } of music(after(gear)).sources.filter((r) => r.group === 'top')) {
      const row = rowOf(after(gear, { trial }), id);
      if (row) trial = pickStep(trial, row, to === 'last' ? row.steps.length - 1 : 0);
      if (id.endsWith('battle')) same(after(gear, { trial }), `up to ${id}`);
    }
    same(after(gear, { trial }), to);
  }
});

test('each thing goes to its own line, and only what has none to the lines to adjust', () => {
  const gear = bard({ sets: false });
  const now = after(gear, { tried: false });
  const lineOf = (moves, more) => changed(now, after(gear, { trial: trialOf(gear, moves), ...more }));
  assert.deepEqual(lineOf({ 'top:music:reforge': 2 }), { playEffect: 17 });
  assert.deepEqual(lineOf({ 'battle~top:song:reforge:battleHold': 1 }), { battleHold: 4 });
  assert.deepEqual(lineOf({ 'battle~top:song:reforge:battleRatio': 1 }), { wonderRatio: 3 });
  assert.deepEqual(lineOf({ 'vivace~top:song:reforge:vivaceHold': 2 }), { vivaceHold: 2 });
  assert.deepEqual(lineOf({ 'march~top:song:reforge:marchMove': 'most' }), { marchSpeed: 4 });
  assert.deepEqual(lineOf({ 'vivace~top:song:set:vivace': 'most' }), { hat: 1 });
  assert.deepEqual(lineOf({ 'battle~top:song:set:battle': 1 }), { dress: 1 });
  assert.deepEqual(lineOf({ 'battle~top:song:set:battle': 'most' }), { seraphHands: 1 });
  assert.deepEqual(lineOf({ 'top:instrument:特殊改造': 'most', 'top:instrument:樂器品質': 'most' }), { specialUpgrade: 5.5, quality: 7 });
  assert.deepEqual(lineOf({ 'top:music:翅膀賦予': 'most' }), { wingMusic: 5 });
  assert.deepEqual(lineOf({ 'top:song:title:second': 'none' }), { titleMusic: 0, titleTime: 0 });
  assert.deepEqual(lineOf({ 'top:music:圖騰': 3 }), { moreMusic: Number(now.values.moreMusic) + 3 });
  assert.deepEqual(lineOf({ 'top:time:圖騰': 4 }), { moreTime: Number(now.values.moreTime) + 4 });
  assert.deepEqual(lineOf({ 'top:instrument:圖騰': 'most' }), { moreAttack: 1 });
  assert.deepEqual(lineOf({ 'top:music:絲緞翅膀': 'most' }), { wings: 1 });
  // An enchant of one song: the place in the gear for the first song, how much less for the others.
  assert.deepEqual(lineOf({ 'march~top:music:魔力賦予': 'most' }), { lessMarch: -20 });
  const typed = { gains: { ...START_GAINS, music: '3', play: '2', instrument: '0.5' }, trial: { on: ['music', 'play', 'instrument'], picks: {} } };
  assert.deepEqual(lineOf({}, typed), { wonderEffect: 11, moreMusic: Number(now.values.moreMusic) + 3, moreAttack: 0.5 });
  same(after(gear, typed), 'typed');
});

test('what the command has no line for is named beside the switch', () => {
  const gear = bard({ sets: false });
  const ratio = after(gear, { trial: trialOf(gear, { 'vivace~top:song:reforge:vivaceRatio': 'most' }) });
  assert.deepEqual(ratio.untold, ['活潑板裝備 天籟演奏比例細工']);
  const html = renderSections(ratio, uiOf({ tried: true })).fields;
  assert.match(html, /aria-pressed="true">提升效益修改後<\/button>[\s\S]*?活潑板裝備 天籟演奏比例細工/);
  assert.ok(!renderSections(after(gear, { tried: false }), uiOf()).fields.includes('活潑板裝備 天籟演奏比例細工'));
  assert.deepEqual(after(gear, { trial: trialOf(gear, { 'battle~top:song:reforge:battleRatio': 'most', 'vivace~top:song:reforge:vivaceRatio': 'most', 'march~top:song:reforge:marchRatio': 'most' }) }).untold, [], 'the same for all songs, as the bot takes it');
  assert.equal(after(gear, { trial: trialOf(gear, { 'vivace~top:music:草葉頭冠': 'most' }) }).untold.length, 1, 'its seconds');
});

test('a stone or the reforges, the larger, and an excellent performance has its own line', () => {
  const sure = bard({ sets: false, metalware: [{ id: 9, level: 8 }, { id: 10, level: 20 }] });
  const more = tables({ ...TABLES, metalware_ability: [...TABLES.metalware_ability, reforge(10, 'SkillVar2:10006', 20)] });
  const of = (ui) => buildModel(sure, more, uiOf({ tried: true, ...ui }));
  assert.deepEqual(music(of()).plays, ['優秀']);
  const trial = stepBy(START_TRIAL, rowOf(of(), 'battle~top:play:reforge'), 2);
  assert.deepEqual(changed(of(), of({ trial })), { excellentEffect: 10 });
});

test('a typed field goes before both, the buffs count in both, and the healing changes nothing', () => {
  const gear = bard({ sets: false });
  const trial = trialOf(gear, { 'top:music:reforge': 'most' });
  for (const tried of [false, true]) assert.equal(after(gear, { tried, trial, manual: { playEffect: 7 } }).values.playEffect, 7);
  for (const tried of [false, true]) assert.equal(after(gear, { tried, trial, buffs: ['cardSun'] }).values.cardSun, 1);
  assert.equal(after(gear, { tried: false, trial }).command, after(gear, { tried: false }).command);
  assert.equal(after(gear, { gains: { ...START_GAINS, healing: '9' }, trial: { on: ['healing', 'top:healing:圖騰'], picks: {} } }).command, after(gear, { tried: false }).command);
  assert.match(after(gear, { trial }).auto.playEffect.detail, /原本 15/);
});

test('only a command with a card of 提升效益 has the switch, and it starts with the gear as it is', () => {
  const fields = (gear, more) => { const ui = uiOf(more); return renderSections(buildModel(gear, data, ui), ui).fields; };
  assert.match(fields(bard()), /data-tried="now" aria-pressed="true">現在的裝備<\/button><button[^>]*data-tried="after" aria-pressed="false">提升效益修改後</);
  assert.equal(freshUi().tried, false);
  assert.ok(!fields(character(1, [])).includes('data-tried'));
  assert.ok(!fields(character(2, [held(10, WAND)], { arcanaLevel: 10 })).includes('data-tried'));
});
