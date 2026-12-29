// The hits of 傷害模擬 that another hit sets off: 連續攻擊, and 爆破 and 閃焰 of the stardust. Each deals a share of what that hit did, critical and all.
// The shares and chances are of the game data; that they work this way is checked with 12 logs of 2026-12 (iruneko puppet-damage.md).
import { SKILLS } from './damage.js';
import { supportStrikes } from './stardust.js';

const CONTINUITY = 58009;
/** States of the sets: more damage, more chance. The larger chance counts, not both. */
const DAMAGE_UP = { id: 1087, key: 'ContinuityAttack_damageup', percent: 30 };
const CHANCE_UP = [[500, 1], [508, 0.2]];
const LATEST = 3; // seconds from the hit to the one it sets off, at most
const ROUNDED = 1e-6; // the log has the damage as a 32-bit float
/** Seconds after one of the stardust until the next: globalCool of OptionWeapon.xml. */
const STARDUST_REST = 2;

/**
 * [{ id, name, chance (%), rates: [share of the damage, the usual one first], stardust, on: whether it is switched on, null when not read }] of what the gear has.
 */
export function strikesOf(gear, data) {
  const level = gear.skillRanks?.[CONTINUITY];
  const rank = level ? data.rank(CONTINUITY, level, 'base') : null;
  const worn = new Set((gear.conditions ?? []).map((c) => c?.id));
  const base = Number(rank?.var2) / 100;
  const more = base + DAMAGE_UP.percent / 100;
  const chance = Number(rank?.var1) + Math.max(0, ...CHANCE_UP.map(([id, percent]) => (worn.has(id) ? percent : 0)));
  return [
    ...(base && chance ? [{ id: CONTINUITY, name: data.skills[CONTINUITY]?.local_name ?? '連續攻擊', chance, rates: worn.has(DAMAGE_UP.id) ? [more, base] : [base, more], stardust: false, on: true }] : []),
    ...supportStrikes(gear.stardust ?? {}, data).map(({ rate, ...s }) => ({ ...s, rates: [rate], stardust: true })),
  ];
}

/** For each hit null, or { strike, from: index of the hit that set it off, rate }. The log does not say which one did; the damage does, to the point. */
export function setOffBy(hits, strikes) {
  const by = new Map(strikes.map((s) => [s.id, s]));
  return hits.map((h, i) => {
    const strike = by.get(h.skillId);
    if (!strike) return null;
    for (let from = i - 1; from >= 0 && h.at - hits[from].at <= LATEST; from -= 1) {
      const x = hits[from];
      if (x.target !== h.target || by.has(x.skillId)) continue;
      const rate = strike.rates.find((r) => Math.abs(x.damage * r - h.damage) <= 1 + h.damage * ROUNDED);
      if (rate) return { strike, from, rate };
    }
    return null;
  });
}

/**
 * How often each strike comes in a loop of `seconds`, and what share of each skill it takes: [{ strike, count, of: { [key]: weight, together 1 } }]. counts: { [key]: hits }.
 * 連續攻擊 may follow every hit. 閃焰 is rolled once a cast and then rests. 爆破 is left out: how often its two skills roll is not known.
 */
export function expectedStrikes(strikes, counts, seconds) {
  return strikes.filter((s) => s.on && s.kind !== 'single').map((strike) => {
    const rolls = SKILLS.map(({ key, casts }) => [key, (counts[key] || 0) * (strike.stardust ? casts ?? 0 : 1)]);
    const all = rolls.reduce((n, [, v]) => n + v, 0);
    if (!all) return { strike, count: 0, of: {} };
    const lucky = all * strike.chance / 100;
    return { strike, count: strike.stardust ? seconds / (STARDUST_REST + seconds / lucky) : lucky, of: Object.fromEntries(rolls.map(([key, v]) => [key, v / all])) };
  });
}
