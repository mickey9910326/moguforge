// 傷害模擬: puts together the numbers of the gear, a log or what is typed, and what a bit more of each thing would give.
import { COMBO, MOST_BALANCE, SKILLS, hitDamage, sunMoon } from './damage.js';
import { PUPPETEER, damageStats, finalAt } from './damage-input.js';
import { expectedStrikes, setOffBy, strikesOf } from './damage-strikes.js';
import { attackReader, comboSteps, fightTime, hitState, skillKeys, targetsOf } from './combat-log.js';
import { oghamStep, rateRows } from './rates.js';
import { wornItems } from './sources.js';

const BRILEITH = { protection: 297, unknown: true };
/** Known targets by race. protection: before all states; no packet has it, it is from the tool of eldisa and fits the logs. */
const TARGETS = {
  __proto__: null,
  7600: { name: '古樹的佩塔克（第 1 階段）', ...BRILEITH }, 7601: { name: '古樹的佩塔克（第 2 階段）', ...BRILEITH }, 7602: { name: '布倫塔納斯', ...BRILEITH },
  7603: { name: '雷楠的米勒', ...BRILEITH }, 7615: { name: '雷楠的米勒：悔恨', ...BRILEITH },
  193810: { name: '佩洛姆', protection: 297, note: '一般難度約少算 13%，深淵難度約多算 1%' },
};
/**
 * What the hits on the bosses of 布里萊赫 have more than all that is known: the ratio of the damage of three logs of 2026-12-24 to the model. Four logs of 12-26 came to within 2.4% each with it.
 * Where it comes from is not known, so the page shows it as that and the result without it too.
 */
export const UNKNOWN = 1.179;

export const CARD_SKILLS = [['act1', '第一幕'], ['act2', '第二幕'], ['act4', '第四幕'], ['act7', '第七幕']];
const NO_CARD = ['', '', '', '', '', ''];
export const START_DAMAGE = { song: '0', bishop: false, weak: false, rage: false, web: true, protection: '0', seconds: '60', counts: {}, card: NO_CARD, target: null };

const typed = (text, most) => { const n = Number(text); return String(text).trim() !== '' && Number.isFinite(n) && n >= 0 && n <= most ? n : null; };
export const MOST = { song: 200, protection: 10000, seconds: 3600, count: 100000 };
const cardOf = ({ card }) => (card.every((c) => c === '') ? [] : card);

/** Without a log the mean of a full round of the card. */
function meanCombo(card, skill) {
  const at = card.flatMap((c, i) => (c === skill ? [COMBO[i]] : []));
  return at.length ? at.reduce((n, v) => n + v, 0) / at.length : 0;
}

const wearsSunMoon = (gear, data, weaponSet) => wornItems(gear, weaponSet).some(({ pocket, item }) => pocket === 5 && String(data.names[item.id] ?? '').startsWith('特別的日月之神'));

/**
 * What 1 more of a stat, or a level of a reforge or a rune, does: { id, group, label, unit, tried: how much at once, of(stats), why: a reason for 0 }. It is just added to what there is:
 * that an echo stone may hide a reforge, or that something is at its cap, does not matter here (the user, 2026-12-30).
 */
