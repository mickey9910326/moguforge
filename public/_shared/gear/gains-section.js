// The card of 提升效益 (gains.js): the amounts are typed, and page.js puts in anew only what is marked with data-live, so no input loses its focus.
import { shown } from './detail.js';
import { amountOf, mostOf } from './gains.js';
import { esc } from './html.js';
import { LIMIT_KINDS } from './limits.js';

/** Small gains have a digit more. */
const gainText = (v) => (v === null ? '—' : v === 0 ? '0' : `${v < 0 ? '−' : '+'}${Math.abs(v) < 1 ? Math.round(Math.abs(v) * 1000) / 1000 : shown(Math.abs(v))}`);

function levelText({ levels: { first, perLevel }, reforged }) {
  if (first === perLevel) return `每級 +${shown(perLevel)}`;
  return reforged.value > 0 ? `每級 +${shown(perLevel)}；新的一條從 +${shown(first)} 起` : `第 1 級 +${shown(first)}，之後每級 +${shown(perLevel)}`;
}

function rowNote(r) {
  if (amountOf(r.id, r.text) === null) return [r.reforge ? `請填 1 到 ${r.most} 的整數` : `請填大於 0、最多 ${r.most} 的數字`, true];
  if (r.reforge && !r.levels) return ['缺細工每級的數值，算不出來', true];
  if (r.id !== 'int' || r.int === null) return [r.levels ? levelText(r) : '', false];
  const magic = r.magic ? `連帶魔法攻擊力 +${shown(r.magic)}` : '';
  if (r.capped) return [r.int ? `離上限只能再加 ${shown(r.int)}${magic && `，${magic}`}` : '智力已到上限', true];
  return [magic, false];
}

const nameOf = ({ name, stat }) => [name, stat].filter(Boolean).join(' ');
/** The columns are told apart by their colours too (.g-c0 and on). A row of limits.js has a second line: what each % or level is worth. */
const eachText = (r, i) => (r.group === 'top' ? `<small${r.each[i] ? '' : ' class="g-zero"'}>${r.each[i] === null ? '&nbsp;' : gainText(r.each[i])}</small>` : '');
const worthCells = (r, columns, picked) => columns.map((c, i) => { const v = r.values ? r.values[i] : null; return `<td role="cell" class="g-c${i}${i === picked ? ' g-picked' : ''}"><span data-live><b${v && (r.group === 'top' || r.on) ? '' : ' class="g-zero"'}>${gainText(v)}</b>${eachText(r, i)}</span></td>`; }).join('');
/** What is at its most has nothing to tick until it is moved. */
const box = (r, label) => `<input type="checkbox" data-try="${esc(r.id)}"${r.on ? ' checked' : ''}${r.group === 'top' && r.atMost && !r.on ? ' disabled' : ''} aria-label="${esc(label)}">`;
const changeTag = (r) => (r.changed ? `<em class="g-change">${r.own ? '試著拿掉' : '試著加上'}</em>` : '');
const opened = (r) => `<tr role="row"${r.steps?.length > 1 && !r.choice ? ` data-steps="${esc(r.id)}"` : ''}${r.changed ? ' class="g-changed"' : ''}><th scope="row" role="rowheader">`;

const CHEVRON = { '-1': 'M10 3.5 5.5 8l4.5 4.5', 1: 'M6 3.5 10.5 8 6 12.5' };
const chevron = (by) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${CHEVRON[by]}"/></svg>`;
/** Two arrows to pick how far; not disabled at the ends, or the focus would be lost there. */
function stepper(r) {
  const { id, name, steps, place } = r;
  const over = place >= mostOf(r) && place < steps.length - 1; // what comes next needs a broken limit
  const button = (by, label, end) => `<button type="button" data-step="${esc(id)}|${by}"${by > 0 && over ? ' class="g-over"' : ''} aria-label="${esc(name)}${label}"${end ? ' aria-disabled="true"' : ''}>${chevron(by)}</button>`;
  return `<span class="g-stepper" role="group" aria-label="${esc(name)}要到多少">${button(-1, '少一級', place === 0)}<output${steps[place].over ? ' class="g-over"' : ''}>${esc(steps[place].label)}</output>${button(1, over ? '多一級，要突破' : '多一級', place === steps.length - 1)}</span>`;
}

