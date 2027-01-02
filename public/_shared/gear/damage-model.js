// 傷害模擬: puts together the numbers of the gear, a log or what is typed, and what a bit more of each thing would give.
import { withoutBuffs } from './buffs.js';
import { COMBO, hitDamage, skillOf, sunMoon } from './damage.js';
import { averageOf, coverOf, effectText, flatOf, statesOf } from './damage-states.js';
import { SIMULATED } from './damage-arcana.js';
import { gainsOf } from './damage-gains.js';
import { finalAt } from './damage-input.js';
import { expectedStrikes, setOffBy, strikesOf } from './damage-strikes.js';
import { SKILL, attackReader, comboSteps, fightTime, hitState, serverAttack, skillKeys, songFactor, targetsOf } from './combat-log.js';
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
/** null, or a key that is not there: the usual number of the arcana, and for the card the one of the code. values: how much a state does, only out of a log. manual: typed numbers although a log is there. base: what the log came to with the same numbers. */
export const START_DAMAGE = { song: null, protection: null, seconds: null, critRate: null, other: null, counts: {}, cover: {}, combos: {}, values: {}, times: null, base: null, manual: false, card: null, target: null, field1: '10', field2: '55' };

const typed = (text, most, least = 0) => { const n = Number(text); return String(text ?? '').trim() !== '' && Number.isFinite(n) && n >= least && n <= most ? n : null; };
export const MOST = { song: 200, protection: 10000, seconds: 3600, count: 100000, field: 100, cover: 100, critRate: 100, other: 100000, combo: 100 };
/** The combo card in use when the code was made: { card: six names, '' for one that does not count or is not there, sums: % up to each step }, null when the code has none. */
function codeCard(gear) {
  const steps = gear.comboCard;
  if (!steps?.length) return null;
  const names = steps.map(({ skill }) => (CARD_SKILLS.some(([key]) => key === SKILL[skill]) ? SKILL[skill] : ''));
  let sum = 0;
  return { card: NO_CARD.map((_, i) => names[i] ?? ''), sums: steps.map(({ bonus }) => (sum += bonus)) };
}

/** Without the empty ones at the end: a card may have four steps, and starts anew after the last. */
const cardOf = ({ card }) => card.slice(0, card.findLastIndex((c) => c !== '') + 1);
/** What the card of the code adds, or the usual sums for one that was put together on the page. */
const sumsOf = (card, own) => (own && own.card.join() === [...card, ...NO_CARD].slice(0, NO_CARD.length).join() ? own.sums : COMBO);

