// The bags of dolls: what they give together, and which are the best for an arcana.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData, TABLES } from '../public/_shared/gear/data.js';
import { asManyAsFit, bestDolls, buildDolls, dollState, effectText, pickDoll, stepDoll, totalOf, weightOf } from '../public/_shared/gear/dolls.js';
import { buildExtraData } from '../public/_shared/gear/extra-data.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank } from './fixtures/gear/fake.mjs';

const TABLES_OF_DOLLS = {
  gear_doll_item: [
    { item_id: 11, autobot_id: 1, local_name: '甲娃娃背包' }, { item_id: 12, autobot_id: 2, local_name: '乙娃娃背包' }, { item_id: 13, autobot_id: 3, local_name: '丙娃娃背包' },
    { item_id: 20, autobot_id: 10, local_name: '丁&&戊優質組合娃娃背包' }, { item_id: 21, autobot_id: 10, local_name: '丁&&戊組合娃娃背包' }, { item_id: 30, autobot_id: 310, local_name: '秘法火焰組合娃娃背包' },
    { item_id: 41, autobot_id: 41, local_name: '粉紅露露' }, { item_id: 42, autobot_id: 42, local_name: '藍色露露' }, { item_id: 50, autobot_id: 50, local_name: '缺一隻的組合' }, { item_id: 60, autobot_id: 60, local_name: '沒有加成的' },
  ],
  autobot: [
    { autobot_id: 1, string_id: '/toy/kou/', summon_weight: 0.3, buffer_id: 1, group_buffer_id: 9, group_string_id: '/Kou/&/Otsu/|/Hinoe/' },
    { autobot_id: 2, string_id: '/toy/otsu/', summon_weight: 0.3, buffer_id: 2, group_buffer_id: 9, group_string_id: '/otsu/&/kou/' },
    { autobot_id: 3, string_id: '/toy/hinoe/', summon_weight: 0.4, buffer_id: 3 },
    { autobot_id: 10, string_id: '/group/', summon_weight: 0.7, summon_group: '/4/5/' },
    { autobot_id: 4, string_id: '/tei_set/', summon_weight: 0.3, buffer_id: 4, group_buffer_id: 8, group_string_id: '/tei_set/&/bo_set/' },
    { autobot_id: 5, string_id: '/bo_set/', summon_weight: 0.3, buffer_id: 5, group_buffer_id: 8, group_string_id: '/tei_set/&/bo_set/' },
    { autobot_id: 310, string_id: '/group/', summon_weight: 1, summon_group: '/302' }, { autobot_id: 302, string_id: '/flame/', summon_weight: 0.3, buffer_id: 6 },
    { autobot_id: 41, string_id: '/pink/', buffer_id: 7, denied_summon_with: '/pink/|/blue/' }, { autobot_id: 42, string_id: '/blue/', buffer_id: 7, denied_summon_with: '/pink/|/blue/' },
    { autobot_id: 50, string_id: '/group/', summon_weight: 0.7, summon_group: '/4/999/' }, { autobot_id: 60, string_id: '/none/', summon_weight: 0.3 },
  ],
  autobot_buffer: [
    { buffer_id: 1, overlapped: 1, attack_max: 10, attack_min: 5, strength: 5, conditions: 'CDR:1' }, { buffer_id: 2, overlapped: 1, attack_max: 8, conditions: 'CDR:1,MBFD:3' },
    { buffer_id: 3, overlapped: 1, magic_attack: 9, conditions: 'CDR:2,AACD:4,WACD:2,FACD:1,TACD:3,SACD:6' }, { buffer_id: 4, overlapped: 1, attack_max: 12, conditions: 'MBSE:1,MBFD:5' },
    { buffer_id: 5, overlapped: 1, attack_max: 12, conditions: 'MBFD:5' }, { buffer_id: 6, overlapped: 1, attack_max: 30, conditions: 'CDR:3,MBSE:2,MBFD:11,ASPD:7' },
    { buffer_id: 7, overlapped: 1, luck: 10 }, { buffer_id: 8, overlapped: 1, attack_max: -8, conditions: 'MBFD:-3' }, { buffer_id: 9, overlapped: 1, attack_max: 2, critical: 5 },
  ],
};
const dolls = buildDolls(TABLES_OF_DOLLS);
const sum = (...bots) => totalOf(dolls, bots).effects;

