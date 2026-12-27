// What a thing is worth for the songs and the healing: one the gear has, one the player could have, or a bit more of a stat. Each number is worked out anew with the formulas of the page and the one
// without the addition is taken off, so caps and rounding are right. The gear is that of the overview and stays the same whatever is added.
import { tryPart } from './candidates.js';
import { detailsOf } from './limit-details.js';
import { BUFF_KIND, LIMIT_KINDS, RELIC_KIND, SONG_GEARS, fixedRows, joinLimits, mostOf, placeOf } from './limits.js';
import { DOLLS } from './dolls.js';
import { bestOf, buffList, setKind } from './song-buffs.js';
import { oghamFactor } from './rates.js';
import { SILK_WINGS, SONG_SKILLS } from './songs.js';
import { titleRows } from './title-limits.js';
import { weaponChoice } from './weapon-limits.js';

export { mostOf };

/** part: of party.js; step: of the arrows, most: the largest amount that counts. Those with a stat go into the totals, the others are `trial` of partOf(). reforge, rune: codes of what else gives the same, to tell what a level of them is worth; same: what in the game it is the same as. */
export const GAINS = [
  { id: 'healing', part: 'debuff', label: '治癒效果', unit: '%', step: 1, most: 1000 },
  { id: 'heal', part: 'debuff', label: '治癒生命值回復', unit: '', step: 1, most: 1000, reforge: 'SkillVar1:30006', rune: 'SkillVar3:30006' },
  { id: 'party', part: 'debuff', label: '組隊治癒生命值回復', unit: '', step: 1, most: 1000, reforge: 'SkillVar1:30008', rune: 'SkillVar9:30008' },
  { id: 'magic', part: 'debuff', label: '魔法攻擊力', unit: '', step: 100, most: 10000, stat: 'magicAttack' },
  { id: 'int', part: 'debuff', label: '智力', unit: '', step: 100, most: 10000, stat: 'int' },
  { id: 'music', part: 'music', label: '音樂技能效果', unit: '%', step: 1, most: 1000 },
  { id: 'play', part: 'music', label: '演奏效果', unit: '%', step: 1, most: 1000 },
  { id: 'instrument', part: 'music', label: '戰場、活潑板攻擊加成', unit: '%', step: 0.1, most: 1000, same: '同樂器特殊改造、樂器品質、遺物「禮物」、布里萊赫的硬幣（支援）' },
];
/** What is in the inputs, as text: { [id]: text }. */
export const START_GAINS = Object.fromEntries(GAINS.map((g) => [g.id, '0']));

/** The number typed for one of GAINS, or null when it does not count. */
export function amountOf(id, text) {
  const value = String(text ?? '').trim() === '' ? NaN : Number(text);
  return value > 0 && value <= GAINS.find((g) => g.id === id).most ? value : null;
}

/** Whether the text is a plain 0: nothing is added, and nothing is wrong with it. */
export const isZero = (text) => String(text ?? '').trim() !== '' && Number(text) === 0;

/** The text of an amount one step further (by 1) or back (-1); the same text at an end. */
export function stepAmount(id, text, by) {
  const { most, step: size } = GAINS.find((g) => g.id === id);
  const now = isZero(text) ? 0 : amountOf(id, text);
  if (now === null) return String(size);
  const next = Math.round((by > 0 ? Math.floor(now / size + 1e-9) + 1 : Math.ceil(now / size - 1e-9) - 1) * size * 1e4) / 1e4;
  return String(Math.max(0, Math.min(next, most)));
}

/** The `compared` of a part before and after the changes, without what has no value. */
const comparedOf = (before, after) => before.map((g, i) => ({ ...g, rows: g.rows.map(({ value, ...r }, n) => ({ ...r, now: value, after: after[i].rows[n].value, noteAfter: after[i].rows[n].note })).filter((r) => r.now !== null || r.after !== null) })).filter((g) => g.rows.length);

