// What a thing is worth for the songs and the healing: one the gear has, one the player could have, or a bit more of a stat. Each number is worked out anew with the formulas of the page and the one
// without the addition is taken off, so caps and rounding are right. The gear is that of the overview and stays the same whatever is added.
import { tryPart } from './candidates.js';
import { detailsOf } from './limit-details.js';
import { BUFF_KIND, fixedRows, joinLimits, mostOf, placeOf } from './limits.js';
import { buffList, tickBuff, withoutBuff } from './song-buffs.js';
import { titleRows } from './title-limits.js';
import { weaponChoice } from './weapon-limits.js';

export { mostOf };

/** part: of party.js; start: the amount at first, most: the largest one that counts. Those with a stat go into the totals, the others are `trial` of partOf(). reforge: typed in levels, whole ones. */
export const GAINS = [
  { id: 'healing', part: 'debuff', label: '治癒效果', unit: '%', start: 1, most: 1000 },
  { id: 'heal', part: 'debuff', label: '治癒細工', unit: '級', start: 5, most: 100, reforge: 'SkillVar1:30006' },
  { id: 'party', part: 'debuff', label: '組隊治癒細工', unit: '級', start: 5, most: 100, reforge: 'SkillVar1:30008' },
  { id: 'magic', part: 'debuff', label: '魔法攻擊力', unit: '', start: 100, most: 10000, stat: 'magicAttack' },
  { id: 'int', part: 'debuff', label: '智力', unit: '', start: 100, most: 10000, stat: 'int' },
  { id: 'music', part: 'music', label: '音樂技能效果', unit: '%', start: 1, most: 1000 },
  { id: 'play', part: 'music', label: '演奏效果', unit: '%', start: 1, most: 1000 },
  { id: 'instrument', part: 'music', label: '樂器與遺物', unit: '%', start: 1, most: 1000 },
];
/** What is in the inputs, as text: { [id]: text }. */
export const START_GAINS = Object.fromEntries(GAINS.map((g) => [g.id, String(g.start)]));

/** The number typed for one of GAINS, or null when it does not count. */
export function amountOf(id, text) {
  const value = String(text ?? '').trim() === '' ? NaN : Number(text);
  const { most, reforge } = GAINS.find((g) => g.id === id);
  return value > 0 && value <= most && (!reforge || Number.isInteger(value)) ? value : null;
}

/** The text of an amount one step further (by 1) or back (-1): a level, or as much as it starts with; the same text at an end. */
export function stepAmount(id, text, by) {
  const { start, most, reforge } = GAINS.find((g) => g.id === id);
  const size = reforge ? 1 : start;
  const now = amountOf(id, text);
  if (now === null) return String(start);
  const next = Math.round((by > 0 ? Math.floor(now / size + 1e-9) + 1 : Math.ceil(now / size - 1e-9) - 1) * size * 1e4) / 1e4;
  return next <= 0 ? text : String(Math.min(next, most));
}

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
/** What so many levels more give: on a line the gear has, or on a new one when it has none. */
const levelsWorth = (levels, { first, perLevel }, has) => (has ? levels * perLevel : first + (levels - 1) * perLevel);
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

/** What is tried in the card: buffs: ids of song-buffs.js, null for those of the player; on: pulse, ego, ids of GAINS and those of limits.js that are changed; picks: which step a row of limits.js in `on` is taken to, { [id]: place }, the most when there is none; the others are where the gear is. */
export const START_TRIAL = { buffs: null, on: [], picks: {} };
const BUFF = 'buff:';
const partOfId = (id) => (id.startsWith(BUFF) || /^(top:)?(music|play|instrument|song)(:|$)/.test(id) ? 'music' : 'debuff');
const TOP = 'top:';
/** What the gear has that a row of limits.js is about, when that is not the id of the row: the erg is two things, and a thing can be in several rows. */
const SOURCES = { 'top:erg': ['healing:聚能', 'amount:erg'], 'top:title:first': ['healing:稱號'], 'top:song:title:first': ['music:稱號'] };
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
const rowsOf = (part, weapons, joined, owned, bases, options) => ofWeapon(withDetails(withFixed([...titleRows(part, bases.map(({ candidate }) => candidate.gear), options.data, options.arcana), ...weapons.rows,
  ...joined.filter((r) => !weapons.covers.includes(r.id.slice(TOP.length)))], owned, weapons.covers), part, bases, { ...options, data: { ...options.data, names: { ...options.data.names, ...weapons.names } } }), weapons.key);

