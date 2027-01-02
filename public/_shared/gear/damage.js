// Damage of the skills of 旋律人偶師 and 幻變槍手, out of plain numbers: no gear, no page. How it was found and checked is in iruneko puppet-damage.md;
// the gunner follows the same rules, checked with 3070 hits of seven logs of 2026-12-25.
// The curve and the rule of the doubled piercing are read off the tool of eldisa (formulas only) and fit seven logs.
import { POTION } from './buffs.js';

/** The balance of the panel counts up to here; the mean roll of 2375 hits without a critical sat at 80%. */
export const MOST_BALANCE = 80;
const PIERCE = { least: 0, most: 9, each: 5 };
/** Added to what one song gives the puppet by the ego weapon (甦醒). The one for the minimum is not measured. */
const AWAKE = { max: 60, min: 40, extra: 10 };
/** The game stores what each step of 連續技能卡片 adds; these are the sums. */
export const COMBO = [0, 10, 22, 37, 57, 87];
/** Seconds without the next skill of the card after which it starts anew: the value that fits seven logs best, not a number of the game. */
export const COMBO_SECONDS = 15;

const { floor, max, min, log } = Math;

/** What is left of 1 of damage after `protection` points; below 0 there is nothing to gain. */
export const leftAfter = (protection) => 1 - min(1, max(0, 0.305 * log(1 + max(0, protection) / 14) - 0.01));

/**
 * Protection a target has left before the piercing: percents off first, then points.
 * target: { protection, percent (sum of %), points (sum), pierceResist }.
 */
export const protectionOf = ({ protection = 0, percent = 0, points = 0 }) => protection * (1 - percent / 100) - points;

/** The two rests: what a hit of its own keeps, and what the borrowed part of an arcana skill keeps, for which piercing counts twice. */
export function restsOf(target, sharpness) {
  if (target.mix) return meanRests(target.mix, sharpness);
  const net = min(PIERCE.most, max(PIERCE.least, sharpness - (target.pierceResist ?? 0)));
  const p = protectionOf(target);
  return { own: leftAfter(p - PIERCE.each * net), borrowed: leftAfter(p - 2 * PIERCE.each * net) };
}

const known = new WeakMap();
/** Of a target whose states come and go: the mean over mix: [{ share, protection, percent, points, pierceResist }]. The same for every skill, so it is worked out once. */
function meanRests(mix, sharpness) {
  if (!known.has(mix)) known.set(mix, new Map());
  const by = known.get(mix);
  if (!by.has(sharpness)) by.set(sharpness, mix.reduce((n, m) => { const r = restsOf(m, sharpness); return { own: n.own + m.share * r.own, borrowed: n.borrowed + m.share * r.borrowed }; }, { own: 0, borrowed: 0 }));
  return by.get(sharpness);
}

/**
 * by: who hits. of: rows of rateRows() whose damage it is, one hit each; borrows: those of a talent skill inside an arcana skill, share: row whose rate is the share.
 * awake: whether the extra damage of 甦醒 counts. card: the name the skill has on a card. casts: how often one hit rolls for 閃焰, only for what may set it off.
 */
