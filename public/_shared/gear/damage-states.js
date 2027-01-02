// The buffs and debuffs of 傷害模擬: what each one does, how a log shows it, and how often it was on. combat-log.js reads the same ones hit by hit; the tests hold the two together.
// What the attack does with them was checked with 1755 panels of 14 logs of 2026-12: (gear + points) × song × each percent, all the percents 1.2 times with the potion.
import { POTION, ROAR, SUN } from './buffs.js';

const of = (side, id, value) => (h) => (id in h[side] ? value(h[side][id] ?? {}) : null);
const param = (key, times = 1) => (p) => (Number(p[key]) || 0) * times;
const less = (points, percent = () => 0) => (p) => ({ points: points(p), percent: percent(p) });
/** Two states of one name that take turns. */
const either = (a, b) => (h) => { const [x, y] = [a(h), b(h)]; return x && y ? { points: x.points + y.points, percent: x.percent + y.percent } : x ?? y; };

/**
 * does: attack (% of the attack), flat (points of it), extra, critExtra, critDamage (%), factor, web, eye (% of the finished damage), weak, rage, circles, potion, guard ({ points, percent } of the protection), resist (levels of piercing).
 * on: (hit, now of hitState()) => how much, null when it was not on. usual: how much when nothing tells; a function gets { stats, song, worn, arcana }. only: 'puppets' or 'guns'.
 */