const less = (a, b) => (a === null || b === null ? null : Math.round((a - b) * 1e6) / 1e6);
/** What the gear has of a stat, by the columns that have it: [{ name, value }], with only one, without a name, when it is the same for all. */
function hasOf(columns, id) {
  const all = [...new Map(columns.filter((c) => Number.isFinite(c.has?.[id])).map((c) => [c.name, { name: c.name, value: c.has[id] }])).values()];
  return all.length && all.every((h) => h.value === all[0].value) ? [{ name: null, value: all[0].value }] : all;
}
/** The steps of a reforge: { first: what the first level of a line gives, perLevel }, or null without the tables. */
function stepsOf(code, data) {
  const row = data.step(code);
  const [first, perLevel] = [row?.initial_value, row?.value_per_level].map((v) => v * (row?.standard ?? 1));
  return Number.isFinite(first) && Number.isFinite(perLevel) ? { first, perLevel } : null;
}
/** What a level of a rune gives, or null without the tables. */
function runeStep(code, data) {
  const row = Object.values(data.oghamAbility).find((a) => a.ability_code === code && a.level > 0);
  return row ? (row.value * oghamFactor(row)) / row.level : null;
}
const numbers = (part) => part.plain.map((p) => p.value);

/** The least of 治癒效果, in tenths of a %, that raises a number by one once it is rounded up: { key, name, stat, add: null when the most is not enough, from, to }. */
function stepOf(place, now, { key, name, stat }, valuesWith) {
  const from = Math.ceil(now);
  const enough = (tenths) => Math.ceil(valuesWith(tenths)[place]) > from;
  let [low, high] = [0, GAINS[0].most * 10];
  if (!enough(high)) return { key, name, stat, add: null, from, to: from + 1 };
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (enough(middle)) high = middle; else low = middle;
  }
  return { key, name, stat, add: high / 10, from, to: Math.ceil(valuesWith(high)[place]) };
}

/** What is tried in the card: on: pulse, ego, ids of GAINS and those of limits.js that are changed; picks: which step a row of limits.js in `on` is taken to, { [id]: place }, the most when there is none; the others are where the gear is. */
export const START_TRIAL = { on: [], picks: {} };
const partOfId = (id) => (/^((battle|vivace|march)~)?(top:)?(music|play|instrument|song|time)(:|$)/.test(id) ? 'music' : 'debuff');
const TOP = 'top:';
/** What the gear has that a row of limits.js is about, when that is not the id of the row: the erg is two things, and a thing can be in several rows. */
const SOURCES = { 'top:erg': ['healing:聚能', 'amount:erg'], 'top:title:first': ['healing:稱號'], 'top:song:title:first': ['music:稱號'], ...Object.fromEntries(['ordinary', 'special', 'pet'].map((kind) => [`top:music:農場:${kind}`, ['music:農場物品']])) };
const sourcesOf = (top) => SOURCES[top] ?? (top.startsWith('top:song:set:') ? ['music:套裝'] : [top.slice(TOP.length)]);
/** limits and what of owned (of fixedRows()) is in none of them, nor in covers. */
const withFixed = (limits, owned, covers) => { const told = new Set([...covers, ...limits.flatMap((r) => sourcesOf(r.id))]); return [...limits, ...fixedRows(owned.filter((o) => !told.has(o.id)))]; };

/** The rows with where the gears have it from: details: [{ name: the songs of a gear, '' when all are the same, lines: [[where, how much]] }]. */
const withDetails = (limits, part, bases, options) => {
  const found = bases.map(({ candidate, name = '', play }) => { const all = detailsOf(part, candidate, options); return { name, all: { ...all, 'play:reforge': all[`play:reforge:${play === '優秀' ? 5 : 6}`] } }; });
  return limits.map((r) => {
    if (r.details) return { ...r, details: [{ name: '', lines: r.details }] };
    const own = found.map(({ name, all }) => ({ name, lines: (all[r.id.slice(TOP.length)] ?? all[sourcesOf(r.id)[0]] ?? []).map(([where, much]) => [where, much ?? r.from]) }));
    const same = own.every((o) => JSON.stringify(o.lines) === JSON.stringify(own[0].lines));
    return { ...r, details: (same ? [{ name: '', lines: own[0].lines }] : own).filter((o) => o.lines.length) };
  });
};

/** What is tried on the weapon itself is of that weapon only: with another one it is not there, and it is back when the weapon is. A reforge goes along. */
const ofWeapon = (limits, key) => (key ? limits.map((r) => (r.kind === '武器' && !r.choice && !r.id.endsWith(':reforge') ? { ...r, id: `${r.id}@${key}` } : r)) : limits);
/** All rows of limits.js for the gears with the weapon that is picked. joined: joinLimits() of them; bases: as for withDetails(), with that weapon on. */
const rowsOf = (part, weapons, joined, owned, bases, options, songs) => ofWeapon(withDetails(withFixed([...titleRows(part, bases[0].candidate.gear, options.data, options.arcana, songs), ...weapons.rows,
  ...joined.filter((r) => !weapons.covers.includes(r.id.slice(TOP.length)))], owned, weapons.covers), part, bases, { ...options, data: { ...options.data, names: { ...options.data.names, ...weapons.names } } }), weapons.key);