test('a set gives what its members do and once what they do together, which can be less than nothing', () => {
  assert.deepEqual(sum(10), { attackMax: 16, music: 1, musicTime: 7 });
  assert.deepEqual(sum(1), { attackMax: 10, attackMin: 5, str: 5, critDamage: 1 });
  assert.deepEqual(sum(1, 2), { attackMax: 20, attackMin: 5, str: 5, critDamage: 2, musicTime: 3, critRate: 5 }, 'single ones that are all there count as a set too, in upper or lower case');
  assert.equal(sum(1, 3).critRate, 5, 'A&B|C: the first with one of the others');
  assert.equal(sum(2, 3).critRate, undefined);
  assert.deepEqual(sum(3), { magicAttack: 9, critDamage: 2, alchemyWater: 6, alchemyFire: 5, alchemyWind: 7, alchemyEarth: 10 }, 'AACD is for all four');
  assert.deepEqual(sum(), {});
});

test('where the table says so, what a set gives takes the place of what its members give', () => {
  const buffers = TABLES_OF_DOLLS.autobot_buffer.map((b) => (b.buffer_id === 9 ? { ...b, overlapped: 0 } : b));
  const other = buildDolls({ ...TABLES_OF_DOLLS, autobot_buffer: buffers });
  assert.deepEqual(totalOf(other, [1, 2]).effects, { attackMax: 2, critRate: 5 });
  assert.deepEqual(totalOf(other, [1]).effects, sum(1), 'a single one keeps its own');
});

test('each of two of the same gives all it has, and what a set does together still comes once', () => {
  assert.deepEqual(sum(3, 3), { magicAttack: 18, critDamage: 4, alchemyWater: 12, alchemyFire: 10, alchemyWind: 14, alchemyEarth: 20 });
  assert.deepEqual(sum(1, 1, 2), { attackMax: 30, attackMin: 10, str: 10, critDamage: 3, musicTime: 3, critRate: 5 });
  assert.equal(weightOf(dolls, [3, 3]), 0.8);
  const other = buildDolls({ ...TABLES_OF_DOLLS, autobot_buffer: TABLES_OF_DOLLS.autobot_buffer.map((b) => (b.buffer_id === 9 ? { ...b, overlapped: 0 } : b)) });
  assert.deepEqual(totalOf(other, [1, 1, 2]).effects, { attackMax: 12, attackMin: 5, str: 5, critDamage: 1, critRate: 5 }, 'the set takes the place of one of each');
});

test('how many of one are out goes up while there is room and the player has more', () => {
  assert.deepEqual(stepDoll(dolls, [1, 3], 1, 1, 3), [1, 1, 3], '0.3 + 0.3 + 0.4');
  assert.deepEqual(stepDoll(dolls, [1, 3], 3, 1, 3), [1, 3], 'no room, and nothing else goes for it');
  assert.deepEqual(stepDoll(dolls, [1], 1, 1, 1), [1], 'the player has one');
  assert.deepEqual(stepDoll(dolls, [41], 41, 1, 9), [41], 'refuses its own kind');
  assert.deepEqual(stepDoll(dolls, [1, 1, 3], 1, -1, 3), [1, 3]);
  assert.deepEqual(stepDoll(dolls, [1, 3], 1, -1, 3), [3]);
  assert.deepEqual(pickDoll(dolls, [1, 1, 3], 1, false), [3], 'unticked, all of them go');
  assert.deepEqual(asManyAsFit(dolls, [1, 3, 10, 41]), [1, 1, 1, 3, 3, 10, 41]);
});