/** A title is picked from a list, the most first. */
const choice = ({ id, name, steps, place, at }) => `<select class="g-choice" data-pick="${esc(id)}" aria-label="${esc(name)}">${steps.map((s, i) => `<option value="${i}"${i === place ? ' selected' : ''}>${esc(s.label)}${i === at && s.label !== '現況' ? '・目前' : ''}</option>`).reverse().join('')}</select>`;

const INFO = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.3v4M8 4.6v.1"/></svg>';
/** What needs more words is told when the icon is pointed at or tapped. */
const info = (text) => (text ? `<button type="button" class="g-info" aria-label="${esc(text)}" data-tip="${esc(text)}">${INFO}</button>` : '');
const noteOf = (r) => [r.group === 'top' ? '' : r.text, r.note, r.steps?.at(-1).over ? `突破最高 ${r.steps.at(-1).goal}` : '', r.guess ? '上限是推定' : ''].filter(Boolean).join('；');
/** Where the gear has a source from, place by place, below the same icon. */
function sourceInfo(r) {
  const id = `gear-tip-${r.id}`;
  const lines = r.details.map(({ name, lines: list }) => `${name ? `<strong>${esc(name)}</strong>` : ''}<dl>${list.map(([where, much]) => `<div${/^沒有/.test(much) ? ' class="g-none"' : ''}><dt>${esc(where)}</dt><dd>${esc(much)}</dd></div>`).join('')}</dl>`).join('');
  return `<button type="button" class="g-info" aria-label="${esc(r.name)}的來源" aria-describedby="${esc(id)}">${INFO}</button><div class="g-tip" role="tooltip" id="${esc(id)}">${lines}${noteOf(r) ? `<p>${esc(noteOf(r))}</p>` : ''}</div>`;
}

const limit = (big, small = '') => `<td role="cell" class="g-lim">${esc(big)}${[small].flat().filter(Boolean).map((s) => `<small>${esc(s)}</small>`).join('')}</td>`;
/** Several values, such as those of two gears: the first one, and the others below it. */
const limitOf = (values) => limit(values[0], values.slice(1));
/** A step in a cell: a level has what it gives below it. */
function stepCell(r, i) {
  const { label, goal, short } = r.steps[i];
  if (r.choice) return limitOf((i === r.at ? r.now : short).split('、'));
  if (label === '現況') return limitOf(r.from.split('、'));
  return limit(label, goal.replace(label, '').replace(/\s+/g, ' ').trim());
}
/** What the gear has of a source and the most there is. */
function limitCells(r) {
  if (r.group !== 'top') return limit(r.atMost ? '有' : '沒有') + limit('—');
  return stepCell(r, r.at) + (r.fixed ? limit('—') : stepCell(r, r.atMost ? r.at : mostOf(r)));
}
/** The same of what is typed, which has no most. Which value is of what is told by the icon. */
function hasCells(r) {
  if (r.reforge) return (r.reforged.level === null ? limit(`+${shown(r.reforged.value)}`) : limit(`${r.reforged.level} 級`, `${r.reforged.echo ? '回音石 ' : ''}+${shown(r.reforged.value)}`)) + limit('—');
  return limitOf(r.has.length ? r.has.map(({ value }) => `${shown(value)}${r.unit}`) : ['—']) + limit('—');
}
/** hasCells() in words. */
function hasText(r) {
  if (r.reforge) return `目前${r.reforged.level === null ? '' : ` ${r.reforged.level} 級，`}回復量 +${shown(r.reforged.value)}${r.reforged.echo ? '（回音石）' : ''}`;
  return r.has.length ? `目前 ${r.has.map(({ name, value }) => `${name ? `${name} ` : ''}${shown(value)}${r.unit}`).join('、')}` : '';
}
const moveCell = (inner = '') => `<td role="cell" class="g-move">${inner}</td>`;