const put = (trial, id, there) => ({ ...trial, on: there ? [...trial.on.filter((x) => x !== id), id] : trial.on.filter((x) => x !== id) });
/** The trial after a box of the card was ticked or not. */
export function tryOut(trial, id, checked) {
  const { [id]: _, ...picks } = trial.picks; // ticked, it is the most
  return put({ ...trial, picks }, id, checked);
}
/** The trial with a row of limits.js one step further (by 1) or back (-1), which ticks it unless it is where the gear is; row: as gainsOf() gives it. The same trial at an end. */
export function stepBy(trial, row, by) {
  const next = Math.max(0, Math.min(row.steps.length - 1, row.place + by));
  return next === row.place ? trial : pickStep(trial, row, next);
}
/** The trial with a row of limits.js on the step at a place, unticked when that is where the gear is. */
export function pickStep(trial, { id, at }, place) {
  const moved = tryOut(trial, id, place !== at);
  return place === at ? moved : { ...moved, picks: { ...moved.picks, [id]: place } };
}
/** What is on for a while: no change of the gear, but all numbers are then those with it, the ones of the gear as it is too. */
export const SCENES = ['pulse', 'ego'];
/** The trial without what was changed in one part. */
export function undoTrial(trial, part) {
  const rest = (list) => list.filter((id) => SCENES.includes(id) || partOfId(id) !== part);
  return { on: rest(trial.on), picks: Object.fromEntries(Object.entries(trial.picks).filter(([id]) => partOfId(id) !== part)) };
}

/** The trial with only what is in one part. */
const ofPart = (trial, part) => { const { on, ...rest } = undoTrial(trial, part === 'music' ? 'debuff' : 'music'); return { ...rest, on: on.filter((id) => partOfId(id) === part) }; };

/**
 * A table: valuesOf(state) are its numbers with { buffs, on, picks }, buffs being ids of song-buffs.js, and each row tells what its thing is worth beside all else that is ticked: the
 * numbers with it without those without it. scenes: ids of SCENES that are on, also in `now`.
 */