test('two bags with the same doll are one entry, by its plain name; a member that is in no table is told', () => {
  assert.deepEqual(dolls.list.map((d) => [d.bot, d.name]).slice(0, 5), [[1, '甲娃娃背包'], [2, '乙娃娃背包'], [3, '丙娃娃背包'], [10, '丁&戊組合娃娃背包'], [310, '秘法火焰組合娃娃背包']]);
  assert.deepEqual([totalOf(dolls, [50]).partial, totalOf(dolls, [10]).partial, totalOf(dolls, [60]).partial], [true, false, false]);
});

test('no more than a weight of 1 is out, and some dolls refuse each other: what was ticked before gives way', () => {
  assert.equal(weightOf(dolls, [1, 2, 3]), 1);
  assert.deepEqual(pickDoll(dolls, [1, 2], 3, true), [1, 2, 3], '0.3 + 0.3 + 0.4 is 1 and not a bit more');
  assert.deepEqual(pickDoll(dolls, [1, 2], 10, true), [2, 10]);
  assert.deepEqual(pickDoll(dolls, [1, 2, 3], 310, true), [310]);
  assert.deepEqual(pickDoll(dolls, [1, 41], 42, true), [1, 42]);
  assert.deepEqual(pickDoll(dolls, [1, 2], 1, false), [2]);
});

test('the best for each kind of damage: by the points, then the lighter one', () => {
  const all = dolls.list.map((d) => d.bot);
  assert.deepEqual(bestDolls(dolls, all, 'music'), [310], 'the effect goes before the time');
  assert.deepEqual(bestDolls(dolls, [1, 2, 3, 10], 'music'), [2, 10]);
  assert.deepEqual(bestDolls(dolls, all, 'physical'), [310]); // 3 x 5 + 30 against 2 + 20 of the set and 10 of 丙
  assert.deepEqual(bestDolls(dolls, all, 'magic'), [1, 2, 3]); // (1 + 1 + 2) x 5 + 9
  assert.deepEqual(bestDolls(dolls, [2, 3], 'alchemy'), [2, 3]);
  assert.deepEqual(bestDolls(dolls, [41, 42, 60], 'music'), [], 'nothing is better than what does nothing');
  assert.deepEqual(bestDolls(dolls, [], 'magic'), []);
  assert.deepEqual(bestDolls(dolls, [2, 3, 3], 'magic'), [3, 3], 'as often as it is there');
  assert.deepEqual(bestDolls(dolls, [1, 1, 2, 60], 'physical'), [1, 1, 2]);
});

/** All ways to choose, for a check of the search. */
function slowest(from, kind) {
  const score = (bots) => { const t = totalOf(dolls, bots).effects; const crit = 5 * (t.critDamage ?? 0); return { music: 1000 * (t.music ?? 0) + (t.musicTime ?? 0), physical: crit + (t.attackMax ?? 0), magic: crit + (t.magicAttack ?? 0), alchemy: crit + ['Fire', 'Water', 'Wind', 'Earth'].reduce((n, k) => n + (t[`alchemy${k}`] ?? 0), 0) / 4 }[kind]; };
  let best = [0, 0];
  for (let bits = 0; bits < 2 ** from.length; bits++) {
    const bots = from.filter((_, i) => bits & (1 << i));
    const weight = weightOf(dolls, bots);
    if (weight > 1 || (bots.includes(41) && bots.includes(42))) continue;
    if (score(bots) > best[0] || (score(bots) === best[0] && weight < best[1])) best = [score(bots), weight];
  }
  return { best, of: (bots) => [score(bots), weightOf(dolls, bots)] };
}
test('the search finds what trying everything finds', () => {
  const all = dolls.list.map((d) => d.bot);
  for (const kind of ['music', 'physical', 'magic', 'alchemy']) for (const from of [asManyAsFit(dolls, all), [1, 1, 2, 2, 3, 3, 10, 50], [4, 4, 5, 5, 10, 2, 2]]) {
    const { best, of } = slowest(from, kind);
    assert.deepEqual(of(bestDolls(dolls, from, kind)), best, `${kind} from ${from}`);
  }
  for (const kind of ['music', 'physical', 'magic', 'alchemy']) for (const left of [null, ...all]) {
    const from = all.filter((b) => b !== left);
    const { best, of } = slowest(from, kind);
    assert.deepEqual(of(bestDolls(dolls, from, kind)), best, `${kind} without ${left}`);
  }
});