const put = (trial, id, there) => ({ ...trial, on: there ? [...trial.on.filter((x) => x !== id), id] : trial.on.filter((x) => x !== id) });
/** The trial after a box of the card was ticked or not. mine: the ticked buffs of the player. */
export function tryOut(trial, id, checked, mine) {
  if (id.startsWith(BUFF)) return { ...trial, buffs: tickBuff(trial.buffs ?? mine, id.slice(BUFF.length), checked) };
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
  const moved = tryOut(trial, id, place !== at, []);
  return place === at ? moved : { ...moved, picks: { ...moved.picks, [id]: place } };
}
/** The trial without what was changed in one part. */
export function undoTrial(trial, part) {
  const rest = (list) => list.filter((id) => partOfId(id) !== part);
  return { buffs: part === 'music' ? null : trial.buffs, on: rest(trial.on), picks: Object.fromEntries(Object.entries(trial.picks).filter(([id]) => partOfId(id) !== part)) };
}

/** The trial with only what is in one part. */
const ofPart = (trial, part) => undoTrial(trial, part === 'music' ? 'debuff' : 'music');

/**
 * A table: valuesOf(state) are its numbers with { buffs, on, picks }, and each row tells what its thing is worth beside all else that is ticked: the
 * numbers with it without those without it.
 */