function gainRows(data) {
  const more = (change) => (s) => ({ ...s, ...change(s) });
  const plus = (n, key) => more((s) => ({ [key]: s[key] + n }));
  const owner = (low, high) => more((s) => ({ owner: [s.owner[0] + low, s.owner[1] + high] }));
  const fixed = (low, high) => more((s) => ({ puppet: { ...s.puppet, fixed: [s.puppet.fixed[0] + low, s.puppet.fixed[1] + high] } }));
  const rates = (rows, n) => more((s) => ({ rates: { ...s.rates, ...Object.fromEntries(rows.map((r) => [r, { ...s.rates[r], rate: s.rates[r].rate + n }])) } }));
  const stats = [
    { id: 'attackMax', label: '最大傷害', unit: '每 1 點', of: (n) => owner(0, n) }, { id: 'attackMin', label: '最小傷害', unit: '每 1 點', of: (n) => owner(n, 0) },
    { id: 'str', label: '力量', unit: '每 1 點', of: (n) => owner(n / 3, n / 2.5) },
    { id: 'balance', label: '平衡性', unit: '每 1%', of: (n) => more((s) => ({ balance: Math.min(MOST_BALANCE, s.balance) + n, mostBalance: Infinity })) },
    { id: 'critRate', label: '暴擊率', unit: '每 1%', tried: 1, of: (n) => plus(n, 'critRate') },
    { id: 'critDamage', label: '暴擊傷害', unit: '每 1%', of: (n) => more((s) => ({ critDamage: { owner: s.critDamage.owner + n, puppet: s.critDamage.puppet + n } })) },
    { id: 'extra', label: '額外傷害', unit: '每 1%', of: (n) => plus(n, 'extra') }, { id: 'arcana', label: '秘法額外傷害', unit: '每 1%', of: (n) => plus(n, 'arcana') },
  ];
  const act2 = ['act2a', 'act2b', 'act2c'];
  // [id, label, code, rows of the rates, or null for the largest attack of the puppet]
  const levels = (group, stepOf, list) => list.map(([id, label, code, rows]) => {
    const step = stepOf(code);
    const unit = `每 1 級${step ? `（+${Math.round(step * 100) / 100}${rows ? '%' : ''}）` : ''}`;
    return { id, group, label, unit, of: step ? (n) => (rows ? rates(rows, step * n) : fixed(0, step * n)) : null, why: step ? '' : '缺遊戲資料' };
  });
  return [
    ...stats.map((r) => ({ ...r, group: '素質' })),
    ...levels('細工', (code) => data.step(code)?.value_per_level, [
      ['act1', '第一幕', 'SkillVar1:54102', ['act1']], ['act2', '第二幕', 'marionette_smash_damage', act2], ['act4', '第四幕', 'SkillVar1:54103', ['act4']],
      ['act7', '第七幕', 'SkillVar1:54105', ['act7First']], ['control', '人偶操縱術最大傷害', 'SkillVar2:54001', null],
    ]),
    ...levels('歐甘詞條', (code) => oghamStep(data, code), [
      ['runePuppet', '人偶最大傷害', 'marionette_damage_max', null], ['runeAct1', '第一幕', 'SkillVar1:54102', ['act1']], ['runeAct2', '第二幕', 'marionette_smash_damage', act2],
      ['runeAct4', '第四幕', 'SkillVar1:54103', ['act4']], ['runeAct7', '第七幕', 'SkillVar1:54105', ['act7First']], ['runeStrong', '重拍強音', 'SkillVar1:59161', ['strong']],
      ['runeGait', '律動步伐', 'SkillVar7:59162', ['gait']], ['runeFinale', '壯麗終曲', 'SkillVar20:59163', ['finaleHit', 'finale']], ['runeWeave', '弦音編織', 'SkillVar1:59164', ['weave']],
      ['runeInterlude', '間奏斬擊', 'SkillVar5:59165', ['interlude']],
    ]),
  ];
}
/** Floors hide a single point, so more is added and shared out. */
const TRIED = 20;

/**
 * [{ id, group, label, unit, percent, attack, why }]: more damage in %, and how many points of 最大傷害 that is.
 * Without 連續攻擊 and the stardust: they are shares of the other hits, so they change it by luck only.
 */
function gainsOf(stats, total, data) {
  const before = total(stats);
  if (!before) return null;
  const rows = gainRows(data).map(({ of, tried = TRIED, ...r }) => ({ ...r, percent: of ? (total(of(tried)(stats)) / before - 1) * 100 / tried : 0 }));
  const point = rows.find((r) => r.id === 'attackMax').percent;
  return { perPercent: point ? 1 / point : null, rows: rows.map((r) => ({ ...r, attack: point ? r.percent / point : null })) };
}

