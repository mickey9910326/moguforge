// 傷害模擬: puts together the numbers of the gear, a log or what is typed, and what a bit more of each thing would give.
import { COMBO, hitDamage, skillOf, sunMoon } from './damage.js';
import { SIMULATED } from './damage-arcana.js';
import { gainsOf } from './damage-gains.js';
import { finalAt } from './damage-input.js';
import { expectedStrikes, setOffBy, strikesOf } from './damage-strikes.js';
import { attackReader, comboSteps, fightTime, hitState, skillKeys, songFactor, targetsOf } from './combat-log.js';
import { rateRows } from './rates.js';
import { wornItems } from './sources.js';

const BRILEITH = { protection: 297, unknown: true };
/** Known targets by race. protection: before all states; no packet has it, it is from the tool of eldisa and fits the logs. */
const TARGETS = {
  __proto__: null,
  7600: { name: '古樹的佩塔克（第 1 階段）', ...BRILEITH }, 7601: { name: '古樹的佩塔克（第 2 階段）', ...BRILEITH }, 7602: { name: '布倫塔納斯', ...BRILEITH },
  7603: { name: '雷楠的米勒', ...BRILEITH }, 7615: { name: '雷楠的米勒：悔恨', ...BRILEITH },
  193810: { name: '佩洛姆', protection: 297 }, 4861: { name: '與雷楠的米勒同樣強健的木頭人', protection: 297, pierceResist: 2 },
};
/** The log of the training ground starts after the dummies are there, so it does not say which one it is, only how much life it has. */
const DUMMY_LIFE = 1e8;
const knownOf = ({ race, life }) => TARGETS[race] ?? (race === null && life === DUMMY_LIFE ? { ...TARGETS[4861], guessed: true } : null);
export const CARD_SKILLS = [['act1', '第一幕'], ['act2', '第二幕'], ['act4', '第四幕'], ['act7', '第七幕']];
const NO_CARD = ['', '', '', '', '', ''];
export const START_DAMAGE = { song: '0', bishop: false, potion: false, weak: false, rage: false, web: true, protection: '0', seconds: '60', counts: {}, card: NO_CARD, target: null, eye: true, frenzy: false, field1: '10', field2: '55' };

const typed = (text, most) => { const n = Number(text); return String(text).trim() !== '' && Number.isFinite(n) && n >= 0 && n <= most ? n : null; };
export const MOST = { song: 200, protection: 10000, seconds: 3600, count: 100000, field: 100 };
const cardOf = ({ card }) => (card.every((c) => c === '') ? [] : card);

/** Without a log the mean of a full round of the card. */
function meanCombo(card, skill) {
  const at = card.flatMap((c, i) => (c === skill ? [COMBO[i]] : []));
  return at.length ? at.reduce((n, v) => n + v, 0) / at.length : 0;
}

/** What 轉化領域 gives on the mean: the log does not say how many a hit had, so the player types how often it was 1, and 2 or more. */
function fieldOf({ field1, field2 }, { fields = [0, 0] }) {
  const two = typed(field2, MOST.field) ?? 0;
  const one = Math.min(MOST.field - two, typed(field1, MOST.field) ?? 0);
  return 1 + (one * fields[0] + two * fields[1]) / 1e4;
}

const wearsSunMoon = (gear, data, weaponSet) => wornItems(gear, weaponSet).some(({ pocket, item }) => pocket === 5 && String(data.names[item.id] ?? '').startsWith('特別的日月之神'));