/** .g-told is for a narrow card, which has no room for the cells of the limits. */
const thing = (r, columns, picked) => `${opened(r)}<div class="g-named"><label class="g-thing"${r.full ? ` title="${esc(r.full)}"` : ''}>${box(r, r.name)}<span>${esc(r.name)}${r.tag ? `<em class="g-change g-full">${r.tag}</em>` : ''}${r.group === 'top' && r.text ? `<small class="g-told">${esc(r.text)}</small>` : ''}</span></label>${r.details?.length ? sourceInfo(r) : info(noteOf(r))}</div></th>${limitCells(r)}${moveCell(r.choice ? choice(r) : r.steps?.length > 1 ? stepper(r) : r.group === 'top' ? '' : changeTag(r))}${worthCells(r, columns, picked)}</tr>`;

function amountRow(r, columns, plays, picked) {
  const [note, warn] = rowNote(r);
  const id = `gear-gain-${r.id}`;
  const label = r.id === 'play' ? `${r.label}（${plays.join('、')}）` : r.label;
  const details = r.has.length > 1 ? [{ name: '', lines: r.has.map(({ name, value }) => [name, `${shown(value)}${r.unit}`]) }] : null;
  const arrow = (by, text) => `<button type="button" data-gainstep="${r.id}|${by}" aria-label="${esc(label)}${text}">${chevron(by)}</button>`;
  return `${opened(r)}<div class="g-named"><div class="g-thing">${box(r, `加上${label}`)}<span><label for="${id}">${esc(label)}</label><small class="g-told">${esc(hasText(r))}</small><span id="${id}-note" data-live>${note ? `<small${warn ? ' class="g-warn"' : ''}>${esc(note)}</small>` : ''}</span></span></div>${details ? sourceInfo({ id: r.id, name: label, group: 'top', details }) : ''}</div></th>${hasCells(r)}${moveCell(`<span class="g-stepper" role="group" aria-label="${esc(label)}要加多少">${arrow(-1, '少一點')}<span class="g-amount">+<input type="number" inputmode="${r.reforge ? 'numeric' : 'decimal'}" step="${r.reforge ? 1 : 'any'}" min="${r.reforge ? 1 : 0}" max="${r.most}" id="${id}" data-gain="${r.id}" value="${esc(r.text)}" aria-describedby="${id}-note"${
    amountOf(r.id, r.text) === null ? ' aria-invalid="true"' : ''}>${r.unit}</span>${arrow(1, '多一點')}</span>`)}${worthCells(r, columns, picked)}</tr>`;
}

