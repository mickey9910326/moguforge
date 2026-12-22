// The character at a glance. It only picks from the model, so its numbers are the ones of the sections below,
// and renderOverview() can stand alone (no fold, no input).
import { finalTotalText } from './final-damage.js';
import { esc, stat, statValue } from './html.js';
import { shown } from './detail.js';
import { critOf } from './crit.js';
import { oghamCombo, oghamList } from './bonuses.js';

/** The first three runes and their combination: { runes: [{ kind, name, level }], combo: { skill, name, points } }, or a text instead of combo. */
export function oghamFact(gear, data) {
  if (!Array.isArray(gear.ogham)) return { runes: [], text: '代碼沒有歐甘資料' };
  const runes = oghamList(gear, data).filter((o) => o.slot <= 3 && o.kind).sort((x, y) => x.slot - y.slot).map(({ kind, name, level }) => ({ kind, name: name ?? `#${kind}`, level }));
  if (!data.oghamCombos.length) return { runes, text: '讀不到遊戲資料' };
  const combo = oghamCombo(gear, data);
  return combo ? { runes, combo: { skill: combo.skill_id, name: combo.local_name.replace(/:\s*/, '：'), points: combo.rarity_point } } : { runes, text: '沒有組合' };
}

const statCell = (key) => ({ table: { totals } }) => [{ label: stat(key).label, value: statValue(totals, key), note: totals[key].partial }];

/** What `highlights` of an arcana can name: cells after the ones every arcana has. */
export const HIGHLIGHTS = {
  balance: statCell('balance'),
  armorPierce: statCell('armorPierce'),
  derived: ({ derived }) => derived.map((r) => ({ label: r.label, value: r.value === null ? '尚無法計算' : `${shown(r.value)}${r.unit}` })),
};

/** The rate that counts. What it comes from is in the stat panel; only what the code lacks is said here. */
function critFact({ crit }) {
  const { panel, value, cap } = critOf(crit);
  if (panel === null) return { label: '暴擊率', value: '—' };
  if (value === null) return { label: '暴擊率', value: `${shown(panel)}%`, note: '上限未知' };
  return { label: '暴擊率', value: `${shown(value)}%`, note: cap.missing.length ? `上限未含${cap.missing.join('、')}` : '' };
}

function circlesFact({ circles }) {
  if (!circles) return null;
  if (circles.chosen === null) return { text: '沒有使用' };
  return { lines: circles.sets[circles.chosen].cells.filter(Boolean).map((c) => [c.text ?? '讀不到的魔法陣', `${c.level} 級`]) };
}

/** Rows with the same short name are the hits of one use and are added up. An arcana skill has the number with its talent skill in it. */
function briefRates(rates) {
  const entries = new Map();
  for (const r of [...rates.filter((x) => x.borrowed), ...rates.filter((x) => !x.borrowed)]) {
    const name = r.short ?? r.name;
    if (!entries.has(name)) entries.set(name, { skill: r.skill, name, values: [], marks: new Set() });
    const { values, marks } = entries.get(name);
    values.push(r.borrowed ? r.combined : r.total);
    if (r.missing.length || r.borrowed?.missing.length) marks.add('不完整');
    if (r.assumedRank || r.borrowed?.rows.some((x) => x.assumedRank)) marks.add('假設段位');
  }
  return [...entries.values()].map(({ skill, name, values, marks }) => ({
    skill, name, value: values.includes(null) ? '—' : `${shown(values.reduce((a, b) => a + b, 0))}%`, marks: [...marks],
  }));
}

/** Everything the overview says, as plain data. rates is null for an arcana without rates, circles when the code has none. */
export function overviewOf(model) {
  const { info, arcana, rates, weapon, relics, ogham, table: { finalDamage } } = model;
  const by = Object.fromEntries(info.map((r) => [r.label, r.value]));
  const cells = (key) => statCell(key)(model);
  return {
    name: by['角色名稱'], race: by['種族'], arcana: by['當前秘法'], color: arcana.color, badge: model.badge, emblem: arcana.emblem,
    titles: [['主稱號', by['稱號']], ['第二稱號', by['第二稱號']]],
    levels: [['等級', '當前秘法等級'], ['同步', '秘法同步等級'], ['覺醒', '秘法覺醒等級']].filter(([, k]) => by[k] !== '—').map(([label, k]) => `${label} ${by[k]}`),
    main: arcana.headline.flatMap(cells),
    cells: [critFact(model), ...['critDamage', 'extraDamage', 'arcanaDamage'].flatMap(cells), ...arcana.highlights.flatMap((name) => HIGHLIGHTS[name](model))],
    final: [...finalDamage.map((f) => [f.name, `×${shown(1 + f.percent / 100)}`]), ...(finalDamage.length > 1 ? [['合計', finalTotalText(finalDamage)]] : [])],
    weapon, relics, ogham, circles: circlesFact(model),
    rates: rates && briefRates(rates),
  };
}