/** Without a log the mean of a full round of the card. */
function meanCombo({ card, sums }, skill) {
  const at = card.flatMap((c, i) => (c === skill ? [sums[i]] : []));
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
function hitsOf(log, target, card, { gear, attack, circles, strikes, arcana, worn, sums }) {
  const known = cache.get(log);
  const key = JSON.stringify([target.id, card, sums, attack, circles, arcana.name]);
  if (known?.key === key && known.gear === gear) return known.hits;
  const [keys, combos, read, setOff] = [skillKeys(log.hits), comboSteps(log, card, sums), attackReader(log, gear.panel, attack, arcana.by), setOffBy(log.hits, strikes)];
  const { protection = 0, pierceResist = 0 } = target.known ?? {};
  const own = new Set(arcana.skills.map((s) => s.key));
  const at = new Map();
  log.hits.forEach((h, i) => {
    if (h.target !== target.id) return;
    const source = setOff[i] && at.get(setOff[i].from);
    const skill = own.has(keys[i]) ? keys[i] : null;
    at.set(i, { raw: h, id: h.skillId, at: h.at, key: skill, damage: h.damage, crit: h.crit, now: skill && hitState(h, { owner: read(h), protection, pierceResist, combo: combos[i], circles, worn }), ...(source?.key && { source, rate: setOff[i].rate }) });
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
function fromLog(log, input, context) {
  const { data, stats, card, strikes, arcana } = context;
  const targets = targetsOf(log).map((t) => ({ ...t, known: knownOf(t) }));
  const target = targets.find((t) => t.id === input.target) ?? targets[0];
  if (!target) return { targets, target: null };
  const hits = hitsOf(log, target, card, context);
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
  // What was on gives its percent to one more point of attack too.
  const shifted = (s) => (h) => ({ ...h.now, ...same, owner: s.owner.map((v, i) => (h.now.owner?.[i] ?? stats.owner[i]) + (v - stats.owner[i]) * h.now.grown) });
  const total = (s) => { const now = shifted(s); return mine.reduce((n, h) => n + hitDamage(h.key, s, now(h)).mean, 0); };
  const own = mine.length ? measured(mine, { target, seconds: time.seconds, factor, input }, context) : null;
  const mean = own && fromTyped(filledIn(own, context), context);
  return {
    targets, target, factor, own: own && { ...own, base: { bare: mean.bare / mean.seconds, full: mean.full / mean.seconds } }, mean, cards: log.cards, rows: skillRows.filter((r) => r.hits), strikes: strikeRows.filter((r) => r.hits), bare, full, all, seconds: Math.max(1, time.seconds), active: Math.max(0, time.active),
    other: target.damage - full.actual, others: othersOf(hits.filter((h) => !h.key && !h.source), data),
    noPanel: mine.length > 0 && mine.every((h) => !h.now.owner) && (log.panels.some((p) => serverAttack(p.panel?.parts, arcana.by)) ? 'other' : 'none'), gains: gainsOf(stats, total, arcana.gains(data)),
  };
}

const text = (v, digits = 1) => String(Math.round(v * 10 ** digits) / 10 ** digits);
/** The names on the card, for the skills of the arcana that count there. */
export const cardSkills = ({ skills, puppets }) => (puppets ? CARD_SKILLS : skills.filter((s) => s.talent).map((s) => [s.key, s.name]));
const comboName = (skill) => skill.card ?? skill.talent;

/** What is typed, with the usual numbers of the arcana for the rest, all as text. */
function filledIn(input, { arcana, stats, card, sums }) {
  const { usual, skills } = arcana;
  const all = (names, own, other) => Object.fromEntries(names.map((k) => [k, own[k] ?? String(other[k] ?? 0)]));
  const names = cardSkills(arcana).map(([k]) => k);
  return {
    ...input, song: input.song ?? String(usual.song), protection: input.protection ?? String(BRILEITH.protection), seconds: input.seconds ?? '60', critRate: input.critRate ?? text(stats.critRate), other: input.other ?? '0',
    counts: all(skills.map((s) => s.key), input.counts, usual.counts), cover: all(statesOf(arcana).map((s) => s.key), input.cover, usual.cover),
    combos: all(names, input.combos, card.length ? Object.fromEntries(names.map((k) => [k, text(meanCombo({ card, sums }, k))])) : usual.combos), times: input.times ?? arcana.unknown ?? 1,
  };
}

/** All of it at 0, for a wooden dummy and nobody else there. The numbers of hits stay. */
export const noStates = (arcana, input) => ({
  ...START_DAMAGE, ...Object.fromEntries(['counts', 'seconds', 'card', 'target', 'manual', 'field1', 'field2'].map((k) => [k, input[k]])), song: '0', protection: '0', other: '0', times: 1,
  cover: Object.fromEntries(statesOf(arcana).map((s) => [s.key, '0'])), combos: Object.fromEntries(cardSkills(arcana).map(([k]) => [k, '0'])),
});

/** The part with averages: the damage of each skill for the numbers of hits, how often each state was on, and what each state gives. input: of filledIn(). */
function fromTyped(input, { stats: gearStats, data, outfit, strikes, arcana, circles, worn }) {
  const { guns, skills } = arcana;
  const song = typed(input.song, MOST.song) ?? 0;
  const seconds = typed(input.seconds, MOST.seconds) || 60;
  const stats = { ...gearStats, critRate: typed(input.critRate, MOST.critRate) ?? gearStats.critRate };
  const counts = Object.fromEntries(skills.map(({ key }) => [key, typed(input.counts[key], MOST.count) ?? 0]));
  const list = statesOf(arcana);
  const values = Object.fromEntries(list.map((s) => [s.key, input.values[s.key] ?? (typeof s.usual === 'function' ? s.usual({ stats, song, worn, arcana }) : s.usual)]));
  const cover = Object.fromEntries(list.map((s) => [s.key, typed(input.cover[s.key], MOST.cover) ?? 0]));
  const all = Object.values(counts).reduce((n, v) => n + v, 0);
  const suit = outfit && all ? sunMoon(seconds / all) : null;
  const [suitAttack, suitExtra] = suit ? [40 * (suit.sun + suit.eclipse), 5 * suit.eclipse] : [0, 0];
  const other = typed(input.other, MOST.other, -MOST.other) ?? 0;
  const times = Number(input.times) || 1;
  /** (key, stats) => what a hit is like. */
  const hitsWith = (cover) => {
    const { now, flat, raise } = averageOf(arcana, { cover, values, protection: typed(input.protection, MOST.protection) ?? 0, circles });
    const grown = raise * songFactor(song, now.potion);
    const base = { ...now, song, extra: now.extra + suitExtra, awake: song > 0, ...(guns && { field: fieldOf(input, stats), aim: 1 + stats.aim / 100 }) };
    return (key, s) => hitDamage(key, s, { ...base, owner: s.owner.map((v, i) => (v + flat + i * suitAttack + other) * grown), combo: typed(input.combos[comboName(skillOf(key))], MOST.combo) ?? 0 });
  };
  const usual = hitsWith(cover);
  const rows = skills.map(({ key, name }) => { const d = usual(key, stats); return { key, name, count: counts[key], ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v * times])) }; });
  const strikeRows = expectedStrikes(strikes, counts, seconds, skills).map(({ strike, count, of }) => ({ key: strike.id, name: strike.name, count, mean: strike.rates[0] * rows.reduce((n, r) => n + (of[r.key] ?? 0) * r.mean, 0) }));
  const totalOf = (hit) => (s) => skills.reduce((n, { key }) => n + (counts[key] ? counts[key] * hit(key, s).mean : 0), 0);
  const total = totalOf(usual);
  const now = total(stats);
  const at = (key, share) => (cover[key] === share ? now : totalOf(hitsWith({ ...cover, [key]: share }))(stats));
  const circleText = CARD_SKILLS.flatMap(([k, name]) => { const rate = circles[k === 'act7' ? 'act7First' : k]; return rate ? [`${name} +${rate}%`] : []; }).join('、') || '代碼沒有魔法陣';
  const states = list.map((s) => ({ key: s.key, name: s.name, group: s.group ?? 'own', cover: cover[s.key], effect: effectText(s, values[s.key], { stats, circleText }), ...(now ? { gives: (now / at(s.key, 0) - 1) * 100, left: (at(s.key, 100) / now - 1) * 100 } : { gives: null, left: null }) }));
  const damage = (rows) => rows.reduce((n, r) => n + r.count * r.mean, 0);
  return { rows, strikes: strikeRows, seconds, suit, states, times, bare: damage(rows), full: damage([...rows, ...strikeRows]), gains: gainsOf(stats, total, arcana.gains(data)) };
}

/**
 * The numbers of fromTyped() as this fight had them, as text: to look at, and to change. mine: the hits that are simulated, with `raw` and `now`. What the attack had besides the gear and the known states goes into `other`.
 */
function measured(mine, { target, seconds, factor, input }, { arcana, stats, attack }) {
  const weights = new Map(arcana.skills.map(({ key }) => [key, hitDamage(key, stats).mean]));
  const hits = mine.map((h) => ({ raw: h.raw, now: h.now, weight: weights.get(h.key), h }));
  const share = (value, list = hits) => { const all = list.reduce((n, x) => n + x.weight, 0); return all ? list.reduce((n, x) => n + x.weight * value(x), 0) / all : 0; };
  const { cover, values } = coverOf(hits, arcana);
  const other = share(({ raw, now }) => {
    if (!now.owner) return 0;
    const [low, high] = now.owner.map((v, i) => v / now.grown - flatOf(raw)[i] - stats.owner[i]);
    return low * 0.1 + high * 0.9; // about what each end does to a hit, with the critical ones
  });
  const count = (key) => mine.filter((h) => h.key === key).length;
  const names = cardSkills(arcana).map(([k]) => k);
  return {
    ...START_DAMAGE, field1: input.field1, field2: input.field2, card: input.card, target: input.target, song: text(share(({ now }) => now.song)), protection: String(target.known?.protection ?? 0), seconds: String(Math.max(1, seconds)), other: text(other, 0),
    critRate: text(100 * share(({ h }) => Number(h.crit))), times: factor, values, cover: Object.fromEntries(Object.entries(cover).map(([k, v]) => [k, text(v)])),
    counts: Object.fromEntries(arcana.skills.map(({ key }) => [key, String(count(key))])),
    combos: Object.fromEntries(names.map((k) => { const own = hits.filter(({ h }) => comboName(skillOf(h.key)) === k); return [k, text(share(({ now }) => now.combo ?? 0, own))]; })),
  };
}

/** From here on a difference is more than what is rounded: points of 最大傷害, and of 力量 and the like. */
const UNREAD = 5;
/** How much more 最大傷害 the panel of the code has than the gear and the known buffs, 0 when that is little or cannot be told. */
function unreadOf(gear, table, dolls) {
  // A buff that raises 力量 and the like raises the attack with it, by how much nobody can tell here.
  if (['str', 'int', 'dex', 'will', 'luck'].some((stat) => Math.abs(table.unclassified?.[stat] ?? 0) >= UNREAD)) return 0;
  const buffs = withoutBuffs(gear, table, dolls);
  const gap = buffs ? buffs.gaps?.attackMax : table.unclassified?.attackMax;
  return gap >= UNREAD ? gap : 0;
}

/** null for an arcana it cannot do. Else { arcana: of SIMULATED, missing, stats, outfit, card, strikes, unread: of unreadOf(), log, typed }; stats null when `missing` makes it impossible. dolls: what those that are out give, null when that was not read. */
export function damageModel(gear, data, { table, circles, ui, dolls = {} }) {
  const arcana = SIMULATED[gear.profile?.multiClass?.currentClassId];
  if (!arcana) return null;
  const { weaponSet, ranks, manual } = ui;
  const own = codeCard(gear);
  const given = ui.damage ?? START_DAMAGE;
  const input = { ...given, card: given.card ?? own?.card ?? NO_CARD };
  const log = input.manual ? null : ui.damageLog;
  const rates = rateRows(gear, data, { weaponSet, ranks, manual, circles, totals: table.totals });
  const start = log?.hits[0]?.at;
  // The bonus of an artisan may have ended between the code and the log, or the other way round.
  const finalDamage = start ? finalAt(gear, table, weaponSet, new Date(start * 1000).toISOString()) : table.finalDamage;
  const { stats, missing } = arcana.stats(gear, data, { table: { ...table, finalDamage }, rates, weaponSet, ranks });
  if (!stats) return { arcana, stats, missing, input };
  const card = arcana.puppets ? cardOf(input) : [];
  const sums = sumsOf(card, own);
  const unread = dolls ? unreadOf(gear, table, dolls) : 0;
  const outfit = wearsSunMoon(gear, data, weaponSet);
  const strikes = strikesOf(gear, data);
  // The panel of the code has what was on when it was made, like a song, which the totals leave out.
  const attack = ['attackMin', 'attackMax'].map((key, i) => stats.owner[i] + (table.unclassified?.[key] ?? 0));
  const context = { gear, data, arcana, stats, attack, card, sums, outfit, strikes, worn: new Set((gear.conditions ?? []).map((c) => c?.id)), circles: Object.fromEntries(rates.filter((r) => r.circle && r.circleField).map((r) => [r.key, r.circle])) };
  if (log) return { arcana, stats, missing, input, card, outfit, strikes, unread, log: fromLog(log, input, context) };
  const filled = filledIn(input, context);
  return { arcana, stats, missing, input: filled, card, outfit, strikes, unread, back: Boolean(ui.damageLog), typed: fromTyped(filled, context) };
}
