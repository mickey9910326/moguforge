// 傷害模擬: puts together the numbers of the gear, a log or what is typed, and what a bit more of each thing would give.
import { COMBO, SKILLS, hitDamage, sunMoon } from './damage.js';
import { PUPPETEER, damageStats, finalAt } from './damage-input.js';
import { attackReader, comboSteps, hitState, skillKeys, targetsOf } from './combat-log.js';
import { rateRows, reforgeTotals } from './rates.js';
import { wornItems } from './sources.js';

const BRILEITH = { protection: 297, unknown: true };
/** Known targets by race. protection: before all states; no packet has it, it is from the tool of eldisa and fits the logs. */
const TARGETS = {
  __proto__: null,
  7600: { name: '古樹的佩塔克（第 1 階段）', ...BRILEITH }, 7601: { name: '古樹的佩塔克（第 2 階段）', ...BRILEITH }, 7602: { name: '布倫塔納斯', ...BRILEITH },
  7603: { name: '雷楠的米勒', ...BRILEITH }, 7615: { name: '雷楠的米勒：悔恨', ...BRILEITH },
  193810: { name: '佩洛姆', protection: 297, note: '一般難度約少算 13%，深淵難度約多算 1%' },
};
/**
 * What the hits on the bosses of 布里萊赫 have more than all that is known: the ratio of the damage of three logs of 2026-12-24 to the model. Four logs of 12-26 came to within 2.4% each with it.
 * Where it comes from is not known, so the page shows it as that and the result without it too.
 */
export const UNKNOWN = 1.179;

export const CARD_SKILLS = [['act1', '第一幕'], ['act2', '第二幕'], ['act4', '第四幕'], ['act7', '第七幕']];
const NO_CARD = ['', '', '', '', '', ''];
export const START_DAMAGE = { song: '0', bishop: false, weak: false, rage: false, web: true, protection: '0', seconds: '60', counts: {}, card: NO_CARD, target: null };

const typed = (text, most) => { const n = Number(text); return String(text).trim() !== '' && Number.isFinite(n) && n >= 0 && n <= most ? n : null; };
export const MOST = { song: 200, protection: 10000, seconds: 3600, count: 100000 };
const cardOf = ({ card }) => (card.every((c) => c === '') ? [] : card);

/** Without a log the mean of a full round of the card. */
function meanCombo(card, skill) {
  const at = card.flatMap((c, i) => (c === skill ? [COMBO[i]] : []));
  return at.length ? at.reduce((n, v) => n + v, 0) / at.length : 0;
}

const wearsSunMoon = (gear, data, weaponSet) => wornItems(gear, weaponSet).some(({ pocket, item }) => pocket === 5 && String(data.names[item.id] ?? '').startsWith('特別的日月之神'));

/** What 1 more of a stat, or a level of a reforge, does: { id, label, unit, of(stats), why: a reason for 0 }. */
function gainRows(stats, data, reforges) {
  const more = (change) => (s) => ({ ...s, ...change(s) });
  const plus = (n, key) => more((s) => ({ [key]: s[key] + n }));
  const owner = (low, high) => more((s) => ({ owner: [s.owner[0] + low, s.owner[1] + high] }));
  const fixed = (low, high) => more((s) => ({ puppet: { ...s.puppet, fixed: [s.puppet.fixed[0] + low, s.puppet.fixed[1] + high] } }));
  const rates = (rows, n) => more((s) => ({ rates: { ...s.rates, ...Object.fromEntries(rows.map((r) => [r, { ...s.rates[r], rate: s.rates[r].rate + n }])) } }));
  const levels = [['act1', '第一幕細工', 'SkillVar1:54102', ['act1']], ['act2', '第二幕細工', 'marionette_smash_damage', ['act2a', 'act2b', 'act2c']],
    ['act4', '第四幕細工', 'SkillVar1:54103', ['act4']], ['act7', '第七幕細工', 'SkillVar1:54105', ['act7First']]].map(([id, label, code, rows]) => {
    const step = data.step(code)?.value_per_level;
    const covered = reforges[code]?.echo;
    return { id, label, unit: '每 1 級', of: covered || !step ? null : (n) => rates(rows, step * n), why: covered ? '被回音石蓋過' : step ? '' : '缺遊戲資料' };
  });
  const control = data.step('SkillVar2:54001')?.value_per_level;
  return [
    { id: 'attackMax', label: '最大傷害', unit: '每 1 點', of: (n) => owner(0, n) }, { id: 'attackMin', label: '最小傷害', unit: '每 1 點', of: (n) => owner(n, 0) },
    { id: 'str', label: '力量', unit: '每 1 點', of: (n) => owner(n / 3, n / 2.5) },
    { id: 'critDamage', label: '暴擊傷害', unit: '每 1%', of: (n) => more((s) => ({ critDamage: { owner: s.critDamage.owner + n, puppet: s.critDamage.puppet + n } })) },
    { id: 'extra', label: '額外傷害', unit: '每 1%', of: (n) => plus(n, 'extra') }, { id: 'arcana', label: '秘法額外傷害', unit: '每 1%', of: (n) => plus(n, 'arcana') },
    ...levels, { id: 'control', label: '人偶操縱術最大傷害細工', unit: '每 1 級', of: control ? (n) => fixed(0, control * n) : null, why: control ? '' : '缺遊戲資料' },
  ];
}
/** Floors hide a single point, so more is added and shared out. */
const TRIED = 20;

