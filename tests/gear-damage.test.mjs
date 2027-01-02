// 傷害模擬. The largest damage of each skill is from the packets of 2026-10-25 (iruneko puppet-damage.md); the logs here are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { GUN_SKILLS, SKILLS, attackOf, hitDamage, leftAfter, restsOf, sunMoon } from '../public/_shared/gear/damage.js';
import { attackReader, comboSteps, fightTime, hitState, logReader, readLogFile, skillKeys, targetStates, targetsOf } from '../public/_shared/gear/combat-log.js';
import { START_DAMAGE, noStates } from '../public/_shared/gear/damage-model.js';
import { STATES, averageOf, coverOf, flatOf, raiseOf, statesOf } from '../public/_shared/gear/damage-states.js';
import { SIMULATED } from '../public/_shared/gear/damage-arcana.js';
import { RAIN_MORE } from '../public/_shared/gear/damage-gunner.js';
import { expectedStrikes, setOffBy, strikesOf } from '../public/_shared/gear/damage-strikes.js';
import { damageInput } from '../public/_shared/gear/damage-section.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, relic, relicOption, tables } from './fixtures/gear/fake.mjs';

/** The puppeteer of that day: attack of the puppet 3531, of the player 2555, critical damage 340% and 260%, extra 1%, weak 10%. */
const row = (rate, times = 1) => ({ rate, times });
const stats = (more = {}) => ({
  owner: [1200, 2555], puppet: { flat: [0, 1], fixed: [700, 905], spirit: 70 }, balance: 80, critRate: 50, critDamage: { owner: 260, puppet: 340 }, extra: 1, arcana: 0, weak: 10, rage: 10, sharpness: 0,
  rates: { act1: row(480), act2a: row(452, 1.2), act2b: row(452, 1.2), act2c: row(620, 1.2), act4: row(1120), act7First: row(2977, 1.1), act7Rest: row(100), strong: row(1200), gait: row(300), shock: row(500), weave: row(600), interlude: row(70), finaleHit: row(0), finale: row(500) },
  final: [1, 112, 3], ownerFinal: [], ...more,
});
const near = (actual, expected, name, by = 0.021) => assert.ok(Math.abs(actual - expected) < by, `${name}: ${actual} is not ${expected}`);

test('the largest damage of every skill is what the packets have', () => {
  const s = stats();
  assert.equal(attackOf(s).puppet[1], 3531);
  const weak = { weak: true };
  for (const [key, expected] of [['act2a', 46884.75], ['act2c', 64310.836], ['act1', 41489.28], ['strong', 252605.95], ['gait', 65122.46], ['interlude', 67829.73], ['act7', 283062.97]]) near(hitDamage(key, s, weak).max, expected, key);
  near(hitDamage('act4', s, weak).max, 96811.96, 'act4: the largest one seen, a bit under the top of the roll', 0.5);
  near(hitDamage('act2c', s, weak).critMax, 282965.3, 'critical');
});

test('弦音編織 is of the player: its attack, its critical damage, and no part for the weakness', () => {
  const d = hitDamage('weave', stats(), { weak: true });
  near(d.max, 62603.62, 'max');
  near(d.critMax, 225373.02, 'critical');
});

test('the talent extra, the web and the card raise what they raised in the packets', () => {
  const s = stats();
  const of = (key, now) => hitDamage(key, s, { weak: true, ...now }).max;
  near(of('interlude', { rage: true }), 73995.73, 'rage in 間奏斬擊', 0.5);
  near(of('act1', { rage: true }), 45226.93, 'rage in 第一幕', 0.5);
  near(of('act2a', { web: 1.15 }), 53917.457, 'web');
  near(of('interlude', { web: 1.15 }), 67829.73, 'the web is for hits of puppets');
  near(of('act2a', { combo: 10 }), 51573.22, 'second on the card');
  near(of('act2a', { combo: 57 }), 73609.05, 'fifth on the card');
  near(of('strong', { combo: 57 }), 252605.95, 'an arcana skill has nothing of the card');
});

test('a critical hit is the roll and then the critical part of the largest damage', () => {
  const d = hitDamage('act1', stats());
  assert.ok(d.critMin / d.critMax > 0.8 && d.min / d.max < 0.6);
  near(d.crit - d.plain, d.critMax - d.max, 'the same part whatever the roll');
  near(d.mean, (d.crit + d.plain) / 2, 'half of them');
  near(d.plain, d.min + (d.max - d.min) * 0.8, 'the balance');
  assert.equal(hitDamage('act1', stats({ balance: 95 })).plain, d.plain, 'no more than 80%');
});

test('protection: percents, then points, then the piercing, which counts twice for the borrowed part', () => {
  for (const [p, lost] of [[0, 0], [50, 45.35], [100, 62.96], [207, 83.15], [252, 88.8], [297, 93.57]]) near((1 - leftAfter(p)) * 100, lost, `${p} points`, 0.011);
  assert.equal(leftAfter(-30), 1);
  assert.equal(leftAfter(1e6), 0);
  const target = { protection: 300, percent: 10, points: 20, pierceResist: 2 };
  assert.deepEqual(restsOf(target, 11), { own: leftAfter(250 - 45), borrowed: leftAfter(250 - 90) });
  assert.deepEqual(restsOf(target, 30), restsOf(target, 11), 'nine at most');
  assert.deepEqual(restsOf(target, 1), { own: leftAfter(250), borrowed: leftAfter(250) }, 'none below the resistance');
  const s = stats({ sharpness: 11 });
  assert.ok(hitDamage('interlude', s, { target }).max / hitDamage('interlude', s).max > hitDamage('act4', s, { target }).max / hitDamage('act4', s).max);
});

test('日月之神: how long each state is on', () => {
  for (const [s, none, one, eclipse] of [[1, 23.857, 21.755, 32.633], [2, 35.996, 23.274, 17.456], [3, 45.86, 21.656, 10.828], [5, 59.301, 17.695, 5.309]]) {
    const got = sunMoon(s);
    assert.deepEqual([got.none, got.sun, got.moon, got.eclipse].map((v) => Math.round(v * 1e5) / 1e3), [none, one, one, eclipse], `${s} s`);
  }
  assert.deepEqual(sunMoon(0.2), sunMoon(1), 'once a second at most');
});

test('states of the target: percents and points of the log, and damage taken multiplies', () => {
  const t = targetStates({ 1107: { MCMPRL: '2' }, 1164: { MCDDPPV: '11', MCDDPV: '28' }, 1176: { SBPD: '13' }, 1093: {}, 803: {}, 912: {}, 1166: { MCDDMBPV: '60' }, 1138: { MCCSSCR: '10' }, 9999: {} });
  assert.deepEqual({ ...t, taken: Math.round(t.taken * 1000) / 1000 }, { percent: 16, points: 96, pierceResist: 2, taken: 1.76 });
  assert.equal(targetStates({}).pierceResist, 0, '布倫塔納斯 has no 1107');
  assert.equal(targetStates({}).taken, 1);
});

const hit = (skill, by, at, more) => ({ skill, by, at, target: 'boss', ...more });
const CARD = ['act4', 'act2', 'act7', 'act4', 'act2', 'act7'];

test('the card goes on with the skill that is next, waits for 15 seconds, and other skills do not stop it', () => {
  const hits = [hit('act4', 'a', 0), hit('strong', 'x', 1), hit('act2', 'b', 3), hit('act2', 'b', 3), hit('act4', 'c', 4), hit('act7', 'd', 6), hit('act4', 'e', 30), hit('act2', 'f', 32)];
  assert.deepEqual(comboSteps({ hits }, CARD), [0, 0, 10, 10, 0, 22, 0, 10]);
  assert.deepEqual(comboSteps({ hits }, []), hits.map(() => 0));
  const round = [...CARD, ...CARD].map((s, i) => hit(s, `p${i}`, i));
  assert.deepEqual(comboSteps({ hits: round }, CARD), [0, 10, 22, 37, 57, 87, 0, 10, 22, 37, 57, 87]);
});

