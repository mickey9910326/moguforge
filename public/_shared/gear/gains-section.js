// The card of 提升效益 (gains.js): the amounts are typed, and page.js puts in anew only what is marked with data-live, so no input loses its focus.
import { shown } from './detail.js';
import { amountOf } from './gains.js';
import { esc } from './html.js';

/** Small gains have a digit more. */
const gainText = (v) => (v === null ? '—' : v === 0 ? '0' : `+${Math.abs(v) < 1 ? Math.round(v * 1000) / 1000 : shown(v)}`);

function levelText({ levels: { first, perLevel }, reforged }) {
  if (first === perLevel) return `每級 +${shown(perLevel)}`;
  return reforged.value > 0 ? `算在已有的細工上，每級 +${shown(perLevel)}；另外多一條時，第 1 級是 +${shown(first)}` : `第 1 級 +${shown(first)}，之後每級 +${shown(perLevel)}`;
}

function rowNote(r) {
  if (amountOf(r.id, r.text) === null) return [r.reforge ? `請填 1 到 ${r.most} 的整數` : `請填大於 0、最多 ${r.most} 的數字`, true];
  if (r.reforge && !r.levels) return ['缺細工每級的數值，算不出來', true];
  if (r.id !== 'int' || r.int === null) return [r.levels ? levelText(r) : '', false];
  const magic = r.magic ? `連帶魔法攻擊力 +${shown(r.magic)}` : '';
  if (r.capped) return [r.int ? `離上限只能再加 ${shown(r.int)}${magic && `，${magic}`}` : '智力已到上限', true];
  return [magic, false];
}

/** What the gear has now, in the unit of the input. */
function hasText(r) {
  if (r.reforge) return `目前${r.reforged.level === null ? '' : ` ${r.reforged.level} 級，`}回復量 +${shown(r.reforged.value)}${r.reforged.echo ? '（回音石）' : ''}`;
  return r.has.length ? `目前 ${r.has.map(({ name, value }) => `${name ? `${name} ` : ''}${shown(value)}${r.unit}`).join('、')}` : '';
}

function row(r, columns, plays) {
  const [note, warn] = rowNote(r);
  const id = `gear-gain-${r.id}`;
  const has = hasText(r);
  const label = r.id === 'play' ? `${r.label}（${plays.join('、')}）` : r.label;
  return `<tr role="row"><th scope="row" role="rowheader"><label for="${id}">${esc(label)}</label><span class="g-amount">+<input type="number" inputmode="${r.reforge ? 'numeric' : 'decimal'}" step="${r.reforge ? 1 : 'any'}" min="${r.reforge ? 1 : 0}" max="${r.most}" id="${id}" data-gain="${r.id}" value="${esc(r.text)}" aria-describedby="${id}-has ${id}-note"${
    amountOf(r.id, r.text) === null ? ' aria-invalid="true"' : ''}><i>${r.unit}</i></span><span class="g-gainnote" id="${id}-has">${has ? `<small>${esc(has)}</small>` : ''}</span><span class="g-gainnote" id="${id}-note" data-live>${note ? `<small${warn ? ' class="g-warn"' : ''}>${esc(note)}</small>` : ''}</span></th>${
    columns.map((c, i) => { const v = r.values ? r.values[i] : null; return `<td role="cell" data-name="${esc(nameOf(c))}"><span data-live><b${v ? '' : ' class="g-zero"'}>${gainText(v)}</b></span></td>`; }).join('')}</tr>`;
}

const nameOf = ({ name, stat }) => [name, stat].filter(Boolean).join(' ');

function table({ key, title, columns, now, rows, steps, missing, plays }) {
  const unit = key === 'music' ? '%' : '';
  return `<section class="g-gainpart"><h3>${title}</h3><div class="g-scroll" data-keep-scroll="gains-${key}" tabindex="0" role="region" aria-label="${title}的提升效益">
    <table class="g-table g-gaintable" role="table" style="--phone-columns: ${columns.length > 4 ? 3 : 2}"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">增加</th>${columns.map((c) => `<th scope="col" role="columnheader">${esc(c.name)}${c.stat ? `<br>${esc(c.stat)}` : ''}</th>`).join('')}</tr></thead>
    <tbody role="rowgroup"><tr role="row" class="g-gainnow"><th scope="row" role="rowheader">目前</th>${columns.map((c, i) => `<td role="cell" data-name="${esc(nameOf(c))}">${now[i] === null ? '—' : `${shown(now[i])}${unit}`}</td>`).join('')}</tr>
    ${rows.map((r) => row(r, columns, plays)).join('')}</tbody></table></div>
    ${steps.length ? `<ul class="g-lines">${steps.map((s) => `<li><span>${esc(s.name)} ${s.from} → ${s.to}</span><b>${s.add === null ? '加再多也不夠' : `治癒效果再 +${shown(s.add)}%`}</b></li>`).join('')}</ul>` : ''}
    <div data-live>${missing.length ? `<p class="g-note g-warn">不完整，缺：${esc(missing.join('、'))}。</p>` : ''}</div></section>`;
}

/** What the numbers of the card are of; the same cases as the tiles of the overview. */
function caseText(p) {
  if (p.key === 'music') return `音樂是${p.plays.join('、')}${p.buffs ? '，含勾選的自訂增益' : ''}。`;
  const strong = p.columns.filter((c) => ['hand', 'echo'].includes(c.key)).map((c) => c.name).join('與');
  return `治癒與破防是沒有增益、沒有暴擊時的最大值${p.warm ? `，${strong}是溫度 ${p.warm} 層` : ''}。破防禦與破保護是 5 層合計、進位前的數值；遊戲會無條件進位，所以另外列出治癒效果再加多少才會多 1（以 0.1% 為單位）。`;
}

export const gainsSection = (parts) => `${parts.map(table).join('')}<p class="g-note">${esc(parts.map(caseText).join(''))}只是試算，沒有檢查遊戲裡能不能加到這麼多。</p>`;
