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

// Never fall back to str + strMod or balance: those are parts, not what the game window shows.
const TOTAL_FIELD = {
  balance: 'balanceTotal', str: 'strTotal', int: 'intTotal', dex: 'dexTotal', will: 'willTotal', luck: 'luckTotal',
};
// Meaningless until the character snapshot (level) arrived.
const SNAPSHOT_FIELD = { life: 'lifeMax', mana: 'manaMax', stamina: 'staminaMax' };
const EQUIP_FIELD = {
  magicAttack: 'magicAttackMod', defense: 'defenseMod', protection: 'protectionMod',
  magicDefense: 'magicDefenseMod', magicProtection: 'magicProtectionMod',
};

const num = (v) => (Number.isFinite(v) ? v : null);

// parts.attackMax is [base, gear, base mod, melee bonus]; the last only fits melee weapons.
function gearAttack(parts) {
  const common = Array.isArray(parts) ? parts.slice(0, 3) : [];
  return common.length === 3 && common.every(Number.isFinite) ? common.reduce((a, b) => a + b) : null;
}

/**
 * Per stat `{ value, equipOnly?, gearPart? }`; value null = unknown.
 * gearPart is damage without the weapon type, str and dex bonuses, so it is not the window value.
 */
export function panelStats(gear) {
  const panel = gear.panel ?? {};
  const out = {};
  for (const { key } of STATS) {
    if (TOTAL_FIELD[key]) out[key] = { value: num(panel[TOTAL_FIELD[key]]) };
    else if (SNAPSHOT_FIELD[key]) out[key] = { value: panel.level > 0 ? num(panel[SNAPSHOT_FIELD[key]]) : null };
    else if (EQUIP_FIELD[key]) out[key] = { value: num(panel[EQUIP_FIELD[key]]), equipOnly: true };
    else out[key] = { value: null };
    const part = key === 'attackMax' || key === 'attackMin' ? gearAttack(panel.parts?.[key]) : null;
    if (part !== null) out[key].gearPart = part;
  }
  return out;
}

/** The attack stats shown large for an arcana class id. */
export function headline(classId) {
  if (classId === 2 || classId === 3) return ['magicAttack'];
  if (classId === 8) return ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'];
  return ['attackMax', 'attackMin'];
}