/** How the sources of limits.js are listed. */
const VIEWS = [['zones', '可提升、已達上限分開'], ['kinds', '全部依種類'], ['amount', '依提升量']];
function table(p, ui) {
  const { key, title, columns, now, after, gained, sources, rows, steps, missing, plays, changes, canSave } = p;
  const picked = Math.min(ui.gainColumn?.[key] ?? 0, columns.length - 1);
  const number = (v, c) => (v === null ? '—' : `${shown(v)}${c.unit ?? (key === 'music' ? '%' : '')}`);
  const blank = '<td role="cell" class="g-lim"></td>'.repeat(2) + moveCell();
  const head = (text, note = '') => `<tr role="row" class="g-gaingroup"><th role="rowheader" colspan="${columns.length + 4}">${text}${note && `<small>${note}</small>`}</th></tr>`;
  const things = (list) => list.map((r) => thing(r, columns, picked)).join('');
  const [tops, most] = [sources.filter((r) => !r.atMost), sources.filter((r) => r.atMost)];
  const view = VIEWS.some(([id]) => id === ui.gainView) ? ui.gainView : VIEWS[0][0];
  const byKind = (list, tag) => LIMIT_KINDS.map((kind) => [kind, list.filter((r) => r.kind === kind)]).filter(([, l]) => l.length)
    .map(([kind, l]) => `<tr role="row" class="g-gainkind"><th role="rowheader" colspan="${columns.length + 4}">${kind}</th></tr>${things(tag ? l.map((r) => (r.atMost && r.group === 'top' && !r.fixed ? { ...r, tag } : r)) : l)}`).join('');
  const hint = '左右箭頭從現況調整，稱號用選的、只列有相關效果的，勾選直接拉滿，紅色箭頭再往上是細工突破；小字是每 1% 或每級的差';
  // A folded group says when something in it was changed.
  const foldOf = (group, heading, list, names = '') => {
    if (!list.length) return '';
    const fold = `gains-${key}-${group}`;
    const open = ui.isOpen(fold);
    const changed = list.filter((r) => r.changed).length;
    return `<tr role="row" class="g-gaingroup"><th role="rowheader" colspan="${columns.length + 4}"><button type="button" class="g-fold" data-fold="${fold}" aria-expanded="${open}">${heading}（${list.length} 項${changed ? `，改了 ${changed} 項` : ''}）</button>${!open && names ? `<small>${esc(names)}</small>` : ''}</th></tr>${open ? things(list) : ''}`;
  };
  const LISTS = {
    zones: () => (tops.length ? head('可提升', hint) + byKind(tops) : '') + (most.length ? head('已達上限', tops.length ? '' : hint) + byKind(most) : ''),
    kinds: () => head('全部來源', hint) + byKind(ui.gainMost === false ? sources.filter((r) => !r.atMost || r.changed) : sources, '已達上限'),
    amount: () => (tops.length ? head('可提升', `${hint}；依拉滿時的${esc(nameOf(columns[picked]))}由多到少`) + things([...tops].sort((a, b) => (b.order[picked] ?? 0) - (a.order[picked] ?? 0))) : '') + foldOf('full', '已達上限', most, most.map((r) => r.name).join('、')),
  };
  return `<section class="g-gainpart" aria-label="${title}">
    <div class="g-gainviews">${sources.length ? `<label>顯示方式<select data-gainview>${VIEWS.map(([id, name]) => `<option value="${id}"${id === view ? ' selected' : ''}>${name}</option>`).join('')}</select></label>` : ''}${sources.length && view === 'kinds' ? `<label class="g-gainmost"><input type="checkbox" data-gainmost${ui.gainMost === false ? '' : ' checked'}>顯示已達上限的（${most.length} 項）</label>` : ''}
    <label class="g-gainpick${view === 'amount' ? ' g-gainsort' : ''}">${view === 'amount' ? '依哪個數字排' : '每項看'}<select data-gaincol="${key}">${columns.map((c, i) => `<option value="${i}"${i === picked ? ' selected' : ''}>${esc(nameOf(c))}</option>`).join('')}</select></label></div>
    <div class="g-gainbox"><table class="g-table g-gaintable" role="table" style="--phone-columns: ${columns.length > 4 ? 3 : 2}"><thead role="rowgroup"><tr role="row" class="g-gainhead"><td role="cell"></td><th scope="col" role="columnheader" class="g-lim">現在</th><th scope="col" role="columnheader" class="g-lim">最高</th>${moveCell()}${columns.map((c, i) => `<th scope="col" role="columnheader" class="g-c${i}">${esc(c.name)}${info(c.full)}${c.stat ? `<br>${esc(c.stat)}` : ''}</th>`).join('')}</tr>
    <tr role="row" class="g-gainnow"><th scope="row" role="rowheader">現況</th>${blank}${columns.map((c, i) => `<td role="cell">${number(now[i], c)}</td>`).join('')}</tr>
    <tr role="row" class="g-gainafter"><th scope="row" role="rowheader">修改後</th>${blank}${columns.map((c, i) => `<td role="cell" class="g-c${i}" data-name="${esc(nameOf(c))}">${info(c.full)}<span data-live>${number(after[i], c)}<small${gained[i] < 0 ? ' class="g-warn"' : ''}>${gained[i] ? gainText(gained[i]) : ''}</small></span></td>`).join('')}</tr>
    <tr role="row" class="g-gainmore"><th scope="row" role="rowheader">增減</th>${blank}${columns.map((c, i) => `<td role="cell" class="g-c${i}"><span data-live><b class="${gained[i] < 0 ? 'g-warn' : gained[i] ? '' : 'g-zero'}">${gainText(gained[i])}</b></span></td>`).join('')}</tr></thead>
    <tbody role="rowgroup">${sources.length ? LISTS[view]() : ''}
    ${head('自己填', '例如多一點細工或賦予，用箭頭調整或直接輸入數字')}${rows.map((r) => amountRow(r, columns, plays, picked)).join('')}</tbody></table></div>
    <div class="g-gainfoot" data-live><span>${changes ? `和現況不同：${changes} 項` : '和現況相同'}</span><button type="button" class="btn line" data-act="gain-undo"${changes ? '' : ' disabled'}>還原</button>${key === 'music' ? `<button type="button" class="btn line" data-act="gain-save"${canSave ? '' : ' disabled'} title="精靈龍、娃娃包、藥水與喇叭的勾選會存成現況，綜合資訊跟著變">存成我的現況</button>` : ''}</div>
    <div data-live>${steps.length ? `<ul class="g-lines">${steps.map((s) => `<li><span>${esc(nameOf(s))} ${s.from} → ${s.to}</span><b>${s.add === null ? '加再多也不夠' : `治癒效果再 +${shown(s.add)}%`}</b></li>`).join('')}</ul>` : ''}${missing.length ? `<p class="g-note g-warn">不完整，缺：${esc(missing.join('、'))}。</p>` : ''}</div></section>`;
}

