// What a bit more of a stat is worth, for the songs and the healing. Each number is worked out anew with the formulas of the page and the one
// without the addition is taken off, so caps and rounding are right. The gear is that of the overview and stays the same whatever is added.
import { tryPart } from './candidates.js';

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

/** The least of 治癒效果, in tenths of a %, that raises a number by one once it is rounded up: { key, name, add: null when the most is not enough, from, to }. */
function stepOf(place, now, { key, name }, valuesWith) {
  const from = Math.ceil(now);
  const enough = (tenths) => Math.ceil(valuesWith(tenths)[place]) > from;
  let [low, high] = [0, GAINS[0].most * 10];
  if (!enough(high)) return { key, name, add: null, from, to: from + 1 };
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (enough(middle)) high = middle; else low = middle;
  }
  return { key, name, add: high / 10, from, to: Math.ceil(valuesWith(high)[place]) };
}

function healingGains(candidate, options, typed) {
  const base = tryPart(candidate, options, 'debuff');
  const columns = base.part.plain;
  const now = numbers(base.part);
  const missing = new Set(base.part.missing);
  const rows = GAINS.filter((g) => g.part === 'debuff').map((g) => {
    const amount = amountOf(g.id, typed[g.id]);
    const levels = g.reforge ? stepsOf(g.reforge, options.data) : null;
    const total = g.stat && base.totals[g.stat].value;
    const row = { ...g, text: typed[g.id], levels, reforged: g.reforge ? base.part.reforged[g.id] : null, has: g.stat ? (Number.isFinite(total) ? [{ name: null, value: total }] : []) : hasOf(columns, g.id), values: null };
    if (amount === null || (g.reforge && !levels)) return row;
    const { totals, part } = tryPart(candidate, options, 'debuff', g.stat ? { stats: { [g.stat]: amount } } : { more: { [g.id]: g.reforge ? levelsWorth(amount, levels, base.part.reforged[g.id].value > 0) : amount } });
    for (const m of part.missing) missing.add(m);
    row.values = numbers(part).map((v, i) => less(v, now[i]));
    if (g.id === 'int') {
      row.int = less(totals.int.value, base.totals.int.value);
      row.magic = less(totals.magicAttack.value, base.totals.magicAttack.value);
      row.capped = row.int !== null && row.int < amount;
    }
    return row;
  });
  const tried = new Map();
  const valuesWith = (tenths) => { if (!tried.has(tenths)) tried.set(tenths, numbers(tryPart(candidate, options, 'debuff', { more: { healing: tenths / 10 } }).part)); return tried.get(tenths); };
  const steps = columns.flatMap((c, i) => (['defence', 'protection'].includes(c.key) && now[i] !== null ? [stepOf(i, now[i], c, valuesWith)] : []));
  return { key: 'debuff', title: '治癒與破防', columns, now, rows, steps, warm: base.part.warm, missing: [...missing] };
}

/** Songs can be of different gears, so each number is of the gear its song was taken from. */
function musicGains(taken, options, typed) {
  const bases = taken.map(({ candidate, group }) => ({ candidate, keys: group.plain.map((p) => p.key), group }));
  const columns = bases.flatMap(({ group }) => group.plain);
  const now = columns.map((c) => c.value);
  const rows = GAINS.filter((g) => g.part === 'music').map((g) => {
    const amount = amountOf(g.id, typed[g.id]);
    const values = amount === null ? null : bases.flatMap(({ candidate, keys }) => {
      const { plain } = tryPart(candidate, options, 'music', { more: { [g.id]: amount } }).part;
      return keys.map((key) => plain.find((p) => p.key === key).value);
    }).map((v, i) => less(v, now[i]));
    return { ...g, text: typed[g.id], levels: null, reforged: null, has: hasOf(columns, g.id), values };
  });
  return { key: 'music', title: '音樂', columns, now, rows, steps: [], plays: [...new Set(taken.map(({ group }) => group.play))], buffs: options.buffs.length > 0, missing: [...new Set(taken.flatMap(({ group }) => group.missing))] };
}

/**
 * party: of partyOf(); typed: like START_GAINS. → null when there is nothing to tell, or a table for each part:
 * [{ key, title, columns: [{ key, skill, name, stat, has: what the gear has of the stats that count for it }], now: the numbers without any addition, rows: [{ …of GAINS, text, levels: of stepsOf(), has: of hasOf(), reforged: { level, value, echo } of a reforge, values: what each number
 * gains, null for an amount that does not count, and for int: int and magic: what was added, capped }], steps: of stepOf(), missing }].
 */
export function gainsOf(party, candidates, options, typed = START_GAINS) {
  const takenOf = (key) => (party?.find((p) => p.key === key)?.groups ?? []).map((group) => ({ group, candidate: candidates.find((c) => c.index === group.from.index && c.weaponSet === group.from.weaponSet) }));
  const [healing, music] = ['debuff', 'music'].map(takenOf);
  const made = [healing.length && healingGains(healing[0].candidate, options, typed), music.length && musicGains(music, options, typed)].filter((p) => p && p.now.some((v) => v !== null));
  return made.length ? made : null;
}