export const SKILLS = [
  { key: 'strong', name: '重拍強音', by: 'puppet', awake: true, borrows: ['act2a', 'act2b', 'act2c'], own: 'strong', casts: 1 / 3 },
  { key: 'gait', name: '律動步伐', by: 'puppet', awake: true, borrows: ['act1'], own: 'gait' },
  { key: 'interlude', name: '間奏斬擊', by: 'puppet', cast: 'owner', borrows: ['act4'], share: 'interlude', casts: 1 / 3 },
  { key: 'finaleHit', name: '壯麗終曲（第 1、2 下）', by: 'puppet', awake: true, borrows: ['act7First'], own: 'finaleHit', casts: 1 },
  { key: 'finaleLast', name: '壯麗終曲（最後一下）', by: 'puppet', awake: true, borrows: ['act7First'], own: 'finale', casts: 1 },
  { key: 'weave', name: '弦音編織', by: 'owner', cast: 'owner', borrows: ['shock'], own: 'weave', plainBorrow: true, casts: 1 },
  { key: 'act1', name: '第一幕', by: 'puppet', awake: true, talent: 'act1', card: 'act1' },
  { key: 'act2a', name: '第二幕（第 1 段）', by: 'puppet', awake: true, talent: 'act2a', card: 'act2', casts: 1 / 3 },
  { key: 'act2b', name: '第二幕（第 2 段）', by: 'puppet', awake: true, talent: 'act2b', card: 'act2', casts: 1 / 3 },
  { key: 'act2c', name: '第二幕（第 3 段）', by: 'puppet', awake: true, talent: 'act2c', card: 'act2', casts: 1 / 3 },
  { key: 'act4', name: '第四幕', by: 'puppet', awake: true, talent: 'act4', card: 'act4', casts: 1 },
  { key: 'act7', name: '第七幕（首次被擊）', by: 'puppet', awake: true, talent: 'act7First', card: 'act7', casts: 1 },
  { key: 'act7Rest', name: '第七幕（之後被擊）', by: 'puppet', awake: true, talent: 'act7Rest', card: 'act7' },
];
/**
 * Those of 幻變槍手, all of the player. field: whether 轉化領域 raises it, aimed: whether the aim does. rapid: the log has one number for the three bullets of a shot.
 */
export const GUN_SKILLS = [
  { key: 'rapid', name: '迅捷連射（3 發）', borrows: ['rain'], share: 'rapidShare', own: 'rapid', casts: 1 },
  { key: 'artillery', name: '重裝武力', borrows: ['cross'], share: 'syncShare', own: 'artillery', field: true, casts: 1 },
  { key: 'cannon', name: '毀滅砲擊', borrows: ['charge'], share: 'syncShare', own: 'cannon', field: true, casts: 1 },
  { key: 'scope', name: '死亡準星', borrows: ['retreat'], share: 'syncShare', own: 'scope', aimed: true },
  { key: 'rain', name: '彈雨', talent: 'rain', casts: 1 },
  { key: 'cross', name: '十字槍擊', talent: 'cross', casts: 1 },
  { key: 'charge', name: '衝射', talent: 'charge', casts: 1 },
  { key: 'retreat', name: '退遠', talent: 'retreat', casts: 1 },
].map((s) => ({ ...s, by: 'owner', cast: 'owner', gun: true }));
export const skillOf = (key) => SKILLS.find((s) => s.key === key) ?? GUN_SKILLS.find((s) => s.key === key);

/** One attack of the owner and of the puppet with a song of `song` % on: { owner: [min, max], puppet: [min, max] }. */
export function attackOf({ owner, puppet }, song = 0) {
  const grown = (side, i) => floor(owner[i]) + puppet.flat[i] + floor(puppet.fixed[i] * (1 + song / 200)) + puppet.spirit + (song ? AWAKE[side] : 0);
  return { owner, puppet: [grown('min', 0), grown('max', 1)] };
}

/**
 * POTION is what 物理攻擊力增加藥水 does to the attack of the player, but not to what the puppet has of its own. The panel leaves it out, all but what it adds to a song. In the wiki of mabinogiworld,
 * and the highest rolls on a wooden dummy before and after it was drunk fit it (2026-12-30).
 * stats: { owner: [min, max], puppet: { flat: [min, max], fixed: [min, max], spirit }, balance, mostBalance (instead of the usual cap), critRate, critDamage: { owner, puppet } (%), extra, arcana (%),
 *   weak, rage (% of the ego weapon), sharpness, rates: { [row]: { rate, times } }, final: [%], ownerFinal: [%], eyeMore: added to the factor of 槍手之眼 }.
 * now: what holds for this hit, all of it optional: { owner (instead of stats.owner), potion: whether 物理攻擊力增加藥水 is on, song, songExtra, awake, weak, rage: whether they count (potion, weak and rage may be a share of the hits), extra, critExtra, critDamage (more %), critLess: { owner, puppet } (% less), setsOff: { [row]: factor },
 *   noCircles: { [row]: rate to take off }, web, vital, taken, eye, field, aim: factors, eyeShare: how often 槍手之眼 is on when eye is a mean, combo: % of the card, target }.
 * → { min, max, critMin, critMax, plain (mean without a critical), crit (mean of a critical), mean }.
 */