function tableOf({ now, state, valuesOf, buffs, scenes = [], tops = [], amounts }) {
  const after = valuesOf(state);
  const worth = (more, less_) => { const [a, b] = [more, less_].map((s) => (s === state ? after : valuesOf(s))); return a.map((v, i) => less(v, b[i])); };
  const row = (r, own, on, more, less_) => ({ ...r, own, on, changed: on !== own, values: worth(on ? state : more, on ? less_ : state) });
  const either = (r, own, on) => row(r, own, on, put(state, r.id, true), put(state, r.id, false));
  const markOf = (id) => id.slice(0, id.indexOf('~') + 1);
  const without = (drop) => ({ ...state, on: state.on.filter((id) => !drop(id)) });
  const apart = (a, b) => a.map((v, i) => less(v, b[i]));
  /** What one more click of the arrow gives, exactly as it will: on to the next step, or at the last one back (less than 0). */
  const clickOf = (t, place) => {
    if (t.choice) return now.map(() => null); // a title is no more or less of one thing
    const next = place < t.steps.length - 1 ? place + 1 : place - 1;
    return apart(valuesOf(put({ ...state, picks: { ...state.picks, [t.id]: next } }, t.id, true)), after);
  };
  /** With nothing else tried but another weapon, which the other rows are of. */
  const orderOf = ({ id }) => {
    const weapon = tops.find((t) => t.weapon && ['', markOf(id)].includes(markOf(t.id)));
    const other = weapon && id !== weapon.id && state.on.includes(weapon.id);
    const alone = { ...state, on: [...scenes, ...(other ? [weapon.id] : [])], picks: weapon && weapon.id in state.picks ? { [weapon.id]: state.picks[weapon.id] } : {} };
    const { [id]: _, ...picks } = alone.picks;
    return apart(valuesOf({ ...alone, on: [...alone.on, id], picks }), other ? valuesOf(alone) : now);
  };
  /** Another weapon with its upgrades beside the one of the gear, both without what is tried on them further. */
  const worthOfWeapon = ({ id }) => {
    const further = (x) => x.includes('@') && !x.startsWith(`${id}:upgrade@`);
    return apart(valuesOf(without(further)), valuesOf(without((x) => x === id || x.includes('@'))));
  };
  const sources = [
    // A row for each kind. They are what the player has, so no change; with none ticked a row tells what the best would give.
    ...[...new Set(buffs.map((b) => b.kind))].map((kind) => {
      const options = buffs.filter((b) => b.kind === kind);
      const on = options.some((b) => b.on);
      const other = valuesOf({ ...state, buffs: setKind(state.buffs, kind, on ? [] : options[0].best ? [options[0].best] : bestOf(kind)) });
      return { id: options.length > 1 || kind === DOLLS ? `buffs:${kind}` : `buff:${options[0].id}`, name: kind, group: 'buffs', kind: BUFF_KIND, options, on, changed: false, values: on ? apart(after, other) : apart(other, after) };
    }),
    // orderOf: only one way to list them asks for it. What its most is worth with nothing else tried, so a row stays where it is while others are ticked.
    ...tops.map((t) => {
      const place = placeOf(t, state);
      const { goal } = t.steps[place];
      const { atMost } = t;
      const r = { ...t, text: t.choice ? (place === t.at || t.swapped ? '' : `原本 ${t.from}`) : place !== t.at ? `${t.from} → ${goal}` : atMost ? t.from : `${t.from}，最高 ${t.steps[mostOf(t)].goal}`, place, group: 'top' };
      const on = state.on.includes(t.id);
      const here = put({ ...state, picks: { ...state.picks, [t.id]: t.at } }, t.id, true); // where the gear is, with all else that is ticked
      const base = on ? valuesOf(here) : after;
      const values = on && t.weapon ? worthOfWeapon(t) : on ? apart(after, base) : now.map((v) => (v === null ? null : 0));
      return { ...r, on, changed: on, values, click: clickOf(t, place), orderOf: () => (atMost ? null : orderOf(t)) };
    }),
  ];
  const added = amounts.map((a) => {
    const click = a.next === null ? now.map(() => null) : apart(valuesOf({ ...put(state, a.id, true), typed: { [a.id]: a.next } }), after);
    if (a.ready) return { ...either(a, false, state.on.includes(a.id)), click };
    const on = !a.zero && state.on.includes(a.id);
    return { ...a, own: false, on, changed: on, values: a.zero ? now.map((v) => (v === null ? null : 0)) : null, click };
  });
  return { now, after, gained: after.map((v, i) => less(v, now[i])), sources, rows: added, changes: [...sources, ...added].filter((r) => r.changed).length };
}

/** What the ticked rows of limits.js take off, and what they add on one of the gears. */
const offOf = (limits, { on, picks }) => new Set(limits.filter((r) => on.includes(r.id)).map((r) => r.steps[placeOf(r, { on, picks })].off).filter(Boolean));
const raiseOf = (limits, { on, picks }, gear) => Object.assign({}, ...limits.filter((r) => on.includes(r.id)).map((r) => r.steps[placeOf(r, { on, picks })].raises[gear]));

/** The titles that are picked, by their fields. */
const titlesOf = (limits, { on, picks }) => Object.assign({}, ...limits.filter((r) => on.includes(r.id)).map((r) => r.steps[placeOf(r, { on, picks })].title));

/** (tried, gear) → the candidate with the weapon and the titles that are picked: the same one when there are none, or one for each choice of them. */
function withTitles(wear, limits) {
  const made = new Map();
  return ({ on, picks }, i) => {
    const titles = titlesOf(limits, { on, picks });
    const candidate = wear({ on, picks }, i);
    if (!Object.keys(titles).length) return candidate;
    const { gear } = candidate;
    if (!made.has(candidate)) made.set(candidate, new Map());
    const known = made.get(candidate);
    const key = JSON.stringify(titles);
    if (!known.has(key)) known.set(key, { ...candidate, numbers: undefined, gear: { ...gear, profile: { ...gear.profile, titles: { titleId: 0, optionTitleId: 0, ...gear.profile?.titles, ...titles } } } });
    return known.get(key);
  };
}

/** next: the amount after one more click of the arrow, null at the most. */
const amountRows = (part, typed) => GAINS.filter((g) => g.part === part).map((g) => {
  const amount = amountOf(g.id, typed[g.id]);
  const next = Number(stepAmount(g.id, typed[g.id], 1));
  return { ...g, text: typed[g.id], amount, ready: amount !== null, zero: isZero(typed[g.id]), next: next === amount ? null : next };
});
/** What counts of them in a state of tableOf(), whose `typed` goes before the amounts of the rows: [[row, amount]]. */
const amountsIn = (amounts, { on, typed = {} }) => amounts.map((g) => [g, typed[g.id] ?? g.amount]).filter(([g, amount]) => amount !== null && on.includes(g.id));

