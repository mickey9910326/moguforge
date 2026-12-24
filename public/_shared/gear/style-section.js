// The section of an arcana with styles (styles.js), in the place of the table of rates.
import { esc, skillName } from './html.js';
import { shown } from './detail.js';
import { timeText } from './songs.js';

/** +44.26%, −68, 1251.9 or a dash. */
export const valueText = (value, { sign = '', unit = '' }) => (value === null ? '—' : `${sign}${shown(value)}${unit}`);

const partsText = ({ parts, unit }) => parts.map(([label, v], i) => (i && v < 0 ? `－${esc(label)} ${shown(-v)}` : `${i ? '＋' : ''}${esc(label)} ${shown(v)}`)).join('') + `＝<b>${shown(parts.reduce((n, [, v]) => n + v, 0))}${unit}</b>`;

function table({ id, caption, head, rows }, ui) {
  /** A number with nothing least to go with it takes the whole width. */
  const cells = (r) => (r.values.length > 1 && r.values[0] === null && r.values.at(-1) !== null ? `<td class="g-sum" colspan="${r.values.length}">${valueText(r.values.at(-1), r)}</td>` : r.values.map((v, i) => `<td${i === r.values.length - 1 ? ' class="g-sum"' : ''}>${valueText(v, r)}</td>`).join(''));
  const same = (r, i) => Boolean(r.stat) && rows[i - 1]?.skill === r.skill;
  return `<div class="g-scroll" data-keep-scroll="${id}" tabindex="0" role="region" aria-label="${esc(caption ?? '音樂增益')}"><table class="g-table g-effects"><thead><tr><th scope="col">${esc(caption ?? '技能')}</th>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr${same(r, i) ? ' class="g-same"' : ''}><th scope="row">${same(r, i) ? '' : skillName(ui, r.skill, r.name, 28)}${r.stat ? `<span class="g-stat">${esc(r.stat)}</span>` : ''}${r.note && r.note !== rows[i - 1]?.note ? `<small>${esc(r.note)}</small>` : ''}</th>${cells(r)}</tr>`).join('')}</tbody></table></div>`;
}

export function styleSection(style, ui, circles) {
  if (!style.key) return `<p class="g-dim">${esc(style.reason)}</p><p class="g-note">把治癒魔杖或樂器放在主手，或切換武器組，就會列出對應的數值。</p>`;
  const open = ui.isOpen('rateParts');
  const lasting = style.durations.length ? `<ul class="g-lines g-lasting" aria-label="持續時間">${style.durations.map((d) => `<li><span>${esc(d.name)}持續時間</span><b>${timeText(d.seconds)}</b></li>`).join('')}</ul>` : '';
  return `${style.tables.map((t) => table(t, ui)).join('')}${lasting}
    ${style.missing.length ? `<p class="g-note g-warn">不完整，缺：${esc(style.missing.join('、'))}。</p>` : ''}${style.assumed.length ? `<p class="g-note g-warn">代碼沒有這些技能的段位，假設是最高段位：${esc(style.assumed.join('、'))}。</p>` : ''}
    ${style.durations.length ? circles : ''}
    <button type="button" class="g-fold" data-fold="rateParts" aria-expanded="${open}">數值的組成</button>
    ${open ? `<ul class="g-note g-formulas" aria-label="數值的組成"><li>${esc(style.formula)}</li>${style.makeup.map((m) => `<li>${esc(m.name)}＝${partsText(m)}${m.note ? `（${esc(m.note)}）` : ''}</li>`).join('')}</ul>` : ''}
    <p class="g-note">${esc(style.notes.join(''))}</p><p class="g-note g-basis">算法依據台服的技能說明與玩家整理的計算方式，還沒和遊戲核對。未計入：${esc(style.leftOut.join('、'))}。</p>`;
}
