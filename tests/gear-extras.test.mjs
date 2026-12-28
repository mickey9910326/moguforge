// What a code tells beside the gear: star chart, cards, pets and traits. It is only shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData, TABLES } from '../public/_shared/gear/data.js';
import { buildExtraData, loadDebugData, loadExtraData } from '../public/_shared/gear/extra-data.js';
import { createFolds } from '../public/_shared/gear/folds.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { ASTROLOGY } from './fixtures/gear/code.mjs';

const base = {
  skill: [{ skill_id: 27200, local_name: '甲技', icon: 'x' }, { skill_id: 27205, local_name: '乙技' }, { skill_id: 27208, local_name: '星盤本身' }, { skill_id: 27201, local_name: '丙技' }, { skill_id: 58000, local_name: '堅定意志', icon: 'x' }],
};
const tables = {
  astrologist_effect: [{ effect_id: 11, local_name: '傷害增加', description: '通用傷害說明', icon: 'x' }, { effect_id: 8, local_name: '暴擊', description: '通用暴擊說明' }, { effect_id: 1, local_name: '全體', description: '全體增加3%' }],
  astrologist_effect_skill: [{ effect_id: 11, skill_id: 27200, description: '額外傷害值: 5%' }, { effect_id: 11, skill_id: 27210, description: '別的技能' }],
  astrologist_card: [{ card_id: 1, local_name: '力量', description: '增加{0}%', card_type: 1, icon: 'x' }, { card_id: 6, local_name: '審判', description: '{0}秒內增加{1}%,{4}', card_type: 1 }, { card_id: 14, local_name: '世界', description: '{0}秒內每{2}秒受到{1}傷害', card_type: 3 }, { card_id: 20, local_name: '惡魔', description: '{0}%~{1}%', card_type: 4 }, { card_id: 2, local_name: '皇帝', description: 'x', card_type: 1 }],
  astrologist_card_grade: [{ card_id: 6, grade: 5, var1: 35, var2: 3.4 }, { card_id: 1, grade: 0, var1: 10 }, { card_id: 14, grade: 13, var1: 9, var2: 180, var3: 3 }],
  astrologist_card_type: [{ card_type: 1, local_name: '攻擊', icon: 'x' }, { card_type: 3, local_name: '干擾' }, { card_type: 4, local_name: '幸運' }],
  astrologist_card_synergy: [{ synergy_id: 1, card_type: 1, card_type_count: 2, description: '魔法攻擊力增加{0}', var1: 50 }, { synergy_id: 2, card_type: 1, card_type_count: 5, description: '魔法攻擊力大增{0}', var1: 150 }, { synergy_id: 7, card_type: 4, card_type_count: 2, description: '抽卡數減少{0}', var1: 1 }],
  specialization: [{ specialization_id: 10000, skill_id: 58000, category: 1, icon: 'c' }, { specialization_id: 10002, skill_id: 58002, category: 2, icon: 'd' }, { specialization_id: 10003, skill_id: 58003, category: 1 }],
  gear_pet_name: [{ race_id: 524, local_name: '夏瑪拉' }, { race_id: 990143, local_name: '毒王蛇' }, { race_id: 990144, local_name: '毒王蛇' }],
};
const old = { ...buildGearData(base), extra: buildExtraData({}) };
const now = { ...buildGearData(base), extra: buildExtraData(tables) };
const ui = (more = {}) => ({ ...freshUi(), img: (kind, id) => `https://img/${kind}/${id}.png`, ...more });
const sections = (fields, data = now, u = ui()) => renderSections(buildModel(normalizeGear({ v: 2, ...fields }), data, u), u);
const chart = (fields, data, u) => sections({ astrology: { ...ASTROLOGY, ...fields } }, data, u).astrology;
const text = (html) => html.replace(/<\/?i>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

test('the chart in use lists the chosen effects by skill: the text for the skill first, else the general one', () => {
  const s = chart();
  assert.match(text(s), /甲技 傷害增加 額外傷害值: 5% 暴擊 通用暴擊說明 #37/);
  assert.match(text(s), /星盤本身 全體 全體增加3%/);
  assert.ok(!s.includes('丙技') && !s.includes('別的技能'), 'that is in the second chart, or of another skill');
  assert.ok(s.includes('https://img/astrologisteffect/11.png') && !s.includes('astrologisteffect/37.png'), 'only pictures that exist are asked for');
});

test('the other charts can be looked at; empty ones cannot be chosen', () => {
  const buttons = (s) => [...s.matchAll(/<button type="button" class="btn line" data-chart="(\d)" aria-pressed="(\w+)"( disabled)?>/g)].map(([, n, on, off]) => [n, on, Boolean(off)]);
  assert.deepEqual(buttons(chart()), [['0', 'true', false], ['1', 'false', false], ['2', 'false', true], ['3', 'false', true]]);
  const second = chart({}, now, ui({ chart: 1 }));
  assert.ok(second.includes('丙技') && !second.includes('甲技'));
  assert.deepEqual(second.match(/第 1 組 *<small>使用中<\/small>/)?.length, 1, 'the mark stays on the one in use');
  assert.ok(chart({ active: undefined }).includes('甲技') && !chart({ active: undefined }).includes('使用中'), 'not read: the first one with something in it');
  assert.match(text(chart({ active: 2 })), /第 3 組 使用中/);
  assert.ok(!chart({ active: 2 }).includes('甲技'), 'the empty one in use is not swapped for another');
});

test('the deck keeps its five places, with the numbers of the level in the text', () => {
  const deck = chart().split('g-deck')[1];
  assert.match(text(deck), /審判 Lv\.5 攻擊 35秒內增加3\.4%,\? .*力量 Lv\.0 攻擊 增加10% .*空.*世界 Lv\.13 干擾 9秒內每3秒受到180傷害 .*惡魔 Lv\.19 幸運 \?%~\?%/);
  assert.match(text(chart({ cardLevels: undefined })), /審判 攻擊 \?秒內增加\?%/);
  assert.ok(!chart().includes('未持有'));
});

test('two or five cards of a type give a bonus, but not when that hangs on a card that is there twice', () => {
  assert.match(text(chart()), /攻擊 2 張 魔法攻擊力增加50/);
  assert.ok(!chart().includes('魔法攻擊力大增') && !chart().includes('抽卡數減少'));
  assert.ok(!chart({ deck: [6, 6, 0, 0, 0] }).includes('魔法攻擊力增加50'));
  assert.ok(chart({ deck: [6, 6, 1, 0, 0] }).includes('魔法攻擊力增加50'), 'two different ones are enough');
  assert.ok(!chart({ deck: [6, 6, 1, 1, 2] }).includes('魔法攻擊力大增'));
  assert.ok(chart({ deck: [6, 6, 0, 0, 0] }).includes('有重複的卡片'));
  assert.ok(!chart({ deck: [6, 6, 1, 0, 0] }).includes('有重複的卡片'), 'nothing hangs on it');
});

test('the other cards are listed with their levels only', () => {
  const rest = text(chart().split('g-cards')[1]);
  assert.match(rest, /攻擊 皇帝 Lv\.1/);
  for (const inDeck of ['審判', '力量', '世界', '惡魔']) assert.ok(!rest.includes(inDeck), inDeck);
  assert.ok(!chart({ cardLevels: undefined }).includes('g-cards'));
});

test('unread and none are told apart; with nothing at all there is no card', () => {
  assert.match(text(chart({ charts: undefined })), /代碼沒有星盤資料/);
  assert.match(text(chart({ charts: [null, null, null, null] })), /沒有星盤/);
  assert.match(text(chart({ deck: undefined })), /代碼沒有牌組資料/);
  assert.match(text(chart({ deck: [0, 0, 0, 0, 0] })), /沒有放卡片/);
  assert.equal(sections({}).astrology, undefined);
  assert.equal(sections({ astrology: { active: 0, charts: [null, null, null, null], deck: [0, 0, 0, 0, 0], cardLevels: Array(22).fill(0) } }).astrology, undefined);
});

test('game data of before schema 18: ids for names, no pictures of the new kinds, no text about failure', () => {
  const s = chart({}, old);
  assert.match(text(s), /甲技 #11 #8 #37/);
  assert.match(text(s), /#6 Lv\.5/);
  assert.ok(!/astrologist(effect|card)|undefined|null|NaN/.test(s));
  assert.ok(!s.includes('有重複的卡片'));
  const { pets } = sections({ pets: [{ race: 524 }] }, old);
  assert.match(text(pets), /#524/);
  assert.ok(chart({}, buildGearData(base)).includes('#11'), 'data without the extra part at all');
});

test('pets are counted by kind, with levels only when the code has them', () => {
  const s = sections({ pets: [{ race: 990143, level: 10 }, { race: 524 }, { race: 990144, level: 25 }, { race: 990143 }, { race: 7 }] }).pets;
  assert.match(text(s), /帳號共 5 隻/);
  assert.match(text(s), /毒王蛇 Lv\.25、10 ×3 夏瑪拉 ×1 #7 ×1/);
  assert.equal(sections({ pets: [] }).pets, undefined);
  assert.equal(sections({}).pets, undefined);
});

test('each pet of a kind has its level and its cumulated level, where the code has them', () => {
  const s = sections({ pets: [{ race: 524, level: 12, cumulatedLevel: 0 }, { race: 524, level: 65, cumulatedLevel: 20999 }, { race: 524, level: 65, cumulatedLevel: 30000 }, { race: 524, level: 3 }, { race: 524 }, { race: 169, cumulatedLevel: 40 }] }).pets;
  assert.match(text(s), /帳號共 6 隻，等級為目前／累積/);
  assert.match(text(s), /夏瑪拉 Lv\.65／30065、65／21064、12／12、3 ×5 #169 ×1/, 'the game counts the present level into the cumulated one');
  assert.ok(!sections({ pets: [{ race: 524, level: 3 }] }).pets.includes('累積'));
});

test('combat traits come from the skill ranks: 58000 to 58018 and 58200 to 58202', () => {
  const s = sections({ skillRanks: { 58000: 10, 58018: 4, 58100: 5, 58019: 1, 58200: 2, 58203: 1, 10001: 3 } }).traits;
  assert.match(text(s), /堅定意志 Lv\.10 #58018 Lv\.4 #58200 Lv\.2/);
  for (const other of ['58100', '58019', '58203', '10001', '啟用']) assert.ok(!s.includes(other), other);
  assert.ok(s.includes('https://img/skill/58000.png') && !s.includes('skill/58018.png'));
  assert.equal(sections({ skillRanks: { 10001: 3 } }).traits, undefined);
});

test('traits that share one placeholder as their skill icon show a cut of their card instead, or nothing', () => {
  const lock = (skill_id, local_name) => ({ skill_id, local_name, icon: 'lock' });
  const data = { ...buildGearData({ skill: [{ skill_id: 58000, local_name: '堅定意志', icon: 'x' }, lock(58002, '衝擊相消'), lock(58003, '傷害吸收'), lock(58004, '起死回生')] }), extra: now.extra };
  const images = (html) => html.match(/https:[^"]*/g);
  const gear = { skillRanks: { 58000: 1, 58002: 2, 58003: 3, 58004: 4 } };
  const s = sections(gear, data).traits;
  assert.deepEqual(images(s), ['https://img/skill/58000.png', 'https://img/specialization/10002.png']);
  assert.match(s, /<span class="g-trait" data-category="2"><img class="g-icon"/);
  assert.match(text(s), /堅定意志 Lv\.1 衝擊相消 Lv\.2 傷害吸收 Lv\.3 起死回生 Lv\.4/);
  assert.deepEqual(images(sections({ skillRanks: { 58002: 2 } }, data).traits), ['https://img/specialization/10002.png'], 'also when the player has only one of them');
  assert.deepEqual(images(sections(gear, { ...data, extra: old.extra }).traits), ['https://img/skill/58000.png'], 'older game data: no lock');
});

test('nothing here changes a number, and a code without these fields has the page it had', async () => {
  const { gear } = await decodeGear(readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8'));
  const data = { ...buildGearData(JSON.parse(readFileSync(new URL('./fixtures/gear/shared/tables.json', import.meta.url), 'utf8'))), extra: buildExtraData(tables) };
  const u = ui();
  const without = renderSections(buildModel(gear, data, u), u);
  const { astrology, pets, ...others } = renderSections(buildModel({ ...gear, astrology: ASTROLOGY, pets: [{ race: 524 }] }, data, u), u);
  assert.ok(astrology && pets);
  assert.deepEqual(others, without);
  const page = renderPage(buildModel(gear, data, u), u);
  for (const id of ['astrology', 'pets']) assert.ok(!page.includes(`gear-${id}`), id);
  assert.ok(page.includes('id="gear-traits"'));
});

test('the three cards are for checking: behind the debug switch, which is there for each of them alone, and named nowhere else', () => {
  const page = (fields, u = ui()) => renderPage(buildModel(normalizeGear({ v: 2, ...fields }), now, u), u, (id) => createFolds(null).isOpen(id, false));
  const all = { astrology: ASTROLOGY, pets: [{ race: 524 }], skillRanks: { 58000: 1 } };
  const none = page({});
  assert.ok(!none.includes('g-debug'));
  for (const [key, id] of [['astrology', 'astrology'], ['pets', 'pets'], ['skillRanks', 'traits']]) {
    const [before, after] = page({ [key]: all[key] }).split('<div class="g-debug">');
    assert.match(after ?? '', /^<button type="button" data-fold="debug" aria-expanded="false"[^>]*>除錯<\/button><div id="gear-debug-body" hidden>/, id);
    assert.ok(after.includes(`id="gear-${id}"`));
    const rest = (html) => html.replace(/<div class="g-lacks">[\s\S]*?<\/div>/, '').trimEnd();
    assert.equal(rest(before), rest(none), 'nothing else changes but what the code lacks');
  }
});

test('until their tables are there the three cards say so and ask for no picture', () => {
  const s = sections({ astrology: ASTROLOGY, pets: [{ race: 524 }], skillRanks: { 58000: 1 } }, old, ui({ debugData: false }));
  for (const id of ['astrology', 'pets', 'traits']) assert.equal(s[id], '<p class="g-dim">載入中…</p>', id);
  assert.deepEqual(Object.keys(sections({}, old, ui({ debugData: false }))).filter((id) => ['astrology', 'pets', 'traits'].includes(id)), []);
});

test('the small cards start folded at every width, the star chart like the other cards', () => {
  const folds = createFolds(null);
  for (const id of ['pets', 'traits']) assert.deepEqual([folds.isOpen(id, false), folds.isOpen(id, true)], [false, false], id);
  assert.deepEqual([folds.isOpen('astrology', false), folds.isOpen('astrology', true)], [true, false]);
});

const loader = (schema, broken = []) => {
  const asked = [];
  return { asked, latest: async () => ({ schema }), table: async (name) => { asked.push(name); if (broken.includes(name)) throw new Error('503'); return tables[name] ?? []; } };
};

test('the page itself asks only for the tables of the dolls; those of the three cards are apart, by what the code has', async () => {
  const DOLLS = ['gear_doll_item', 'autobot', 'autobot_buffer'];
  const full = { astrology: ASTROLOGY, pets: [{ race: 524 }] };
  const before = loader(17);
  assert.deepEqual((await loadExtraData(before)).failed, []);
  const early = await loadDebugData(full, before);
  assert.deepEqual([early.complete, before.asked], [true, []], 'nothing is missing, it is not made yet');
  const first = loader(18, ['autobot']);
  assert.deepEqual((await loadExtraData(first)).failed, ['autobot'], 'a real failure is told like that of any table');
  assert.deepEqual(first.asked, DOLLS);
  const none = loader(18);
  assert.equal((await loadDebugData({ pets: [], skillRanks: { 10001: 1, 58100: 1 } }, none)).complete, true);
  assert.deepEqual(none.asked, []);
  const pets = loader(18);
  assert.equal((await loadDebugData({ pets: full.pets }, pets)).extra.pets[524], '夏瑪拉');
  assert.deepEqual(pets.asked, ['gear_pet_name']);
  const traits = loader(18);
  const { extra } = await loadDebugData({ skillRanks: { 58002: 1 } }, traits);
  assert.equal(extra.traitCards[58002].specialization_id, 10002);
  assert.deepEqual(traits.asked, ['specialization']);
  assert.ok(!('dolls' in extra), 'it goes over the data of the page, which has them');
  const broken = await loadDebugData(full, loader(18, ['astrologist_card']));
  assert.deepEqual([broken.complete, broken.extra.pets[524]], [false, '夏瑪拉'], 'the others are there');
  const offline = { latest: async () => { throw new Error('offline'); } };
  assert.deepEqual((await loadExtraData(offline)).failed, [], 'the other tables tell that already');
  assert.equal((await loadDebugData(full, offline)).complete, false);
  assert.ok(TABLES.every((name) => !/^(astrologist|specialization)/.test(name) && name !== 'gear_pet_name'), 'mogugi loads every table of that list');
});