const read = (events) => { const reader = logReader(); for (const e of events) reader.line(JSON.stringify(e)); return reader.done(); };
const ME = [{ EventId: 14, At: 1, Id: 'me' }, ...['p1', 'p2', 'p3'].map((Id) => ({ EventId: 1, At: 1, Id, RaceId: 1, OwnerId: 'me' }))];
const use = (Id, SkillId, At = 5) => ({ EventId: 17, At, Id, SkillId });
const does = (Id, SkillId, more = {}) => ({ EventId: 3, At: 5, Id, TargetId: 'dummy', SkillId, Damage: 1000, IsCritical: false, ...more });
const says = (n) => ({ EventId: 45, At: 5, Id: 'me', AtMs: 5000, Message: `連續技獎勵 +${n}%` });

test('the card is what the game says before a skill is used, whatever is typed', () => {
  const puppets = read([...ME, use('p1', 54153), does('p1', 54153), says(10), use('p2', 54151), does('p2', 54151), use('me', 59165), does('me', 59165), does('p2', 54151), use('p3', 54155), says(22), does('p3', 54155), use('p3', 54155), does('p3', 54155)]);
  assert.deepEqual([puppets.cards, comboSteps(puppets, CARD)], [true, [0, 10, 0, 10, 0, 0]], 'only the first use of a puppet counts');
  const guns = read([...ME, says(10), use('me', 54307), does('me', 54307), use('me', 59121), does('me', 59121), does('me', 54307), use('me', 54307), does('me', 54307), { EventId: 45, At: 6, Id: 'me', Message: '別的訊息' }]);
  assert.deepEqual(comboSteps(guns, []), [10, 0, 10, 0], 'each use of the player is a new one');
  assert.equal(read([...ME, does('p1', 54153)]).cards, false);
});

test('the life of a target the log says nothing more about is what was dealt', () => {
  const log = read([...ME, { EventId: 20, At: 1, Id: 'dummy', MaxLife: 4000 }, ...[1, 2, 3, 4, 5].map(() => does('p1', 54153))]);
  assert.deepEqual(log.hits.map((h) => h.hp), [1, 0.75, 0.5, 0.25, 0]);
  assert.equal(read([...ME, does('p1', 54153)]).hits[0].hp, null);
});

test('物理攻擊力增加藥水 raises what the player has by 20%, not what the puppet has of its own', () => {
  const [s, on] = [stats(), { potion: true }];
  near(hitDamage('weave', s, on).max / hitDamage('weave', s).max, 1.2, '弦音編織 is of the player', 1e-3);
  near(hitDamage('act7', s, on).max / hitDamage('act7', s).max, (2555 * 1.2 + 976) / 3531, 'a puppet', 1e-3);
  assert.deepEqual([{}, { 63: {} }].map((self) => hitState({ self, puppet: {}, on: {}, hp: 1 }, {}).potion), [false, true]);
});

test('the hits of one skill that the log does not tell apart', () => {
  const hits = [hit('act2', 'a', 0), hit('act2', 'a', 0), hit('act2', 'a', 1), hit('act2', 'b', 1), hit('act7', 'c', 2), hit('act7', 'c', 2), hit('finale', 'd', 5), hit('finale', 'e', 5), hit('finale', 'f', 7), hit('finale', 'g', 40), hit('finale', 'h', 42), hit(null, 'i', 43)];
  assert.deepEqual(skillKeys(hits), ['act2a', 'act2b', 'act2c', 'act2a', 'act7', 'act7Rest', 'finaleHit', 'finaleHit', 'finaleLast', 'finaleHit', 'finaleLast', null], 'the last one also when one of the first two missed');
});

const EVENTS = [
  '{"meta":1}',
  { EventId: 14, At: 1, Id: 'me', Name: '測試' }, { EventId: 1, At: 1, Id: 'puppet', RaceId: 1, OwnerId: 'me' }, { EventId: 1, At: 1, Id: 'boss', RaceId: 7615, OwnerId: '' }, { EventId: 1, At: 1, Id: 'other', RaceId: 2, OwnerId: 'you' },
  { EventId: 20, At: 1, Id: 'boss', MaxLife: 1000 }, { EventId: 26, At: 1, Id: 'boss', Life: 1000 },
  { EventId: 3, At: 10, Id: 'puppet', TargetId: 'boss', SkillId: 54153, Damage: 50000, IsCritical: false },
  { EventId: 4, At: 11, Id: 'boss', CCId: 1161, Params: { MCWWMBD: '1.15' } }, { EventId: 26, At: 11, Id: 'boss', Life: 200 },
  '{"EventId":3,"At":12,"Id":"pup',
  { EventId: 3, At: 12, Id: 'me', TargetId: 'boss', SkillId: 59165, Damage: 70000, IsCritical: true }, { EventId: 5, At: 13, Id: 'boss', CCId: 1161 },
  { EventId: 3, At: 60, Id: 'me', TargetId: 'boss', SkillId: 12345, Damage: 1000, IsCritical: false }, { EventId: 3, At: 61, Id: 'other', TargetId: 'boss', SkillId: 54153, Damage: 9e9, IsCritical: false },
].map((e) => (typeof e === 'string' ? e : JSON.stringify(e)));

test('a log gives the hits of the player and the puppets with the states of that moment', () => {
  const reader = logReader();
  for (const l of EVENTS) reader.line(l);
  const log = reader.done();
  assert.deepEqual([log.me, log.bad, log.hits.map((h) => h.skill)], ['me', 1, ['act4', 'interlude', null]]);
  assert.deepEqual(log.hits.map((h) => [Object.keys(h.on), h.hp]), [[[], 1], [['1161'], 0.2], [[], 0.2]]);
  const [boss, ...rest] = targetsOf(log);
  assert.deepEqual([boss.race, boss.damage, rest.length], [7615, 121000, 0]);
});

/** The time of a fight with more in the log than EVENTS, in the order of the time. */
const timeOf = (...more) => {
  const reader = logReader();
  for (const e of [...EVENTS.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((e) => e?.At), ...more].sort((a, b) => a.At - b.At)) reader.line(JSON.stringify(e));
  const { seconds, active, rests } = fightTime(reader.done(), 'boss');
  return { seconds, active, rests };
};
const state = (At, CCId, on) => ({ EventId: on ? 4 : 5, At, Id: 'boss', CCId, ...(on && { Params: {} }) });

test('the time of a fight is the one of mogugi: first to last hit, and 活躍 without the start, 無敵 and being dead', () => {
  const plain = timeOf();
  assert.deepEqual([plain.seconds, plain.active], [50, 45], 'the 48 seconds without a hit count, the first 5 seconds do not');
  assert.deepEqual([10, 14.9, 15].map(plain.rests), [true, true, false]);
  assert.equal(timeOf(state(20, 91000, true), state(25, 494, true), state(30, 91000, false), state(35, 494, false)).active, 30, 'two states at once count once');
  assert.equal(timeOf(state(20, 277, true), state(21, 277, false)).active, 45, 'shorter than 2 seconds');
  assert.equal(timeOf(state(40, 91000, true)).active, 25, 'never taken off: to the end');
  assert.equal(timeOf({ EventId: 28, At: 20, Id: 'boss', On: true }, { EventId: 28, At: 30, Id: 'boss', On: false }).active, 35, 'the older logs');
  assert.equal(timeOf({ EventId: 27, At: 30, Id: 'me', Dead: true }, { EventId: 27, At: 42, Id: 'me', Dead: false }, { EventId: 27, At: 43, Id: 'you', Dead: true }).active, 33, 'only the own death');
  const early = timeOf({ EventId: 1, At: 1, Id: 'friend', RaceId: 10001, OwnerId: '' }, { EventId: 3, At: 7, Id: 'friend', TargetId: 'boss', SkillId: 1, Damage: 5, IsCritical: false });
  assert.deepEqual([early.seconds, early.active], [50, 48], 'the fight starts with the first hit of any player');
});

