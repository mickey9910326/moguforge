// The !music command: what the bot adds up from its lines has to be what the page has for each song.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildModel, freshUi } from '../public/_shared/gear/view.js';
import { isOwn } from '../public/_shared/gear/procat-section.js';
import { character, held, rank, reforge, tables } from './fixtures/gear/fake.mjs';

const [WAND, LYRE] = [1650001, 1080048];
const [MUSIC, TIME] = [113, 114];
const title = (title_id, type, local_name, effect_description) => ({ title_id, type, local_name, effect_description, effect: '' });
const data = tables({
  arcana: [{ class_id: 2, local_name: '聖詠者' }],
  arcana_level: [{ class_id: 2, arcana_level: 10, var1: 10, var3: 300, var5: 7, var10: 3, description: '' }],
  skill_rank: [rank(10003, 15, { var9: 15 }), rank(53200, 15, { var1: 15 }), rank(10006, 15, { var5: 10, var6: 30 }),
    rank(53101, 15, { var3: 30000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 30000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }), rank(53106, 15, { var3: 120000, var5: 12, var6: 9 })],
  metalware_ability: [reforge(1, 'SkillVar7:10003', 1), reforge(2, 'SkillVar6:10006', 1), reforge(3, 'SkillVar5:53106', 1), reforge(4, 'SkillVar2:10006', 2), reforge(5, 'SkillVar3:53101', 5)],
  title: [title(1, 3, '戰場的序曲大師', '戰場的序曲技能效果增加 8'), title(2, 3, '進行曲大師', '進行曲技能效果增加 8'), title(3, 7, '歐哈德', '音樂增益技能效果增加13\\n音樂增益技能效果持續時間增加20')],
});
const lines = (...values) => values.map(([code, value]) => ({ code, value }));
const lyre = (metalware, more = {}) => held(10, LYRE, 'MBB:4:14;MBD:5:5;IMRBT:1:5;IMRBV:f:7;', { metalware, upgradeEffects: lines([MUSIC, 5]), artisanEffects: lines([MUSIC, 6]), special: { type: 512, level: 7 }, ...more }).item;
/** 戰場 and 活潑板 are played with the own gear, 進行曲 with the first set: other reforges, another title and less of the rest. */
const bard = (more = {}) => {
  const items = [{ pocket: 10, item: lyre([{ id: 1, level: 20 }, { id: 2, level: 10 }, { id: 4, level: 5 }], { prefixEffects: lines([MUSIC, 9]), suffixEffects: lines([MUSIC, 5], [TIME, 10]) }) },
    { pocket: 5, item: { id: 9, metadata: '', prefixEffects: lines([MUSIC, 8]), suffixEffects: lines([TIME, 15]), blessEffects: lines([MUSIC, 1]), metalware: [{ id: 5, level: 5 }] } },
    { pocket: 7, item: { id: 9, metadata: '', suffixEffects: lines([MUSIC, 6]), blessEffects: lines([MUSIC, 1]) } },
    { pocket: 16, item: { id: 9, metadata: '', prefixEffects: lines([MUSIC, 3]), metalware: [{ id: 2, level: 3 }, { id: 4, level: 2 }] } }];
  const gear = character(2, items, { arcanaLevel: 10, ranks: Object.fromEntries([10003, 53200, 10006, 53101, 53103, 53106].map((id) => [id, 15])), ...more });
  gear.profile.titles = { titleId: 1, optionTitleId: 3 };
  gear.extraSets = { active: -1, ownTitles: { titleId: 1, optionTitleId: 3 }, sets: [{ index: 0, titles: { titleId: 2, optionTitleId: 3 }, items: [{ slot: 2, item: { id: 9, metadata: '', suffixEffects: lines([MUSIC, 4]), metalware: [{ id: 3, level: 3 }] } }] }] };
  return gear;
};
const modelOf = (gear, ui = {}) => buildModel(gear, data, { ...freshUi(), ...ui });

/** As the bot works it out, checked with an answer of it (v20261009): the 2% that a dragon adds to its own song is not raised by the performance. */
function songsOf(values) {
  const n = (field) => Number(values[field]);
  const sum = (...fields) => fields.reduce((all, f) => all + n(f), 0);
  const dragon = n('fireDragon') || n('iceDragon') || n('firstDragon') ? 3 : 0;
  const all = 30 + sum('playEffect', 'titleMusic', 'upgradeMusic', 'instrumentMusic', 'leftMusic', 'rightMusic', 'headMusic', 'bodyMusic', 'handMusic', 'footMusic', 'wingMusic', 'farmMusic', 'dollMusic', 'moreMusic', 'wings')
    + 2 * n('cardLovers') + 5 * n('master') + 3 * n('sync') + 2 * n('potion') + 3 * n('smallHorn') + 5 * n('bigHorn');
  const wonder = (less) => 1 + (30 + n('wonderEffect') - less) / 100;
  const instrument = 1 + sum('specialUpgrade', 'quality', 'moreAttack') / 100;
  return [
    20 * ((1 + (all + n('titleBattle') + 3 * n('dress') + 5 * n('seraphHands') + dragon) / 100) * wonder(0) + 0.02 * n('fireDragon')) * instrument,
    20 * ((1 + (all - n('lessVivace') + n('titleVivace') + 3 * n('hat') + dragon) / 100) * wonder(n('lessVivaceWonder')) + 0.02 * n('iceDragon')) * instrument,
    (12 + n('marchSpeed')) * (1 + (all - n('lessMarch') + n('titleMarch') + 3 * n('shoes') + dragon) / 100) * wonder(n('lessMarchWonder')),
  ];
}
const shown = (model) => ['battleMax', 'vivaceMagic', 'marchMove'].map((key) => model.party.find((p) => p.key === 'music').groups.flatMap((g) => g.plain).find((p) => p.key === key).value);
const same = (model) => songsOf(model.values).forEach((v, i) => assert.ok(Math.abs(v - shown(model)[i]) < 1e-6, `${i}: ${v} is ${shown(model)[i]}`));

