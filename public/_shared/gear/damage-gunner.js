// What hitDamage() of damage.js needs for 幻變槍手, taken from a gear. Checked with seven logs of 2026-12-25 (fungarium moguforge tasks/026).
import { critOf, critParts } from './crit.js';
import { egoOf, gradeOf, held, lacking, rateOf } from './damage-input.js';
import { oghamTotals, rankOf } from './rates.js';
import { sharpnessOf } from './sharpness.js';
import { weaponKind } from './weapon-kind.js';

export const GUNNER = 7;
const [RAPID, EYE, FIELD, SCOPE, FRENZY] = [59120, 59124, 59125, 59123, 54402];
const ROWS = ['cross', 'bulletHit', 'bulletCap', 'charge', 'retreat', 'artillery', 'cannon', 'scope'];
/** The bullets of 衝射 and 退遠, which all hit one target. */
const BULLETS = 4;
/** 彈雨 and 迅捷連射, which has it inside, deal this much more than the other skills do against the model, in three logs of 2026-12-25. Why is not known; the page says so. */
export const RAIN_MORE = 1.068;

const raise = (percents) => percents.reduce((n, v) => n * (1 + v / 100), 1);

/** { stats, missing } like damageStats(); stats has these too: eye: factor of 槍手之眼, capToEye: what 1% of the cap of 彈雨 adds to it, frenzy, fields, aim (%). */
export function gunStats(gear, data, { table, rates, weaponSet, ranks }) {
  const [main, ...off] = held(gear, weaponSet);
  if (!main || weaponKind(main.id) !== 'dualGun') return { stats: null, missing: ['主手沒有拿雙槍'] };
  const { totals } = table;
  const chance = critOf(critParts(gear, data, { totals, weaponSet }));
  const row = Object.fromEntries((rates ?? []).filter((r) => ROWS.includes(r.key)).map((r) => [r.key, r]));
  const [rapid, eye, field, scope, frenzy, rain] = [RAPID, EYE, FIELD, SCOPE, FRENZY, 54307].map((id) => data.rank(id, rankOf(gear, data, ranks ?? {}, id).rank, 'base'));
  const { classes = [] } = gear.profile.multiClass;
  const sync = data.arcanaSync(GUNNER, classes.find((c) => c.classId === GUNNER)?.arcanaLevel);
  const said = (column, text) => (text.test(sync?.description ?? '') && Number.isFinite(sync[column]) ? [sync[column]] : []);
  const missing = [...new Set([...['attackMin', 'attackMax', 'critDamage'].filter((k) => !Number.isFinite(totals[k].value)).map((k) => ({ attackMin: '最小傷害', attackMax: '最大傷害', critDamage: '暴擊傷害' })[k]),
    ...(totals.balance.value === null ? ['平衡性'] : []), ...(chance.value === null ? ['暴擊率上限'] : []), ...lacking(ROWS, row),
    ...[[RAPID, rapid, ['var3', 'var17', 'var18']], [EYE, eye, ['var4']], [FIELD, field, ['var13', 'var15']], [SCOPE, scope, ['var10']], [54307, rain, ['var1']]].flatMap(([id, r, vars]) => (vars.every((v) => Number.isFinite(r?.[v])) ? [] : [`技能 #${id} 的數值`]))])];
  if (missing.length) return { stats: null, missing };
  const sharpness = sharpnessOf(gear, data, weaponSet);
  const { weak, rage } = egoOf(gear, data, weaponSet);
  const known = Object.fromEntries(ROWS.map((k) => [k, rateOf(row[k])]));
  const times = (key, n) => ({ ...known[key], times: known[key].times * n });
  const synced = raise(row.artillery.sync);
  const shot = rapid.var17 * raise([...said('var4', /幻變槍手技能傷害增加\{3\}%/), ...said('var8', /迅捷連射傷害增加\{7\}%/)]);
  const capToEye = known.bulletCap.times * eye.var4 / 100;
  return {
    missing: sharpness ? [] : ['銳利等級'],
    stats: {
      owner: [totals.attackMin.value, totals.attackMax.value], puppet: { flat: [0, 0], fixed: [0, 0], spirit: 0 },
      balance: totals.balance.value, critRate: chance.value, critDamage: { owner: totals.critDamage.value, puppet: 0 },
      extra: totals.extraDamage.value ?? 0, arcana: totals.arcanaDamage.value ?? 0, weak, rage, sharpness: sharpness?.value ?? 0,
      rates: {
        cross: known.cross, charge: times('charge', BULLETS), retreat: times('retreat', BULLETS), rain: times('bulletHit', rain.var1 * RAIN_MORE),
        artillery: times('artillery', synced), cannon: times('cannon', synced), scope: times('scope', synced), syncShare: { rate: 100 * synced, times: 1 },
        rapid: { rate: rapid.var3 * 100 + (oghamTotals(gear, data)['SkillVar3:59120'] ?? 0), times: shot * RAIN_MORE }, rapidShare: { rate: rapid.var18 * 100 * shot, times: 1 },
      },
      final: [gradeOf([main, ...off]), ...table.finalDamage.map((f) => f.percent)].filter(Boolean), ownerFinal: [],
      eye: 1 + known.bulletCap.rate * capToEye, capToEye, frenzy: Number(frenzy?.var4) || 0, fields: [field.var13 * 100, field.var15 * 100], aim: scope.var10 * 100,
    },
  };
}
