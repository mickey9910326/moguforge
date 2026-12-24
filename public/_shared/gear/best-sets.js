// The numbers of the skills, each from the gear of candidates.js with the highest one. What belongs to one use is never mixed from two gears.
import { candidatesOf, fitsWeapon, numbersOf, optionsOf } from './candidates.js';
import { mainWeapon } from './detail.js';
import { partOf, partText, partValue } from './party.js';

/** The first of the candidates with the largest score; one without a number is only taken when none has any. */
function highest(candidates, scoreOf) {
  let best = null;
  for (const c of candidates) {
    const score = scoreOf(c) ?? -Infinity;
    if (!best || score > best.score) best = { c, score };
  }
  return best?.c ?? null;
}

const rateOf = (r) => (r.borrowed ? r.combined : r.total);
const useOf = (r) => r.short ?? r.name;

/**
 * Rows of rateRows(), each from the gear with the highest rate of that skill, with `from`: of candidatesOf(), and `choices`: how many gears had a weapon for it.
 * Rows of the same short name are hits of one use, so their sum counts and they come from one gear, and so does what a row borrows. The main hand has to
 * fit `holds`; where none does, from is null and the row is that of what is worn with the chosen weapon set. null for an arcana without rates.
 */
export function bestRates(candidates, options, { weaponSet = 'I' } = {}) {
  const { rates: defs, holds } = options.arcana;
  if (!defs) return null;
  const rowsOf = (c) => numbersOf(c, options).rates();
  const worn = candidates.find((c) => c.from.worn && c.weaponSet === weaponSet);
  const picked = new Map();
  for (const def of defs) {
    const use = useOf(def);
    if (picked.has(use)) continue;
    const fits = candidates.filter((c) => fitsWeapon(c.mainId, def.holds ?? holds));
    const sum = (c) => { const all = rowsOf(c).filter((r) => useOf(r) === use).map(rateOf); return all.includes(null) ? null : all.reduce((n, v) => n + v, 0); };
    picked.set(use, { best: highest(fits, sum), choices: fits.length });
  }
  return defs.map((def, i) => {
    const { best, choices } = picked.get(useOf(def));
    return { ...rowsOf(best ?? worn)[i], from: best?.from ?? null, choices };
  });
}

/**
 * The parts of an arcana for its party, or null for one without: [{ key, title, formula, leftOut, checked, groups }] or { key, title, groups: [], reason }.
 * Every number of `party` of the arcana takes the gear that is the best in its own ranking. groups: one for each gear that was taken, of partOf() with only
 * the skills it was taken for, and `from`, with apart: how it differs from the stat panel, or ''.
 */
export function partyOf(candidates, options, { weaponSet = 'I', unread = '' } = {}) {
  const { gear, data, arcana, circles } = options;
  if (!arcana.party) return null;
  return Object.entries(arcana.party).map(([key, wanted]) => {
    const { title, weapon } = partText(key);
    const able = candidates.filter((c) => numbersOf(c, options).part(key));
    if (!able.length) {
      const sets = candidates.some((c) => c.listed);
      return { key, title, groups: [], reason: `目前穿著的武器組 I、II ${sets ? '與額外裝備欄的' : '的'}主手都不是${weapon}。${sets ? '' : unread}` };
    }
    const defs = wanted.map((name) => arcana.ranking.find((r) => r.key === name));
    const taken = new Map();
    for (const def of defs) {
      const best = highest(able, (c) => partValue(def, numbersOf(c, options).part(key)).score);
      taken.set(best, [...(taken.get(best) ?? []), def.skill]);
    }
    const groups = [...taken].map(([c, skills]) => {
      const numbers = numbersOf(c, options);
      const part = taken.size === 1 ? numbers.part(key) : partOf(key, c.gear, data, { weaponSet: c.weaponSet, circles, totals: numbers.sources().totals, only: skills });
      const apart = !c.from.worn ? '素質資訊是目前穿著的數字' : c.weaponSet === weaponSet ? '' : `素質資訊是武器組 ${weaponSet} 的數字`;
      return { ...part, from: { ...c.from, apart } };
    });
    const { formula, leftOut, checked, settled = false } = groups[0];
    return { key, title, formula, leftOut, checked, settled, groups };
  });
}

/**
 * The `figures` of an arcana for the overview, or null: [{ key, label, unit, value, missing, note, from, titles and weapon: of that gear }], each from
 * the gear with the largest one. value, from, titles and weapon are null when no gear has the weapon.
 */
export function figuresOf(candidates, options) {
  return options.arcana.figures?.map(({ part, key, ...figure }) => {
    const able = candidates.filter((c) => numbersOf(c, options).part(part));
    const of = (c) => numbersOf(c, options).part(part).figures[key];
    const best = highest(able, (c) => of(c).value);
    return { key, ...figure, ...(best ? of(best) : { value: null, missing: [], note: `沒有${partText(part).weapon}` }), from: best?.from ?? null, titles: best?.gear.profile?.titles ?? null,
      weapon: best && mainWeapon(best.gear, options.data, best.weaponSet) };
  }) ?? null;
}

/** Everything a page needs of them: { candidates, options, rates, party, figures }. */
export function bestNumbers(gear, data, ui) {
  const candidates = candidatesOf(gear, data);
  const options = optionsOf(gear, data, ui);
  const unread = gear.extraSets && gear.extraSets.active === undefined ? '代碼沒有讀到使用中的是哪一組，無法還原各組的裝備。' : '';
  return { candidates, options, rates: bestRates(candidates, options, ui), party: partyOf(candidates, options, { weaponSet: ui.weaponSet, unread }), figures: figuresOf(candidates, options) };
}