const limitText = (p) => `各來源的上限依遊戲資料${p.sources.some((r) => r.guess) ? '，說明裡寫「推定」的除外' : ''}。`;
/** What the numbers of the card are of; the same cases as the tiles of the overview. */
function caseText(p) {
  if (p.key === 'music') return `音樂是${p.plays.join('、')}。精靈龍、娃娃包、藥水與喇叭代碼看不出來，請自己勾；按「存成我的現況」後綜合資訊才會跟著變。裝備與稱號等來源以代碼為準，只能試算。${limitText(p)}`;
  const strong = p.columns.filter((c) => ['hand', 'echo'].includes(c.key)).map((c) => c.name).join('與');
  const all = p.columns.some((c) => c.stat?.endsWith('全開')) ? '「全開」是淨化的鼓動與精靈武器實體化都開著' : '';
  return `現況是沒有增益、沒有暴擊時的最大值${p.warm ? `，${strong}是溫度 ${p.warm} 層` : ''}。音波破保是音波的洗禮 5 層合計減少的保護${all ? `，${all}` : ''}，是進位前的數值；遊戲會無條件進位，所以另外列出修改後治癒效果再加多少才會多 1（以 0.1% 為單位）。${limitText(p)}`;
}

/** The part the card is on. */
export const shownPart = (parts, ui) => parts.find((p) => p.key === ui.gainTab) ?? parts[0];

export function gainsSection(parts, ui) {
  const now = shownPart(parts, ui);
  const tabs = parts.length > 1 ? `<div class="g-gaintabs" role="group" aria-label="看哪一類">${parts.map((p) => `<button type="button" class="btn line" data-gaintab="${p.key}" aria-pressed="${p === now}">${p.title}</button>`).join('')}</div>` : '';
  return `${tabs}${table(now, ui)}<p class="g-note">${esc(caseText(now))}每一項的數字是在目前勾選下，有它和沒有它的差。只是試算，「自己填」沒有檢查遊戲裡能不能加到這麼多。</p>`;
}
