// What a target loses to the three skills every arcana may use by changing weapons. Works from a gear alone, without
// the page, so that other sets of the same player can be compared. A fixed number and a percent are never put together:
// the notice of the Korean server says the percent goes first, and nothing of ours confirms it.
import { setList } from './bonuses.js';
import { pickCircles } from './circles.js';
import { castsAlchemy } from './cylinder.js';
import { rankOf, reforgeTotals, unreadLines } from './rates.js';
import { weaponPockets, wornItems } from './sources.js';
import { weaponKind } from './weapon-kind.js';

const MARK_TIME = 'SkillVar3:27010';

// numbers: per is what one step of the var is in the shown unit. raised: gear can add to the var (gamedata tw v176).
// best: what decides between two sets of gear, the first difference counts.
const SKILLS = [
  { skill: 24201, name: '螺旋勾拳', weapon: '拳套', holds: (id) => weaponKind(id) === 'knuckle', best: ['protection', 'defence', 'chance'], numbers: [
    { key: 'defence', label: '防禦減少', variable: 3, raised: true }, { key: 'defencePercent', label: '防禦減少', variable: 11, unit: '%' },
    { key: 'protection', label: '保護減少', variable: 4, raised: true }, { key: 'protectionPercent', label: '保護減少', variable: 12, unit: '%' },
    { key: 'duration', label: '維持時間', variable: 7, per: 0.001, unit: 's' }, { key: 'chance', label: '破壞成功率', variable: 6, unit: '%', raised: true }] },
  { skill: 27010, name: '死神烙印', weapon: '鎖鏈鐮刃', holds: (id) => weaponKind(id) === 'chainBlade', best: ['damage', 'setDamage', 'duration'], numbers: [
    { key: 'damage', label: '受到傷害增加', variable: 9, unit: '%', raised: true },
    { key: 'duration', label: '維持時間', variable: 3, per: 0.001, unit: 's', raised: true, more: markTime }], extra: markSet },
  { skill: 35024, name: '海德拉鍊成', weapon: '鋼瓶', holds: castsAlchemy, best: ['protection', 'defence'], numbers: [
    { key: 'defence', label: '魔法防禦減少', variable: 8, raised: true }, { key: 'defencePercent', label: '魔法防禦減少', variable: 12, unit: '%' },
    { key: 'protection', label: '魔法保護減少', variable: 9, raised: true }, { key: 'protectionPercent', label: '魔法保護減少', variable: 13, unit: '%' },
    { key: 'duration', label: '維持時間', variable: 11, per: 0.001, unit: 's' }] },
];

// Chain blades with xml_death_marker_time="10000" (item table tw v176, not in the data of the page).
const MARK_WEAPONS = { 1290021: 10, 1290039: 10 };
const TITLE_MARK = /SetSkillVarOnEquip\(\s*title\s*,\s*([\d.]+)\s*,\s*27010\s*,\s*3\s*\)/gi;

const round = (v) => Math.round(v * 100) / 100;
const mainHand = (gear, set) => (Array.isArray(gear.items) ? gear.items : []).find((e) => e?.pocket === weaponPockets(set)[0])?.item;

/** Seconds from the weapon, the titles and the magic circles. */
function markTime({ gear, data, weaponSet, circles }) {
  const parts = [['武器', MARK_WEAPONS[mainHand(gear, weaponSet)?.id] ?? 0]];
  const missing = [];
  const { titles } = gear.profile ?? {};
  if (!titles) missing.push('稱號');
  for (const [label, id] of [['稱號', titles?.titleId], ['第二稱號', titles?.optionTitleId]]) {
    if (!id) continue;
    if (!data.titles[id]) missing.push(`${label} #${id}`);
    else parts.push([label, [...(data.titles[id].effect ?? '').matchAll(TITLE_MARK)].reduce((n, m) => n + Number(m[1]) / 1000, 0)]);
  }
  const picked = pickCircles(gear, data, { circles: { mark: MARK_TIME } }, circles);
  if (!picked) missing.push('魔法陣');
  else { parts.push(['魔法陣', picked.values.mark ?? 0]); missing.push(...picked.missing); }
  return { parts, missing };
}

/** The set 死神烙印傷害值增加. How its percent goes with that of the skill is not known, so it is a number of its own. */
function markSet({ gear, data, weaponSet }) {
  const items = wornItems(gear, weaponSet).map((e) => e.item);
  if (!data.itemSets.size) return { numbers: [], missing: ['套裝資料'] };
  const set = setList(items, data).find((s) => s.id === 70);
  if (!set) return { numbers: [], missing: [] };
  const value = Number(/([\d.]+)%/.exec(set.description ?? '')?.[1] ?? NaN);
  if (set.points === null || !Number.isFinite(set.need) || !Number.isFinite(value)) return { numbers: [], missing: ['套裝「死神烙印傷害值增加」'] };
  return { numbers: set.active ? [{ key: 'setDamage', label: '套裝另外增加', unit: '%', value, parts: [['套裝', value]] }] : [], missing: [] };
}