test('the file may be packed or not, and cut anywhere', async () => {
  const text = EVENTS.join('\r\n');
  for (const body of [text, gzipSync(text), `${text}\n`]) {
    const log = await readLogFile(new Blob([body]));
    assert.deepEqual([log.me, log.hits.length, log.names.get('me') ?? null], ['me', 3, null]);
  }
  await assert.rejects(readLogFile(new Blob([gzipSync(text).subarray(0, 40)])));
  assert.equal((await readLogFile(new Blob(['not a log\n\n']))).me, null);
});

const HANDLE = 1070014;
const RAW = {
  skill: [{ skill_id: 12345, local_name: '某技能' }, { skill_id: 58009, local_name: '連續攻擊' }, { skill_id: 58101, local_name: '閃焰' }],
  arcana: [{ class_id: 9, local_name: '旋律人偶師' }],
  arcana_level: [{ class_id: 9, arcana_level: 10, var13: 5, description: '壯麗終曲回聲人偶攻擊時 追加角色傷害{12}%' }],
  skill_rank: [rank(54101, 15, { var1: 392, var4: 392, var5: 560 }, '392% 392% 560%'), rank(54102, 15, { var1: 480 }, '480%'), rank(54103, 15, { var1: 1020 }, '1020%'), rank(54104, 15, { var1: 215 }, '215%'),
    rank(54105, 15, { var1: 2580, var5: 100 }, '2580% 100%'), rank(54106, 15, { var5: 60 }, '60%'), rank(59161, 15, { var1: 5 }, '500%'), rank(59162, 15, { var1: 3 }, '300%'), rank(53001, 15, { var4: 500 }, '500%'),
    rank(59164, 15, { var1: 6 }, '600%'), rank(59165, 15, { var5: 0.5 }, '50%'), rank(59163, 15, {}, ''), rank(54081, 15, { var2: 80, var3: 190 }), rank(54082, 15, { var2: 80, var3: 190 }), rank(54001, 15, { var1: 30, var2: 55 }), rank(59160, 15, { var1: 20, var2: 25 }), rank(23003, 15, { var1: 150 }),
    rank(58009, 10, { var1: 5, var2: 200 }), rank(58100, 5, { var1: 9, var2: 0.14 }), rank(58100, 10, { var1: 14, var2: 0.2 }), rank(58101, 5, { var1: 9, var2: 0.09 }), rank(58101, 10, { var1: 14, var2: 0.15 })],
  item_set_element: [{ item_id: 1, set_element_id: 1, points_min: 1, points_max: 1 }], set_element: [{ set_element_id: 1, threshold_points: 10 }],
  ogham_ability: [['SkillVar1:59161', 0.7, 2.5, 10, '重拍強音傷害值倍率增加[*100] %'], ['marionette_damage_max', 1, 10, 10, '人偶最大傷害值增加[*1] '], ['SkillVar20:59163', 1.2, 3, 10, '壯麗終曲額外傷害值倍率增加[*100] %']]
    .flatMap(([ability_code, low, high, top, description], i) => [[1, low], [top, high]].map(([level, value]) => ({ ogham_ability_id: i * 100 + level, ability_id: i, ability_code, level, value, description }))),
  metalware_ability: [{ ability_id: 7, ability_code: 'SkillVar1:54102', name: '第一幕', initial_value: 1, value_per_level: 1, standard: 1 }],
};
const data = tables(RAW);
const RANKS = Object.fromEntries([...RAW.skill_rank.map((r) => r.skill_id)].map((id) => [id, 15]));
const gear = () => {
  const g = character(9, [held(10, HANDLE, 'LP:2:8;IMRBT:1:6;IMRBV:f:56;')], { ranks: RANKS, arcanaLevel: 10, farm: [] });
  Object.assign(g.panel, { str: 1000, balance: 46, critical: 50, limits: { critical: 15 }, parts: { str: [1000, 0, 0, 0, 0, 0], dex: [1000, 0, 0, 0, 0, 0], will: [500, 0, 0, 0, 0, 0], luck: [500, 0, 0, 0, 0, 0], int: [500, 0, 0, 0, 0, 0], attackMax: [0, 500, 200, 40], attackMin: [0, 10, 80, 10], balance: [0, 0, 46], critRate: [0, 5, 53], base: {} } });
  g.profile.talent = { ownedTitleIds: [] };
  return g;
};
const ui = (more = {}) => ({ ...freshUi(), isOpen: () => true, ...more });
/** Nothing on anybody, no protection, and no hits but those that are typed. */
const bareDamage = (id = 9) => noStates(SIMULATED[id], { ...START_DAMAGE, seconds: '60', counts: Object.fromEntries(SIMULATED[id].skills.map((s) => [s.key, ''])) });
/** A log with the panel of that gear in it, as mogugi writes it. */
const seen = (log, g = gear()) => ({ ...log, panels: [{ at: 1, panel: g.panel, states: {} }] });
const sectionOf = (g, u) => { const m = buildModel(g, data, u); return { m, html: renderSections(m, u).damage }; };

test('the card is there for 旋律人偶師 and 幻變槍手 only, and says so when the main hand is no handle', () => {
  const { m, html } = sectionOf(gear(), ui());
  assert.deepEqual(m.damage.missing, []);
  assert.ok(html.includes('單招傷害表') && html.includes('讀取戰鬥紀錄') && html.includes('不會上傳'));
  assert.equal(m.damage.typed.rows.length, SKILLS.length);
  assert.ok(!sectionOf({ ...gear(), profile: { multiClass: { currentClassId: 2, classes: [] } } }, ui()).html);
  const bare = gear();
  bare.items = [];
  assert.ok(sectionOf(bare, ui()).html.includes('主手沒有拿手把'));
});

test('hits that are typed give the DPS and what a bit more is worth, one number each', () => {
  const none = sectionOf(gear(), ui({ damage: bareDamage() }));
  assert.equal(none.m.damage.typed.gains, null);
  assert.ok(none.html.includes('填入命中數後計算'));
  let damage = bareDamage();
  for (const [id, v] of [['count|act1', '10'], ['count|strong', '3'], ['seconds', '30']]) damage = damageInput(damage, id, v);
  const { m, html } = sectionOf(gear(), ui({ damage }));
  const by = Object.fromEntries(m.damage.typed.rows.map((r) => [r.key, r]));
  near(m.damage.typed.bare, 10 * by.act1.mean + 3 * by.strong.mean, 'sum');
  assert.equal(m.damage.typed.full, m.damage.typed.bare, 'neither 連續攻擊 nor stardust in this code');
  const { rows, perPercent } = m.damage.typed.gains;
  const gain = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(gain.attackMax.attack, 1);
  near(perPercent * gain.attackMax.percent, 1, 'what 1% is');
  assert.ok(gain.act1.percent > 0 && gain.act4.percent === 0 && gain.act4.why === '缺遊戲資料');
  assert.ok(html.includes('總傷害 1% ≈ 最大傷害'));
  assert.ok(!/NaN|undefined|Infinity/.test(html));
});

test('a level of a reforge counts as added to what there is, also when an echo stone gives more', () => {
  const damage = damageInput(START_DAMAGE, 'count|act1', '10');
  const g = gear();
  g.items.push({ pocket: 62, item: { id: 53934, metadata: '', awakening: [{ code: 155, level: 20, skill: 54102, var: 1 }] } });
  const m = buildModel(g, data, ui({ damage }));
  const by = Object.fromEntries(m.damage.typed.gains.rows.map((r) => [r.id, r]));
  assert.ok(m.damage.stats.rates.act1.rate > 480, 'the stone counts');
  assert.ok(by.act1.percent > 0 && !by.act1.why);
});

