// The character at a glance. It only picks from the model, so its numbers are the ones of the sections below,
// and renderOverview() can stand alone (no fold; the only input is data-buff). What gear a number is of is only said in those sections.
import { titleName } from './basic.js';
import { esc, stat, statValue } from './html.js';
import { shown } from './detail.js';
import { critOf } from './crit.js';
import { oghamCombo, oghamList } from './bonuses.js';
import { valueText } from './party-section.js';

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

const sharpnessFact = ({ sharpness }) => ({ label: '銳利', value: sharpness ? shown(sharpness.value) : '—', note: sharpness ? '' : '代碼沒有主手的銳利' });

function circlesFact({ circles }) {
  if (!circles) return null;
  if (circles.chosen === null) return { text: '沒有使用' };
  return { lines: circles.sets[circles.chosen].cells.filter(Boolean).map((c) => [c.text ?? '讀不到的魔法陣', `${c.level} 級`]) };
}

/** Whether a row of bestRates() has to say which gear it is of: not when it can only be the one the stat panel shows. */
export const tellsFrom = ({ from, choices }, weaponSet) => Boolean(from) && (choices > 1 || !from.worn || from.weaponSet !== weaponSet);

/** Rows with the same short name are the hits of one use and are added up. An arcana skill has the number with its talent skill in it. */
function briefRates(all) {
  const entries = new Map();
  const rates = all.filter((r) => r.brief);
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

/** A number of `figures` of an arcana. */
const figureCell = (f) => ({
  label: f.label, value: f.value === null ? '—' : `${shown(f.value)}${f.unit}`,
  note: [f.missing.length && `缺${f.missing.join('、')}`, f.note].filter(Boolean).join('・'),
});

/** The titles worn, or those of the gear the arcana wants them of. */
function titlesOf({ figures, data }, by) {
  const f = figures?.find((x) => x.forGear && x.titles);
  const [first, second] = f ? [f.titles.titleId, f.titles.optionTitleId].map((id) => titleName(id, data)) : [by['稱號'], by['第二稱號']];
  return [['主稱號', first], ['第二稱號', second]];
}

/** Everything the overview says, as plain data. rates is null for an arcana without rates, circles when the code has none, party for an arcana without parts. */
export function overviewOf(model) {
  const { info, arcana, rates, party, figures, relics, ogham, buffs } = model;
  const by = Object.fromEntries(info.map((r) => [r.label, r.value]));
  const cells = (key) => statCell(key)(model);
  return {
    name: by['角色名稱'], race: by['種族'], arcana: by['當前秘法'], color: arcana.color, badge: model.badge, emblem: arcana.emblem,
    titles: titlesOf(model, by),
    levels: [['等級', '當前秘法等級'], ['同步', '秘法同步等級'], ['覺醒', '秘法覺醒等級']].filter(([, k]) => by[k] !== '—').map(([label, k]) => `${label} ${by[k]}`),
    main: figures ? figures.map(figureCell) : arcana.headline.flatMap(cells),
    cells: figures ? [] : [critFact(model), ...['critDamage', 'extraDamage', 'arcanaDamage'].flatMap(cells), ...arcana.highlights.flatMap((name) => HIGHLIGHTS[name](model)), sharpnessFact(model)],
    weapon: figures?.find((f) => f.forGear)?.weapon ?? model.weapon, relics, ogham, circles: circlesFact(model), party, buffs,
    rates: rates && briefRates(rates), ratesNote: arcana.korean ? '算法依據韓服工具，還沒和實際傷害核對。' : '',
  };
}

const part = (title, html) => `<section class="g-sec"><h3>${title}</h3>${html}</section>`;
const lines = (rows) => `<ul class="g-lines">${rows.map(([text, value]) => `<li><span>${esc(text)}</span><b>${esc(value)}</b></li>`).join('')}</ul>`;
const cell = (m) => `<div><span>${esc(m.label)}</span><b>${esc(m.value)}</b>${m.note ? `<small>${esc(m.note)}</small>` : ''}</div>`;

/** Whether white text on the title bar has less contrast than 4.5. The bar is 74% of the colour with black, see .g-title;
 * a brighter one gets .g-bright, the full colour with dark text. */
export function isBright(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255 * 0.74).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) < 4.5;
}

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
  const tile = (skill, name, value, marks) => `<li>${icon('skill', skill, 36)}<span>${esc(name)}</span><b>${esc(value)}</b>${marks.length ? `<small>${esc(marks.join('・'))}</small>` : ''}</li>`;
  /** What a part gives the party, in the place of the rates, or why nothing can be said. The gears it comes from are not told apart. */
  const partyPart = ({ title, groups, reason }) => part(title, groups.length ? `<ul class="g-tiles">${groups.flatMap((g) => g.tiles).map((t) => tile(t.skill, t.name, valueText(t.value, t), t.marks)).join('')}</ul>
    ${groups.some((g) => g.missing.length) ? `<p class="g-note g-warn">不完整，缺：${esc([...new Set(groups.flatMap((g) => g.missing))].join('、'))}</p>` : ''}` : `<p class="g-dim">${esc(reason)}</p>`);
  /** The buffs of the songs the player ticks (song-buffs.js), above the songs so their numbers are in sight. */
  const box = (b) => `<label${b.full ? ` title="${esc(b.full)}"` : ''}><input type="checkbox" data-buff="${b.id}"${b.on ? ' checked' : ''}><span>${esc(b.name)}</span><small>${esc(b.text)}${b.inCode ? '・代碼已有' : ''}</small></label>`;
  const buffPart = (list) => part('自訂增益', `<div class="g-buffs">${list.map(({ kind, buffs }) => `<div role="group" aria-label="${esc(kind)}">${buffs.map(box).join('')}</div>`).join('')}</div>`);
  const sub = (texts, cls = '') => `<div class="g-sub${cls}">${texts.map((t) => `<span>${esc(t)}</span>`).join('<i>・</i>')}</div>`;
  return `<div class="g-overview"${o.color ? ` style="--arcana: ${o.color}"` : ''}><div class="g-title${o.color && isBright(o.color) ? ' g-bright' : ''}">${emblem()}<div><div class="g-name">${esc(o.name)}</div>
      ${sub([o.arcana, o.race])}${o.levels.length ? sub(o.levels, ' g-levels') : ''}</div></div>
    <div class="g-main${o.cells.length ? '' : ' g-figures'}">${o.main.map(cell).join('')}</div>
    ${o.cells.length ? `<div class="g-cells">${o.cells.map(cell).join('')}</div>` : ''}
    <div class="g-halves"><div>
      ${part('稱號', lines(o.titles))}
      ${o.weapon ? part('主手武器', `<p>${esc(o.weapon.name)}</p>${o.weapon.upgrades ? `<small>${esc(o.weapon.upgrades)}</small>` : ''}`) : ''}
      ${relics.length ? part('遺物', `<ul class="g-marks">${relics.join('')}</ul>`) : ''}
      ${part('歐甘組合', `${comboRow}${runeRow.length ? `<ul class="g-marks">${runeRow.join('')}</ul>` : ''}`)}
      ${o.circles ? part('魔法陣', o.circles.lines ? lines(o.circles.lines) : `<p class="g-dim">${esc(o.circles.text)}</p>`) : ''}</div>
      ${o.rates ? part('技能倍率', `<ul class="g-tiles">${o.rates.map((r) => tile(r.skill, r.name, r.value, r.marks)).join('')}</ul>${o.ratesNote ? `<p class="g-note">${o.ratesNote}</p>` : ''}`) : ''}${o.party ? `<div>${o.buffs ? buffPart(o.buffs) : ''}${o.party.map(partyPart).join('')}</div>` : ''}</div></div>`;
}
