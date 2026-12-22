// Text from the client tables -> effects: { stat, value }, or { raw } when no stat column fits.

const PARAM = {
  lifemax: 'life', manamax: 'mana', staminamax: 'stamina',
  str: 'str', int: 'int', dex: 'dex', will: 'will', luck: 'luck',
  attmax: 'attackMax', attmin: 'attackMin', wattmax: 'attackMax', wattmin: 'attackMin',
  magicattack: 'magicAttack', def: 'defense', prot: 'protection', critical_damage_bonus: 'critDamage',
  alchemy_fire: 'alchemyFire', alchemy_water: 'alchemyWater', alchemy_wind: 'alchemyWind', alchemy_earth: 'alchemyEarth',
};

const LABEL = {
  力量: 'str', 智力: 'int', 敏捷: 'dex', 意志: 'will', 幸運: 'luck',
  生命: 'life', 生命值: 'life', 最大生命值: 'life',
  魔力: 'mana', 魔法: 'mana', 魔法值: 'mana', 最大魔法: 'mana', 最大魔法值: 'mana',
  耐力: 'stamina', 最大耐力: 'stamina', 最大耐力值: 'stamina',
  最大傷害: 'attackMax', 最大攻擊力: 'attackMax', 魔法攻擊力: 'magicAttack',
  暴擊傷害: 'critDamage', 暴擊傷害值: 'critDamage', 額外傷害: 'extraDamage', 額外傷害值: 'extraDamage',
  防禦: 'defense', 保護: 'protection', 魔法防禦: 'magicDefense', 魔法保護: 'magicProtection',
};

/** Stat column of a game param name (case varies between tables), or null. */
export const paramToStat = (name) => PARAM[String(name).toLowerCase()] ?? null;

/** ": : SetParamOnEquip(Str, +7);" lists. Anything before the colons is a condition we cannot judge. */
export function parseParams(text) {
  const out = [];
  for (const part of String(text ?? '').split(';').map((s) => s.trim()).filter(Boolean)) {
    const m = /^:\s*:\s*\w+\(\s*(\w+)\s*,\s*([+-]?[\d.]+)\s*\)$/.exec(part);
    const stat = m && paramToStat(m[1]);
    if (stat) out.push({ stat, value: Number(m[2]) });
    else out.push({ raw: m ? `${m[1]} ${m[2]}` : part });
  }
  return out;
}

/** The "[*力量:+7,耐力 +15]" part of a farm model description. */
export function parseFarmText(text) {
  const out = [];
  for (const [, block] of String(text ?? '').matchAll(/\[\*([^\]]*)\]/g)) {
    for (const [, name, amount] of block.matchAll(/([^\s,:：+\-[\]*\d.%][^,:：+\-[\]*\d.%]*?)\s*[:：]?\s*([+-]\s*\d+(?:\.\d+)?%?)/g)) {
      const stat = LABEL[name];
      out.push(stat ? { stat, value: parseFloat(amount.replace(/\s/g, '')) } : { raw: `${name} ${amount}` });
    }
  }
  return out;
}
