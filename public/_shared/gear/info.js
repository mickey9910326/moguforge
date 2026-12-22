// The stat columns shared by the stat panel and the source table, in display order.
export const STATS = [
  { key: 'attackMax', label: '最大傷害', unit: '' },
  { key: 'attackMin', label: '最小傷害', unit: '' },
  { key: 'magicAttack', label: '魔法攻擊力', unit: '' },
  { key: 'alchemyFire', label: '鍊金術傷害（火）', unit: '' },
  { key: 'alchemyWater', label: '鍊金術傷害（水）', unit: '' },
  { key: 'alchemyWind', label: '鍊金術傷害（風）', unit: '' },
  { key: 'alchemyEarth', label: '鍊金術傷害（土）', unit: '' },
  { key: 'critDamage', label: '暴擊傷害', unit: '%' },
  { key: 'extraDamage', label: '額外傷害', unit: '%' },
  { key: 'balance', label: '平衡性', unit: '%' },
  { key: 'armorPierce', label: '防禦貫通', unit: '' },
  { key: 'str', label: '力量', unit: '' },
  { key: 'int', label: '智力', unit: '' },
  { key: 'dex', label: '敏捷', unit: '' },
  { key: 'will', label: '意志', unit: '' },
  { key: 'luck', label: '幸運', unit: '' },
  { key: 'life', label: '生命', unit: '' },
  { key: 'mana', label: '魔法', unit: '' },
  { key: 'stamina', label: '耐力', unit: '' },
  { key: 'defense', label: '防禦', unit: '' },
  { key: 'protection', label: '保護', unit: '' },
  { key: 'magicDefense', label: '魔防', unit: '' },
  { key: 'magicProtection', label: '魔保', unit: '' },
];

// The game window totals are not used: a stat is the character base plus every source we can read.
// Each of these arrays starts with the base; the rest are server sums, kept only for checking.
const BASE_FIRST = ['attackMax', 'attackMin', 'balance', 'str', 'int', 'dex', 'will', 'luck'];
const BASE_FIELD = ['life', 'mana', 'stamina', 'defense', 'protection'];
const ATTACK = ['attackMax', 'attackMin'];

/**
 * sources: { [stat]: sum over all sources }.
 * Per stat `{ value, base }`, or `{ value, sourcesOnly }` where the game sends no base; value null = unknown.
 * withoutStatBonus marks damage, which in game also grows with str and dex.
 */
export function statTotals(gear, sources = {}) {
  const parts = gear.panel?.parts ?? {};
  const out = {};
  for (const { key } of STATS) {
    if (!BASE_FIRST.includes(key) && !BASE_FIELD.includes(key)) {
      out[key] = { value: sources[key] ?? null, sourcesOnly: true };
      continue;
    }
    const raw = BASE_FIRST.includes(key) ? parts[key]?.[0] : parts.base?.[key];
    const base = Number.isFinite(raw) ? raw : null;
    out[key] = { value: base === null ? null : base + (sources[key] ?? 0), base };
    if (ATTACK.includes(key)) out[key].withoutStatBonus = true;
  }
  return out;
}

/** The attack stats shown large for an arcana class id. */
export function headline(classId) {
  if (classId === 2 || classId === 3) return ['magicAttack'];
  if (classId === 8) return ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'];
  return ['attackMax', 'attackMin'];
}