test('平衡性, 暴擊率 and the runes: added to what there is, over the cap too', () => {
  let damage = START_DAMAGE;
  for (const [id, v] of [['count|strong', '10'], ['count|finaleHit', '4']]) damage = damageInput(damage, id, v);
  const gainsAt = (balance) => {
    const g = gear();
    g.items[0].item.balance = balance;
    const m = buildModel(g, data, ui({ damage }));
    return { stats: m.damage.stats, rows: Object.fromEntries(m.damage.typed.gains.rows.map((r) => [r.id, r])) };
  };
  const [some, capped] = [gainsAt(0), gainsAt(60)];
  assert.ok(capped.stats.balance > 80 && capped.rows.balance.percent > 0 && some.rows.balance.percent > capped.rows.balance.percent, 'the same step on top of more damage');
  assert.ok(some.rows.critRate.percent > 0);
  assert.deepEqual(['runeStrong', 'runePuppet', 'runeFinale', 'runeWeave'].map((id) => some.rows[id].unit), ['每 1 級（+20%）', '每 1 級（+1）', '每 1 級（+20%）', '每 1 級']);
  assert.ok(some.rows.runeStrong.percent > 0 && some.rows.runeFinale.percent > 0 && some.rows.runePuppet.percent > 0);
  assert.deepEqual([some.rows.runeWeave.percent, some.rows.runeWeave.why], [0, '缺遊戲資料']);
});

test('the song that is on raises one more point of attack too, more of it with 攻擊力增加', () => {
  const grown = (self) => hitState({ self, puppet: {}, on: {}, hp: 1 }, {}).grown;
  const song = { MCMBAMAX: '100' };
  assert.deepEqual([grown({}), grown({ 680: song }), grown({ 680: song, 63: {} })].map((v) => Math.round(v * 1e6) / 1e6), [1, 2, 2.195]);
  const typed = (song) => { let damage = bareDamage(); for (const [id, v] of [['song', song], ['count|weave', '1']]) damage = damageInput(damage, id, v); return buildModel(gear(), data, ui({ damage })).damage.typed; };
  const [none, all] = [typed('0'), typed('100')];
  near(all.bare / none.bare, 2, '弦音編織 is of the player alone', 0.001);
  near(all.gains.perPercent, none.gains.perPercent, 'a point grows as the rest does', 0.5);
});

test('the rune of 壯麗終曲 adds to each of the three puppets', () => {
  const [none, rune] = [stats(), stats()].map((s, i) => ({ ...s, rates: { ...s.rates, finaleHit: row(i * 100), finale: row(500 + i * 100) } }));
  const more = (key) => hitDamage(key, rune).plain - hitDamage(key, none).plain;
  assert.ok(more('finaleHit') > 0);
  near(more('finaleHit') / more('finaleLast'), 1, 'as much', 0.01);
});

test('a log shows both numbers, without a factor nobody can explain for 旋律人偶師', () => {
  const reader = logReader();
  for (const l of EVENTS) reader.line(l);
  const { m, html } = sectionOf(gear(), ui({ damageLog: seen(reader.done()) }));
  const { log } = m.damage;
  assert.deepEqual([log.target.race, log.factor, log.full.actual, log.other, log.noPanel], [7615, 1, 120000, 1000, false]);
  assert.ok(!html.includes('來源還不知道'));
  assert.deepEqual([log.seconds, log.active, log.all.actual, log.all.active.actual], [50, 45, 121000, 1000], 'the DPS of mogugi: all that was done');
  assert.ok(html.includes('0:50<') && html.includes('活躍 0:45'));
  assert.ok(html.includes('還沒選連續技能卡片'));
  assert.deepEqual(log.others, [{ id: 12345, name: '某技能', damage: 1000 }]);
  assert.ok(html.includes('<small>某技能 0.8%</small>') && !html.includes('其他技能'));
  assert.ok(html.includes('雷楠的米勒：悔恨'));
  assert.ok(!/NaN|undefined|Infinity/.test(html));
});

test('a dummy of the training ground, which the log does not name, stands for the one that is like a boss', () => {
  const page = (life) => sectionOf(gear(), ui({ damageLog: seen(read([...ME, { EventId: 20, At: 1, Id: 'dummy', MaxLife: life }, says(10), use('p1', 54153), does('p1', 54153), does('p1', 54153, { At: 9 })])) }));
  const { m, html } = page(1e8);
  assert.deepEqual([m.damage.log.target.known.protection, m.damage.log.cards], [297, true]);
  assert.ok(html.includes('紀錄沒有寫是哪一隻木頭人') && !html.includes('當作 0') && !html.includes('卡片第 1 格') && !/NaN|undefined/.test(html));
  assert.ok(page(5000).html.includes('不知道這個目標的保護，當作 0'));
});

test('skills that are not simulated are named with their share, the small ones together', () => {
  const reader = logReader();
  for (const l of EVENTS) reader.line(l);
  for (const [id, damage] of [[777, 5000], [778, 20], [779, 20]]) reader.line(JSON.stringify({ EventId: 3, At: 61, Id: 'me', TargetId: 'boss', SkillId: id, Damage: damage, IsCritical: false }));
  const { html } = sectionOf(gear(), ui({ damageLog: seen(reader.done()) }));
  assert.ok(html.includes('<small>#777 4%<br>某技能 0.8%<br>其餘 不到 0.1%</small>'));
});

const FULL_STARDUST = { grade: 15, levels: Array(15).fill(10), enabled: [2, 5] };
const strong = (more = {}) => ({ skillRanks: { 58009: 10 }, conditions: [{ id: 500 }, { id: 1087 }], stardust: FULL_STARDUST, ...more });
const strikes = (more) => Object.fromEntries(strikesOf(strong(more), data).map((s) => [s.name, s]));

test('連續攻擊 and the stardust: the shares are the ones of the logs, to the point', () => {
  const all = strikes();
  assert.deepEqual([all.連續攻擊.rates, all.連續攻擊.chance], [[2.3, 2], 6]);
  near(all.閃焰.rates[0], 0.48, '(15 + 25)% × 1.2', 1e-9);
  near(all.爆破.rates[0], 0.54, '(20 + 25)% × 1.2', 1e-9);
  assert.deepEqual([all.閃焰.chance, all.閃焰.on, all.爆破.on], [30, true, false]);
  const lower = strikes({ conditions: [{ id: 508 }], stardust: { grade: 6, levels: [5, 5, 0, 0, 0] } });
  assert.deepEqual([lower.連續攻擊.rates[0], lower.連續攻擊.chance], [2, 5.2]);
  near(lower.閃焰.rates[0], 0.0945, 'another character: 9% × 1.05', 1e-9);
  near(lower.爆破.rates[0], 0.147, 'another character: 14% × 1.05', 1e-9);
  assert.equal(lower.閃焰.on, null, 'the switch was not read');
  assert.deepEqual(strikesOf({ skillRanks: { 58009: 10 } }, data).length, 1);
  assert.deepEqual(strikesOf({}, data), []);
});

test('what set a hit off is told by the damage, on the same target and not long before', () => {
  const h = (skillId, at, damage, target = 'boss') => ({ skillId, at, damage, target });
  const hits = [h(54153, 0, 1000), h(54153, 1, 2000), h(54153, 1, 1000, 'other'), h(58009, 2, 4600), h(58101, 2, 480), h(58101, 2, 480, 'other'), h(58009, 3, 9200), h(58009, 9, 4600), h(58009, 9, 1), h(54153, 10, 41234567), h(58009, 11, 94839508)];
  const got = setOffBy(hits, strikesOf(strong(), data));
  assert.deepEqual(got.map((g) => g && [g.from, Math.round(g.rate * 100)]), [null, null, null, [1, 230], [0, 48], [2, 48], null, null, null, null, [9, 230]], 'neither 連續攻擊 sets off another, nor is a hit of 8 seconds ago one');
});