test('effects in words', () => {
  assert.equal(effectText({ critDamage: 3, attackMax: 30, music: 2, musicTime: 11, moveSpeed: 7 }), '音樂效果 +2、音樂持續時間 +11 秒、暴擊傷害 +3%、最大傷害 +30、移動速度 +7%');
});

const base = { arcana: [{ class_id: 2, local_name: '聖詠者' }, { class_id: 3, local_name: '縛魂者' }, { class_id: 7, local_name: '幻變槍手' }, { class_id: 1, local_name: '元素騎士' }],
  skill_rank: [rank(53101, 15, { var3: 300000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 300000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }), rank(53106, 15, { var3: 300000, var5: 10, var6: 9 })] };
const data = { ...buildGearData(base), extra: buildExtraData(TABLES_OF_DOLLS) };
const old = { ...buildGearData(base), extra: buildExtraData({}) };
const HARP = 45145;
const gunner = (more = {}) => ({ ...character(7, []), ...more });
const bard = (more = {}) => ({ ...character(2, [held(10, HARP)], { ranks: { 53101: 15, 53103: 15, 53106: 15 } }), ...more });
const page = (gear, ui = {}, from = data) => { const u = { ...freshUi(), isOpen: () => true, ...ui }; const model = buildModel(gear, from, u); return { model, s: renderSections(model, u) }; };
const owned = (list, active = []) => ({ dolls: { owned: list, active } });

test('which list is shown and what is chosen at first', () => {
  const at = (gear, ui, arcana) => { const s = dollState(gear, data, { ...freshUi(), ...ui }, arcana ?? 'physical'); return [s.all, s.chosen, s.list.map((d) => d.bot)]; };
  const every = dolls.list.map((d) => d.bot);
  assert.deepEqual(at(gunner()), [true, null, every], 'without dolls in the code nothing is chosen for the player');
  assert.deepEqual(at(bard(), {}, 'music'), [true, [310], every], 'as the songs always had it');
  assert.deepEqual(at(gunner(owned([11, 13, 13, 777]))), [false, [1, 3], [1, 3]]);
  assert.deepEqual(at(gunner(owned([]))), [false, [], []]);
  assert.deepEqual(at(gunner(owned([11])), { dollsAll: true }), [true, [1], every], 'to look at the others changes nothing');
  assert.deepEqual(at(gunner(owned([11])), { dolls: [310] })[1], [310]);
  assert.equal(dollState(gunner(owned([11, 777, 777])), data, freshUi(), 'physical').unknown, 1);
});

test('two of the same bag, in the code and in the list', () => {
  const at = (gear, ui = {}) => dollState(gear, data, { ...freshUi(), ...ui }, 'magic');
  const two = at(gunner(owned([13, 13], [13, 13])));
  assert.deepEqual([two.chosen, two.name, two.out], [[3, 3], '丙娃娃背包 ×2', [3, 3]]);
  assert.deepEqual(at(gunner(owned([20, 21]))).most(10), 1, 'the better one and the plain one count together, but two have no room');
  assert.deepEqual([at(gunner(owned([11, 11]))).most(1), at(gunner(owned([11, 11])), { dollsAll: true }).most(1)], [2, 3]);
  const row = (ui, code = [13, 13, 11]) => page(gunner(owned(code)), { selected: 'group:doll', ...ui }).s.detail;
  const buttons = (html) => [...html.matchAll(/data-dollstep="(\d+)\|(-?1)"[^>]*?( aria-disabled="true")?>/g)].map(([, b, by, off]) => [Number(b), Number(by), Boolean(off)]);
  assert.deepEqual(buttons(row({ dolls: [3] })), [[3, -1, false], [3, 1, false]]);
  assert.deepEqual(buttons(row({ dolls: [3, 3] })), [[3, -1, false], [3, 1, true]]);
  assert.deepEqual(buttons(row({ dolls: [1, 1, 3] }, [13, 13, 11, 11])).filter(([b]) => b === 3), [[3, -1, false], [3, 1, true]], 'no room');
  assert.deepEqual(buttons(row({ dolls: [1] })), [], 'with one there is only the tick');
  assert.match(row({ dolls: [3, 3] }), /<b>丙娃娃背包 ×2<\/b>/);
  assert.match(page(gunner(owned([13, 13], [13, 13])), { selected: 'group:doll' }).s.detail, /<small>召喚中 ×2<\/small>/);
});