export const STATES = [
  { key: 'potion', name: '物理攻擊力增加藥水', does: 'potion', on: of('self', 63, () => 20), usual: 20 },
  { key: 'roar', name: '戰吼', does: 'attack', on: of('self', 900206, () => ROAR), usual: ROAR }, // the game has no state for it: mogugi writes one; the % is what the game says
  { key: 'awake', name: '力量團聚（覺醒）', does: 'attack', on: of('self', 516, param('SOP_DMG_MINMAX')), usual: 15 },
  { key: 'keen', name: '銳利', does: 'attack', on: of('self', 511, param('SSAD')), usual: 12 },
  { key: 'seed', name: '種子燃燒（倉鼠）', does: 'flat', on: of('self', 1225, param('MCDSPA')), usual: 40 },
  { key: 'paw', name: '肉球的庇護', does: 'flat', on: of('self', 914, param('MCMAB')), usual: 55 },
  { key: 'bishop', name: '序曲由聖詠者演奏', does: 'extra', on: (h) => Number(h.self[680]?.MCMBBD) || null, usual: ({ song }) => song / 10 },
  { key: 'ladeca', name: '拉狄卡的氣息', does: 'extra', on: of('self', 406, param('D_RATE', 100)), usual: 5 },
  { key: 'spirit', name: '精靈實體化', does: 'extra', on: of('self', 577, param('BF_DM')), usual: ({ arcana }) => (arcana.guns ? 25 : 22) },
  { key: 'frenzy', name: '雙槍射擊', does: 'extra', on: of('self', 230, param('MCBDR', 100)), usual: ({ stats }) => stats.frenzy, only: 'guns' },
  { key: 'vital', name: '要害貫通', does: 'factor', on: (h, now) => (now.vital > 1 ? (now.vital - 1) * 100 : null), usual: ({ worn }) => 15 + (worn.has(1086) ? 3 : 0) },
  { key: 'doll', name: '娃娃同行獎勵', does: 'critDamage', on: of('self', 471, param('CDR')), usual: 5 },
  { key: 'circles', name: '才能強化魔法陣', does: 'circles', on: (h) => ([10085, 10086, 10088].some((id) => id in h.self) ? 1 : null), usual: 1, only: 'puppets' },
  { key: 'weak', name: '弱點分析', does: 'weak', on: (h, now) => (now.weak ? 1 : null), usual: 1 },
  { key: 'rage', name: '狂暴化（生命 30% 以下）', does: 'rage', on: (h, now) => (now.rage ? 1 : null), usual: 1 },
  { key: 'taken', name: '所受傷害增加', group: 'boss', does: 'factor', on: of('on', 1166, param('MCDDMBPV')), usual: 61 },
  { key: 'clover', name: '幸運草標記', group: 'boss', does: 'factor', on: of('on', 1138, param('MCCSSCR')), usual: 15 },
  { key: 'hanged', name: '倒吊人', group: 'boss', does: 'factor', on: of('on', 1026, param('ACCVV2')), usual: 4.8 },
  { key: 'web', name: '弦音編織', group: 'boss', does: 'web', on: (h, now) => (now.web > 1 ? (now.web - 1) * 100 : null), usual: 15, only: 'puppets' },
  { key: 'eye', name: '槍手之眼', group: 'boss', does: 'eye', on: (h, now) => (now.eye > 1 ? (now.eye - 1) * 100 : null), usual: ({ stats }) => (stats.eye - 1) * 100, only: 'guns' },
  { key: 'glare', name: '銳利目光', group: 'boss', does: 'critExtra', on: of('on', 1004, param('MCVSD')), usual: 3 },
  { key: 'lower', name: '減少防禦、保護', group: 'guard', does: 'guard', on: of('on', 1164, less(param('MCDDPV'), param('MCDDPPV'))), usual: { points: 30, percent: 11 } },
  { key: 'most', name: '保護最大減少', group: 'guard', does: 'guard', on: of('on', 1093, less(() => 0, () => 5)), usual: { points: 0, percent: 5 } },
  { key: 'clash', name: '不協調感', group: 'guard', does: 'guard', on: of('on', 1176, less(param('SBPD'))), usual: { points: 24, percent: 0 } },
  { key: 'collapse', name: '崩壞的波動', group: 'guard', does: 'guard', on: of('on', 803, less(() => 40)), usual: { points: 40, percent: 0 } },
  { key: 'cat', name: '喵皇降臨', group: 'guard', does: 'guard', on: either(of('on', 912, less(() => 15)), of('on', 913, less(() => 15))), usual: { points: 15, percent: 0 } },
  { key: 'down', name: '防禦、保護減少', group: 'guard', does: 'guard', on: either(of('on', 392, less(param('MCODPR'))), of('on', 504, less(param('PP')))), usual: { points: 10, percent: 0 } },
  { key: 'ward', name: '防禦和保護減少魔法陣', group: 'guard', does: 'guard', on: of('on', 10001, less(() => 10)), usual: { points: 10, percent: 0 } },
  { key: 'splash', name: '跑跑卡丁車水球', group: 'guard', does: 'guard', on: of('on', 598, less(param('KWBP'))), usual: { points: 3, percent: 0 } },
  { key: 'ice', name: '冰雪狀態', group: 'guard', does: 'guard', on: of('on', 464, less(param('MCSTPR'))), usual: { points: 2, percent: 0 } },
  { key: 'resist', name: '銳利抵抗（王自己的）', group: 'guard', does: 'resist', on: (h, now) => now.target.pierceResist || null, usual: 2 },
];
/** What the percents that were on multiply the attack by, for a hit of a log. */
export const raiseOf = (hit, potion) => STATES.filter((s) => s.does === 'attack').reduce((n, s) => n * (1 + (s.on(hit) ?? 0) / 100 * (potion ? POTION : 1)), 1);
/** The points of attack that were on, [min, max]. 太陽 and 日蝕 of 特別的日月之神服裝 are two states of it that give the same. */
export const flatOf = (hit) => { const all = STATES.filter((s) => s.does === 'flat').reduce((n, s) => n + (s.on(hit) ?? 0), 0); return [all, all + (1035 in hit.self || 1037 in hit.self ? SUN : 0)]; };
export const statesOf = (arcana) => STATES.filter((s) => !s.only || arcana[s.only]);

const { round } = Math;
const mean = (list) => { const all = list.reduce((n, [w]) => n + w, 0); return all ? list.reduce((n, [w, v]) => n + w * v, 0) / all : 0; };

/**
 * How often each state was on, and how much it was then: { cover: { [key]: % }, values: { [key]: like usual } }. hits: [{ raw: of the log, now, weight }]. The weight is what such a hit does without any
 * state, so this is the share of the damage a state could raise, not of the time.
 */