function healingGains(candidate, options, typed, trial) {
  const base = tryPart(candidate, options, 'debuff');
  const columns = base.part.plain;
  const missing = new Set(base.part.missing);
  const amounts = amountRows('debuff', typed).map((g) => {
    const levels = g.reforge ? stepsOf(g.reforge, options.data) : null;
    const total = g.stat && base.totals[g.stat].value;
    return { ...g, levels, runeStep: g.rune ? runeStep(g.rune, options.data) : null, reforged: g.reforge ? base.part.reforged[g.id] : null, has: g.stat ? (Number.isFinite(total) ? [{ name: null, value: total }] : []) : hasOf(base.part.rates, g.id) };
  });
  const tries = ofPart(trial, 'debuff');
  const weapons = weaponChoice('debuff', [candidate], options.data, tries);
  const worn = weapons.wear(tries, 0);
  const has = worn === candidate ? base : tryPart(worn, options, 'debuff');
  const limits = rowsOf('debuff', weapons, joinLimits([has.part.limits]), has.part.owned.map((o) => ({ ...o, values: [o.value] })), [{ candidate: worn }], options);
  const wearing = withTitles(weapons.wear, limits);
  const run = (tried, extra = 0) => {
    const [off, on] = [offOf(limits, tried), new Set(tried.on)];
    const [stats, more] = [{}, { off, pulse: on.has('pulse'), ego: on.has('ego'), healing: extra, raise: raiseOf(limits, tried, 0) }];
    for (const [g, amount] of amountsIn(amounts, tried)) {
      if (g.stat) stats[g.stat] = amount;
      else more[g.id] = amount + (g.id === 'healing' ? extra : 0);
    }
    const made = tryPart(wearing(tried, 0), options, 'debuff', { ...(Object.keys(stats).length && { stats }), more });
    for (const m of made.part.missing) missing.add(m);
    return made;
  };
  const state = { ...tries, buffs: [] };
  const scenes = base.part.boosts.map((b) => ({ ...b, on: state.on.includes(b.id) }));
  const live = scenes.filter((b) => b.on).map((b) => b.id);
  const before = live.length ? run({ on: live, picks: {} }) : base;
  const now = numbers(before.part);
  /** With a scene on, what is told as the usual case is the one with it. */
  const usual = live.length ? scenes.filter((b) => b.on).map((b) => b.name).join('與') : '平常';
  const comparedIn = ({ part, totals }) => part.compared.map((g, i) => ({ ...g, rows: [...g.rows.map((r) => ({ ...r, note: r.note?.replace('平常', usual) })),
    ...(i ? [] : [['magicAttack', '魔法攻擊力'], ['int', '智力']].map(([key, name]) => ({ name, value: totals[key].value ?? null, unit: '' })))] }));
  const table = tableOf({ now, state, valuesOf: (s) => numbers(run(s).part), buffs: [], scenes: live, tops: limits, amounts });
  const int = table.rows.find((r) => r.id === 'int');
  if (int.values) {
    const [more, none] = [true, false].map((there) => run(put(state, 'int', there)).totals);
    int.int = less(more.int.value, none.int.value);
    int.magic = less(more.magicAttack.value, none.magicAttack.value);
    int.capped = int.int !== null && int.int < int.amount;
  }
  const tried = new Map();
  const valuesWith = (tenths) => { if (!tried.has(tenths)) tried.set(tenths, numbers(run(state, tenths / 10).part)); return tried.get(tenths); };
  const steps = columns.flatMap((c, i) => (['protection', 'protectionAll'].includes(c.key) && table.after[i] !== null ? [stepOf(i, table.after[i], c, valuesWith)] : []));
  return { key: 'debuff', title: '治癒與破防', columns, ...table, compared: comparedOf(...[before, run(state)].map(comparedIn)), scenes, steps, missing: [...missing] };
}

