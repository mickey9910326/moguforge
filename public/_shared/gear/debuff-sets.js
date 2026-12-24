// The skills of debuffs.js over all extra equipment sets: each takes the best set on its own, with either weapon set.
import { candidatesOf } from './candidates.js';
import { bestDebuffs } from './debuffs.js';

/**
 * null when the code has no sets that can be put on. Otherwise { sets: how many were compared, rows }: rows of bestDebuffs(), from being null or `from` of
 * candidatesOf(). What it lacks is all of the panel, which these skills do not need. Of equals the lowest index wins, the own gear before all sets, and of
 * its two weapon sets the chosen one.
 */
export function debuffSets(gear, data, { weaponSet = 'I', ranks = {}, circles = 'auto' } = {}) {
  const listed = candidatesOf(gear, data).filter((c) => c.listed);
  if (!listed.length) return null;
  const ordered = [...new Set(listed.map((c) => c.index))].flatMap((index) => { const both = listed.filter((c) => c.index === index); return weaponSet === 'II' ? both.reverse() : both; });
  const rows = bestDebuffs(ordered, data, { ranks, circles })
    .map((row) => (row.from ? { ...row, from: row.from.from } : { ...row, otherSet: null, reason: row.fits ? row.reason : `各組的主手都不是${row.weapon}` }));
  return { sets: listed.length / 2, rows };
}