export function coverOf(hits, arcana) {
  const [cover, values] = [{}, {}];
  for (const s of statesOf(arcana)) {
    const on = hits.flatMap((h) => { const v = s.on(h.raw, h.now); return v === null ? [] : [[h.weight, v]]; });
    cover[s.key] = 100 * on.reduce((n, [w]) => n + w, 0) / (hits.reduce((n, h) => n + h.weight, 0) || 1);
    if (on.length) values[s.key] = s.does === 'guard' ? Object.fromEntries(['points', 'percent'].map((k) => [k, mean(on.map(([w, v]) => [w, v[k]]))])) : mean(on);
  }
  return { cover, values };
}

/** All mixes of the states that lower the protection, with how often each is there: [{ share, percent, points, pierceResist }]. */
function mixOf(list) {
  let mix = new Map([['0|0|0', 1]]);
  for (const { share, points = 0, percent = 0, pierceResist = 0 } of list.filter((s) => s.share > 0)) {
    const next = new Map();
    const add = (key, v) => next.set(key, (next.get(key) ?? 0) + v);
    for (const [key, v] of mix) {
      const at = key.split('|').map(Number);
      if (share < 1) add(key, v * (1 - share));
      add([at[0] + percent, at[1] + points, at[2] + pierceResist].map((n) => round(n * 10) / 10).join('|'), v * share);
    }
    mix = next;
  }
  return [...mix].map(([key, share]) => { const [percent, points, pierceResist] = key.split('|').map(Number); return { share, percent, points, pierceResist }; });
}

/**
 * What the states do to a hit on the mean, as if each came and went by itself: { now: for hitDamage(), flat: points of attack, raise: what the attack is multiplied by besides the song }.
 * cover: { [key]: % }, values: { [key]: how much }, protection: of the target before all states, circles: { [row]: rate of the magic circle }.
 */
export function averageOf(arcana, { cover, values, protection, circles }) {
  const list = statesOf(arcana).map((s) => ({ ...s, share: Math.min(1, Math.max(0, (cover[s.key] ?? 0) / 100)), value: values[s.key] ?? 0 }));
  const all = (does) => list.filter((s) => s.does === does);
  const sum = (does) => all(does).reduce((n, s) => n + s.share * s.value, 0);
  const times = (does, more = 1) => all(does).reduce((n, s) => n * (1 + s.share * s.value * more / 100), 1);
  const on = (does) => all(does)[0]?.share ?? 0;
  return {
    now: {
      potion: on('potion'), extra: sum('extra'), critExtra: sum('critExtra'), critDamage: sum('critDamage'), taken: times('factor'), web: times('web'), eye: times('eye'), eyeShare: on('eye'), weak: on('weak'), rage: on('rage'),
      noCircles: Object.fromEntries(Object.entries(circles).map(([row, rate]) => [row, rate * (1 - on('circles'))])),
      target: { mix: mixOf([...all('guard').map((s) => ({ share: s.share, ...s.value })), ...all('resist').map((s) => ({ share: s.share, pierceResist: s.value }))]).map((m) => ({ ...m, protection })) },
    },
    flat: sum('flat'), raise: times('attack', 1 + on('potion') * (POTION - 1)),
  };
}

const small = (v) => String(round(v * 10) / 10);
/** What one does, for the page. */
export function effectText({ does }, value, { stats, circleText }) {
  const words = { potion: '角色攻擊力', attack: '攻擊力', extra: '額外傷害', critExtra: '暴擊時額外傷害', critDamage: '暴擊傷害', factor: '傷害', web: '人偶傷害', eye: '傷害' };
  if (words[does]) return `${words[does]} +${small(value)}%`;
  if (does === 'flat') return `攻擊力 +${small(value)} 點`;
  if (does === 'weak' || does === 'rage') return `才能攻擊額外傷害 +${small(stats[does])}%`;
  if (does === 'circles') return circleText;
  if (does === 'resist') return `你的銳利少算 ${small(value)} 級`;
  return `保護 ${[...(value.percent ? [`−${small(value.percent)}%`] : []), ...(value.points || !value.percent ? [`−${small(value.points)} 點`] : [])].join('，再 ')}`;
}