/** [{ id, label, unit, percent, attack, why }]: more damage in %, and how many points of 最大傷害 that is. */
function gainsOf(stats, total, data, reforges) {
  const before = total(stats);
  if (!before) return null;
  const rows = gainRows(stats, data, reforges).map(({ of, ...r }) => ({ ...r, percent: of ? (total(of(TRIED)(stats)) / before - 1) * 100 / TRIED : 0 }));
  const point = rows.find((r) => r.id === 'attackMax').percent;
  return { perPercent: point ? 1 / point : null, rows: rows.map((r) => ({ ...r, attack: point ? r.percent / point : null })) };
}

const cache = new WeakMap();
/** The hits on one target with their skill and state; reading them again for each thing that is typed would be slow. */
function hitsOf(log, target, card, { gear, attack, circles }) {
  const known = cache.get(log);
  const key = JSON.stringify([target.id, card, attack, circles]);
  if (known?.key === key && known.gear === gear) return known.hits;
  const [keys, steps, read] = [skillKeys(log.hits), comboSteps(log.hits, card), attackReader(log, gear.panel, attack)];
  const worn = new Set((gear.conditions ?? []).map((c) => c?.id));
  const { protection = 0 } = TARGETS[target.race] ?? {};
  const hits = log.hits.flatMap((h, i) => (h.target === target.id ? [{ key: keys[i], damage: h.damage, crit: h.crit, now: keys[i] && hitState(h, { owner: read(h), protection, step: steps[i], circles, worn }) }] : []));
  cache.set(log, { key, gear, hits });
  return hits;
}

/** The skills of the player on a target that are not simulated, the most damage first: [{ id, name, damage }]. */
function othersOf(log, target, data) {
  const by = new Map();
  for (const h of log.hits) if (h.target === target.id && !h.skill) by.set(h.skillId, (by.get(h.skillId) ?? 0) + h.damage);
  return [...by].map(([id, damage]) => ({ id, name: data.skills[id]?.local_name ?? `#${id}`, damage })).sort((a, b) => b.damage - a.damage);
}