function tableOf({ now, state, valuesOf, buffs, boosts, tops = [], amounts, gearOf = () => 0 }) {
  const after = valuesOf(state);
  const worth = (more, less_) => { const [a, b] = [more, less_].map((s) => (s === state ? after : valuesOf(s))); return a.map((v, i) => less(v, b[i])); };
  const mine = buffs.filter((b) => b.mine).map((b) => b.id);
  const row = (r, own, on, more, less_) => ({ ...r, own, on, changed: on !== own, values: worth(on ? state : more, on || r.group === 'buffs' ? less_ : state) }); // a buff can take the place of another
  const either = (r, own, on) => row(r, own, on, put(state, r.id, true), put(state, r.id, false));
  const untouched = !state.on.length;
  const weapon = tops.find((t) => t.weapon);
  const without = (drop) => ({ ...state, on: state.on.filter((id) => !drop(id)) });
  const apart = (a, b) => a.map((v, i) => less(v, b[i]));
  /** What one % or level is worth: on the way to the step the row is on; where the gear is, on the way to the most, or down from the most (less than 0). null when it cannot be told. */
  const eachOf = (t, place, base) => {
    const to = (x) => valuesOf(put({ ...state, picks: { ...state.picks, [t.id]: x } }, t.id, true));
    const cells = now.map(() => null);
    if (t.choice) return { each: cells, up: null }; // a title is no more or less of one thing
    const todo = () => cells.some((v) => v === null);
    const fill = (at, values) => apart(values, base).forEach((v, i) => {
      const count = t.steps[at].counts[gearOf(i)];
      if (cells[i] === null && v !== null && count) cells[i] = v / Math.abs(count);
    });
    if (place !== t.at) fill(place, after);
    let up = null;
    const last = mostOf(t);
    if (last !== t.at && todo()) fill(last, up = to(last));
    // The first step down that takes something from every gear.
    if (todo()) {
      let down = t.at - 1;
      while (down > 0 && !t.steps[down].raises.every((r) => Object.keys(r).length)) down--;
      if (down >= 0) fill(down, to(down));
    }
    // Of a gear the row has nothing to do with, such as the set of another song.
    cells.forEach((v, i) => { if (v === null && now[i] !== null && t.steps.every((s) => s.counts[gearOf(i)] === 0)) cells[i] = 0; });
    return { each: cells, up: up && apart(up, base) };
  };
  /** With nothing else tried but another weapon, which the other rows are of. */
  const orderOf = ({ id }) => {
    const alone = { ...state, on: weapon && id !== weapon.id && state.on.includes(weapon.id) ? [weapon.id] : [], picks: weapon && weapon.id in state.picks ? { [weapon.id]: state.picks[weapon.id] } : {} };
    const { [id]: _, ...picks } = alone.picks;
    return apart(valuesOf({ ...alone, on: [...alone.on, id], picks }), alone.on.length ? valuesOf(alone) : now);
  };
  /** Another weapon with its upgrades beside the one of the gear, both without what is tried on them further. */
  const worthOfWeapon = ({ id }) => {
    const further = (x) => x.includes('@') && !x.startsWith(`${id}:upgrade@`);
    return apart(valuesOf(without(further)), valuesOf(without((x) => x === id || x.includes('@'))));
  };
  const sources = [
    ...buffs.map((b) => {
      const on = state.buffs.includes(b.id);
      const none = withoutBuff(state.buffs, b.id);
      const r = { id: `${BUFF}${b.id}`, name: b.name, text: `${b.text}${b.inCode ? '・代碼已有' : ''}`, full: b.full, group: 'buffs', kind: BUFF_KIND, atMost: b.mine };
      return { ...row(r, b.mine, on, { ...state, buffs: tickBuff(state.buffs, b.id, true) }, { ...state, buffs: none }), order: b.mine ? null : apart(valuesOf({ on: [], picks: {}, buffs: tickBuff(mine, b.id, true) }), now) };
    }),
    ...boosts.map((b) => ({ ...either({ ...b, group: 'boost', kind: BUFF_KIND, atMost: false }, false, state.on.includes(b.id)), order: orderOf(b) })),
    // order: what its most is worth with nothing else tried, so a row stays where it is while others are ticked.
    ...tops.map((t) => {
      const place = placeOf(t, state);
      const { goal } = t.steps[place];
      const { atMost } = t;
      const r = { ...t, text: t.choice ? (place === t.at || t.swapped ? '' : `原本 ${t.from}`) : place !== t.at ? `${t.from} → ${goal}` : atMost ? t.from : `${t.from}，最高 ${t.steps[mostOf(t)].goal}`, place, group: 'top' };
      const on = state.on.includes(t.id);
      const here = put({ ...state, picks: { ...state.picks, [t.id]: t.at } }, t.id, true); // where the gear is, with all else that is ticked
      const base = on ? valuesOf(here) : after;
      const { each, up } = eachOf(t, place, base);
      const values = on && t.weapon ? worthOfWeapon(t) : on ? apart(after, base) : now.map((v) => (v === null ? null : 0));
      return { ...r, on, changed: on, values, each, order: atMost ? null : untouched && up ? up : orderOf(t) };
    }),
  ];
  const added = amounts.map((a) => (a.ready ? either(a, false, state.on.includes(a.id))
    : { ...a, own: false, on: state.on.includes(a.id), changed: state.on.includes(a.id), values: null }));
  return { now, after, gained: after.map((v, i) => less(v, now[i])), sources, rows: added, changes: [...sources, ...added].filter((r) => r.changed).length };
}

/** What the ticked rows of limits.js take off, and what they add on one of the gears. */
const offOf = (limits, { on, picks }) => new Set(limits.filter((r) => on.includes(r.id)).map((r) => r.steps[placeOf(r, { on, picks })].off).filter(Boolean));
const raiseOf = (limits, { on, picks }, gear) => Object.assign({}, ...limits.filter((r) => on.includes(r.id)).map((r) => r.steps[placeOf(r, { on, picks })].raises[gear]));