const cache = new WeakMap();
/** All hits on one target with their skill and state, `source` and `rate` for one that another set off; reading them again for each thing that is typed would be slow. */
function hitsOf(log, target, card, { gear, attack, circles, strikes, arcana }) {
  const known = cache.get(log);
  const key = JSON.stringify([target.id, card, attack, circles, arcana.name]);
  if (known?.key === key && known.gear === gear) return known.hits;
  const [keys, combos, read, setOff] = [skillKeys(log.hits), comboSteps(log, card), attackReader(log, gear.panel, attack, arcana.by), setOffBy(log.hits, strikes)];
  const worn = new Set((gear.conditions ?? []).map((c) => c?.id));
  const { protection = 0, pierceResist = 0 } = target.known ?? {};
  const own = new Set(arcana.skills.map((s) => s.key));
  const at = new Map();
  log.hits.forEach((h, i) => {
    if (h.target !== target.id) return;
    const source = setOff[i] && at.get(setOff[i].from);
    const skill = own.has(keys[i]) ? keys[i] : null;
    at.set(i, { id: h.skillId, at: h.at, key: skill, damage: h.damage, crit: h.crit, now: skill && hitState(h, { owner: read(h), protection, pierceResist, combo: combos[i], circles, worn }), ...(source?.key && { source, rate: setOff[i].rate }) });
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
function fromLog(log, input, { gear, data, stats, attack, circles, card, strikes, arcana }) {
  const targets = targetsOf(log).map((t) => ({ ...t, known: knownOf(t) }));
  const target = targets.find((t) => t.id === input.target) ?? targets[0];
  if (!target) return { targets, target: null };
  const hits = hitsOf(log, target, card, { gear, attack, circles, strikes, arcana });
  const same = { field: fieldOf(input, stats), aim: 1 + (stats.aim ?? 0) / 100 };
  const factor = (target.known?.unknown && arcana.unknown) || 1;
  const mine = hits.filter((h) => h.key);
  const setOff = hits.filter((h) => h.source);
  const start = ({ key, id, name }) => ({ key: key ?? id, name, hits: 0, crits: 0, actual: 0, model: 0 });
  const [skillRows, strikeRows] = [arcana.skills.map(start), strikes.map(start)];
  const by = new Map([...skillRows, ...strikeRows].map((r) => [r.key, r]));
  const model = new Map();
  const add = (key, h, value) => { const r = by.get(key); r.hits += 1; r.crits += h.crit ? 1 : 0; r.actual += h.damage; r.model += value; model.set(h, value); };
  for (const h of mine) { const d = hitDamage(h.key, stats, { ...h.now, ...same }); add(h.key, h, (h.crit ? d.crit : d.plain) * factor); }
  for (const h of setOff) add(h.id, h, h.rate * model.get(h.source));
  const time = fightTime(log, target.id);
  const sum = (list) => list.reduce((n, h) => ({ actual: n.actual + h.damage, model: n.model + (model.get(h) ?? 0) }), { actual: 0, model: 0 });
  const [bare, full, all] = [mine, [...mine, ...setOff], hits].map((list) => ({ ...sum(list), active: sum(list.filter((h) => !time.rests(h.at))) }));
  // The song that was on gives its percent to one more point of attack too.
  const shifted = (s) => (h) => ({ ...h.now, ...same, owner: s.owner.map((v, i) => (h.now.owner?.[i] ?? stats.owner[i]) + (v - stats.owner[i]) * h.now.grown) });
  const total = (s) => { const now = shifted(s); return mine.reduce((n, h) => n + hitDamage(h.key, s, now(h)).mean, 0); };
  return {
    targets, target, factor, cards: log.cards, rows: skillRows.filter((r) => r.hits), strikes: strikeRows.filter((r) => r.hits), bare, full, all, seconds: Math.max(1, time.seconds), active: Math.max(0, time.active),
    other: target.damage - full.actual, others: othersOf(hits.filter((h) => !h.key && !h.source), data),
    noPanel: mine.length > 0 && mine.every((h) => !h.now.owner), gains: gainsOf(stats, total, arcana.gains(data)),
  };
}

/** The part without one: a hit of each skill, and the damage for the numbers of hits that are typed. */
function fromTyped(input, { stats, data, card, outfit, strikes, arcana }) {
  const song = typed(input.song, MOST.song) ?? 0;
  const seconds = typed(input.seconds, MOST.seconds) || 60;
  const { guns, skills } = arcana;
  const now = (key) => ({
    song, potion: input.potion, songExtra: input.bishop ? song / 10 : 0, awake: song > 0, weak: input.weak, rage: input.rage, web: input.web ? 1.15 : 1,
    combo: meanCombo(card, skillOf(key).card), target: { protection: typed(input.protection, MOST.protection) ?? 0 },
    ...(guns && { eye: input.eye ? stats.eye : 1, field: fieldOf(input, stats), aim: 1 + stats.aim / 100 }),
  });
  const always = guns && input.frenzy ? stats.frenzy : 0;
  const counts = Object.fromEntries(skills.map(({ key }) => [key, typed(input.counts[key] ?? '', MOST.count) ?? 0]));
  const all = Object.values(counts).reduce((n, v) => n + v, 0);
  const states = outfit && all ? sunMoon(seconds / all) : null;
  const withSong = (owner) => owner.map((v) => v * songFactor(song, input.potion));
  const mean = (key, s) => {
    const at = (attack, extra) => hitDamage(key, s, { ...now(key), owner: withSong([s.owner[0], s.owner[1] + attack]), extra: always + extra }).mean;
    return states ? states.none * at(0, 0) + states.sun * at(40, 0) + states.moon * at(0, 0) + states.eclipse * at(40, 5) : at(0, 0);
  };
  const rows = skills.map(({ key, name }) => ({ key, name, count: counts[key], ...hitDamage(key, stats, { ...now(key), owner: withSong(stats.owner), extra: always }), mean: mean(key, stats) }));
  const strikeRows = expectedStrikes(strikes, counts, seconds, skills).map(({ strike, count, of }) => ({ key: strike.id, name: strike.name, count, mean: strike.rates[0] * rows.reduce((n, r) => n + (of[r.key] ?? 0) * r.mean, 0) }));
  const total = (s) => skills.reduce((n, { key }) => n + (counts[key] ? counts[key] * mean(key, s) : 0), 0);
  const damage = (list) => list.reduce((n, r) => n + r.count * r.mean, 0);
  return { rows, strikes: strikeRows, seconds, states, bare: damage(rows), full: damage([...rows, ...strikeRows]), gains: gainsOf(stats, total, arcana.gains(data)) };
}

/** null for an arcana it cannot do. Else { arcana: of SIMULATED, missing, stats, outfit, card, strikes, log, typed }; stats null when `missing` makes it impossible. */
export function damageModel(gear, data, { table, circles, ui }) {
  const arcana = SIMULATED[gear.profile?.multiClass?.currentClassId];
  if (!arcana) return null;
  const { weaponSet, ranks, manual } = ui;
  const input = ui.damage ?? START_DAMAGE;
  const { damageLog: log } = ui;
  const rates = rateRows(gear, data, { weaponSet, ranks, manual, circles, totals: table.totals });
  const start = log?.hits[0]?.at;
  // The bonus of an artisan may have ended between the code and the log, or the other way round.
  const finalDamage = start ? finalAt(gear, table, weaponSet, new Date(start * 1000).toISOString()) : table.finalDamage;
  const { stats, missing } = arcana.stats(gear, data, { table: { ...table, finalDamage }, rates, weaponSet, ranks });
  if (!stats) return { arcana, stats, missing, input };
  const card = arcana.puppets ? cardOf(input) : [];
  const outfit = wearsSunMoon(gear, data, weaponSet);
  const strikes = strikesOf(gear, data);
  // The panel of the code has what was on when it was made, like a song, which the totals leave out.
  const attack = ['attackMin', 'attackMax'].map((key, i) => stats.owner[i] + (table.unclassified?.[key] ?? 0));
  const context = { gear, data, arcana, stats, attack, card, outfit, strikes, circles: Object.fromEntries(rates.filter((r) => r.circle && r.circleField).map((r) => [r.key, r.circle])) };
  return { arcana, stats, missing, input, card, outfit, strikes, ...(log ? { log: fromLog(log, input, context) } : { typed: fromTyped(input, context) }) };
}
