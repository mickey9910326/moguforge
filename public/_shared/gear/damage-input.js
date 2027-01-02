// What hitDamage() of damage.js needs, taken from a gear: the totals, rates and sources the page has anyway.
import { egoList } from './bonuses.js';
import { critOf, critParts } from './crit.js';
import { derivedRows } from './derived.js';
import { DAGDA, artisanDamage } from './final-damage.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { oghamTotals } from './rates.js';
import { sharpnessOf } from './sharpness.js';
import { weaponPockets } from './sources.js';
import { weaponKind } from './weapon-kind.js';

export const PUPPETEER = 9;
/** The rune of 壯麗終曲 raises what all three puppets add, by its text; the rate on the page does not have it. */
const FINALE_RUNE = 'SkillVar20:59163';
const GRADE = 6; // IMRBT: the weapon grade raises the finished damage by IMRBV %
const ROWS = ['act1', 'act2a', 'act2b', 'act2c', 'act4', 'act7First', 'act7Rest', 'strong', 'gait', 'shock', 'weave', 'interlude', 'finale'];

/** The abilities of the ego handle that are not in the window: { spirit: attack of the puppet, weak, rage: % }. */
export function egoOf(gear, data, weaponSet) {
  const [main] = weaponPockets(weaponSet);
  const base = gear.panel?.str;
  const out = { spirit: 0, weak: 0, rage: 0 };
  for (const { level, description } of egoList(gear, data).filter((e) => e.pocket === main).flatMap((e) => e.rows)) {
    const text = String(description ?? '');
    const number = (re) => Number(re.exec(text)?.[1]) || 0;
    out.spirit += number(/^人偶攻擊力\[\*([\d.]+)\]/) * level;
    const share = number(/^人偶攻擊力增加等同主人力量\(基本\)的\[([\d.]+)%\]/);
    if (share && Number.isFinite(base)) out.spirit += Math.min(Math.floor(base * share / 100), number(/最大\[\*([\d.]+)\]/) * level);
    const talent = number(/才能攻擊額外傷害值\s*\[\*([\d.]+)%\]/) * level;
    if (/^生命值\[/.test(text)) out.rage += talent; else out.weak += talent;
  }
  return out;
}

/** The rate as it is multiplied, and by itself what the weapon and the sets multiply the finished damage by. */
export const rateOf = (r) => ({
  rate: r.base + r.fixed.reduce((n, [, v]) => n + v, 0) + r.reforge + r.ogham + r.circle + r.relic + r.erg + r.own + r.setAdd,
  times: (1 + r.weapon / 100) * (1 + r.sets / 100),
});

export const held = (gear, weaponSet) => weaponPockets(weaponSet).map((p) => (gear.items ?? []).find((e) => e.pocket === p)?.item);
export const gradeOf = (items) => items.map((item) => parseMeta(item?.metadata, ITEM_KEYS)).reduce((n, m) => n + (Number(m.IMRBT) === GRADE ? Number(m.IMRBV) || 0 : 0), 0);
export const lacking = (keys, row) => keys.flatMap((k) => (row[k]?.total === null || !row[k] ? [`${row[k]?.name ?? k}的倍率`] : []));

/**
 * Of 旋律人偶師: { stats, missing }: stats is null when the gear lacks something the damage cannot do without. table: of sourceTable(); rates: of rateRows() with the same weapon set.
 */
export function damageStats(gear, data, { table, rates, weaponSet }) {
  const [main, ...off] = held(gear, weaponSet);
  if (!main || weaponKind(main.id) !== 'handle') return { stats: null, missing: ['主手沒有拿手把'] };
  const { totals } = table;
  const [high, low] = derivedRows({ derived: ['puppetAttack'] }, { gear, data, totals, weaponSet });
  const [crit] = derivedRows({ derived: ['puppetCrit'] }, { gear, data, totals, weaponSet });
  const sharpness = sharpnessOf(gear, data, weaponSet);
  const chance = critOf(critParts(gear, data, { totals, weaponSet }));
  const row = Object.fromEntries((rates ?? []).filter((r) => ROWS.includes(r.key)).map((r) => [r.key, r]));
  const missing = [...new Set([...high.missing, ...low.missing, ...crit.missing, ...(totals.balance.value === null ? ['平衡性'] : []), ...(chance.value === null ? ['暴擊率上限'] : []),
    ...lacking(ROWS, row)])];
  if (missing.length) return { stats: null, missing };
  const flat = (side) => side.parts.find((p) => p.label === '人偶基本')?.value ?? 0;
  const fixed = (side) => side.value - side.parts.find((p) => /^角色/.test(p.label)).value - flat(side);
  const { spirit, weak, rage } = egoOf(gear, data, weaponSet);
  const grade = gradeOf([main, ...off]);
  const rune = oghamTotals(gear, data)[FINALE_RUNE] ?? 0;
  const known = Object.fromEntries(ROWS.map((k) => [k, rateOf(row[k])]));
  const final = table.finalDamage.filter((f) => f.name !== DAGDA.name).map((f) => f.percent);
  return {
    missing: sharpness ? [] : ['銳利等級'],
    stats: {
      owner: [totals.attackMin.value, totals.attackMax.value], puppet: { flat: [flat(low), flat(high)], fixed: [fixed(low), fixed(high)], spirit },
      balance: totals.balance.value, critRate: chance.value, critDamage: { owner: totals.critDamage.value, puppet: crit.value },
      extra: totals.extraDamage.value ?? 0, arcana: totals.arcanaDamage.value ?? 0, weak, rage, sharpness: sharpness?.value ?? 0,
      rates: { ...known, finaleHit: { rate: rune, times: 1 }, finale: { ...known.finale, rate: known.finale.rate + rune } }, final: [grade, ...final].filter(Boolean),
      ownerFinal: table.finalDamage.filter((f) => f.name === DAGDA.name).map((f) => f.percent),
    },
  };
}

/** final without what is gone by `at` (a date text): the artisan bonus ends, and the code may be older than the log. */
export function finalAt(gear, table, weaponSet, at) {
  const main = (gear.items ?? []).find((e) => e.pocket === weaponPockets(weaponSet)[0])?.item;
  const artisan = artisanDamage(main, at);
  return artisan && artisan.active === false ? table.finalDamage.filter((f) => f.name !== '工匠額外傷害') : table.finalDamage;
}
