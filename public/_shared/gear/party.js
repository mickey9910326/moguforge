// What an arcana gives its party, in parts that each need a weapon of their own and are shown side by side. Which parts is in `party` of the arcana.
import { arcanaOf } from './arcana/index.js';
import { mainWeapon } from './detail.js';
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
 * totals: of sourceTable(); circles: of pickCircles(). A row is { key, skill, name, stat, unit, sign, values: one for each of head, null = unknown, a pair for the least and the most, note }; skill null for a row that is no skill.
 */
export function partOf(key, gear, data, { weaponSet = 'I', circles = null, totals }) {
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
    gear, data, arcana: arcanaOf(currentClassId), circles, totals, worn, mainEntry, main: mainEntry.item, missing, rankRow, unreadOf, syncRow: data.arcanaSync(currentClassId, classes.find((c) => c.classId === currentClassId)?.arcanaLevel),
    reforges: reforgeTotals(gear, data, weaponSet), oghams: oghamTotals(gear, data), unread: unreadLines(gear, data, weaponSet),
  });
  return { durations: [], column: null, ...made, key, title, rows: made.tables.flatMap((t) => t.rows), missing: [...missing], assumed: [...assumed] };
}

/**
 * null for an arcana without parts. Otherwise all of them: those of partOf() with `from`, the gear each is worked out with, or { key, title, from: null, reason }.
 * What is worn comes first, the chosen weapon set before the other, then the best extra set of the ranking `party` names. Gear of two sets is never mixed.
 * from: { name of the set, active, worn: false for a set that is not on, weaponSet, weapon, uncertain, lacks, apart: how it differs from the stat panel, or '' }.
 * totalsOf: (weapon set) => totals of what is worn; comparison: of compareSets().
 */
export function partyOf(gear, data, { weaponSet = 'I', circles = null, totalsOf, comparison = null }) {
  const { party } = arcanaOf(gear.profile?.multiClass?.currentClassId);
  if (!party) return null;
  const used = comparison?.sets.find((s) => s.active);
  return Object.entries(party).map(([key, ranking]) => {
    const { title, use, weapon } = PARTS[key];
    const mainOf = (hands) => (gear.items ?? []).find((e) => e.pocket === weaponPockets(hands)[0])?.item?.id;
    const hands = [weaponSet, weaponSet === 'I' ? 'II' : 'I'].find((s) => weaponUse(mainOf(s)) === use);
    if (hands) {
      const from = { name: used?.name ?? '目前穿著', active: Boolean(used), worn: true, weaponSet: hands, weapon: mainWeapon(gear, data, hands)?.name ?? '', uncertain: [], lacks: [], apart: hands === weaponSet ? '' : `素質資訊是武器組 ${weaponSet} 的數字` };
      return { ...partOf(key, gear, data, { weaponSet: hands, circles, totals: totalsOf(hands) }), from };
    }
    const ranked = comparison?.items.find((i) => i.key === ranking);
    const best = ranked?.entries[0] ?? ranked?.unknown[0];
    if (best) {
      const { party: parts, name, active, weapon: held, uncertain, lacks } = comparison.sets.find((s) => s.index === best.index);
      return { ...parts[key], from: { name, active, worn: false, weaponSet: 'I', weapon: held, uncertain, lacks, apart: '素質資訊是目前穿著的數字' } };
    }
    const reason = comparison && !comparison.reason ? `目前穿著的武器組 I、II 與額外裝備欄的主手都不是${weapon}。` : `目前穿著的武器組 I、II 的主手都不是${weapon}。${comparison?.reason ?? ''}`;
    return { key, title, from: null, reason };
  });
}