export function hitDamage(key, stats, now = {}) {
  const skill = skillOf(key);
  const owner = (now.owner ?? stats.owner).map((v) => v * (1 + (POTION - 1) * Number(now.potion ?? 0)));
  const attack = attackOf({ owner, puppet: stats.puppet }, now.song)[skill.by];
  const critical = (stats.critDamage[skill.by] + (now.critDamage ?? 0) - (now.critLess?.[skill.by] ?? 0)) / 100;
  const position = min(stats.mostBalance ?? MOST_BALANCE, max(0, stats.balance)) / 100;
  const talent = (stats.weak * Number(now.weak ?? 0) + stats.rage * Number(now.rage ?? 0)) / 100;
  const awake = now.awake && skill.awake ? AWAKE.extra / 100 : 0;
  const extraWith = (critHit) => 1 + (stats.extra + (now.songExtra ?? 0) + (now.extra ?? 0) + (critHit ? now.critExtra ?? 0 : 0)) / 100 + awake;
  const rests = restsOf(now.target ?? {}, stats.sharpness);
  const of = (row) => {
    const { rate, times } = stats.rates[row];
    const percent = max(0, rate - (now.noCircles?.[row] ?? 0));
    const [low, high] = attack.map((a) => floor(a * percent / 100));
    return { low, high, crit: floor(high * critical), times: times * (now.setsOff?.[row] ?? 1) };
  };
  const parts = skill.talent ? [{ ...of(skill.talent), rest: rests.own, talent: true }] : [
    ...skill.borrows.map((row) => ({ ...of(row), rest: rests.borrowed, borrowed: true })), ...(skill.own ? [{ ...of(skill.own), rest: rests.own }] : [])];
  const share = skill.share ? stats.rates[skill.share].rate / 100 : 1;
  const factors = [...stats.final, ...(skill.cast === 'owner' ? stats.ownerFinal : [])].reduce((n, p) => n * (1 + p / 100), 1)
    * (skill.cast === 'owner' ? 1 : now.web ?? 1) * (now.vital ?? 1) * (now.taken ?? 1)
    * (skill.gun && now.eye > 1 ? now.eye + (stats.eyeMore ?? 0) * (now.eyeShare ?? 1) : 1) * (skill.field ? now.field ?? 1 : 1) * (skill.aimed ? now.aim ?? 1 : 1);
  const sum = (pick, critHit) => factors * parts.reduce((n, p) => {
    const bracket = p.talent ? (extraWith(critHit) + talent) * (1 + (now.combo ?? 0) / 100)
      : (extraWith(critHit) + stats.arcana / 100) * (p.borrowed && !skill.plainBorrow ? 1 + talent : 1) * (p.borrowed ? share : 1);
    return n + pick(p) * p.times * bracket * p.rest;
  }, 0);
  const rolled = (p) => p.low + (p.high - p.low) * position;
  const out = {
    min: sum((p) => p.low, false), max: sum((p) => p.high, false), critMin: sum((p) => p.low + p.crit, true), critMax: sum((p) => p.high + p.crit, true),
    plain: sum(rolled, false), crit: sum((p) => rolled(p) + p.crit, true),
  };
  const chance = min(100, max(0, stats.critRate)) / 100;
  return { ...out, mean: out.plain * (1 - chance) + out.crit * chance };
}

/**
 * 特別的日月之神服裝: how much of the time each state is on in a loop that goes on, for a hit every `seconds`: { none, sun, moon, eclipse }, together 1.
 * The game says 5% once a second at most; that the sun and the moon share it, and that the same one starts its minute anew, are taken to be so.
 */
export function sunMoon(seconds) {
  const s = max(1, seconds);
  const started = (1 - 0.95 ** (60 / s)) / 0.05;
  const either = started / (1 - 0.025 * started);
  const [none, one, eclipse] = [20 * s, either * s, 0.75 * either];
  const all = none + one + eclipse;
  return { none: none / all, sun: one / 2 / all, moon: one / 2 / all, eclipse: eclipse / all };
}
