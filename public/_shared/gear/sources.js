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

// Conditions the code tells nothing about. Who wears such an enchant most likely meets them.
const ASSUMED = /^(isgreaterequalspecializationlv|issupportrace)$/;

/**
 * Whether a line with a condition works: 'met', 'unmet', 'assumed' or 'unknown'. The code writes a skill, a trait, a race and
 * an exploration level alike, so the text of the enchant (optionset.option_list) has to tell the kind.
 */
function judge({ condSkill, condRank }, text, skillRanks) {
  const name = new RegExp(`(\\w+)\\(\\s*${condSkill}\\s*[,)]`).exec(text ?? '')?.[1].toLowerCase();
  if (ASSUMED.test(name ?? '')) return 'assumed';
  if (condRank === undefined) return !name && /explolv\s*>=/i.test(text ?? '') ? 'assumed' : 'unknown';
  if (!skillRanks || (name && !name.endsWith('skilllv'))) return 'unknown';
  const rank = skillRanks[condSkill];
  return (name === 'islessequalskilllv' ? !(rank > condRank) : rank >= condRank) ? 'met' : 'unmet';
}

/**
 * Effects of the item itself and its enchants. skillRanks: raw ranks from the code, undefined if unread. optionsets: by id.
 * assumed = lines in enchant whose condition was taken as met; inactive = the character does not meet the skill condition; unmapped = no column, or condition unknown.
 */
export function itemEffects({ pocket, item }, skillRanks, optionsets = {}) {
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
  const assumed = [];
  const lines = (effects, id) => list(effects).map((line) => ({ line, text: optionsets[id]?.option_list }));
  for (const { line, text } of [...lines(item.prefixEffects, item.enchantPrefix), ...lines(item.suffixEffects, item.enchantSuffix)]) {
    if (line.code === NO_VALUE_CODE) continue;
    const verdict = line.condSkill ? judge(line, text, skillRanks) : 'met';
    if (!PARAM[line.code] || verdict === 'unknown') unmapped.push(line);
    else if (verdict === 'unmet') inactive.push(line);
    else {
      if (verdict === 'assumed') assumed.push(line);
      enchant.push(...effectsOf(PARAM[line.code], line.value));
    }
  }
  return { base, enchant, assumed, inactive, unmapped };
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