test('how often they come: 連續攻擊 by the hit, 閃焰 by the cast and with a rest', () => {
  const [cont, flare] = expectedStrikes(strikesOf(strong(), data), { interlude: 30, act1: 20, gait: 50 }, 60, SKILLS);
  near(cont.count, 6, '6% of 100 hits', 1e-9);
  assert.equal(cont.of.gait, 0.5);
  near(flare.count, 60 / (2 + 60 / 3), '10 casts, 30% of them', 1e-9);
  assert.deepEqual([flare.of.interlude, flare.of.act1, flare.of.gait], [1, 0, 0]);
  assert.equal(expectedStrikes(strikesOf(strong(), data), {}, 60, SKILLS)[1].count, 0);
  assert.equal(expectedStrikes(strikesOf(strong({ stardust: { ...FULL_STARDUST, enabled: [1] } }), data), { act4: 9 }, 60, SKILLS).length, 1, 'switched off');
});

const strikeGear = () => { const g = gear(); g.skillRanks = { ...g.skillRanks, 58009: 10 }; return Object.assign(g, { conditions: [{ id: 500, params: '' }, { id: 1087, params: '' }], stardust: FULL_STARDUST }); };

test('both ways are shown: without 連續攻擊 and the stardust, and with them', () => {
  const reader = logReader();
  for (const l of EVENTS) reader.line(l);
  for (const [id, at, damage] of [[58009, 12, 161000], [58101, 12, 24000], [58009, 13, 777]]) reader.line(JSON.stringify({ EventId: 3, At: at, Id: 'me', TargetId: 'boss', SkillId: id, Damage: damage, IsCritical: false }));
  const { m, html } = sectionOf(strikeGear(), ui({ damageLog: seen(reader.done()) }));
  const { log } = m.damage;
  assert.deepEqual([log.bare.actual, log.full.actual], [120000, 305000]);
  const by = Object.fromEntries([...log.rows, ...log.strikes].map((r) => [r.name, r]));
  near(by.連續攻擊.model, 2.3 * by.間奏斬擊.model, '連續攻擊 of the critical 間奏斬擊');
  near(by.閃焰.model, 0.48 * by.第四幕.model, '閃焰 of 第四幕');
  near(log.full.model - log.bare.model, by.連續攻擊.model + by.閃焰.model, 'sum');
  assert.deepEqual(log.others.map((o) => [o.name, o.damage]), [['某技能', 1000], ['連續攻擊', 777]], 'one that nothing explains is not counted');
  assert.ok(html.includes('不含連續攻擊與星塵') && html.includes('>含連續攻擊與星塵'));
  let damage = START_DAMAGE;
  for (const [id, v] of [['count|interlude', '30'], ['count|act1', '20']]) damage = damageInput(damage, id, v);
  const typed = sectionOf(strikeGear(), ui({ damage }));
  const t = typed.m.damage.typed;
  assert.ok(t.full > t.bare * 1.138 && t.full < t.bare * 1.3);
  assert.ok(typed.html.includes('連續攻擊：每下命中 6% 機率，傷害是那一下的 230%') && typed.html.includes('每次施放 30% 機率，傷害是那一下的 48%'));
  const unread = sectionOf({ ...strikeGear(), stardust: { grade: 15, levels: Array(15).fill(10) } }, ui({ damage }));
  assert.ok(unread.html.includes('沒有讀到星塵的開關，沒有計入閃焰'));
  assert.ok(!/NaN|undefined|Infinity/.test(html + typed.html + unread.html));
});

test('names and ids of a log cannot put anything into the page', () => {
  const reader = logReader();
  for (const l of EVENTS) reader.line(l.replaceAll('"boss"', '"<b>boss"').replace('"RaceId":7615', '"Name":"<i>x","RaceId":5'));
  const { html } = sectionOf(gear(), ui({ damageLog: seen(reader.done()) }));
  assert.ok(html.includes('&lt;i&gt;x') && !/<b>boss|<i>x/.test(html));
  assert.ok(html.includes('不知道這個目標的保護'));
  const numbered = logReader();
  for (const l of EVENTS) numbered.line(l.replaceAll('"boss"', '"4700000000000001"').replace('"RaceId":7615', '"Name":"4700000000000001","RaceId":5'));
  assert.ok(sectionOf(gear(), ui({ damageLog: seen(numbered.done()) })).html.includes('怪物 #5・'));
});

/** 幻變槍手. The rates are what a gear of 2026-12-25 gave; the numbers they lead to are counted by hand below. */
const gunner = (more = {}) => ({
  owner: [1000, 2000], puppet: { flat: [0, 0], fixed: [0, 0], spirit: 0 }, balance: 80, critRate: 50, critDamage: { owner: 250, puppet: 0 }, extra: 7, arcana: 3, weak: 10, rage: 10, sharpness: 0,
  rates: { cross: row(1000), charge: row(300, 4), retreat: row(300, 4), rain: row(100, 24), artillery: row(600, 1.1), cannon: row(1200, 1.1), scope: row(700, 1.1), syncShare: row(110), rapid: row(700, 3), rapidShare: row(24) },
  final: [100], ownerFinal: [], capToEye: 0.0006, ...more,
});

test('幻變槍手: the parts of each skill, and what raises which', () => {
  const s = gunner();
  const max = (key, now) => hitDamage(key, s, now).max;
  near(max('cross'), 2000 * 10 * 1.07 * 2, 'a talent skill has nothing of the arcana');
  near(max('artillery'), 2000 * (6 + 10) * 1.1 * 1.1 * 2, 'its own part and 十字槍擊, both with the sync');
  near(max('cannon'), 2000 * (12 + 3 * 4) * 1.1 * 1.1 * 2, 'four bullets of 衝射');
  near(max('rapid'), 2000 * (7 * 3 + 24 * 0.24) * 1.1 * 2, 'three bullets, each with 8% of 彈雨');
  near(max('artillery', { weak: true }), 2000 * (6 + 10 * 1.1) * 1.1 * 1.1 * 2, 'the weakness counts for the borrowed part');
  const factor = (key, now) => max(key, now) / max(key);
  const each = (now) => GUN_SKILLS.map(({ key }) => Math.round(factor(key, now) * 1000) / 1000);
  assert.deepEqual(GUN_SKILLS.map((k) => k.key), ['rapid', 'artillery', 'cannon', 'scope', 'rain', 'cross', 'charge', 'retreat']);
  assert.deepEqual(each({ eye: 1.45 }), Array(8).fill(1.45));
  assert.deepEqual(each({ field: 1.2 }), [1, 1.2, 1.2, 1, 1, 1, 1, 1]);
  assert.deepEqual(each({ aim: 1.3 }), [1, 1, 1, 1.3, 1, 1, 1, 1]);
  near(hitDamage('strong', stats(), { eye: 1.45, field: 1.2, aim: 1.3 }).max, hitDamage('strong', stats()).max, 'nothing of it is for a puppet');
  near(hitDamage('cross', gunner({ eyeMore: 0.1 }), { eye: 1.45 }).max / max('cross'), 1.55, 'a higher cap raises 槍手之眼', 1e-9);
  near(hitDamage('cross', gunner({ eyeMore: 0.1 })).max, max('cross'), 'when it is there');
});