const part = (title, html) => `<section class="g-sec"><h3>${title}</h3>${html}</section>`;
const lines = (rows) => `<ul class="g-lines">${rows.map(([text, value]) => `<li><span>${esc(text)}</span><b>${esc(value)}</b></li>`).join('')}</ul>`;
const cell = (m) => `<div><span>${esc(m.label)}</span><b>${esc(m.value)}</b>${m.note ? `<small>${esc(m.note)}</small>` : ''}</div>`;

export function renderOverview(model, ui) {
  const o = overviewOf(model);
  const icon = (kind, id, size, fallback) => { const src = id && ui.img(kind, id); return src ? `<img class="g-icon" src="${esc(src)}" width="${size}" height="${size}" alt="" loading="lazy"${fallback ? ` data-fallback="${esc(fallback)}"` : ''}>` : ''; };
  /** The badge of the arcana, or the picture of its best known skill: page.js puts that in when the badge does not load. */
  const emblem = () => icon('arcana', o.badge, 36, o.emblem && ui.img('skill', o.emblem)) || icon('skill', o.emblem, 36);
  /** A picture and a number; page.js shows the name (title) when the picture does not load. */
  const mark = ({ kind, id, name, label, value, state = '' }) => `<li><span class="g-mark${state}" role="img" aria-label="${esc(label)}" title="${esc(label)}">${icon(kind, id, 32) || esc(name)}<b>${esc(value)}</b></span></li>`;
  const relics = o.relics.map((r) => mark({ kind: 'skill', id: r.skillId, name: r.name, label: `${r.name} ${r.level === null ? '等級不明' : `${r.level} 級`}`, value: r.level ?? '?', state: r.level === 0 ? ' g-off' : '' }));
  const { runes, combo, text } = o.ogham;
  const comboRow = combo ? `<div class="g-mark g-combo">${icon('skill', combo.skill, 32)}<b aria-label="合計 ${esc(combo.points)} 分">${esc(combo.points)}</b><span>${esc(combo.name)}</span></div>` : `<p class="g-dim">${esc(text)}</p>`;
  const runeRow = runes.map((r) => mark({ kind: 'ogham', id: r.kind, name: r.name, label: `${r.name} ${r.level} 級`, value: r.level, state: ' g-rune' }));
  const sub = (texts, cls = '') => `<div class="g-sub${cls}">${texts.map((t) => `<span>${esc(t)}</span>`).join('<i>・</i>')}</div>`;
  return `<div class="g-overview"${o.color ? ` style="--arcana: ${o.color}"` : ''}><div class="g-title">${emblem()}<div><div class="g-name">${esc(o.name)}</div>
      ${sub([o.arcana, o.race])}${o.levels.length ? sub(o.levels, ' g-levels') : ''}</div></div>
    <div class="g-main">${o.main.map(cell).join('')}</div>
    <div class="g-cells">${o.cells.map(cell).join('')}</div>
    ${o.final.length ? `<ul class="g-mults" aria-label="最終傷害">${o.final.map(([name, value]) => `<li><span>${esc(name)}</span><b>${esc(value)}</b></li>`).join('')}</ul>` : ''}
    <div class="g-halves"><div>
      ${part('稱號', lines(o.titles))}
      ${o.weapon ? part('主手武器', `<p>${esc(o.weapon.name)}</p>${o.weapon.upgrades ? `<small>${esc(o.weapon.upgrades)}</small>` : ''}`) : ''}
      ${relics.length ? part('遺物', `<ul class="g-marks">${relics.join('')}</ul>`) : ''}
      ${part('歐甘組合', `${comboRow}${runeRow.length ? `<ul class="g-marks">${runeRow.join('')}</ul>` : ''}`)}
      ${o.circles ? part('魔法陣', o.circles.lines ? lines(o.circles.lines) : `<p class="g-dim">${esc(o.circles.text)}</p>`) : ''}</div>
      ${o.rates ? part('技能倍率', `<ul class="g-tiles">${o.rates.map((r) => `<li>${icon('skill', r.skill, 36)}<span>${esc(r.name)}</span><b>${esc(r.value)}</b>${r.marks.length ? `<small>${esc(r.marks.join('・'))}</small>` : ''}</li>`).join('')}</ul>`) : ''}</div></div>`;
}