test('the lines add up to the numbers of the page, whatever gear each song is of', () => {
  const model = modelOf(bard());
  assert.equal(model.party.find((p) => p.key === 'music').groups.length, 2);
  same(model);
  for (const buffs of [[], ['firstDragon'], ['iceDragon', 'rowanDoll', 'smallHorn'], ['fireDragon', 'bigHorn', 'flameDoll', 'potion']]) same(modelOf(bard(), { buffs }));
  same(modelOf(bard({ conditions: [{ id: 395, params: '' }] })));
  const alone = bard();
  delete alone.extraSets;
  const one = modelOf(alone);
  same(one);
  assert.deepEqual(['lessVivace', 'lessVivaceWonder', 'lessMarch', 'lessMarchWonder'].map((f) => one.values[f]), [0, 0, 0, 0]);
});

test('the seconds are those of the page', () => {
  const { values, party } = modelOf(bard());
  const n = (field) => Number(values[field]);
  // The bot has 30 for the talent, which this character has not.
  const shared = 180 * n('sync') + 30 * n('master') + ['titleTime', 'upgradeTime', 'instrumentTime', 'headTime', 'bodyTime', 'wingTime', 'dollTime', 'moreTime'].reduce((all, f) => all + n(f), 0);
  const seconds = party.find((p) => p.key === 'music').groups[0].makeup.find((m) => m.name === '戰場的序曲持續時間').parts.reduce((all, [, v]) => all + v, 0);
  assert.equal(30 + 5 * n('battleHold') + shared, seconds);
});

test('the cards of 卡片神諭 are told to the bot, and nothing of them is told twice', () => {
  const cards = ['cardLovers', 'cardChariot', 'cardSun'];
  const base = modelOf(bard());
  assert.deepEqual(cards.map((f) => base.values[f]), [0, 0, 0]);
  const buffs = [...freshUi().buffs, ...cards];
  const model = modelOf(bard(), { buffs });
  same(model);
  assert.deepEqual(cards.map((f) => model.values[f]), [1, 1, 1]);
  assert.deepEqual([...cards, 'moreMusic', 'moreTime'].map((f) => modelOf(bard(), { buffs: ['cardChariot'] }).values[f]), [0, 1, 0, base.values.moreMusic, base.values.moreTime]);
  assert.deepEqual([model.values.moreMusic, model.values.moreTime, model.values.dollTime], [base.values.moreMusic, base.values.moreTime, 11]);
  const changed = (a, b) => a.split('\n').filter((line, i) => line !== b.split('\n')[i]);
  assert.equal(changed(model.command, base.command).length, 3);
});

test('the doll bag and what is picked in the situation are automatic, so nothing is left to fill in', () => {
  const model = modelOf(bard(), { curiosity: 5 });
  assert.equal(model.values.curiosity, 5);
  assert.match(model.command, /好奇心的和聲　０～７　：5\n/);
  assert.equal(modelOf(bard()).values.curiosity, 0);
  for (const f of ['dollTime', 'curiosity', 'cardLovers', 'cardChariot', 'cardSun']) assert.ok(!isOwn(f, model), f);
  assert.equal(modelOf(bard(), { buffs: ['potion'] }).values.dollTime, 0);
  assert.equal(modelOf(bard(), { curiosity: 5, manual: { curiosity: 2 } }).values.curiosity, 2);
});

test('each line has what it is about', () => {
  const { values } = modelOf(bard());
  const of = (...fields) => fields.map((f) => values[f]);
  assert.deepEqual(of('playEffect', 'wonderEffect', 'battleHold', 'marchSpeed'), [20, 13, 5, 3]);
  assert.deepEqual(of('excellentEcho', 'excellentInstrument', 'excellentLeft', 'excellentRight'), [0, 5, 2, 0]);
  assert.deepEqual(of('titleBattle', 'titleVivace', 'titleMarch', 'titleMusic', 'titleTime'), [8, 0, 8, 13, 20]);
  assert.deepEqual(of('upgradeMusic', 'instrumentMusic', 'upgradeTime', 'instrumentTime', 'specialUpgrade', 'quality'), [25, 14, 5, 10, 4.5, 7]);
  assert.deepEqual(of('leftMusic', 'bodyMusic', 'footMusic', 'bodyTime', 'moreMusic', 'moreTime'), [3, 8, 6, 15, 2, 120]);
  assert.deepEqual(of('lessMarch', 'lessMarchWonder'), [3, 0], 'an enchant of 2 less and no holy water');
  assert.deepEqual(of('fireDragon', 'iceDragon', 'firstDragon', 'potion', 'dollMusic'), [1, 1, 0, 1, 2]);
});

test('what the player types goes before it, and without an instrument all is asked for', () => {
  assert.match(modelOf(bard(), { manual: { curiosity: 3 } }).command, /好奇心的和聲　０～７　：3\n/);
  const none = modelOf(character(2, [held(10, WAND)], { arcanaLevel: 10 }));
  assert.deepEqual(none.auto, {});
  assert.ok(none.command.startsWith('!music\n'));
});
