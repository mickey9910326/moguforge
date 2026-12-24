// The skills of debuffs.js over all extra equipment sets: each takes the best set on its own, with either weapon set.
import { mainWeapon } from './detail.js';
import { bestDebuffs } from './debuffs.js';
import { MAIN, OFF, setsToCompare, wearSet } from './extra-sets.js';
import { setName, unsureOf } from './ranking.js';

const both = (first) => (first === 'II' ? ['II', 'I'] : ['I', 'II']);

/**
 * null when the code has no sets that can be put on. Otherwise { sets: how many were compared, rows }: rows of bestDebuffs(), from being null or
 * { index: -1 for the own gear, name, active, weaponSet, weapon, uncertain: [{ slot, label, text }], lacks }. lacks: numbers of the set that
 * are not read, all of them of the panel, which these skills do not need. The gear in use comes first, so it wins against its equals.
 */
export function debuffSets(gear, data, { weaponSet = 'I', ranks = {}, circles = 'auto' } = {}) {
  const indexes = setsToCompare(gear.extraSets);
  if (!indexes) return null;
  const { active } = gear.extraSets;
  const worn = [active, ...indexes.filter((i) => i !== active)].map((index) => ({ index, put: wearSet(gear, data, index) })).filter((s) => s.put);
  const candidates = worn.flatMap(({ index, put }) => both(weaponSet).map((hands) => ({ index, put, gear: put.gear, weaponSet: hands })));
  const rows = bestDebuffs(candidates, data, { ranks, circles }).map((row) => {
    if (!row.from) return { ...row, otherSet: null, reason: row.fits ? row.reason : `各組的主手都不是${row.weapon}` };
    const { index, put, weaponSet: hands } = row.from;
    // The hands of a set are those of the first weapon set.
    const uncertain = unsureOf(put.uncertain.filter(({ slot }) => hands === 'I' || ![MAIN, OFF].includes(slot)));
    return { ...row, from: { index, name: setName(index), active: index === active, weaponSet: hands, weapon: mainWeapon(put.gear, data, hands)?.name ?? '', uncertain, lacks: [...put.missing, ...put.assumed.map((text) => `${text}（假設）`)] } };
  });
  return { sets: worn.length, rows };
}
