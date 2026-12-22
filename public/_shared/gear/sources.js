import { LABEL, paramToStat } from './effects.js';
import { parseMeta } from './meta.js';

export const ALCHEMY = ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'];

/**
 * Main hand, then off hand pockets of a weapon set. Set I keeps shields in 12 and scores or puppets in 14:
 * inferred from the server sums of three characters, not tested by swapping gear.
 */
export function weaponPockets(set) {
  return set === 'II' ? [11, 13] : [10, 12, 14];
}
const WEAPON_POCKETS = [...weaponPockets('I'), ...weaponPockets('II')];
const LOOKS_ONLY = [43, 44, 45, 46, 47, 48, 90, 91, 92]; // costume pockets

/** Items that count: everything worn except costumes and the other weapon set. */
export function wornItems(gear, set) {
  const other = weaponPockets(set === 'II' ? 'I' : 'II');
  return (Array.isArray(gear.items) ? gear.items : []).filter((e) => e?.item && !LOOKS_ONLY.includes(e.pocket) && !other.includes(e.pocket));
}

// Enchant param codes, iruneko itemrecord/paramcode.csv. Per-weapon damage (dual gun, marionette…) has no column.
export const PARAM = {
  1: ['life'], 3: ['mana'], 5: ['stamina'], 10: ['str'], 11: ['dex'], 12: ['int'], 13: ['will'], 14: ['luck'],
  15: ['attackMin'], 16: ['attackMax'], 20: ['protection'], 21: ['defense'], 22: ['balance'],
  52: ['magicDefense'], 53: ['magicAttack'], 54: ['magicProtection'],
  94: ['alchemyFire'], 95: ['alchemyEarth'], 96: ['alchemyWind'], 97: ['alchemyWater'], 241: ALCHEMY, 265: ['critDamage'],
};
const NO_VALUE_CODE = 153; // a flag line, not a stat

const list = (v) => (Array.isArray(v) ? v : []);
const effectsOf = (stats, value) => stats.map((stat) => ({ stat, value }));

export function sumEffects(effects) {
  const out = {};
  for (const { stat, value } of effects) out[stat] = (out[stat] ?? 0) + value;
  return out;
}