const SONG_KEYS = Object.keys(SONG_GEARS);
/** Rows about what stays when an extra equipment set is put on, so they are of all songs. The items and the echo stones change. */
const stays = (r) => [BUFF_KIND, '秘法與歐甘', RELIC_KIND, '圖騰與護身符', '農場'].includes(r.kind) || r.id === 'top:music:一代宗師';
/** Rows about the instrument alone. The reforge of the performance is on the accessories too, which are of the gear. */
const ofInstrument = (r) => r.kind === '武器' && r.id !== 'top:play:reforge';
/** Rows that a set can change but that nearly nobody has different ones of; each is of all songs while it is the same for them. */
const SAME = ['top:song:title:first', 'top:song:title:second', 'top:music:翅膀賦予', `top:music:${SILK_WINGS.label}`];
/** What counts of the instrument of a gear as it is, to tell whether two are the same. */
const instrumentOf = ({ candidate, group }, data) => JSON.stringify([weaponChoice('music', [candidate], data, START_TRIAL).rows, group.limits.filter(ofInstrument)].map((rows) => rows.map((r) => [r.id, r.from, r.now, r.at])));
/** The trial as one song has it: what is of all of them and, with the ids as they are without it, what has the mark of the song. */
function ofGear({ on, picks }, mark) {
  const own = (id) => (id.startsWith(mark) ? id.slice(mark.length) : id.includes('~') ? null : id);
  return { on: on.map(own).filter(Boolean), picks: Object.fromEntries(Object.entries(picks).flatMap(([id, place]) => (own(id) ? [[own(id), place]] : []))) };
}

/** What a song has beside its effects, after the numbers of the columns in what the trials give. */
const PERFORM = [['天籟比例', 'wonder'], ['優秀比例', 'excellent'], ['普通比例', 'normal'], ['持續時間', 'seconds']];
const performOf = ({ chances, durations }, song) => [...(chances ?? [null, null, null]), durations.find((d) => d.skill === SONG_SKILLS[song])?.seconds ?? null];