const GUN_RAW = {
  ...RAW, arcana: [{ class_id: 7, local_name: '幻變槍手' }],
  arcana_level: [{ class_id: 7, arcana_level: 10, var4: 10, var8: 15, description: '幻變槍手技能傷害增加{3}%\n迅捷連射傷害增加{7}%' }],
  skill_rank: [...RAW.skill_rank, rank(54303, 15, { var2: 1000 }, '1000%'), rank(54307, 15, { var1: 24, var2: 100, var8: 600, var9: 120 }, '100% 120% 600%'), rank(54306, 15, { var2: 200, var3: 4 }, '800%'), rank(54305, 15, { var1: 4, var2: 300 }, '1200%'),
    rank(59120, 15, { var3: 7.2, var17: 3, var18: 0.08 }, '720% 8%'), rank(59121, 15, { var3: 6 }, '600%'), rank(59122, 15, { var3: 12 }, '1200%'), rank(59123, 15, { var3: 7, var10: 0.3 }, '700%'), rank(59124, 15, { var3: 1, var4: 0.05 }, '100% 5%'),
    rank(59125, 15, { var13: 0.1, var14: 0.1, var15: 0.3, var16: 0.3 }, ''), rank(54402, 15, { var4: 15 }, '')],
  metalware_ability: [['SkillVar2:54303', 5], ['SkillVar2:54307', 1], ['SkillVar8:54307', 5], ['SkillVar2:54306', 1], ['SkillVar2:54305', 1]].map(([ability_code, step], i) => ({ ability_id: 70 + i, ability_code, name: ability_code, initial_value: step, value_per_level: step, standard: 1 })),
  ogham_ability: [1, 10].map((level) => ({ ogham_ability_id: level, ability_id: 1, ability_code: 'SkillVar3:59120', level, value: 0.03 * level, description: '迅捷連射傷害值倍率增加[*100] %' })),
};
const gunData = tables(GUN_RAW);
const gunGear = () => {
  const g = gear();
  g.profile.multiClass = { currentClassId: 7, classes: [{ classId: 7, arcanaLevel: 10 }] };
  g.items = [held(10, 1270029, 'LP:2:8;IMRBT:1:6;IMRBV:f:56;')];
  g.skillRanks = Object.fromEntries(GUN_RAW.skill_rank.map((r) => [r.skill_id, 15]));
  return g;
};
const gunSection = (u, g = gunGear()) => { const m = buildModel(g, gunData, u); return { m, html: renderSections(m, u).damage }; };

test('the numbers of 幻變槍手 come from the gear and the tables of the skills', () => {
  const { m, html } = gunSection(ui());
  const { stats: s, missing } = m.damage;
  assert.deepEqual(missing, []);
  const r = s.rates;
  assert.deepEqual([r.cross.rate, r.charge.times, r.retreat.times, r.artillery.rate, r.rapid.rate].map((v) => Math.round(v * 1000) / 1000), [1000, 4.8, 4, 600, 720], 'the gun raises 衝射 by 20%');
  near(r.rapid.times, 3 * 1.1 * 1.15 * RAIN_MORE, 'three bullets, both numbers of the sync, and what nobody can explain', 1e-9);
  near(r.artillery.times, 1.1, 'one number of the sync', 1e-9);
  near(r.rain.times, 24 * 1.2 * RAIN_MORE, '24 bullets, the gun, and what nobody can explain', 1e-9);
  near(s.eye, 1 + 600 * 1.2 * 0.05 / 100, '槍手之眼 has the gun in it', 1e-9);
  assert.deepEqual([s.fields.map(Math.round), Math.round(s.aim), s.frenzy], [[10, 30], 30, 15]);
  assert.ok(html.includes('踩到轉化領域的命中比例') && html.includes('滿瞄準') && html.includes('槍手之眼<small>傷害 +36%') && html.includes('雙槍射擊<small>額外傷害 +15%'));
  assert.ok(!/卡片第 1 格|弦音編織|律動步伐/.test(html));
  assert.ok(!/轉化領域|槍手之眼|雙槍射擊/.test(sectionOf(gear(), ui()).html));
  assert.ok(gunSection(ui(), { ...gunGear(), items: [] }).html.includes('主手沒有拿雙槍'));
  const lower = gunGear();
  lower.skillRanks[59125] = 3;
  assert.deepEqual(gunSection(ui(), lower).m.damage.missing, ['技能 #59125 的數值']);
});

test('the fields are a mean of what is typed, and both together are no more than all hits', () => {
  const mean = (one, two, key = 'artillery') => {
    let damage = START_DAMAGE;
    for (const [id, v] of [['field1', one], ['field2', two], ['count|artillery', '1']]) damage = damageInput(damage, id, v);
    return gunSection(ui({ damage })).m.damage.typed.rows.find((r) => r.key === key).mean;
  };
  const none = mean('0', '0');
  for (const [one, two, factor] of [['100', '0', 1.1], ['0', '100', 1.3], ['10', '55', 1.175], ['60', '80', 1.26], ['', 'x', 1]]) near(mean(one, two) / none, factor, `${one} and ${two}`, 1e-9);
  assert.equal(mean('0', '100', 'scope'), mean('0', '0', 'scope'));
  assert.deepEqual([START_DAMAGE.field1, START_DAMAGE.field2], ['10', '55']);
});

const GUN_EVENTS = [
  { EventId: 14, At: 1, Id: 'me' }, { EventId: 1, At: 1, Id: 'boss', RaceId: 7603, OwnerId: '' },
  { EventId: 3, At: 10, Id: 'me', TargetId: 'boss', SkillId: 54303, Damage: 5000, IsCritical: false }, { EventId: 4, At: 11, Id: 'boss', CCId: 1122, Params: { SEDSDR: '1.45' } },
  { EventId: 3, At: 12, Id: 'me', TargetId: 'boss', SkillId: 54303, Damage: 5000, IsCritical: false }, { EventId: 3, At: 13, Id: 'me', TargetId: 'boss', SkillId: 59121, Damage: 9000, IsCritical: false },
  { EventId: 3, At: 14, Id: 'me', TargetId: 'boss', SkillId: 54152, Damage: 100, IsCritical: false },
];
const logOf = (events) => { const reader = logReader(); for (const e of events) reader.line(JSON.stringify(e)); return reader.done(); };

test('a log of 幻變槍手: 槍手之眼 of the target, the typed fields, and its own factor nobody can explain', () => {
  const { m, html } = gunSection(ui({ damageLog: seen(logOf(GUN_EVENTS), gunGear()) }));
  const { log } = m.damage;
  assert.deepEqual([log.factor, log.rows.map((r) => [r.key, r.hits]), log.other], [SIMULATED[7].unknown, [['artillery', 1], ['cross', 2]], 100], 'a skill of another arcana is not simulated');
  const more = gunSection(ui({ damageLog: seen(logOf(GUN_EVENTS), gunGear()), damage: { ...START_DAMAGE, field1: '0', field2: '0' } })).m.damage.log;
  near(log.rows[0].model / more.rows[0].model, 1.175, 'fields', 1e-9);
  assert.equal(log.rows[1].model, more.rows[1].model);
  const without = gunSection(ui({ damageLog: seen(logOf(GUN_EVENTS.filter((e) => e.CCId !== 1122)), gunGear()) })).m.damage.log;
  near(log.rows[1].model / without.rows[1].model, 2.45 / 2, 'on for one of two', 1e-9);
  assert.ok(html.includes(`×${SIMULATED[7].unknown}`) && html.includes('來源還不知道') && !html.includes('還沒選連續技能卡片'));
  const gains = Object.fromEntries(log.gains.rows.map((r) => [r.id, r]));
  assert.ok(['attackMax', 'str', 'cross', 'bulletCap'].every((id) => gains[id].percent > 0));
  assert.deepEqual([gains.str.label, gains.runeRapid.unit, gains.retreat.percent, gains.bulletCap.unit], ['力量或智力', '每 1 級（+3%）', 0, '每 1 級（+5%）']);
  assert.ok(!/NaN|undefined|Infinity/.test(html));
});

test('the gains of a log have the song that was on in each point of attack', () => {
  const song = (more = []) => [{ EventId: 4, At: 2, Id: 'me', CCId: 680, Params: { MCMBAMAX: '100' } }, ...more, ...GUN_EVENTS];
  const point = (events) => gunSection(ui({ damageLog: logOf(events) })).m.damage.log.gains.rows.find((r) => r.id === 'attackMax').percent;
  near(point(song()) / point(GUN_EVENTS), 2, 'as much as the song', 0.01);
  near(point(song([{ EventId: 4, At: 2, Id: 'me', CCId: 63 }])) / point(GUN_EVENTS), 2.195, 'with 63', 0.01);
});

