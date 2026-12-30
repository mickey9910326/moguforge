// What a bit more of each thing would give in 傷害模擬: the rows of the table of each arcana, and how they are tried.
import { MOST_BALANCE } from './damage.js';
import { oghamStep } from './rates.js';

const more = (change) => (s) => ({ ...s, ...change(s) });
const plus = (n, key) => more((s) => ({ [key]: s[key] + n }));
const owner = (low, high) => more((s) => ({ owner: [s.owner[0] + low, s.owner[1] + high] }));
const rates = (rows, n) => more((s) => ({ rates: { ...s.rates, ...Object.fromEntries(rows.map((r) => [r, { ...s.rates[r], rate: s.rates[r].rate + n }])) } }));

const statRows = (stat) => [
  { id: 'attackMax', label: '最大傷害', unit: '每 1 點', of: (n) => owner(0, n) }, { id: 'attackMin', label: '最小傷害', unit: '每 1 點', of: (n) => owner(n, 0) },
  { id: 'str', unit: '每 1 點', ...stat },
  { id: 'balance', label: '平衡性', unit: '每 1%', of: (n) => more((s) => ({ balance: Math.min(MOST_BALANCE, s.balance) + n, mostBalance: Infinity })) },
  { id: 'critRate', label: '暴擊率', unit: '每 1%', tried: 1, of: (n) => plus(n, 'critRate') },
  { id: 'critDamage', label: '暴擊傷害', unit: '每 1%', of: (n) => more((s) => ({ critDamage: { owner: s.critDamage.owner + n, puppet: s.critDamage.puppet + n } })) },
  { id: 'extra', label: '額外傷害', unit: '每 1%', of: (n) => plus(n, 'extra') }, { id: 'arcana', label: '秘法額外傷害', unit: '每 1%', of: (n) => plus(n, 'arcana') },
].map((r) => ({ ...r, group: '素質' }));

/** list: [id, label, code, rows of the rates, or what one step of `n` does to the stats and the sign after the number]. */
const levels = (group, stepOf, list) => list.map(([id, label, code, does, sign = '%']) => {
  const step = stepOf(code);
  const unit = `每 1 級${step ? `（+${Math.round(step * 100) / 100}${sign}）` : ''}`;
  return { id, group, label, unit, of: step ? (n) => (Array.isArray(does) ? rates(does, step * n) : does(step * n)) : null, why: step ? '' : '缺遊戲資料' };
});
const reforges = (data, list) => levels('細工', (code) => data.step(code)?.value_per_level, list);
const runes = (data, list) => levels('歐甘詞條', (code) => oghamStep(data, code), list);

/**
 * What 1 more of a stat, or a level of a reforge or a rune, does: { id, group, label, unit, tried: how much at once, of(stats), why: a reason for 0 }. It is just added to what there is:
 * that an echo stone may hide a reforge, or that something is at its cap, does not matter here (the user, 2026-12-30).
 */
export function puppetGains(data) {
  const largest = (n) => more((s) => ({ puppet: { ...s.puppet, fixed: [s.puppet.fixed[0], s.puppet.fixed[1] + n] } }));
  const act2 = ['act2a', 'act2b', 'act2c'];
  return [
    ...statRows({ label: '力量', of: (n) => owner(n / 3, n / 2.5) }),
    ...reforges(data, [
      ['act1', '第一幕', 'SkillVar1:54102', ['act1']], ['act2', '第二幕', 'marionette_smash_damage', act2], ['act4', '第四幕', 'SkillVar1:54103', ['act4']],
      ['act7', '第七幕', 'SkillVar1:54105', ['act7First']], ['control', '人偶操縱術最大傷害', 'SkillVar2:54001', largest, ''],
    ]),
    ...runes(data, [
      ['runePuppet', '人偶最大傷害', 'marionette_damage_max', largest, ''], ['runeAct1', '第一幕', 'SkillVar1:54102', ['act1']], ['runeAct2', '第二幕', 'marionette_smash_damage', act2],
      ['runeAct4', '第四幕', 'SkillVar1:54103', ['act4']], ['runeAct7', '第七幕', 'SkillVar1:54105', ['act7First']], ['runeStrong', '重拍強音', 'SkillVar1:59161', ['strong']],
      ['runeGait', '律動步伐', 'SkillVar7:59162', ['gait']], ['runeFinale', '壯麗終曲', 'SkillVar20:59163', ['finaleHit', 'finale']], ['runeWeave', '弦音編織', 'SkillVar1:59164', ['weave']],
      ['runeInterlude', '間奏斬擊', 'SkillVar5:59165', ['interlude']],
    ]),
  ];
}

export function gunGains(data) {
  const cap = (n) => more((s) => ({ eyeMore: (s.eyeMore ?? 0) + n * s.capToEye }));
  return [
    ...statRows({ label: '力量或智力', of: (n) => owner(n / 5, n / 4) }),
    ...reforges(data, [
      ['cross', '十字槍擊', 'SkillVar2:54303', ['cross']], ['bulletHit', '彈雨每發', 'SkillVar2:54307', ['rain']], ['bulletCap', '彈雨倍率上限（槍手之眼）', 'SkillVar8:54307', cap],
      ['charge', '衝射每發', 'SkillVar2:54306', ['charge']], ['retreat', '退遠每發', 'SkillVar2:54305', ['retreat']],
    ]),
    ...runes(data, [
      ['runeRapid', '迅捷連射', 'SkillVar3:59120', ['rapid']], ['runeArtillery', '重裝武力', 'SkillVar3:59121', ['artillery']], ['runeCannon', '毀滅砲擊', 'SkillVar3:59122', ['cannon']],
      ['runeScope', '死亡準星', 'SkillVar3:59123', ['scope']], ['runeCross', '十字槍擊', 'SkillVar2:54303', ['cross']], ['runeCharge', '衝射每發', 'SkillVar2:54306', ['charge']],
      ['runeRetreat', '退遠每發', 'SkillVar2:54305', ['retreat']],
    ]),
  ];
}

/** Floors hide a single point, so more is added and shared out. */
const TRIED = 20;

/**
 * [{ id, group, label, unit, percent, attack, why }]: more damage in %, and how many points of 最大傷害 that is. list: of puppetGains() or gunGains(), total: (stats) => damage.
 * Without 連續攻擊 and the stardust: they are shares of the other hits, so they change it by luck only.
 */
export function gainsOf(stats, total, list) {
  const before = total(stats);
  if (!before) return null;
  const rows = list.map(({ of, tried = TRIED, ...r }) => ({ ...r, percent: of ? (total(of(tried)(stats)) / before - 1) * 100 / tried : 0 }));
  const point = rows.find((r) => r.id === 'attackMax').percent;
  return { perPercent: point ? 1 / point : null, rows: rows.map((r) => ({ ...r, attack: point ? r.percent / point : null })) };
}
