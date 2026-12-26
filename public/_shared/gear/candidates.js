// The gears the numbers of the skills are picked from: every extra equipment set put on whole, with either weapon set. Without sets, what is worn.
import { arcanaOf } from './arcana/index.js';
import { pickCircles } from './circles.js';
import { mainWeapon } from './detail.js';
import { MAIN, OFF, setName, setsToCompare, wearSet } from './extra-sets.js';
import { partOf, partUse } from './party.js';
import { rateRows } from './rates.js';
import { weaponPockets } from './sources.js';
import { sourceTable } from './total.js';
import { weaponHand } from './weapon-hand.js';
import { bowKind, weaponKind } from './weapon-kind.js';
import { weaponUse } from './weapon-use.js';

/** Whether a weapon is one of the kinds of `holds` of an arcana. */
export const fitsWeapon = (id, holds) => id !== undefined && [weaponHand(id), weaponKind(id), bowKind(id), weaponUse(id)].some((kind) => holds.includes(kind));

const itemAt = (gear, pocket) => (gear.items ?? []).find((e) => e.pocket === pocket)?.item;
/** Whether the item an open condition is of, by the pocket in its key, is the same in both gears. Conditions of no pocket always are. */
export const sameItem = (key, from, to) => { const pocket = Number(key.split(':')[0]); return !Number.isFinite(pocket) || itemAt(from, pocket) === itemAt(to, pocket); };

/**
 * Which gear a number is of: { index: -1 for the own gear, name, active, worn: whether it is on the character, weaponSet, weapon, uncertain: of wearSet(),
 * lacks: numbers of the set that are not read, all of them of the panel }. The hands of a set are those of weapon set I.
 */
export const fromOf = ({ index, put, weaponSet, active }, data) => ({
  index, name: setName(index), active: index === active, worn: index === active, weaponSet, weapon: mainWeapon(put.gear, data, weaponSet)?.name ?? '',
  uncertain: put.uncertain.filter(({ slot }) => weaponSet === 'I' || ![MAIN, OFF].includes(slot)), lacks: [...put.missing, ...put.assumed.map((text) => `${text}（假設）`)],
});

function build(gear, data) {
  const listed = setsToCompare(gear.extraSets);
  const active = gear.extraSets?.active;
  const pair = (index, put, more) => ['I', 'II'].map((weaponSet) => {
    const from = fromOf({ index, put, weaponSet, active }, data);
    return { index, put, gear: put.gear, weaponSet, mainId: itemAt(put.gear, weaponPockets(weaponSet)[0])?.id, listed: true, from, ...more(from) };
  });
  if (!listed) return pair(-1, { gear, uncertain: [], missing: [], assumed: [] }, (from) => ({ listed: false, from: { ...from, name: '目前穿著', active: false, worn: true } }));
  // A set in use that the code does not hold is worn all the same.
  const indexes = listed.includes(active) ? listed : [...listed, active].sort((a, b) => a - b);
  return indexes.map((index) => [index, wearSet(gear, data, index)]).filter(([, put]) => put)
    .flatMap(([index, put]) => pair(index, put, () => ({ listed: listed.includes(index) })));
}

const known = new WeakMap();

/**
 * In the order equal numbers are taken: the own gear, then the sets by number, each with weapon set I before II.
 * [{ index, weaponSet, gear, put: of wearSet(), mainId, listed: false for gear that is no set to compare, from }]. Kept for a code with sets, as they take a while.
 */
export function candidatesOf(gear, data) {
  if (!gear.extraSets) return build(gear, data);
  const last = known.get(gear);
  if (last?.data === data) return last.list;
  const list = build(gear, data);
  known.set(gear, { data, list });
  return list;
}

/** What of the options of buildModel() these numbers depend on, with a key to tell a change. Typed fields only of the command do not count. */
export function optionsOf(gear, data, { ranks = {}, manual = {}, manualFarm = [], blessing = 0, unmet = new Set(), circles = 'auto', buffs = [] } = {}) {
  const arcana = arcanaOf(gear.profile?.multiClass?.currentClassId);
  const typed = Object.fromEntries(Object.entries(manual).filter(([field]) => Object.hasOwn(arcana.circles ?? {}, field)));
  return { gear, data, arcana, ranks, manual: typed, manualFarm, blessing, unmet, buffs, circles: pickCircles(gear, data, arcana, circles),
    key: JSON.stringify([ranks, typed, manualFarm, blessing, [...unmet].sort(), circles, [...buffs].sort()]) };
}

const once = (make) => { let made; return () => (made ??= { value: make() }).value; };

/** The numbers of one of candidatesOf(), each worked out when it is first asked for: { sources(): of sourceTable(), rates(), part(key): of partOf() }. */
export function numbersOf(candidate, options) {
  if (candidate.numbers?.key === options.key) return candidate.numbers;
  const { gear, weaponSet, mainId } = candidate;
  const { data, arcana, ranks, manual, manualFarm, blessing, circles, buffs } = options;
  // The conditions switched off belong to the items that are worn, so another item in the pocket starts anew.
  const unmet = new Set([...options.unmet].filter((key) => sameItem(key, options.gear, candidate.worn ?? gear))); // worn: before another weapon was tried (weapon-limits.js)
  const sources = once(() => sourceTable(gear, data, { weaponSet, manualFarm, blessing, unmet }));
  const needsTotals = Object.values(arcana.factors ?? {}).some((f) => f.ratio);
  const parts = {};
  candidate.numbers = {
    key: options.key, unmet, sources,
    rates: once(() => rateRows(gear, data, { weaponSet, ranks, manual, circles, totals: needsTotals ? sources().totals : null })),
    part: (key) => (parts[key] ??= once(() => (weaponUse(mainId) === partUse(key) ? partOf(key, gear, data, { weaponSet, circles, buffs, totals: sources().totals }) : null)))(),
  };
  return candidate.numbers;
}

/** One of its parts and the totals behind it, with trial: { stats: for sourceTable(), more: for partOf() } added to the same gear. */
export function tryPart(candidate, options, key, { stats, more = {} } = {}) {
  const { gear, weaponSet } = candidate;
  const { data, manualFarm, blessing, circles, buffs } = options;
  const { unmet, sources } = numbersOf(candidate, options);
  const { totals } = stats ? sourceTable(gear, data, { weaponSet, manualFarm, blessing, unmet, trial: stats }) : sources();
  return { totals, part: partOf(key, gear, data, { weaponSet, circles, buffs, totals, trial: more }) };
}