const cache = new WeakMap();
/** All hits on one target with their skill and state, `source` and `rate` for one that another set off; reading them again for each thing that is typed would be slow. */
function hitsOf(log, target, card, { gear, attack, circles, strikes }) {
  const known = cache.get(log);
  const key = JSON.stringify([target.id, card, attack, circles]);
  if (known?.key === key && known.gear === gear) return known.hits;
  const [keys, steps, read, setOff] = [skillKeys(log.hits), comboSteps(log.hits, card), attackReader(log, gear.panel, attack), setOffBy(log.hits, strikes)];
  const worn = new Set((gear.conditions ?? []).map((c) => c?.id));
  const { protection = 0 } = TARGETS[target.race] ?? {};
  const at = new Map();
  log.hits.forEach((h, i) => {
    if (h.target !== target.id) return;
    const source = setOff[i] && at.get(setOff[i].from);
    at.set(i, { id: h.skillId, at: h.at, key: keys[i], damage: h.damage, crit: h.crit, now: keys[i] && hitState(h, { owner: read(h), protection, step: steps[i], circles, worn }), ...(source?.key && { source, rate: setOff[i].rate }) });
  });
  const hits = [...at.values()];
  cache.set(log, { key, gear, hits });
  return hits;
}

/** The skills of the player that are not simulated, the most damage first: [{ id, name, damage }]. */
function othersOf(hits, data) {
  const by = new Map();
  for (const h of hits) by.set(h.id, (by.get(h.id) ?? 0) + h.damage);
  return [...by].map(([id, damage]) => ({ id, name: data.skills[id]?.local_name ?? `#${id}`, damage })).sort((a, b) => b.damage - a.damage);
}

/**
 * The part with a log: what each skill did, and what the model says for the same hits, with the critical hits and what set off what as they were.
 * bare: the sums without 連續攻擊 and the stardust, full: with them, all: with what is not simulated too; each { actual, model, active: { actual, model } }.
 */
function fromLog(log, input, { gear, data, stats, circles, card, strikes }) {
  const targets = targetsOf(log).map((t) => ({ ...t, known: TARGETS[t.race] ?? null }));
  const target = targets.find((t) => t.id === input.target) ?? targets[0];
  if (!target) return { targets, target: null };
  const hits = hitsOf(log, target, card, { gear, attack: stats.owner, circles, strikes });
  const mine = hits.filter((h) => h.key);
  const setOff = hits.filter((h) => h.source);
  const factor = target.known?.unknown ? UNKNOWN : 1;
  const start = ({ key, id, name }) => ({ key: key ?? id, name, hits: 0, crits: 0, actual: 0, model: 0 });
  const [skillRows, strikeRows] = [SKILLS.map(start), strikes.map(start)];
  const by = new Map([...skillRows, ...strikeRows].map((r) => [r.key, r]));
  const model = new Map();
  const add = (key, h, value) => { const r = by.get(key); r.hits += 1; r.crits += h.crit ? 1 : 0; r.actual += h.damage; r.model += value; model.set(h, value); };
  for (const h of mine) { const d = hitDamage(h.key, stats, h.now); add(h.key, h, (h.crit ? d.crit : d.plain) * factor); }
  for (const h of setOff) add(h.id, h, h.rate * model.get(h.source));
  const time = fightTime(log, target.id);
  const sum = (list) => list.reduce((n, h) => ({ actual: n.actual + h.damage, model: n.model + (model.get(h) ?? 0) }), { actual: 0, model: 0 });
  const [bare, full, all] = [mine, [...mine, ...setOff], hits].map((list) => ({ ...sum(list), active: sum(list.filter((h) => !time.rests(h.at))) }));
  // The song that was on gives its percent to one more point of attack too.
  const shifted = (s) => (h) => ({ ...h.now, owner: s.owner.map((v, i) => (h.now.owner?.[i] ?? stats.owner[i]) + (v - stats.owner[i]) * h.now.grown) });
  const total = (s) => { const now = shifted(s); return mine.reduce((n, h) => n + hitDamage(h.key, s, now(h)).mean, 0); };
  return {
    targets, target, factor, rows: skillRows.filter((r) => r.hits), strikes: strikeRows.filter((r) => r.hits), bare, full, all, seconds: Math.max(1, time.seconds), active: Math.max(0, time.active),
    other: target.damage - full.actual, others: othersOf(hits.filter((h) => !h.key && !h.source), data),
    noPanel: mine.length > 0 && mine.every((h) => !h.now.owner), gains: gainsOf(stats, total, data),
  };
}

