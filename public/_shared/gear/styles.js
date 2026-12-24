// An arcana that is played in several ways, told by the weapon in the main hand. What each weapon means is in `styles` of the arcana.
import { arcanaOf } from './arcana/index.js';
import { healingStyle } from './healing.js';
import { oghamTotals, rankOf, reforgeTotals, unreadLines } from './rates.js';
import { songStyle } from './songs.js';
import { weaponPockets, wornItems } from './sources.js';
import { weaponUse } from './weapon-use.js';

const STYLES = { music: ['音樂', songStyle], debuff: ['破防', healingStyle] };
const WEAPONS = { healingWand: '治癒魔杖', instrument: '樂器' };
const NONE = { key: null, name: null, title: null, rows: [], tables: [], tiles: [], makeup: [], durations: [], notes: [], missing: [], assumed: [], leftOut: [] };

/**
 * null for an arcana without styles. Otherwise { key, name, title, tables: [{ id, caption, head, sums: places of the values that stand out, the last by default, rows }], rows: those of all tables, tiles: for the overview,
 * makeup: [{ name, unit, parts: [[label, value]], note }], durations, column: see withStyleColumn(), missing, assumed: skills taken at the highest rank, … }; key null with a reason when the weapon tells nothing.
 * totals: of sourceTable(); circles: of pickCircles(). A row is { key, skill, name, stat, unit, sign, values: one for each of head, null = unknown, a pair for the least and the most, note }; skill null for a row that is no skill.
 */
export function styleOf(gear, data, { weaponSet = 'I', circles = null, totals }) {
  const arcana = arcanaOf(gear.profile?.multiClass?.currentClassId);
  if (!arcana.styles) return null;
  const worn = wornItems(gear, weaponSet);
  const mainEntry = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0]);
  const key = arcana.styles[weaponUse(mainEntry?.item.id)];
  if (!key) {
    const ways = Object.entries(arcana.styles);
    return { ...NONE, reason: `${mainEntry ? `主手不是${ways.map(([use]) => WEAPONS[use]).join('也不是')}` : '主手沒有武器'}，看不出是${ways.map(([, k]) => STYLES[k][0]).join('還是')}。` };
  }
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
  const [name, make] = STYLES[key];
  const made = make({
    gear, data, arcana, circles, totals, worn, mainEntry, main: mainEntry.item, missing, rankRow, unreadOf, syncRow: data.arcanaSync(currentClassId, classes.find((c) => c.classId === currentClassId)?.arcanaLevel),
    reforges: reforgeTotals(gear, data, weaponSet), oghams: oghamTotals(gear, data), unread: unreadLines(gear, data, weaponSet),
  });
  return { ...NONE, ...made, key, name, reason: '', rows: made.tables.flatMap((t) => t.rows), missing: [...missing], assumed: [...assumed] };
}
