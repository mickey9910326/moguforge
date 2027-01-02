// What buffs were on when a code was made. The panel of a code is as the game had it, so they are in its attack, and in what the sources of the page do not explain.
// The rule was checked with 1755 panels of 14 logs of 2026-12: (gear + points) × song × each percent, all the percents raised by the potion.
import { CONDITION_KEYS } from './keys.js';
import { parseMeta } from './meta.js';

/** What the potion multiplies the percents by, and the one of the song. */
export const [POTION, POTION_SONG] = [1.2, 1.195];
/** 戰吼: no state has its number, the game tells it. 太陽 and 日蝕 raise only the largest attack. */
export const [ROAR, SUN] = [35, 40];
const [BOOST, SONG] = [63, 680];
/** key: the param with the number, value: of those without one. raises: percent, or points of these. The two of the sun take turns. */
const BOTH = ['attackMin', 'attackMax'];
const OTHERS = [
  { id: 900206, name: '戰吼', raises: 'percent', value: ROAR }, // no state of the game: mogugi writes it
  { id: 516, name: '覺醒', raises: 'percent', key: 'SOP_DMG_MINMAX' },
  { id: 511, name: '銳利', raises: 'percent', key: 'SSAD' },
  { id: 1225, name: '種子燃燒', raises: BOTH, key: 'MCDSPA' },
  { id: 914, name: '肉球的庇護', raises: BOTH, key: 'MCMAB' },
  { id: 1035, name: '太陽', raises: ['attackMax'], value: SUN },
  { id: 1037, name: '日蝕', raises: ['attackMax'], value: SUN },
];

const numberOf = (c, key) => { const v = parseMeta(c.params, CONDITION_KEYS[c.id])[key]; return v && Number.isFinite(Number(v)) ? Number(v) : null; };
const small = (v, unit) => (v === null ? '' : ` ${Math.round(v * 10) / 10}${unit}`);

/**
 * The unknown difference of the attack without the buffs: null when none was on or there is nothing to compare, else { on: names with numbers, gaps: { attackMin, attackMax } }, gaps null when the code
 * lacks a number, as those of before metaRule 3 do. table: of sourceTable(), dolls: what those that are out give, which the panel has and the totals have not.
 */
export function withoutBuffs(gear, { totals, unclassified }, dolls = {}) {
  const at = (id) => (gear.conditions ?? []).find((c) => c?.id === id);
  const [song, boost] = [at(SONG), at(BOOST)];
  const rest = OTHERS.flatMap((b) => { const c = at(b.id); return c ? [{ ...b, value: b.value ?? numberOf(c, b.key) }] : []; });
  if ((!song && !rest.length) || !BOTH.some((stat) => Number.isFinite(unclassified[stat]))) return null;
  const songs = song && { attackMin: numberOf(song, 'MCMBAMIN'), attackMax: numberOf(song, 'MCMBAMAX') };
  const on = [...(song ? [`戰場的序曲${small(songs.attackMax, '%')}`] : []), ...(boost ? ['攻擊力增加'] : []), ...rest.map((b) => `${b.name}${small(b.value, b.raises === 'percent' ? '%' : ' 點')}`)];
  if (rest.some((b) => b.value === null) || (song && Object.values(songs).includes(null))) return { on, gaps: null };
  const gapOf = (stat) => {
    if (!Number.isFinite(unclassified[stat])) return null;
    const own = totals[stat].value + (dolls[stat] ?? 0);
    const rate = rest.filter((b) => b.raises === 'percent').reduce((n, b) => n * (1 + b.value / 100 * (boost ? POTION : 1)), 1 + (songs?.[stat] ?? 0) / 100 * (boost ? POTION_SONG : 1));
    const points = rest.filter((b) => b.raises.includes(stat)).reduce((n, b) => n + b.value, 0);
    return Math.round(((own + unclassified[stat]) / rate - points - own) * 10) / 10 || 0;
  };
  return { on, gaps: Object.fromEntries(BOTH.map((stat) => [stat, gapOf(stat)])) };
}