test('a code made during a fight: what was on is in its panel, so the log starts from there', () => {
  const g = gunGear();
  const panel = (more) => { const p = structuredClone(g.panel); p.parts.attackMax[1] += more; p.parts.attackMin[1] += more; return p; };
  const events = [...GUN_EVENTS.slice(0, 2), { EventId: 24, At: 9, Id: 'me', Panel: panel(0) }, ...GUN_EVENTS.slice(2)];
  const of = (made) => gunSection(ui({ damageLog: logOf(events) }), made).m.damage;
  const [plain, buffed] = [of(g), of({ ...g, panel: panel(700) })];
  assert.equal(plain.log.noPanel, false);
  assert.ok(plain.stats.owner[1] > 0);
  near(buffed.log.bare.model, plain.log.bare.model, 'the same fight, whatever was on when the code was made', plain.log.bare.model * 1e-6);
});

test('what comes on between two panels counts at once, and what went off no more', () => {
  const awake = { EventId: 4, At: 9.5, Id: 'me', CCId: 516, Params: { SOP_DMG_MINMAX: '15' } };
  const seed = { EventId: 4, At: 9.5, Id: 'me', CCId: 1225, Params: { MCDSPA: '40' } };
  const g = gunGear();
  const reader = (events) => { const log = logOf([...GUN_EVENTS.slice(0, 2), ...events, ...GUN_EVENTS.slice(2)]); return attackReader(log, g.panel, [1000, 2000], SIMULATED[7].by)(log.hits[0]); };
  const panel = (at, more = 0) => { const p = structuredClone(g.panel); p.parts.attackMin[1] += more; p.parts.attackMax[1] += more; return { EventId: 24, At: at, Id: 'me', Panel: p }; };
  const close = (got, want, name) => want.forEach((v, i) => near(got[i], v, name, 1e-6));
  close(reader([panel(9)]), [1000, 2000], 'nothing on');
  close(reader([panel(9), awake]), [1150, 2300], 'the panel is from before it');
  close(reader([panel(9), awake, seed]), [1040 * 1.15, 2040 * 1.15], 'points first, then the percent');
  close(reader([{ ...seed, At: 8 }, panel(9, 40)]), [1040, 2040], 'in the panel already, so not twice');
  close(reader([{ ...seed, At: 8 }, panel(9, 40), { EventId: 5, At: 9.5, Id: 'me', CCId: 1225 }]), [1000, 2000], 'off since the panel');
});

/** What a log has when each state is on. */
const ON = {
  potion: ['self', 63, {}], roar: ['self', 900206, {}], awake: ['self', 516, { SOP_DMG_MINMAX: '15' }], keen: ['self', 511, { SSAD: '12' }], seed: ['self', 1225, { MCDSPA: '40' }], paw: ['self', 914, { MCMAB: '55' }],
  bishop: ['self', 680, { MCMBAMAX: '98.2', MCMBBD: '9.82' }], ladeca: ['self', 406, { D_RATE: '0.05' }], spirit: ['self', 577, { BF_DM: '22' }], frenzy: ['self', 230, { MCBDR: '0.15' }], vital: ['self', 476, { WPR: '1.15' }],
  doll: ['self', 471, { CDR: '5' }], circles: ['self', 10085, {}], weak: ['on', 9999, {}], rage: ['hp', 0.2], taken: ['on', 1166, { MCDDMBPV: '61' }], clover: ['on', 1138, { MCCSSCR: '15' }], hanged: ['on', 1026, { ACCVV2: '4.8' }],
  web: ['on', 1161, { MCWWMBD: '1.15' }], eye: ['on', 1122, { SEDSDR: '1.45' }], glare: ['on', 1004, { MCVSD: '3' }], lower: ['on', 1164, { MCDDPPV: '11', MCDDPV: '30' }], most: ['on', 1093, {}], clash: ['on', 1176, { SBPD: '24' }],
  collapse: ['on', 803, {}], cat: ['on', 913, {}], down: ['on', 392, { MCODPR: '10' }], ward: ['on', 10001, {}], splash: ['on', 598, { KWBP: '3' }], ice: ['on', 464, { MCSTPR: '2' }], resist: ['on', 1107, { MCMPRL: '2' }],
};
const hitWith = (keys) => {
  const h = { self: { 680: { MCMBAMAX: '98.2' } }, puppet: { 1167: {} }, on: {}, hp: 1 };
  for (const [side, id, params] of keys.map((k) => ON[k])) if (side === 'hp') h.hp = id; else h[side] = { ...h[side], [id]: params };
  return h;
};

test('a state does the same whether a log shows it on every hit or it is typed as 100%', () => {
  const circles = { act1: 40 };
  for (const [id, key, s] of [[9, 'act1', stats({ sharpness: 11 })], [9, 'weave', stats({ sharpness: 11 })], [7, 'cannon', gunner({ sharpness: 11 })]]) {
    const arcana = SIMULATED[id];
    const keys = statesOf(arcana).map((x) => x.key);
    for (const on of [[], ...keys.map((k) => [k]), keys, ['potion', 'roar', 'awake'], ['roar', 'keen', 'seed']]) {
      const raw = hitWith(on);
      const now = hitState(raw, { protection: 297, circles });
      const { cover, values } = coverOf([{ raw, now, weight: 1 }], arcana);
      const seen = keys.filter((k) => cover[k] === 100);
      assert.deepEqual(seen.filter((k) => k !== 'weak'), keys.filter((k) => on.includes(k) && k !== 'weak'), `${on} are the ones seen`);
      const flat = (on.includes('seed') ? 40 : 0) + (on.includes('paw') ? 55 : 0);
      const log = hitDamage(key, s, { ...now, owner: s.owner.map((v) => (v + flat) * now.grown) });
      const average = averageOf(arcana, { cover, values, protection: 297, circles });
      const song = { song: 98.2, awake: true, owner: s.owner.map((v) => (v + average.flat) * average.raise * (1 + 0.982 * (on.includes('potion') ? 1.195 : 1))) };
      const typed = hitDamage(key, s, { ...average.now, ...song });
      near(typed.mean / log.mean, 1, `${key} with ${on}`, 1e-6);
    }
  }
  assert.deepEqual(STATES.map((s) => s.key).filter((k) => !ON[k]), []);
});

test('the percents of the attack multiply, each 1.2 times with the potion', () => {
  near(raiseOf(hitWith(['roar', 'awake']), false), 1.35 * 1.15, 'without', 1e-9);
  near(raiseOf(hitWith(['roar', 'awake', 'keen']), true), 1.42 * 1.18 * 1.144, 'with', 1e-9);
});

test('a state that is on for some of the hits: the mean of both, also for the protection, which is no straight line', () => {
  const [s, arcana] = [stats({ sharpness: 3 }), SIMULATED[9]];
  const values = Object.fromEntries(STATES.map((x) => [x.key, typeof x.usual === 'function' ? 1 : x.usual]));
  const mean = (cover) => { const a = averageOf(arcana, { cover, values, protection: 150, circles: {} }); return hitDamage('weave', s, { ...a.now, owner: s.owner.map((v) => (v + a.flat) * a.raise) }).mean; };
  for (const key of ['collapse', 'roar', 'taken', 'ladeca', 'resist']) near(mean({ [key]: 30, cat: 50 }) / (0.7 * mean({ cat: 50 }) + 0.3 * mean({ [key]: 100, cat: 50 })), 1, key, 1e-3);
  assert.ok(mean({ collapse: 100 }) > mean({}) && mean({ resist: 100 }) < mean({}));
});