function readSkill(def, at) {
  const { gear, data, weaponSet, ranks } = at;
  const { skill, name, weapon } = def;
  const row = { skill, name, weapon, available: false, fits: false, reason: null, otherSet: null, rank: null, assumed: false, numbers: [], missing: [] };
  const held = mainHand(gear, weaponSet);
  if (!held || !def.holds(held.id)) {
    const other = weaponSet === 'II' ? 'I' : 'II';
    return { ...row, reason: held ? `主手不是${weapon}` : `主手沒有武器，需要${weapon}`, otherSet: def.holds(mainHand(gear, other)?.id) ? other : null };
  }
  row.fits = true;
  // Skills never learnt are absent from the ranks of the code; 0 is the practice rank.
  if (gear.skillRanks && gear.skillRanks[skill] === undefined && ranks[skill] === undefined) return { ...row, reason: '還沒學會這個技能' };
  const { rank, assumed } = rankOf(gear, data, ranks, skill);
  const vars = data.rank(skill, rank, 'base');
  if (!vars) return { ...row, rank, assumed, reason: '沒有這個技能的資料', missing: ['技能資料'] };
  if (!Number.isFinite(vars[`var${def.numbers[0].variable}`])) return { ...row, rank, assumed, reason: '這個段位還沒有減益效果' };
  const missing = [];
  const numbers = def.numbers.map(({ key, label, variable, per = 1, unit = '', raised, more }) => {
    const base = vars[`var${variable}`];
    if (!Number.isFinite(base)) { missing.push(label); return { key, label, unit, value: null, parts: [] }; }
    const parts = [['技能', round(base * per)]];
    if (raised) {
      const code = `SkillVar${variable}:${skill}`;
      const line = at.reforges[code];
      if (line) parts.push([line.echo ? '回音石' : '細工', round(line.value)]);
      missing.push(...at.unread(code));
    }
    const extra = more?.(at);
    if (extra) { parts.push(...extra.parts); missing.push(...extra.missing); }
    const used = parts.filter(([, v], i) => !i || v);
    return { key, label, unit, value: round(used.reduce((n, [, v]) => n + v, 0)), parts: used };
  });
  const extra = def.extra?.(at);
  if (extra) { numbers.splice(1, 0, ...extra.numbers); missing.push(...extra.missing); }
  return { ...row, available: true, rank, assumed, numbers, missing: [...new Set(missing)] };
}

/**
 * One row for each skill: { skill, name, weapon, available, fits, reason, otherSet, rank, assumed, numbers, missing }.
 * fits: whether the main hand is the weapon. numbers: [{ key, label, unit: '' | '%' | 's', value, parts: [[label, value]] }]; none when the skill cannot be used.
 * otherSet: the weapon set that holds the weapon it needs. circles: the choice for pickCircles().
 */
export function debuffRows(gear, data, { weaponSet = 'I', ranks = {}, circles = 'auto' } = {}) {
  const at = { gear, data, weaponSet, ranks, circles, reforges: reforgeTotals(gear, data, weaponSet), unread: unreadLines(gear, data, weaponSet) };
  return SKILLS.map((def) => readSkill(def, at));
}

const scoreOf = (def, row) => def.best.map((key) => row.numbers.find((n) => n.key === key)?.value ?? 0);
const beats = (a, b) => { const i = a.findIndex((v, k) => v !== b[k]); return i >= 0 && a[i] > b[i]; };

/**
 * The best of several gears for each skill, on its own: rows of debuffRows() with `from`, the candidate it is of, or null
 * when none can use the skill; then the row is that of the first candidate with the weapon, or the first of all. The first of equals wins.
 * candidates: [{ gear, weaponSet, …anything of the caller }].
 */
export function bestDebuffs(candidates, data, { ranks = {}, circles = 'auto' } = {}) {
  const all = candidates.map((c) => ({ from: c, rows: debuffRows(c.gear, data, { weaponSet: c.weaponSet, ranks, circles }) }));
  if (!all.length) return [];
  return SKILLS.map((def, i) => {
    let best = null;
    for (const { from, rows } of all) {
      const row = { ...rows[i], from };
      if (row.available && (!best || beats(scoreOf(def, row), scoreOf(def, best)))) best = row;
    }
    return best ?? { ...(all.find((c) => c.rows[i].fits) ?? all[0]).rows[i], from: null };
  });
}