test('the songs count the chosen dolls, and their command has the same', () => {
  const values = ({ model }) => ['dollMusic', 'dollTime'].map((f) => Number(model.values[f]));
  assert.deepEqual(values(page(bard())), [2, 11]);
  assert.deepEqual(values(page(bard(), { dolls: [] })), [0, 0]);
  assert.deepEqual(values(page(bard(owned([12, 21])))), [1, 10]);
  assert.deepEqual(values(page(bard(owned([])))), [0, 0]);
  assert.deepEqual(values(page(bard(), {}, old)), [2, 11], 'game data without the dolls: only the one of always');
  const effect = (ui) => page(bard(), ui).model.party[0].groups.flatMap((g) => g.rows).find((r) => r.key === 'battleMax').values[0];
  assert.ok(effect({ dolls: [310] }) > effect({ dolls: [10] }) && effect({ dolls: [10] }) > effect({ dolls: [] }));
});

test('another arcana: the critical damage has its own field, and the attack of the clean panel is with the dolls', () => {
  const at = (more, ui) => page(gunner(more), ui).model;
  const [plain, two] = [at({}), at(owned([11, 12]))];
  assert.deepEqual([plain.auto.dollBag, plain.values.dollBag], [undefined, 5], 'nothing chosen: as it always was');
  assert.equal(two.values.dollBag, 2);
  assert.equal(at(owned([])).values.dollBag, 0);
  assert.equal(at({}, { dolls: [] }).values.dollBag, 0);
  assert.equal(at(owned([11]), { dolls: [310] }).values.dollBag, 3);
  assert.equal(at(owned([11]), { dolls: [310], manual: { dollBag: 9 } }).values.dollBag, 9);
  assert.deepEqual(two.table.totals, plain.table.totals, 'the stats of the page are without them');
});

test('the attack of the command has the dolls once, with what their attributes turn into', () => {
  const parts = { str: [10, 0, 0, 0, 0, 0], dex: [10, 0, 0, 0, 0, 0], int: [10, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0], luck: [10, 0, 0, 0, 0, 0], attackMax: [100, 0, 0, 0], attackMin: [50, 0, 0, 0], balance: [0, 0] };
  const limits = Object.fromEntries(['str', 'dex', 'int', 'will', 'luck', 'balance'].map((k) => [k, 0]));
  const gear = { ...gunner(), panel: { charType: 10002, level: 1, parts, limits } };
  const at = (ui, of = gear) => page(of, ui).model;
  const field = (m, f) => m.auto[f]?.value;
  assert.ok(field(at({}), 'attackMax') !== undefined);
  assert.ok(field(at({ dolls: [310] }), 'attackMax') >= field(at({}), 'attackMax') + 30);
  assert.equal(field(at({ dolls: [3] }), 'attackMax'), field(at({}), 'attackMax'));
  assert.match(at({ dolls: [310] }).auto.attackMax.detail, /娃娃包/);
  assert.equal(field(at({ dolls: [2, 2] }), 'attackMax'), field(at({}), 'attackMax') + 16);
  const knight = { ...gear, profile: { ...gear.profile, multiClass: { ...gear.profile.multiClass, currentClassId: 1 } } };
  const of = (dolls) => at({ dolls }, knight);
  assert.deepEqual([field(of([2]), 'attackMax'), of([2]).values.dollBag], [field(of(null), 'attackMax') + 8, 1], 'that of the knight too (2026-12-27)');
  assert.equal(of([]).auto.attackMax.value, of(null).auto.attackMax.value);
});