/** Each song has a gear of its own to try things on, also when the player has the same one for them. The ids of its rows have its mark in front; what stays the same in all gears is without, and so are the instrument, the titles and the wings when they are the same, as they nearly always are. */
function musicGains(taken, options, typed, trial) {
  const tries = ofPart(trial, 'music');
  const oneInstrument = new Set(taken.map((t) => instrumentOf(t, options.data))).size === 1;
  const known = new Map(); // of all songs: with the same gear and the same tried on it they have the same numbers to take theirs from
  const gears = SONG_KEYS.flatMap((song, i) => taken.map(({ candidate, group }) => ({ song, i, candidate, group, columns: group.plain.filter((p) => p.key.startsWith(song)).map((p) => ({ ...p, song })) })))
    .filter((g) => g.columns.length).map(({ song, i, candidate, group, columns }) => {
      const mark = `${song}~`;
      const keys = columns.map((p) => p.key);
      const own = ofGear(tries, mark);
      const weapons = weaponChoice('music', [candidate], options.data, own);
      const worn = weapons.wear(own, 0);
      const made = worn === candidate ? group : tryPart(worn, options, 'music').part;
      const plain = made.plain.filter((p) => keys.includes(p.key));
      // How much the gear has of it, as text too.
      const owned = made.owned.map(({ id, layer, name }) => ({ id, name, values: [Math.max(0, ...plain.map((p) => p.has?.[id] ?? 0))],
        text: `${{ music: '', play: '演奏效果 ', instrument: '戰場、活潑板攻擊加成 ' }[layer]}${hasOf(plain, id).map((h) => `${h.name ? `${h.name} ` : ''}+${h.value}%`).join('、')}` })).filter((o) => o.values[0]);
      const mine = made.limits.filter((r) => !/^top:song:(set|reforge):/.test(r.id) || r.id.split(':')[3].startsWith(song));
      const limits = rowsOf('music', weapons, joinLimits([mine]), owned, [{ candidate: worn, play: made.play }], options, [i]);
      return { song, mark, keys, columns, limits, play: made.play, weaponSet: candidate.weaponSet, at: taken.findIndex((t) => t.group === group), perform: performOf(made, song), from: group.from.name, wearing: withTitles(weapons.wear, limits) };
    });
  const columns = gears.flatMap((g) => g.columns);
  const found = (id) => gears.map((g) => g.limits.find((r) => r.id === id));
  const alike = SAME.filter((id) => found(id).every(Boolean) && new Set(found(id).map((r) => JSON.stringify([r.from, r.at, r.steps.map((s) => s.label)]))).size === 1);
  const shared = (r) => stays(r) || (oneInstrument && ofInstrument(r)) || alike.includes(r.id);
  /** One row for all songs, with where each has it from when that is not the same. */
  const forAll = (r) => {
    const told = new Map();
    gears.forEach((g) => { const key = JSON.stringify(g.limits.find((x) => x.id === r.id)?.details ?? []); told.set(key, [...(told.get(key) ?? []), SONG_GEARS[g.song].replace('裝備', '')]); });
    return told.size < 2 ? r : { ...r, details: [...told].flatMap(([key, songs]) => JSON.parse(key).map(({ lines }) => ({ name: songs.join('、'), lines }))) };
  };
  const amounts = amountRows('music', typed).map((g) => ({ ...g, levels: null, reforged: null, has: hasOf(columns, g.id) }));
  const missing = new Set();
  const madeOf = (tried, { mark, limits, at, wearing }) => {
    const { buffs, typed: more_ } = tried;
    const own = { ...ofGear(tried, mark), typed: more_ };
    const more = { off: offOf(limits, own), ...Object.fromEntries(amountsIn(amounts, own).map(([g, amount]) => [g.id, amount])), raise: raiseOf(limits, own, 0) };
    const weapon = [own.on.filter((id) => id.startsWith('top:song:weapon')), Object.entries(own.picks).filter(([id]) => id.startsWith('top:song:weapon'))];
    const key = JSON.stringify([at, buffs, { ...more, off: [...more.off] }, titlesOf(limits, own), weapon]);
    if (!known.has(key)) { const candidate = wearing(own, 0); known.set(key, { candidate, more, part: tryPart(candidate, { ...options, buffs }, 'music', { more }).part }); }
    return known.get(key);
  };
  const triedOf = (tried) => gears.map((g) => {
    const { song, keys } = g;
    const got = madeOf(tried, g).part;
    for (const m of got.missing) missing.add(m);
    return [keys.map((k) => got.plain.find((p) => p.key === k).value), performOf(got, song), got.compared.find((g) => g.skill === SONG_SKILLS[song])];
  });
  const flat = (made) => [0, 1].flatMap((i) => made.flatMap((m) => m[i]));
  const valuesOf = (tried) => flat(triedOf(tried));
  /** Which performance the effects are of, before and after: '天籟', '優秀 → 天籟', or null when it is not the same for all songs. */
  const playOf = (groups) => {
    const all = new Set(groups.map(({ rows: [r] }) => [...new Set([r.note, r.noteAfter])].join(' → ')));
    return all.size === 1 ? [...all][0] : null;
  };
  /** How often each performance comes is told once when the songs have the same, and with each song when not. */
  const compared = () => {
    const [was, is] = [{ ...state, on: [], picks: {} }, state].map(triedOf);
    const ratios = [was, is].map((made) => made.map((m) => m[1].slice(0, 3)));
    const same = ratios.every((of) => new Set(of.map(String)).size === 1);
    const rows = (values, more = '') => ['天籟', '優秀', '普通'].map((name, i) => ({ name: `${name}${more}`, value: values[i], unit: '%' }));
    const groups = comparedOf(...[was, is].map((made, n) => (same ? [...made.map((m) => m[2]), { skill: null, name: '演奏比例', rows: rows(ratios[n][0]) }] : made.map((m, i) => ({ ...m[2], rows: [...m[2].rows, ...rows(ratios[n][i], '比例')] })))));
    const play = playOf(groups.filter((g) => g.skill));
    return { play, compared: play ? groups.map((g) => ({ ...g, rows: g.rows.map(({ note, noteAfter, ...r }) => r) })) : groups };
  };
  // The bags of dolls have a list of their own to choose from; here they are one thing, on or not.
  const buffs = buffList(options.gear, options.buffs).filter((k) => k.kind !== DOLLS).flatMap((k) => k.buffs);
  if (options.dolls) buffs.push({ ...(options.dolls.chosen ?? options.dolls.best), on: Boolean(options.dolls.chosen), best: options.dolls.best });
  const state = { ...tries, buffs: options.buffs };
  const place = (r) => LIMIT_KINDS.indexOf(r.kind);
  // What multiplies only by the instrument does nothing for the march.
  const tops = gears.flatMap(({ song, mark, limits }, i) => [...limits].sort((a, b) => place(a) - place(b)).flatMap((r) => (shared(r) ? (i ? [] : [forAll(r)]) : song === 'march' && r.id.startsWith('top:instrument:') ? [] : [{ ...r, id: `${mark}${r.id}`, kind: SONG_GEARS[song], song }])));
  const table = tableOf({ now: [...columns.map((c) => c.value), ...gears.flatMap((g) => g.perform)], state, valuesOf, buffs, tops, amounts });
  // The other songs are not touched by it, which is not the same as 0.
  const effects = (list) => list && list.slice(0, columns.length);
  /** Of a thing beside the effects the number for each column, from its song. */
  const perform = (list, metric) => columns.map((c) => list[columns.length + gears.findIndex((g) => g.song === c.song) * PERFORM.length + PERFORM.findIndex(([, id]) => id === metric)]);
  const cut = (r) => ({ ...r, ...(r.orderOf && { orderOf: () => effects(r.orderOf()) }), ...Object.fromEntries(['values', 'click'].map((key) => [key, r[key] && (r.metric ? perform(r[key], r.metric) : effects(r[key]))])) });
  const ofSong = (row) => { const r = cut(row); return r.song ? { ...r, ...Object.fromEntries(['values', 'click'].map((key) => [key, r[key].map((v, i) => (columns[i].song === r.song ? v : null))])) } : r; };
  /** For the command of 普洛貓: the gear of each song with the changes on it, like songGears() of view.js. off, raise, more: what no item of that gear has; play: the performance the row of its reforge is about. */
  const tried = () => ({
    songs: Object.fromEntries(gears.map((g) => { const { candidate, more: { off, raise, ...more }, part } = madeOf(state, g); return [g.song, { gear: candidate.gear, weaponSet: g.weaponSet, name: g.from, part, off, raise, more, play: g.play }]; })),
    before: Object.fromEntries(gears.map((g) => [g.song, madeOf({ ...state, on: [], picks: {} }, g).part])),
    changed: table.sources.filter((r) => r.changed).map(({ id, name, song }) => ({ id: id.replace(/^\w+~|@.*$/g, ''), name: song ? `${SONG_GEARS[song]} ${name}` : name, song })),
  });
  return { key: 'music', title: '音樂', tried, columns, ...table, now: effects(table.now), after: effects(table.after), gained: effects(table.gained), sources: table.sources.map(ofSong), rows: table.rows.map(cut),
    perform: PERFORM.map(([name, metric]) => ({ name, metric, after: perform(table.after, metric), gained: perform(table.gained, metric) })), gears: Object.fromEntries(gears.map((g) => [SONG_GEARS[g.song], g.from])), scenes: [], steps: [], plays: [...new Set(taken.map(({ group }) => group.play))], ...compared(), missing: [...missing] };
}