/** The part with a log: what each skill did, and what the model says for the same hits with the critical hits as they were. */
function fromLog(log, input, { gear, data, stats, circles, reforges, card }) {
  const targets = targetsOf(log).map((t) => ({ ...t, known: TARGETS[t.race] ?? null }));
  const target = targets.find((t) => t.id === input.target) ?? targets[0];
  if (!target) return { targets, target: null };
  const hits = hitsOf(log, target, card, { gear, attack: stats.owner, circles });
  const mine = hits.filter((h) => h.key);
  const factor = target.known?.unknown ? UNKNOWN : 1;
  const rows = SKILLS.map(({ key, name }) => ({ key, name, hits: 0, crits: 0, actual: 0, model: 0 }));
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  for (const h of mine) {
    const d = hitDamage(h.key, stats, h.now);
    const r = by[h.key];
    r.hits += 1; r.crits += h.crit ? 1 : 0; r.actual += h.damage; r.model += (h.crit ? d.crit : d.plain) * factor;
  }
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0);
  const [actual, model] = [sum('actual'), sum('model')];
  const shifted = (s) => (h) => (h.now.owner ? { ...h.now, owner: h.now.owner.map((v, i) => v + s.owner[i] - stats.owner[i]) } : h.now);
  const total = (s) => { const now = shifted(s); return mine.reduce((n, h) => n + hitDamage(h.key, s, now(h)).mean, 0); };
  return {
    targets, target, factor, rows: rows.filter((r) => r.hits), actual, model, other: target.damage - actual, others: othersOf(log, target, data), seconds: target.seconds,
    noPanel: mine.length > 0 && mine.every((h) => !h.now.owner), gains: gainsOf(stats, total, data, reforges),
  };
}

/** The part without one: a hit of each skill, and the damage for the numbers of hits that are typed. */
function fromTyped(input, { stats, data, card, reforges, outfit }) {
  const song = typed(input.song, MOST.song) ?? 0;
  const seconds = typed(input.seconds, MOST.seconds) || 60;
  const now = (key) => ({
    song, songExtra: input.bishop ? song / 10 : 0, awake: song > 0, weak: input.weak, rage: input.rage, web: input.web ? 1.15 : 1,
    combo: meanCombo(card, SKILLS.find((s) => s.key === key).card), target: { protection: typed(input.protection, MOST.protection) ?? 0 },
  });
  const counts = Object.fromEntries(SKILLS.map(({ key }) => [key, typed(input.counts[key] ?? '', MOST.count) ?? 0]));
  const all = Object.values(counts).reduce((n, v) => n + v, 0);
  const states = outfit && all ? sunMoon(seconds / all) : null;
  const mean = (key, s) => {
    const at = (attack, extra) => hitDamage(key, attack ? { ...s, owner: [s.owner[0], s.owner[1] + attack] } : s, { ...now(key), extra }).mean;
    return states ? states.none * at(0, 0) + states.sun * at(40, 0) + states.moon * at(0, 0) + states.eclipse * at(40, 5) : at(0, 0);
  };
  const rows = SKILLS.map(({ key, name }) => ({ key, name, count: counts[key], ...hitDamage(key, stats, now(key)), mean: mean(key, stats) }));
  const total = (s) => SKILLS.reduce((n, { key }) => n + (counts[key] ? counts[key] * mean(key, s) : 0), 0);
  return { rows, seconds, states, model: total(stats), gains: gainsOf(stats, total, data, reforges) };
}

/** null for another arcana. Else { missing, stats, outfit, card, log, typed }; stats null when `missing` makes it impossible. */
export function damageModel(gear, data, { table, circles, ui }) {
  if (gear.profile?.multiClass?.currentClassId !== PUPPETEER) return null;
  const { weaponSet, ranks, manual } = ui;
  const input = ui.damage ?? START_DAMAGE;
  const { damageLog: log } = ui;
  const rates = rateRows(gear, data, { weaponSet, ranks, manual, circles, totals: table.totals });
  const start = log?.hits[0]?.at;
  // The bonus of an artisan may have ended between the code and the log, or the other way round.
  const finalDamage = start ? finalAt(gear, table, weaponSet, new Date(start * 1000).toISOString()) : table.finalDamage;
  const { stats, missing } = damageStats(gear, data, { table: { ...table, finalDamage }, rates, weaponSet });
  if (!stats) return { stats, missing, input };
  const card = cardOf(input);
  const outfit = wearsSunMoon(gear, data, weaponSet);
  const context = { gear, data, stats, card, outfit, reforges: reforgeTotals(gear, data, weaponSet), circles: Object.fromEntries(rates.filter((r) => r.circle && r.circleField).map((r) => [r.key, r.circle])) };
  return { stats, missing, input, card, outfit, ...(log ? { log: fromLog(log, input, context) } : { typed: fromTyped(input, context) }) };
}