test('the table of the states: the usual numbers, what one gives, and all at 0', () => {
  const { m, html } = sectionOf(gear(), ui());
  const states = Object.fromEntries(m.damage.typed.states.map((x) => [x.key, x]));
  assert.deepEqual([states.roar.cover, states.taken.cover, m.damage.input.song, m.damage.input.protection], [23, 99, '98.2', '297']);
  assert.ok(html.includes('戰吼<small>攻擊力 +35%') && html.includes('減少防禦、保護<small>保護 −11%，再 −30 點') && html.includes('data-damage="cover|roar" value="23"') && html.includes('damage-none'));
  assert.ok(states.roar.gives > 0 && states.roar.left > states.roar.gives && states.resist.gives < 0);
  assert.ok(!/NaN|undefined|Infinity|雙槍射擊|槍手之眼/.test(html));
  let damage = bareDamage();
  for (const [id, v] of [['count|weave', '1'], ['cover|roar', '50'], ['cover|potion', '100']]) damage = damageInput(damage, id, v);
  const { typed } = sectionOf(gear(), ui({ damage })).m.damage;
  near(typed.states.find((x) => x.key === 'roar').gives, 21, 'half of 35% × 1.2', 0.05);
  near(typed.states.find((x) => x.key === 'roar').left, (1.42 / 1.21 - 1) * 100, 'the other half', 0.05);
  const none = sectionOf(gear(), ui({ damage: damageInput(bareDamage(), 'count|weave', '1') })).m.damage.typed;
  assert.ok(none.states.every((x) => x.cover === 0 && Math.abs(x.gives) < 1e-9));
  assert.equal(none.rows.find((x) => x.key === 'weave').mean, hitDamage('weave', m.damage.stats).mean, 'the bare hit');
});

test('a log gives its own numbers to try things with', () => {
  const life = { EventId: 26, At: 1, Id: 'boss', Life: 1000 };
  const events = [...ME, { EventId: 1, At: 1, Id: 'boss', RaceId: 7615, OwnerId: '' }, { EventId: 20, At: 1, Id: 'boss', MaxLife: 1000 }, life, { EventId: 4, At: 2, Id: 'me', CCId: 680, Params: { MCMBAMAX: '90', MCMBBD: '9' } }, { EventId: 4, At: 2, Id: 'boss', CCId: 1138, Params: { MCCSSCR: '12' } },
    does('me', 59164, { TargetId: 'boss', At: 10 }), { EventId: 4, At: 11, Id: 'me', CCId: 900206, Params: {} }, does('me', 59164, { TargetId: 'boss', At: 12, IsCritical: true }), does('me', 59164, { TargetId: 'boss', At: 13 }), { EventId: 5, At: 14, Id: 'me', CCId: 900206 }, does('me', 59164, { TargetId: 'boss', At: 20 })];
  const damageLog = seen(read(events));
  const { m, html } = sectionOf(gear(), ui({ damageLog }));
  const { own, mean } = m.damage.log;
  assert.deepEqual([own.cover.roar, own.cover.clover, own.cover.bishop, own.cover.taken, own.values.clover, own.song, own.critRate, own.seconds, own.protection, own.counts.weave, own.times], ['50', '100', '100', '0', 12, '90', '25', '10', '297', '4', 1]);
  assert.ok(html.includes('戰吼<small>攻擊力 +35%</small></th>\n    <td>50%</td>') && html.includes('data-act="damage-try"') && !html.includes('data-damage="cover'));
  const tried = sectionOf(gear(), ui({ damageLog, damage: { ...own, manual: true } }));
  assert.deepEqual([tried.m.damage.log, tried.m.damage.back], [undefined, true]);
  near(tried.m.damage.typed.bare, mean.bare, 'the same numbers', 1e-6);
  assert.ok(tried.html.includes('比帶入時 +0.0%') && tried.html.includes('data-act="damage-back"') && tried.html.includes('傷害 +12%'));
  const more = sectionOf(gear(), ui({ damageLog, damage: damageInput({ ...own, manual: true }, 'cover|roar', '100') }));
  near(more.m.damage.typed.bare / mean.bare, 1.35 / 1.175, 'all of the time', 1e-3);
  assert.ok(!/NaN|undefined|Infinity/.test(html + tried.html + more.html));
});

/** 第四幕 twice, then what the code has for it; the log has no message about it, as since mogugi 0.9.0. */
const COMBO_CARD = [[54103, 12], [54101, 10], [54105, 20], [54103, 15]].map(([skill, bonus]) => ({ skill, bonus }));
const withCard = (more = {}) => ({ ...gear(), comboCard: COMBO_CARD, ...more });
const act4 = (...at) => read([...ME, ...at.map((At, i) => does(`p${i + 1}`, 54153, { At }))]);

test('the combo card of the code is used until another is chosen on the page', () => {
  const at = (g, damage) => buildModel(g, data, ui({ damageLog: seen(act4(5, 6)), ...(damage && { damage }) })).damage;
  const [none, own] = [at(gear()), at(withCard())];
  assert.deepEqual([none.card, own.card, own.input.card], [[], ['act4', 'act2', 'act7', 'act4'], ['act4', 'act2', 'act7', 'act4', '', '']]);
  near(own.log.bare.model / none.log.bare.model, 1.06, 'the first step gives the 12% of the code, the second hit is not next', 1e-6);
  const chosen = at(withCard(), damageInput(START_DAMAGE, 'card|1', 'act4', own.input.card));
  assert.deepEqual(chosen.input.card, ['act4', 'act4', 'act7', 'act4', '', '']);
  near(chosen.log.bare.model / none.log.bare.model, 1.05, 'the usual sums: 0% and 10%', 1e-6);
  assert.equal(at(withCard(), damageInput(START_DAMAGE, 'card|0', '', own.input.card)).card[0], '', 'only the empty ones at the end go');
  const typed = buildModel(withCard(), data, ui()).damage;
  assert.equal(typed.input.combos.act4, '34.5', 'the mean of 12% and 57%');
});

test('a card with four steps starts anew after the last', () => {
  const hits = ['act4', 'act2', 'act7', 'act4', 'act4'].map((skill, i) => hit(skill, `p${i}`, i + 1));
  const at = comboSteps({ hits }, ['act4', 'act2', 'act7', 'act4'], [12, 22, 42, 57]);
  assert.deepEqual(at, [12, 22, 42, 57, 12]);
});

test('a log without what the attack was shows no numbers, only why', () => {
  const g = gear();
  const other = structuredClone(g.panel);
  other.balance += 1;
  const page = (panels) => sectionOf(g, ui({ damageLog: { ...act4(5, 6), panels } }));
  for (const [panels, kind, why] of [[[], 'none', '重新錄一場'], [[{ at: 1, panel: { balance: 46 }, states: {} }], 'none', '重新錄一場'], [[{ at: 1, panel: other, states: {} }], 'other', '不是同一套裝備']]) {
    const { m, html } = page(panels);
    assert.equal(m.damage.log.noPanel, kind);
    assert.ok(html.includes(why) && html.includes('data-damage="target"') && !html.includes('模擬 DPS') && !html.includes('提升效益</h3>') && !html.includes('damage-try'), kind);
  }
});

test('points of the panel the code does not explain are told, as they make the numbers too low', () => {
  const html = (over) => { const g = gear(); const { unclassified } = buildModel(g, data, ui()).table; g.panel.parts.attackMax[1] += over - unclassified.attackMax; return sectionOf(g, ui()).html; };
  assert.ok(html(16).includes('多 16 點') && html(16).includes('進一次自己的農場'));
  const food = gear();
  food.panel.parts.attackMax[1] += 116 - buildModel(food, data, ui()).table.unclassified.attackMax;
  food.panel.str += 250;
  food.panel.parts.str[1] += 250;
  assert.ok(!sectionOf(food, ui()).html.includes('進一次自己的農場'), 'something that raises 力量 is on, and the attack with it');
  assert.ok(!html(2).includes('進一次自己的農場') && !html(-20).includes('進一次自己的農場'));
});

test('太陽 and 日蝕 raise only the largest attack', () => {
  assert.deepEqual([{}, { 1035: {} }, { 1037: {} }, { 1035: {}, 1225: { MCDSPA: '40' } }].map((self) => flatOf({ self, puppet: {}, on: {}, hp: 1 })), [[0, 0], [0, 40], [0, 40], [40, 80]]);
});