/** (tried, gear) → the candidate with the weapon and the titles that are picked: the same one when there are none, or one for each choice of them. */
function withTitles(wear, limits) {
  const made = new Map();
  return ({ on, picks }, i) => {
    const titles = Object.assign({}, ...limits.filter((r) => r.choice && on.includes(r.id)).map((r) => r.steps[placeOf(r, { on, picks })].title));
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

const amountRows = (part, typed) => GAINS.filter((g) => g.part === part).map((g) => ({ ...g, text: typed[g.id], amount: amountOf(g.id, typed[g.id]) }));

function healingGains(candidate, options, typed, trial) {
  const base = tryPart(candidate, options, 'debuff');
  const columns = base.part.plain;
  const missing = new Set(base.part.missing);
  const amounts = amountRows('debuff', typed).map((g) => {
    const levels = g.reforge ? stepsOf(g.reforge, options.data) : null;
    const total = g.stat && base.totals[g.stat].value;
    return { ...g, levels, ready: g.amount !== null && !(g.reforge && !levels), reforged: g.reforge ? base.part.reforged[g.id] : null, has: g.stat ? (Number.isFinite(total) ? [{ name: null, value: total }] : []) : hasOf(base.part.rates, g.id) };
  });
  const tries = ofPart(trial, 'debuff');
  const weapons = weaponChoice('debuff', [candidate], options.data, tries);
  const worn = weapons.wear(tries, 0);
  const has = worn === candidate ? base : tryPart(worn, options, 'debuff');
  const limits = rowsOf('debuff', weapons, joinLimits([has.part.limits]), has.part.owned.map((o) => ({ ...o, values: [o.value], whole: o.id === 'amount:set' })), [{ candidate: worn }], options);
  const wearing = withTitles(weapons.wear, limits);
  const run = (tried, extra = 0) => {
    const [off, on] = [offOf(limits, tried), new Set(tried.on)];
    const bare = (id) => { const t = limits.find((r) => r.id === `${TOP}${id}:reforge`); return Boolean(t && on.has(t.id) && placeOf(t, tried) === 0); }; // nothing of the reforge is left
    const [stats, more] = [{}, { off, pulse: on.has('pulse'), ego: on.has('ego'), healing: extra, raise: raiseOf(limits, tried, 0) }];
    for (const g of amounts) {
      if (!g.ready || !on.has(g.id)) continue;
      if (g.stat) stats[g.stat] = g.amount;
      else if (g.reforge) more[g.id] = levelsWorth(g.amount, g.levels, !bare(g.id) && g.reforged.value > 0);
      else more[g.id] = g.amount + extra;
    }
    const made = tryPart(wearing(tried, 0), options, 'debuff', { ...(Object.keys(stats).length && { stats }), more });
    for (const m of made.part.missing) missing.add(m);
    return made;
  };
  const state = { ...tries, buffs: [] };
  const table = tableOf({ now: numbers(base.part), state, valuesOf: (s) => numbers(run(s).part), buffs: [], boosts: base.part.boosts, tops: limits, amounts });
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
  return { key: 'debuff', title: '治癒與破防', columns, ...table, steps, warm: base.part.warm, missing: [...missing] };
}

/** Songs can be of different gears, so each number is of the gear its song was taken from. */
function musicGains(taken, options, typed, trial) {
  const bases = taken.map(({ candidate, group }) => ({ candidate, keys: group.plain.map((p) => p.key), group }));
  const columns = bases.flatMap(({ group }) => group.plain);
  const amounts = amountRows('music', typed).map((g) => ({ ...g, ready: g.amount !== null, levels: null, reforged: null, has: hasOf(columns, g.id) }));
  const missing = new Set();
  const tries = ofPart(trial, 'music');
  const weapons = weaponChoice('music', bases.map(({ candidate }) => candidate), options.data, tries);
  const worn = bases.map((b, i) => { const candidate = weapons.wear(tries, i); return candidate === b.candidate ? b : { ...b, candidate, group: tryPart(candidate, options, 'music').part }; }).map((b) => ({ ...b, group: { ...b.group, plain: b.group.plain.filter((p) => b.keys.includes(p.key)) } }));
  const wornColumns = worn.flatMap(({ group }) => group.plain);
  // How much each gear has of it, and all of that as text.
  const owned = [...new Map(worn.flatMap(({ group }) => group.owned).map((o) => [o.id, o])).values()].map(({ id, layer, name }) => ({
    id, name, values: worn.map(({ group }) => Math.max(0, ...group.plain.map((c) => c.has?.[id] ?? 0))),
    text: `${{ music: '', play: '演奏效果 ', instrument: '樂器與遺物 ' }[layer]}${hasOf(wornColumns, id).map((h) => `${h.name ? `${h.name} ` : ''}+${h.value}%`).join('、')}` }));
  const limits = rowsOf('music', weapons, joinLimits(worn.map(({ group }) => group.limits)), owned, worn.map(({ candidate, group }) => ({ candidate, play: group.play, name: [...new Set(group.plain.map((c) => c.name))].join('、') })), options);
  const wearing = withTitles(weapons.wear, limits);
  const valuesOf = (tried) => {
    const { buffs, on } = tried;
    const more = { off: offOf(limits, tried), ...Object.fromEntries(amounts.filter((g) => g.ready && on.includes(g.id)).map((g) => [g.id, g.amount])) };
    return bases.flatMap(({ keys }, i) => {
      const { plain, missing: lacks } = tryPart(wearing(tried, i), { ...options, buffs }, 'music', { more: { ...more, raise: raiseOf(limits, tried, i) } }).part;
      for (const m of lacks) missing.add(m);
      return keys.map((key) => plain.find((p) => p.key === key).value);
    });
  };
  const buffs = buffList(options.gear, options.buffs).flatMap((k) => k.buffs).map((b) => ({ ...b, mine: b.on }));
  const state = { ...tries, buffs: trial.buffs ?? options.buffs };
  const table = tableOf({ now: columns.map((c) => c.value), state, valuesOf, buffs, boosts: [], tops: limits, amounts, gearOf: (column) => bases.findIndex(({ keys }) => keys.includes(columns[column].key)) });
  return { key: 'music', title: '音樂', columns, ...table, steps: [], plays: [...new Set(taken.map(({ group }) => group.play))], canSave: table.sources.some((r) => r.group === 'buffs' && r.changed), missing: [...missing] };
}

/**
 * party: of partyOf(); typed: like START_GAINS; trial: like START_TRIAL. → null when there is nothing to tell, or a table for each part:
 * [{ key, title, columns: [{ key, skill, name, stat, has: what the gear has of the stats that count for it }], now: the numbers of the overview, after: with
 * the trial, gained: the difference, sources: [{ id, name, text, kind: of LIMIT_KINDS, group: buffs, boost or top (limits.js, with the place of the step it is on, order, details: of withDetails(), and each: what one % or level is worth),
 * atMost: the gear is at the most of it, or has the buff, on, changed, values: what it is worth }], rows: the same
 * for the amounts [{ …of GAINS, amount, levels: of stepsOf(), has: of hasOf(), reforged, values: null for an amount that does not count, and for int: int and
 * magic: what was added, capped }], changes: how many differ from what the player has, steps: of stepOf(), missing }].
 */
export function gainsOf(party, candidates, options, typed = START_GAINS, trial = START_TRIAL) {
  const takenOf = (key) => (party?.find((p) => p.key === key)?.groups ?? []).map((group) => ({ group, candidate: candidates.find((c) => c.index === group.from.index && c.weaponSet === group.from.weaponSet) }));
  const [healing, music] = ['debuff', 'music'].map(takenOf);
  const some = (taken) => taken.some(({ group }) => group.plain.some((p) => p.value !== null));
  const made = [...(some(healing) ? [healingGains(healing[0].candidate, options, typed, trial)] : []), ...(some(music) ? [musicGains(music, options, typed, trial)] : [])];
  return made.length ? made : null;
}
