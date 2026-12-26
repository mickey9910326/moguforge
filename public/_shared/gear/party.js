// What an arcana gives its party, in parts that each need a weapon of their own and are shown side by side. Which parts is in `party` of the arcana.
import { arcanaOf } from './arcana/index.js';
import { healingPart } from './healing.js';
import { oghamTotals, rankOf, reforgeTotals, unreadLines } from './rates.js';
import { songPart } from './songs.js';
import { weaponPockets, wornItems } from './sources.js';
import { weaponUse } from './weapon-use.js';

const PARTS = {
  music: { title: '音樂增益', use: 'instrument', weapon: '樂器', make: songPart },
  debuff: { title: '回復與破防', use: 'healingWand', weapon: '治癒魔杖', make: healingPart },
};

/**
 * One part with the weapon of this weapon set, or null when the main hand holds another one: { key, title, tables: [{ id, caption, head, sums: places of the
 * values that stand out, the last by default, rows }], rows: those of all tables, tiles: for the overview, makeup: [{ name, unit, parts: [[label, value]], note }],
 * durations, checked: what was compared with the game, column: see withPartColumn(), missing, assumed: skills taken at the highest rank, … }.
 * totals: of sourceTable(); circles: of pickCircles(); only: the songs to leave in, by skill; buffs: ids of song-buffs.js the player ticked;
 * trial: what to add, by the ids of gains.js, on top of the gear. plain: the numbers of the tiles before they are rounded, [{ key, skill, name, stat, value }]. A row is { key, skill, name, stat, unit, sign, values: one for each of head, null = unknown, a pair for the least and the most, note }; skill null for a row that is no skill.
 */
export function partOf(key, gear, data, { weaponSet = 'I', circles = null, totals, only = null, buffs = [], trial = {} }) {
  const { title, use, make } = PARTS[key];
  const worn = wornItems(gear, weaponSet);
  const mainEntry = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0]);
  if (weaponUse(mainEntry?.item.id) !== use) return null;
  const { classes = [], currentClassId } = gear.profile.multiClass;
  const [missing, assumed] = [new Set(), new Set()];
  // A list without lines is left out of a code, so only a code without any tells that it is from before they were read.
  if (!worn.some((e) => e.item.upgradeEffects)) missing.add('裝備的改造效果');
  const rankRow = (skill) => {
    const { rank, assumed: guessed } = rankOf(gear, data, {}, skill);
    if (guessed) assumed.add(data.skills[skill]?.local_name ?? `#${skill}`);
    return data.rank(skill, rank, 'base');
  };
  const unreadOf = ({ parts, unread }) => { if (unread) missing.add('技能段位'); return parts; };
  const made = make({
    gear, data, arcana: arcanaOf(currentClassId), circles, totals, only, buffs, trial, worn, mainEntry, main: mainEntry.item, missing, rankRow, unreadOf, syncRow: data.arcanaSync(currentClassId, classes.find((c) => c.classId === currentClassId)?.arcanaLevel),
    reforges: reforgeTotals(gear, data, weaponSet), oghams: oghamTotals(gear, data), unread: unreadLines(gear, data, weaponSet),
  });
  return { durations: [], chances: null, column: null, ...made, key, title, rows: made.tables.flatMap((t) => t.rows), missing: [...missing], assumed: [...assumed] };
}

export const partText = (key) => PARTS[key];
export const partUse = (key) => PARTS[key].use;

/** The number a ranking of an arcana with `part` is by: the first of its rows that has one. → { score, note: its name when there are several }. */
export function partValue(def, part) {
  const rows = def.keys.map((key) => part?.rows.find((r) => r.key === key)).filter(Boolean);
  const row = rows.find((r) => Number.isFinite(r.values[def.at])) ?? rows[0];
  return { score: row?.values[def.at] ?? null, note: def.keys.length > 1 ? row?.name ?? '' : '' };
}
