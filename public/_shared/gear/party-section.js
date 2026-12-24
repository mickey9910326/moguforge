// The section of an arcana with parts for its party (party.js), in the place of the table of rates.
import { fromLine } from './doubts.js';
import { esc, skillName } from './html.js';
import { shown } from './detail.js';
import { timeText } from './songs.js';

/** +44.26%, −68, 1251.9 or a dash. */
export const valueText = (value, { sign = '', unit = '' }) => (value === null ? '—' : `${sign}${shown(value)}${unit}`);

/** Which gear a part is worked out with, and that the stat panel shows another one. */
export const partFrom = (from) => fromLine({ ...from, hands: from.weaponSet, note: from.lacks.length ? `這組另外缺：${from.lacks.join('、')}` : '', apart: from.apart });

const partsText = ({ parts, unit }) => parts.map(([label, v], i) => (i && v < 0 ? `－${esc(label)} ${shown(-v)}` : `${i ? '＋' : ''}${esc(label)} ${shown(v)}`)).join('') + `＝<b>${shown(parts.reduce((n, [, v]) => n + v, 0))}${unit}</b>`;

/** One number, or the least and the most of it, which a phone may put on two lines. */
const cellText = (v, r) => (!Array.isArray(v) ? valueText(v, r) : v.includes(null) ? '—' : v.map((x) => valueText(x, r)).join('～<wbr>'));

function table({ id, caption, head, sums = [head.length - 1], rows }, ui) {
  const cells = (r) => r.values.map((v, i) => `<td${sums.includes(i) ? ' class="g-sum"' : ''}>${cellText(v, r)}</td>`).join('');
  const same = (r, i) => Boolean(r.stat) && rows[i - 1]?.skill === r.skill;
  return `<div class="g-scroll" data-keep-scroll="${id}" tabindex="0" role="region" aria-label="${esc(caption ?? '音樂增益')}"><table class="g-table g-effects"><thead><tr><th scope="col">${esc(caption ?? '技能')}</th>${head.map((h) => `<th scope="col">${esc(h).replace('\n', '<br>')}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr${same(r, i) ? ' class="g-same"' : ''}><th scope="row">${same(r, i) ? '' : r.skill === null ? esc(r.name) : skillName(ui, r.skill, r.name, 28)}${r.stat ? `<span class="g-stat">${esc(r.stat)}</span>` : ''}${r.note && r.note !== rows[i - 1]?.note ? `<small>${esc(r.note)}</small>` : ''}</th>${cells(r)}</tr>`).join('')}</tbody></table></div>`;
}

function block(part, ui, circles) {
  const { key, title, from } = part;
  if (!from) return `<section class="g-party"><h3>${esc(title)}</h3><p class="g-dim">${esc(part.reason)}</p></section>`;
  const { tables, durations, missing, assumed, formula, makeup, notes, leftOut, checked } = part;
  const open = ui.isOpen(`${key}Parts`);
  const lasting = durations.length ? `<ul class="g-lines g-lasting" aria-label="持續時間">${durations.map((d) => `<li><span>${esc(d.name)}持續時間</span><b>${timeText(d.seconds)}</b></li>`).join('')}</ul>` : '';
  return `<section class="g-party"><h3>${esc(title)}</h3>${partFrom(from)}
    ${tables.map((t) => table(t, ui)).join('')}${lasting}
    ${missing.length ? `<p class="g-note g-warn">不完整，缺：${esc(missing.join('、'))}。</p>` : ''}${assumed.length ? `<p class="g-note g-warn">代碼沒有這些技能的段位，假設是最高段位：${esc(assumed.join('、'))}。</p>` : ''}
    ${durations.length ? circles : ''}
    <button type="button" class="g-fold" data-fold="${key}Parts" aria-expanded="${open}">數值的組成</button>
    ${open ? `<ul class="g-note g-formulas" aria-label="數值的組成"><li>${esc(formula)}</li>${makeup.map((m) => `<li>${esc(m.name)}＝${partsText(m)}${m.note ? `（${esc(m.note)}）` : ''}</li>`).join('')}</ul>` : ''}
    <p class="g-note">${esc(notes.join(''))}未計入：${esc(leftOut.join('、'))}。${esc(checked)}</p></section>`;
}

export const partySection = (party, ui, circles) => `<div class="g-parties">${party.map((part) => block(part, ui, circles)).join('')}</div>
  <p class="g-note g-basis">算法依據台服的技能說明與玩家整理的計算方式。</p>`;