const CLAUSE = /:\s*([^:;]*?)\s*:\s*SetParam\w*\(\s*(\w+)\s*,\s*\+?\(?\s*(-?\d+)(?:\s*~\s*(\d+))?/gi;
const between = (value, low, high) => value >= Number(low) && value <= Number(high ?? low);

/**
 * The condition of a line. The code writes a skill, a trait, a race and an exploration level alike, so the text of the
 * enchant tells the kind. → { kind: 'least' or 'most' (skill rank) or 'open' (the code cannot tell), text }
 */
function conditionOf({ value, condSkill, condRank }, stat, option) {
  const clause = [...String(option?.option_list ?? '').matchAll(CLAUSE)]
    .find(([, cond, param, low, high]) => cond && paramToStat(param) === stat && between(value, low, high) && (!cond.includes('(') || new RegExp(`\\(\\s*${condSkill}\\b`).test(cond)))?.[1];
  if (/^IsGreaterEqualSkillLv\s*\(/i.test(clause ?? '')) return { kind: 'least' };
  if (/^IsLessEqualSkillLv\s*\(/i.test(clause ?? '')) return { kind: 'most' };
  if (!clause && condRank !== undefined) return { kind: 'least' };
  const names = Object.keys(LABEL).filter((name) => LABEL[name] === stat);
  const line = String(option?.description ?? '').split(/\\n|\n/).find((text) => text.includes('時') && names.some((name) => text.includes(name))
    && [...text.matchAll(/(\d+)(?:\s*~\s*(\d+))?/g)].some(([, low, high]) => between(Math.abs(value), low, high)));
  return { kind: 'open', text: line?.trim() ?? clause ?? '條件不明' };
}

/**
 * Effects of the item itself and its enchants. skillRanks: raw ranks from the code, undefined if unread.
 * optionsets: by id. unmet: keys of the open conditions the player switched off.
 * inactive = the character does not meet the skill condition; unmapped = no column, or ranks unread;
 * open = conditions the code cannot tell, taken as met unless switched off: [{ key, text, met }].
 */
export function itemEffects({ pocket, item }, skillRanks, { optionsets = {}, unmet = new Set() } = {}) {
  const base = [];
  const add = (stat, value) => { if (Number.isFinite(value) && value) base.push({ stat, value }); };
  if (WEAPON_POCKETS.includes(pocket)) for (const stat of ['attackMin', 'attackMax', 'balance']) add(stat, item[stat]);
  add('defense', item.defense);
  add('protection', item.protection);
  const meta = parseMeta(item.metadata);
  add('magicDefense', Number(meta.MDEF));
  add('magicProtection', Number(meta.MPROT));

  const enchant = [];
  const inactive = [];
  const unmapped = [];
  const open = [];
  const read = (side, lines, id) => list(lines).forEach((line, i) => {
    if (line.code === NO_VALUE_CODE) return;
    const stats = PARAM[line.code];
    if (!stats) { unmapped.push(line); return; }
    const effects = effectsOf(stats, line.value);
    const condition = line.condSkill ? conditionOf(line, stats[0], optionsets[id]) : null;
    if (condition?.kind === 'open') {
      const key = `${pocket}:${side}:${i}`;
      const met = !unmet.has(key);
      open.push({ key, text: condition.text, met });
      if (met) enchant.push(...effects);
    } else if (condition && !skillRanks) unmapped.push(line);
    else {
      const rank = skillRanks?.[line.condSkill];
      const works = !condition || (condition.kind === 'most' ? !(rank > line.condRank) : rank >= line.condRank);
      if (works) enchant.push(...effects); else inactive.push(line);
    }
  });
  read('p', item.prefixEffects, item.enchantPrefix);
  read('s', item.suffixEffects, item.enchantSuffix);
  return { base, enchant, open, inactive, unmapped };
}

// iruneko itemrecord-totem.md; EHTOPT1-8 are the fixed slots of enhanceable charms.
const TOTEM_META = {
  MDEF: ['magicDefense'], ISBLIFE: ['life'], ISBMANA: ['mana'], ISBSTAM: ['stamina'],
  ISBSTR: ['str'], ISBDEX: ['dex'], ISBINT: ['int'], ISBWILL: ['will'], ISBLUCK: ['luck'],
  ISBMAGICDMG: ['magicAttack'], IMITAAD: ALCHEMY, IMITBD: ['extraDamage'], IMITCD: ['critDamage'],
  EHTOPT1: ['int'], EHTOPT2: ['str'], EHTOPT3: ['luck'], EHTOPT4: ['dex'],
  EHTOPT5: ['will'], EHTOPT6: ['life'], EHTOPT7: ['stamina'], EHTOPT8: ['mana'],
};
// Extra charm option: id MIETBI, value MIETBV.
const CHARM_BONUS = {
  __proto__: null,
  10: 'defense', 11: 'attackMax', 12: 'attackMin', 13: 'magicAttack', 14: 'magicDefense',
  15: 'alchemyWater', 16: 'alchemyFire', 17: 'alchemyWind', 18: 'alchemyEarth', 59: 'extraDamage',
};

/** Activated totems that give stats; the code also lists effect cards, which are left out. */
export function totemList(gear, names) {
  const rows = [];
  for (const entry of list(gear.totems)) {
    const item = entry?.item;
    if (!item) continue;
    const effects = [];
    const unmapped = [];
    for (const stat of ['attackMax', 'defense']) if (item[stat]) effects.push({ stat, value: item[stat] });
    const meta = parseMeta(item.metadata);
    for (const [key, stats] of Object.entries(TOTEM_META)) {
      if (Number(meta[key])) effects.push(...effectsOf(stats, Number(meta[key])));
    }
    if (Number(meta.ISBCRIDMG)) unmapped.push(`ISBCRIDMG:${meta.ISBCRIDMG}`); // unit not confirmed
    if (Number(meta.MIETBV)) {
      const stat = CHARM_BONUS[meta.MIETBI];
      if (stat) effects.push({ stat, value: Number(meta.MIETBV) });
      else unmapped.push(`MIETBI ${meta.MIETBI}:${meta.MIETBV}`);
    }
    if (effects.length || unmapped.length) rows.push({ itemId: item.id, name: names[item.id] ?? null, effects, unmapped });
  }
  return rows;
}