test('dolls that are out are in the panel of the game, so they explain part of the unknown difference', () => {
  const parts = Object.fromEntries(['str', 'dex', 'int', 'will', 'luck'].map((k) => [k, [10, 0, 0, 0, 0, 0]]));
  parts.str = [10, 5, 0, 0, 0, 0];
  const gear = { ...gunner(), panel: { charType: 10002, level: 1, parts, limits: { str: 0, dex: 0, int: 0, will: 0, luck: 0 } } };
  const gap = (more) => page({ ...gear, ...more }).model.table;
  const [none, out] = [gap({}), gap(owned([11], [11]))];
  assert.equal(none.unclassified.str - out.unclassified.str, 5);
  assert.equal(none.unclassified.str - gap(owned([11, 11], [11, 11])).unclassified.str, 10, 'two that are out');
  assert.deepEqual(out.totals, none.totals);
  assert.deepEqual(gap(owned([11], [])).unclassified, none.unclassified);
  assert.deepEqual(gap(owned([11], null)).unclassified, none.unclassified);
  assert.match(page({ ...gear, ...owned([11], null) }).s.total, /重新召喚/);
  assert.doesNotMatch(page({ ...gear, ...owned([11], [11]) }).s.total, /重新召喚/);
});

test('the list: where it is, both lists, the filter, and what is chosen', () => {
  const songs = page(bard(), { gainTab: 'music' });
  assert.ok(!songs.s.gains.includes('data-doll='), 'only in the details');
  assert.ok(!/data-doll(step|scope|effect)=|dolls-(best|none)/.test(songs.s.gains));
  const open = page(bard(owned([12, 21])), { selected: 'group:doll' }).s.detail;
  const bots = (html) => [...html.matchAll(/data-doll="(\d+)"( checked)?/g)].map(([, b, on]) => [Number(b), Boolean(on)]);
  assert.deepEqual(bots(open), [[10, true], [2, true]], 'what does the most for the songs first');
  assert.match(open, /data-dollscope="own" aria-pressed="true"/);
  const { sources, detail } = page(gunner(), { selected: 'group:doll' }).s;
  assert.match(sources, /data-select="group:doll" aria-pressed="true"[^>]*><span>娃娃背包<\/span><b>選擇</);
  const lines = (gear) => [...page(gear, { selected: 'group:doll' }).s.detail.matchAll(/<label title="([^"]*)">.*?<\/span><small>([^<]*)<\/small>/g)].map((m) => [m[1], m[2]]);
  assert.ok(lines(bard()).some(([all, told]) => all.startsWith('暴擊傷害 +2%、魔法攻擊力 +9') && told === ''), 'only what the arcana needs, the rest on pointing');
  assert.ok(lines(gunner()).some(([all, told]) => all.startsWith('暴擊傷害 +2%、魔法攻擊力 +9') && told === '暴擊傷害 +2%'));
  assert.equal(bots(detail).length, dolls.list.length);
  assert.ok(!detail.includes('data-dollscope'), 'without dolls in the code there is only one list');
  assert.deepEqual(bots(page(gunner(), { selected: 'group:doll', dollEffect: 'magicAttack' }).s.detail).map(([b]) => b), [3]);
  const options = [...detail.matchAll(/<option value="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(options, ['music', 'musicTime', 'critDamage', 'attackMax', 'attackMin', 'magicAttack', 'alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth', 'moveSpeed', 'str', 'luck'], 'only what some doll has');
});

test('every arcana has the dolls among 其他加成, the songs too, with the names of what is chosen', () => {
  const cell = (gear, ui, from) => page(gear, ui, from).s.sources.match(/<button[^>]*data-select="group:doll"[^>]*><span>娃娃背包<\/span><b>(.*?)<\/b>/)?.[1];
  for (let id = 0; id < 12; id += 1) assert.equal(cell(character(id, []), { dolls: [] }), '選擇', `arcana ${id}, a code without dolls`);
  assert.equal(cell(gunner(owned([11, 12]))), '甲娃娃背包＋乙娃娃背包');
  assert.equal(cell(gunner(owned([]))), '選擇');
  assert.equal(cell(bard()), '秘法火焰組合娃娃背包');
  const sum = page(gunner(owned([13])), { selected: 'group:doll' }).s.detail.match(/<small title="([^"]*)">重量 ([^<]*)</);
  assert.ok(!sum[2].includes('魔法攻擊力') && sum[1].includes('魔法攻擊力'), 'the sum too has only what the arcana needs');
  // One choice, wherever it is made.
  const { s, model } = page(bard(), { gainTab: 'music', dolls: [10], selected: 'group:doll' });
  assert.match(s.sources, /<b>丁&amp;戊組合娃娃背包<\/b>/);
  assert.match(s.detail, /data-doll="10" checked/);
  assert.match(s.gains, /<small[^>]*>丁&amp;戊組合娃娃背包<\/small>/);
  assert.equal(page(bard(), { selected: 'group:doll' }).s.detail.match(/data-doll="/g).length, dolls.list.length, 'all of them');
  assert.equal(model.values.dollMusic, model.dolls.effects.music);
  const note = (gear) => page(gear, { selected: 'group:doll' }).s.detail.match(/<p class="g-note">([^<]*)<\/p>/)[1];
  assert.deepEqual([note(bard()), note(gunner())], ['會算進音樂效果與普洛貓指令，不加進素質。', '只用在普洛貓指令，不加進素質。']);
  // Game data without the dolls has only the one of the songs.
  assert.deepEqual([cell(bard(), {}, old), cell(gunner(), {}, old)], ['秘法火焰組合娃娃背包', undefined]);
});

test('the songs have one row for the dolls: a few choices, the name, and the way to the list', () => {
  const row = (gear, ui, from) => {
    const html = page(gear, { gainTab: 'music', ...ui }, from).s.gains.match(/<select[^>]*data-dollpreset.*?<\/tr>/s)[0];
    return { options: [...html.matchAll(/<option value="(\w+)"( selected)?>(.*?)<\/option>/g)].map(([, id, on, text]) => `${id} ${text}${on ? ' *' : ''}`), name: html.match(/<small[^>]*>(.*?)<\/small>/)?.[1], html };
  };
  const first = row(bard());
  assert.deepEqual([first.options, first.name], [['none 沒有', 'all 最佳 *'], '秘法火焰組合娃娃背包']);
  assert.match(first.html, /<button type="button"[^>]*data-select="group:doll"[^>]*>自選<\/button>/);
  assert.deepEqual(row(bard(), {}, old).options, ['none 沒有', 'all 最佳 *'], 'game data without the dolls');
  assert.deepEqual([row(bard(), { dolls: [] }).options, row(bard(), { dolls: [] }).name], [['none 沒有 *', 'all 最佳'], '']);
  assert.deepEqual(row(bard(), { dolls: [2] }).options, ['none 沒有', 'all 最佳', 'other 自選 *'], 'chosen in the list');
  // With dolls in the code: what is out, the best of the own ones and of all, none of them twice.
  assert.deepEqual(row(bard(owned([12, 21], [12]))).options, ['none 沒有', 'now 現況', 'own 身上最佳 *', 'all 全部最佳']);
  assert.deepEqual(row(bard(owned([12, 21], [21, 12]))).options, ['none 沒有', 'now 現況 *', 'all 全部最佳'], 'in whatever order');
  assert.deepEqual(row(bard(owned([12, 21], null))).options, ['none 沒有', 'own 身上最佳 *', 'all 全部最佳'], 'it is not known which are out');
  assert.deepEqual(row(bard(owned([]))).options, ['none 沒有 *', 'all 全部最佳']);
  assert.deepEqual(row(bard(owned([30]))).options, ['none 沒有', 'own 身上最佳 *']);
  // Taking one is choosing its bags.
  const { model } = page(bard(owned([12, 21], [12])), { gainTab: 'music' });
  assert.deepEqual(model.dolls.presets().map((c) => [c.id, c.bots]), [['none', []], ['now', [2]], ['own', [2, 10]], ['all', [310]]]);
});

test('the tables of the dolls are not in the list mogugi loads', () => assert.ok(TABLES.every((name) => !/doll|autobot/.test(name))));