/** The part without one: a hit of each skill, and the damage for the numbers of hits that are typed. */
function fromTyped(input, { stats, data, card, outfit, strikes }) {
  const song = typed(input.song, MOST.song) ?? 0;
  const seconds = typed(input.seconds, MOST.seconds) || 60;
  const now = (key) => ({
    song, songExtra: input.bishop ? song / 10 : 0, awake: song > 0, weak: input.weak, rage: input.rage, web: input.web ? 1.15 : 1,
    combo: meanCombo(card, SKILLS.find((s) => s.key === key).card), target: { protection: typed(input.protection, MOST.protection) ?? 0 },
  });
  const counts = Object.fromEntries(SKILLS.map(({ key }) => [key, typed(input.counts[key] ?? '', MOST.count) ?? 0]));
  const all = Object.values(counts).reduce((n, v) => n + v, 0);
  const states = outfit && all ? sunMoon(seconds / all) : null;
  const withSong = (owner) => owner.map((v) => v * (1 + song / 100));
  const mean = (key, s) => {
    const at = (attack, extra) => hitDamage(key, s, { ...now(key), owner: withSong([s.owner[0], s.owner[1] + attack]), extra }).mean;
    return states ? states.none * at(0, 0) + states.sun * at(40, 0) + states.moon * at(0, 0) + states.eclipse * at(40, 5) : at(0, 0);
  };
  const rows = SKILLS.map(({ key, name }) => ({ key, name, count: counts[key], ...hitDamage(key, stats, { ...now(key), owner: withSong(stats.owner) }), mean: mean(key, stats) }));
  const strikeRows = expectedStrikes(strikes, counts, seconds).map(({ strike, count, of }) => ({ key: strike.id, name: strike.name, count, mean: strike.rates[0] * rows.reduce((n, r) => n + (of[r.key] ?? 0) * r.mean, 0) }));
  const total = (s) => SKILLS.reduce((n, { key }) => n + (counts[key] ? counts[key] * mean(key, s) : 0), 0);
  const damage = (list) => list.reduce((n, r) => n + r.count * r.mean, 0);
  return { rows, strikes: strikeRows, seconds, states, bare: damage(rows), full: damage([...rows, ...strikeRows]), gains: gainsOf(stats, total, data) };
}

/** null for another arcana. Else { missing, stats, outfit, card, strikes, log, typed }; stats null when `missing` makes it impossible. */
export function damageModel(gear, data, { table, circles, ui }) {
  if (gear.profile?.multiClass?.currentClassId !== PUPPETEER) return null;
  const { weaponSet, ranks, manual } = ui;
  const input = ui.damage ?? START_DAMAGE;
  const { damageLog: log } = ui;
  const rates = rateRows(gear, data, { weaponSet, ranks, manual, circles, totals: table.totals });
  const start = log?.hits[0]?.at;
  // The bonus of an artisan may have ended between the code and the log, or the other way round.
  const finalDamage = start ? finalAt(gear, table, weaponSet, new Date(start * 1000).toISOString()) : table.finalDamage;
  const { stats, missing } = damageStats(gear, data, { table: { ...table, finalDamage }, rates, weaponSet });
  if (!stats) return { stats, missing, input };
  const card = cardOf(input);
  const outfit = wearsSunMoon(gear, data, weaponSet);
  const strikes = strikesOf(gear, data);
  const context = { gear, data, stats, card, outfit, strikes, circles: Object.fromEntries(rates.filter((r) => r.circle && r.circleField).map((r) => [r.key, r.circle])) };
  return { stats, missing, input, card, outfit, strikes, ...(log ? { log: fromLog(log, input, context) } : { typed: fromTyped(input, context) }) };
}
