// The character at a glance. It only picks from the model, so its numbers are the ones of the sections below,
// and renderOverview() can stand alone (no fold, no input).
import { esc, pair, skillName, stat, statValue } from './html.js';
import { shown } from './detail.js';
import { critOf } from './crit.js';

const statFact = (key) => ({ table }) => [{ label: stat(key).label, value: statValue(table.totals, key) }];

/** What `highlights` of an arcana can name. Each gives [{ label, value, note }]; what the code does not have is left out. */
export const HIGHLIGHTS = {
  balance: statFact('balance'),
  armorPierce: statFact('armorPierce'),
  derived: ({ derived }) => derived.map((r) => ({ label: r.label, value: r.value === null ? '尚無法計算' : `${shown(r.value)}${r.unit}` })),
  finalDamage: ({ table }) => table.finalDamage.map((f) => ({ label: f.name, value: `傷害 ×${shown(1 + f.percent / 100)}` })),
  weapon: ({ weapon }) => (weapon ? [{ label: '主手武器', value: weapon.name, note: weapon.upgrades }] : []),
  circles({ circles }) {
    if (!circles) return [];
    if (circles.chosen === null) return [{ label: '魔法陣', value: '沒有使用' }];
    const cells = circles.sets[circles.chosen].cells.filter(Boolean);
    return [{ label: '魔法陣', value: `第 ${circles.chosen + 1} 組`, note: cells.map((c) => c.text ?? '讀不到的魔法陣').join('、') }];
  },
};

/** The rate that counts, with the numbers it comes from beside it. */
function critFact({ crit }) {
  const { panel, value, cap, final } = critOf(crit);
  if (panel === null) return { label: '暴擊率', value: '—' };
  if (value === null) return { label: '暴擊率', value: `${shown(panel)}%`, note: '上限未知' };
  const lacks = cap.missing.length ? `（未含${cap.missing.join('、')}）` : '';
  return { label: '暴擊率', value: `${shown(value)}%`, note: `上限 ${shown(cap.value)}%${lacks}，目前算出 ${shown(panel)}%${final ? `，精靈武器最終暴擊 +${shown(final)}%（推定）` : ''}` };
}

function mainNumbers({ arcana, table: { totals } }) {
  const one = (key) => ({ label: stat(key).label, value: statValue(totals, key), partial: totals[key].partial });
  const keys = arcana.headline;
  const attack = keys.includes('attackMax') && keys.includes('attackMin')
    ? [{ label: '最大～最小傷害', value: `${statValue(totals, 'attackMax')}～${statValue(totals, 'attackMin')}`, partial: totals.attackMax.partial ?? totals.attackMin.partial },
      ...keys.filter((k) => !['attackMax', 'attackMin'].includes(k)).map(one)]
    : keys.map(one);
  return [...attack, one('critDamage'), one('extraDamage')];
}

/** Rows with the same short name share an entry. An arcana skill has the number with its talent skill in it. */
function briefRates(rates) {
  const entries = new Map();
  for (const r of [...rates.filter((x) => x.borrowed), ...rates.filter((x) => !x.borrowed)]) {
    const name = r.short ?? r.name;
    if (!entries.has(name)) entries.set(name, { skill: r.skill, name, values: [], marks: new Set() });
    const { values, marks } = entries.get(name);
    values.push(r.borrowed ? r.combined : r.total);
    if (r.missing.length || r.borrowed?.missing.length) marks.add('不完整');
    if (r.pending) marks.add('待驗');
    if (r.borrowed?.assumed) marks.add('推定');
    if (r.assumedRank || r.borrowed?.rows.some((x) => x.assumedRank)) marks.add('假設段位');
  }
  return [...entries.values()].map(({ skill, name, values, marks }) => ({
    skill, name, value: values.every((v) => v === null) ? '—' : `${values.map(shown).join('／')}%`, marks: [...marks],
  }));
}

/** Everything the overview says, as plain data. rates is null for an arcana without rates. */
export function overviewOf(model) {
  const { info, arcana, rates } = model;
  const by = Object.fromEntries(info.map((r) => [r.label, r.value]));
  return {
    name: by['角色名稱'], race: by['種族'], title: by['稱號'], secondTitle: by['第二稱號'], arcana: by['當前秘法'],
    levels: [['等級', '當前秘法等級'], ['同步', '秘法同步等級'], ['覺醒', '秘法覺醒等級']].filter(([, k]) => by[k] !== '—').map(([label, k]) => `${label} ${by[k]}`),
    main: mainNumbers(model),
    facts: [critFact(model), ...arcana.highlights.flatMap((name) => HIGHLIGHTS[name](model))],
    rates: rates && briefRates(rates),
  };
}

export function renderOverview(model, ui) {
  const o = overviewOf(model);
  const note = (text) => (text ? `<small>${esc(text)}</small>` : '');
  return `<div class="g-overview"><div class="g-who"><div><span class="g-name">${esc(o.name)}</span> <span class="g-dim">${esc(o.race)}</span></div>
    <div>${esc(o.arcana)} <span class="g-dim">${esc(o.levels.join('・'))}</span></div></div>
    <div class="g-block g-two g-titles">${pair('稱號', o.title)}${pair('第二稱號', o.secondTitle)}</div>
    <div class="g-main">${o.main.map((m) => `<div><span>${esc(m.label)}</span><b>${esc(m.value)}</b>${note(m.partial)}</div>`).join('')}</div>
    ${o.facts.length ? `<div class="g-block g-facts">${o.facts.map((f) => (f.note ? `<div class="g-wide-fact">${pair(f.label, f.value, note(f.note))}</div>` : pair(f.label, f.value))).join('')}</div>` : ''}
    ${o.rates ? `<ul class="g-block g-brief" aria-label="相關技能倍率">${o.rates.map((r) => `<li>${skillName(ui, r.skill, r.name, 24)}<b>${esc(r.value)}${note(r.marks.join('・'))}</b></li>`).join('')}</ul>` : ''}</div>`;
}