/**
 * party: of partyOf(); typed: like START_GAINS; trial: like START_TRIAL. gears: of the music, { [kind of the rows of a song]: name of the gear it is of }; such a row has `song`, and no numbers for the others. → null when there is nothing to tell, or a table for each part:
 * [{ key, title, columns: [{ key, skill, name, stat, has: what the gear has of the stats that count for it }], scenes: [{ id, name, text, on }] of SCENES, now: the numbers of the overview, with the scenes that are on, after: with
 * the trial, gained: the difference, play: the performance the effects of the songs are of, null when they differ, compared: groups of numbers with a skill or without, [{ skill, name, rows: [{ name, unit, sign, now, after, note, noteAfter }] }], sources: [{ id, name, text, kind: of LIMIT_KINDS, options: for buffs, those of the kind, each with on, group: buffs or top (limits.js, with the place of the step it is on, orderOf() to sort by, details: of withDetails(), and click: what one more click of its arrow gives),
 * tried: only of the music, for the command of 普洛貓, atMost: the gear is at the most of it, or has the buff, on, changed, values: what it is worth }], rows: the same
 * for the amounts [{ …of GAINS, amount, levels: of stepsOf() and runeStep: what a level gives, has: of hasOf(), reforged, click: like that of the sources, values: null for an amount that does not count, and for int: int and
 * magic: what was added, capped }], changes: how many differ from what the player has, steps: of stepOf(), missing }].
 */
export function gainsOf(party, candidates, options, typed = START_GAINS, trial = START_TRIAL) {
  const takenOf = (key) => (party?.find((p) => p.key === key)?.groups ?? []).map((group) => ({ group, candidate: candidates.find((c) => c.index === group.from.index && c.weaponSet === group.from.weaponSet) }));
  const [healing, music] = ['debuff', 'music'].map(takenOf);
  const some = (taken) => taken.some(({ group }) => group.plain.some((p) => p.value !== null));
  const made = [...(some(healing) ? [healingGains(healing[0].candidate, options, typed, trial)] : []), ...(some(music) ? [musicGains(music, options, typed, trial)] : [])];
  return made.length ? made : null;
}
