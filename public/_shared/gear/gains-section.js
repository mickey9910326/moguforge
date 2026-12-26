// The card of 提升效益 (gains.js): the amounts are typed, and page.js puts in anew only what is marked with data-live, so no input loses its focus.
import { shown } from './detail.js';
import { amountOf, isZero, mostOf } from './gains.js';
import { DOLLS } from './dolls.js';
import { dollsSection } from './dolls-section.js';
import { esc } from './html.js';
import { BUFF_KIND, LIMIT_KINDS, NONE } from './limits.js';
import { valueText } from './party-section.js';
import { timeText } from './songs.js';

/** Small gains have a digit more. */
const gainText = (v) => (v === null ? '—' : v === 0 ? '0' : `${v < 0 ? '−' : '+'}${Math.abs(v) < 1 ? Math.round(Math.abs(v) * 1000) / 1000 : shown(Math.abs(v))}`);

/** What a level of the reforge and of the rune gives, and how many levels of the one are one of the other. */
function levelText({ levels, runeStep }) {
  const reforge = levels && `細工每級 +${shown(levels.perLevel)}${levels.first === levels.perLevel ? '' : `（第 1 級 +${shown(levels.first)}）`}`;
  return [reforge, runeStep && `歐甘每級 +${shown(runeStep)}`, reforge && runeStep && `細工 1 級＝歐甘 ${shown(levels.perLevel / runeStep)} 級`].filter(Boolean).join('；');
}

function rowNote(r) {
  if (r.zero) return ['', false];
  if (amountOf(r.id, r.text) === null) return [`請填 0 到 ${r.most} 的數字`, true];
  if (r.id !== 'int' || r.int === null) return ['', false];
  const magic = r.magic ? `連帶魔法攻擊力 +${shown(r.magic)}` : '';
  if (r.capped) return [r.int ? `離上限只能再加 ${shown(r.int)}${magic && `，${magic}`}` : '智力已到上限', true];
  return [magic, false];
}

const nameOf = ({ name, stat }) => [name, stat].filter(Boolean).join(' ');
/** The columns are told apart by their colours too (.g-c0 and on). Those with arrows have a second line: what one more click gives. */
const UNIT = { wonder: '%', seconds: ' 秒' };
const withUnit = (v, r) => `${gainText(v)}${v ? UNIT[r.metric] ?? '' : ''}`;
const eachText = (r, i) => (r.click ? `<small${r.click[i] ? '' : ' class="g-zero"'}>${r.click[i] === null ? '&nbsp;' : withUnit(r.click[i], r)}</small>` : '');
const worthCells = (r, columns, picked) => columns.map((c, i) => { const v = r.values ? r.values[i] : null; return `<td role="cell" class="g-c${i}${i === picked ? ' g-picked' : ''}"><span data-live><b${v && (r.group === 'top' || r.on) ? '' : ' class="g-zero"'}>${withUnit(v, r)}</b>${eachText(r, i)}</span></td>`; }).join('');
/** What is at its most has nothing to tick until it is moved. */
const box = (r, label) => `<input type="checkbox" data-try="${esc(r.id)}"${r.on ? ' checked' : ''}${r.group === 'top' && r.at === mostOf(r) && !r.on || r.zero ? ' disabled' : ''} aria-label="${esc(label)}">`;
const opened = (r) => `<tr role="row"${r.steps?.length > 1 && !r.choice ? ` data-steps="${esc(r.id)}"` : ''}${r.changed ? ' class="g-changed"' : ''}><th scope="row" role="rowheader">`;

const CHEVRON = { '-1': 'M10 3.5 5.5 8l4.5 4.5', 1: 'M6 3.5 10.5 8 6 12.5' };
export const chevron = (by) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${CHEVRON[by]}"/></svg>`;
/** Two arrows to pick how far; not disabled at the ends, or the focus would be lost there. */
function stepper(r) {
  const { id, name, steps, place } = r;
  const over = place >= mostOf(r) && place < steps.length - 1; // what comes next needs a broken limit
  const button = (by, label, end) => `<button type="button" data-step="${esc(id)}|${by}"${by > 0 && over ? ' class="g-over"' : ''} aria-label="${esc(name)}${label}"${end ? ' aria-disabled="true"' : ''}>${chevron(by)}</button>`;
  return `<span class="g-stepper" role="group" aria-label="${esc(name)}要到多少">${button(-1, '少一級', place === 0)}<output${steps[place].over ? ' class="g-over"' : ''}>${esc(steps[place].label)}</output>${button(1, over ? '多一級，要突破' : '多一級', place === steps.length - 1)}</span>`;
}

/** A title or a weapon is picked from a list, the most first; swapped: a list of another weapon, so none is of the gear. */
const choice = ({ id, name, steps, place, at, swapped }) => `<select class="g-choice" data-pick="${esc(id)}" aria-label="${esc(name)}">${steps.map((s, i) => `<option value="${i}"${i === place ? ' selected' : ''}>${esc(s.label)}${i === at && !swapped && s.label !== '現況' ? '・目前' : ''}</option>`).reverse().join('')}</select>`;

const INFO = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.3v4M8 4.6v.1"/></svg>';
/** What needs more words is told when the icon is pointed at or tapped. */
const info = (text) => (text ? `<button type="button" class="g-info" aria-label="${esc(text)}" data-tip="${esc(text)}">${INFO}</button>` : '');
const noteOf = (r) => [r.group === 'top' ? '' : r.text, r.note, !r.choice && r.steps?.at(-1).over ? `突破最高 ${r.steps.at(-1).goal}` : '', r.guess ? '上限是推定' : ''].filter(Boolean).join('；');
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
  if (r.group !== 'top') return limit(r.on ? '有' : NONE) + limit('—');
  return stepCell(r, r.at) + (r.fixed || r.free ? limit('—') : stepCell(r, r.atMost ? r.at : mostOf(r)));
}
/** Of the reforge and the runes. */
const all = ({ reforged }) => reforged.value + reforged.rune;
/** The same of what is typed, which has no most. Which value is of what is told by the icon. */
function hasCells(r) {
  if (r.reforge) return limit(all(r) ? `+${shown(all(r))}` : NONE) + limit('—');
  return limitOf(r.has.length ? r.has.map(({ value }) => `${shown(value)}${r.unit}`) : ['—']) + limit('—');
}
/** hasCells() in words. */
function hasText(r) {
  if (r.reforge) return `目前 ${all(r) ? `+${shown(all(r))}` : NONE}`;
  return r.has.length ? `目前 ${r.has.map(({ name, value }) => `${name ? `${name} ` : ''}${shown(value)}${r.unit}`).join('、')}` : '';
}
/** Of the buffs of a kind several can be ticked in one row. */
const BUFF_NOTE = { 精靈龍: '每首歌取最高的一隻', 喇叭: '只能有一個' };
function buffRow(r, columns, picked) {
  const told = { ...r, note: BUFF_NOTE[r.name], text: '', details: [{ name: '', lines: r.options.flatMap((b) => (b.items ?? [b.name]).map((item) => [item, `${b.items ? `${b.name}，` : ''}${b.text}${b.inCode ? '・代碼已有' : ''}`])) }] };
  const ticks = () => `<td role="cell" class="g-move g-ticks" colspan="3">${r.options.map((b) => `<label><input type="checkbox" data-try="buff:${b.id}"${b.on ? ' checked' : ''}>${esc(b.short ?? b.name)}</label>`).join('')}</td>`;
  return `${opened(r)}<div class="g-named"><div class="g-thing g-nobox"><span>${esc(r.name)}</span></div>${sourceInfo(told)}</div></th>${ticks()}${worthCells(r, columns, picked)}</tr>`;
}
/** The bags of dolls, with the list to choose from below them once it is open. */
function dollRow(r, columns, picked, dolls, ui) {
  const given = ({ gives, seconds }, on = true) => (on && (gives.battle || seconds) ? limit(`+${gives.battle}%`, seconds ? `+${seconds} 秒` : '') : limit(NONE));
  const [now] = r.options;
  const button = `<button type="button" class="g-dollopen" data-dollopen="1" aria-expanded="${ui.dollsOpen}">${chevron(1)}<span>${esc(dolls.name || NONE)}</span></button>`;
  return `${opened(r)}<div class="g-named"><div class="g-thing g-nobox"><span>${esc(r.name)}</span></div></div></th>${given(now, r.on)}${given(now.best)}${moveCell(button)}${worthCells(r, columns, picked)}</tr>${
    ui.dollsOpen ? `<tr role="row" class="g-dollrow"><td role="cell" class="g-move" colspan="${columns.length + 4}">${dollsSection(dolls, ui)}</td></tr>` : ''}`;
}
const moveCell = (inner = '') => `<td role="cell" class="g-move">${inner}</td>`;

/** .g-told is for a narrow card, which has no room for the cells of the limits. */
const thing = (r, columns, picked) => `${opened(r)}<div class="g-named"><label class="g-thing">${box(r, r.name)}<span>${esc(r.name)}${r.tag ? `<em class="g-change g-full">${r.tag}</em>` : ''}${r.group === 'top' && r.text ? `<small class="g-told">${esc(r.text)}</small>` : ''}</span></label>${r.details?.length ? sourceInfo(r) : info(noteOf(r))}</div></th>${limitCells(r)}${moveCell(r.choice ? choice(r) : r.steps?.length > 1 ? stepper(r) : '')}${worthCells(r, columns, picked)}</tr>`;

/** What is on for a while has no numbers of its own. */
const bare = (r, name, columns, picked, inner) => `${opened(r)}<div class="g-named">${name}${info(r.text)}</div></th>${'<td role="cell" class="g-lim"></td>'.repeat(2)}${moveCell(inner)}${columns.map((c, i) => `<td role="cell" class="g-c${i}${i === picked ? ' g-picked' : ''}"></td>`).join('')}</tr>`;
const scene = (r, columns, picked) => bare(r, `<label class="g-thing">${box(r, r.name)}<span>${esc(r.name)}</span></label>`, columns, picked);

/** What the page cannot count but the command of 普洛貓 has a line for. */
const curiosityRow = (level, columns, picked) => bare({ text: '只帶入普洛貓指令，本頁不計算' }, '<div class="g-thing g-nobox"><span>好奇心的和聲</span></div>', columns, picked,
  `<select class="g-choice" data-curiosity aria-label="好奇心的和聲">${[0, 1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}"${n === level ? ' selected' : ''}>${n ? `${n} 級` : NONE}</option>`).join('')}</select>`);

function amountRow(r, columns, plays, picked) {
  const [note, warn] = rowNote(r);
  const id = `gear-gain-${r.id}`;
  const label = r.id === 'play' ? `${r.label}（${plays.join('、')}）` : r.label;
  const details = r.reforge ? [{ name: '', lines: [[r.reforged.echo ? '回音石' : '細工', r.reforged.value ? `${r.reforged.level === null ? '' : `${r.reforged.level} 級 `}+${shown(r.reforged.value)}` : '沒有'], ['歐甘', r.reforged.rune ? `+${shown(r.reforged.rune)}` : '沒有']] }] : r.has.length > 1 ? [{ name: '', lines: r.has.map(({ name, value }) => [name, `${shown(value)}${r.unit}`]) }] : null;
  const arrow = (by, text) => `<button type="button" data-gainstep="${r.id}|${by}" aria-label="${esc(label)}${text}">${chevron(by)}</button>`;
  return `${opened(r)}<div class="g-named"><div class="g-thing">${box(r, `加上${label}`)}<span><label for="${id}">${esc(label)}</label><small class="g-told">${esc(hasText(r))}</small><span id="${id}-note" data-live>${note ? `<small${warn ? ' class="g-warn"' : ''}>${esc(note)}</small>` : ''}</span></span></div>${details ? sourceInfo({ id: r.id, name: label, group: 'top', details, note: r.reforge ? levelText(r) : r.same }) : info(r.same)}</div></th>${hasCells(r)}${moveCell(`<span class="g-stepper" role="group" aria-label="${esc(label)}要加多少">${arrow(-1, '少一點')}<span class="g-amount">+<input type="number" inputmode="decimal" step="any" min="0" max="${r.most}" id="${id}" data-gain="${r.id}" value="${esc(r.text)}" aria-describedby="${id}-note"${
    amountOf(r.id, r.text) === null && !isZero(r.text) ? ' aria-invalid="true"' : ''}>${r.unit}</span>${arrow(1, '多一點')}</span>`)}${worthCells(r, columns, picked)}</tr>`;
}

/** How often a performance comes, or how long a song lasts, with what is tried; the difference is below it. */
function performRow({ name, metric, after, gained }, columns, picked) {
  const seconds = metric === 'seconds';
  return `<tr role="row"><th scope="row" role="rowheader">${name}</th><td role="cell" class="g-lim"></td><td role="cell" class="g-lim"></td>${moveCell()}${columns.map((c, i) => `<td role="cell" class="g-c${i}${i === picked ? ' g-picked' : ''}"><span data-live><b>${after[i] === null ? '—' : seconds ? timeText(after[i]) : `${shown(after[i])}%`}</b>${gained[i] ? `<small>${gainText(gained[i])}${seconds ? ' 秒' : '%'}</small>` : ''}</span></td>`).join('')}</tr>`;
}

/** The numbers of the overview before and after the changes. All cells with numbers are always there, as page.js puts them in by their order. */
function compareHtml(tiles, ui) {
  const timed = tiles.some((t) => t.seconds !== undefined);
  const live = (inner, mark = '') => `<td role="cell"${mark}><span data-live>${inner}</span></td>`;
  const diff = (now, after, unit) => {
    if (now === null || after === null) return '<i>—</i>';
    const by = Math.round((after - now) * 1e4) / 1e4;
    return by ? `<b class="${by < 0 ? 'g-down' : 'g-up'}">${by < 0 ? '▼' : '▲'} ${shown(Math.abs(by))}${unit}</b>` : '<i>0</i>';
  };
  const one = (t) => {
    const src = t.skill && ui.img?.('skill', t.skill);
    // The time has its own columns. What the numbers are of is told once, or with each when it is not the same.
    const [was, is] = [[t.marks, t.seconds], [t.marksAfter, t.secondsAfter]].map(([marks, s]) => marks.filter((m) => s === undefined || m !== timeText(s)).join('・'));
    const value = (v, of) => `${was === is || !of ? '' : `<small>${esc(of)}</small> `}${esc(valueText(v, t))}`;
    const time = (s) => live(esc(timeText(s)));
    return `<tr role="row"><th scope="row" role="rowheader"><div>${src ? `<img class="g-icon" src="${esc(src)}" width="24" height="24" alt="" loading="lazy">` : ''}<span>${esc(t.name.replace('\n', ' '))}<small data-live>${was === is ? esc(was) : ''}</small></span></div></th>${live(value(t.now, was))}${live(value(t.after, is))}${live(diff(t.now, t.after, t.unit))}${
      timed ? `${time(t.seconds)}${time(t.secondsAfter)}${live(diff(t.seconds, t.secondsAfter, ' 秒'))}` : ''}</tr>`;
  };
  const heads = ['修改前', '修改後', '增減'].map((h) => `<th scope="col" role="columnheader">${h}</th>`).join('');
  return `<section class="g-before"><h3>修改前後</h3><table class="g-table" role="table"><thead role="rowgroup">${timed ? '<tr role="row" class="g-spans"><td role="cell"></td><th scope="colgroup" role="columnheader" colspan="3">效果</th><th scope="colgroup" role="columnheader" colspan="3">持續時間</th></tr>' : ''}
    <tr role="row"><td role="cell"></td>${heads}${timed ? heads : ''}</tr></thead><tbody role="rowgroup">${tiles.map(one).join('')}</tbody></table></section>`;
}

/** How the sources of limits.js are listed. */
/** The songs have too many rows of their own for the zones. */
const FIRST_VIEW = { debuff: 'zones', music: 'kinds' };
const VIEWS = [['zones', 'A - 可提升／已達上限'], ['kinds', 'B - 全部依種類'], ['amount', 'C - 依提升量']];
function table(p, ui, tabs, dolls) {
  const { key, title, columns, now, after, gained, scenes, sources, rows, steps, missing, plays, changes } = p;
  const picked = Math.min(ui.gainColumn?.[key] ?? 0, columns.length - 1);
  const number = (v, c) => (v === null ? '—' : `${shown(v)}${c.unit ?? (key === 'music' ? '%' : '')}`);
  const blank = '<td role="cell" class="g-lim"></td>'.repeat(2) + moveCell();
  // Folded, a group says how much is in it and whether something was changed.
  const group = (id, heading, note, list, body) => {
    if (!list.length) return '';
    const fold = `gains-${id}`;
    const open = ui.isOpen(fold);
    const changed = list.filter((r) => r.changed).length;
    const told = open ? note : `${list.length} 項${changed ? `，改了 ${changed} 項` : ''}`;
    return `<tr role="row" class="g-gaingroup"><th role="rowheader" colspan="${columns.length + 4}"><button type="button" class="g-gainfold" data-fold="${fold}" aria-expanded="${open}">${chevron(1)}<span>${heading}</span></button>${told && `<small>${esc(told)}</small>`}</th></tr>${open ? body() : ''}`;
  };
  const things = (list) => list.map((r) => (r.name === DOLLS && r.options ? dollRow(r, columns, picked, dolls, ui) : (r.options?.length > 1 ? buffRow : thing)({ ...r, ...(r.options && { text: `${r.options[0].text}${r.options[0].inCode ? '・代碼已有' : ''}` }) }, columns, picked))).join('');
  // The buffs of the songs are what the player has and not a thing to raise, so they stay in one place.
  const buffs = key === 'music' ? sources.filter((r) => r.kind === BUFF_KIND) : [];
  const own = new Set(Object.values(p.gears ?? {})).size > 1 ? p.gears : {}; // which gear it is only when they are not all the same
  const listed = sources.filter((r) => !buffs.includes(r));
  const [tops, most] = [listed.filter((r) => !r.atMost), listed.filter((r) => r.atMost)];
  const view = ui.gainView?.[key] ?? FIRST_VIEW[key];
  const byKind = (list, tag) => LIMIT_KINDS.map((kind) => [kind, list.filter((r) => r.kind === kind)]).filter(([, l]) => l.length)
    .map(([kind, l]) => `<tr role="row" class="g-gainkind"><th role="rowheader" colspan="${columns.length + 4}">${kind}${own[kind] || (p.gears && kind === '裝備') ? `<small>${esc(own[kind] ?? '三首共用')}</small>` : ''}</th></tr>${things(tag ? l.map((r) => (r.atMost && r.group === 'top' && !r.fixed ? { ...r, tag } : r)) : l)}`).join('');
  const hint = '箭頭從現況調整，勾選直接拉滿，紅色箭頭是細工突破；小字是再按一下的差';
  const full = (list, note = '') => group('full', '已達上限', note, list, () => byKind(list));
  const LISTS = {
    zones: () => group('up', '可提升', hint, tops, () => byKind(tops)) + full(most, tops.length ? '' : hint),
    kinds: () => { const all_ = ui.gainMost === false ? listed.filter((r) => !r.atMost || r.changed) : listed; return group('all', '全部來源', hint, all_, () => byKind(all_, '已達上限')); },
    amount: () => {
      const [some, done] = [tops, most].map((l) => l.filter((r) => !r.song || r.song === columns[picked].song));
      return group('up', '可提升', `${hint}；依拉滿時的${nameOf(columns[picked])}由多到少`, some, () => things(some.map((r) => [r, r.orderOf()?.[picked] ?? 0]).sort((x, y) => y[1] - x[1]).map(([r]) => r))) + full(done, some.length ? '' : hint);
    },
  };
  return `<section class="g-gainpart" aria-label="${title}">
    <div class="g-gainviews">${tabs}${sources.length ? `<label>顯示方式<select data-gainview>${VIEWS.map(([id, name]) => `<option value="${id}"${id === view ? ' selected' : ''}>${name}</option>`).join('')}</select></label>` : ''}${sources.length && view === 'kinds' ? `<label class="g-gainmost"><input type="checkbox" data-gainmost${ui.gainMost === false ? '' : ' checked'}>顯示已達上限的（${most.length} 項）</label>` : ''}
    <label class="g-gainpick${view === 'amount' ? ' g-gainsort' : ''}">${view === 'amount' ? '依哪個數字排' : '每項看'}<select data-gaincol="${key}">${columns.map((c, i) => `<option value="${i}"${i === picked ? ' selected' : ''}>${esc(nameOf(c))}</option>`).join('')}</select></label></div>
    <div class="g-gainbox"><table class="g-table g-gaintable" role="table" style="--phone-columns: ${columns.length > 4 ? 3 : 2}"><thead role="rowgroup"><tr role="row" class="g-gainhead"><td role="cell"></td><th scope="col" role="columnheader" class="g-lim">現在</th><th scope="col" role="columnheader" class="g-lim">最高</th>${moveCell()}${columns.map((c, i) => `<th scope="col" role="columnheader" class="g-c${i}">${esc(c.name)}${info(c.full)}${c.stat ? `<br>${esc(c.stat)}` : ''}</th>`).join('')}</tr>
    <tr role="row" class="g-gainnow"><th scope="row" role="rowheader">現況</th>${blank}${columns.map((c, i) => `<td role="cell">${number(now[i], c)}</td>`).join('')}</tr>
    <tr role="row" class="g-gainafter"><th scope="row" role="rowheader">修改後</th>${blank}${columns.map((c, i) => `<td role="cell" class="g-c${i}" data-name="${esc(nameOf(c))}">${info(c.full)}<span data-live>${number(after[i], c)}<small${gained[i] < 0 ? ' class="g-warn"' : ''}>${gained[i] ? gainText(gained[i]) : ''}</small></span></td>`).join('')}</tr>
    <tr role="row" class="g-gainmore"><th scope="row" role="rowheader">增減</th>${blank}${columns.map((c, i) => `<td role="cell" class="g-c${i}"><span data-live><b class="${gained[i] < 0 ? 'g-warn' : gained[i] ? '' : 'g-zero'}">${gainText(gained[i])}</b></span></td>`).join('')}</tr></thead>
    <tbody role="rowgroup">${group('perform', '演奏比例與持續時間', '以修改後的裝備計算', p.perform ?? [], () => p.perform.map((r) => performRow(r, columns, picked)).join(''))}${group('scenes', '情境', '勾選後，現況與下面的數字都以這個狀態計算', scenes, () => scenes.map((s) => scene(s, columns, picked)).join(''))}${group('scenes', '情境', '勾選就算進現況，綜合資訊也跟著變', buffs.length ? [...buffs, { changed: false }] : [], () => things(buffs) + curiosityRow(ui.curiosity, columns, picked))}${listed.length ? LISTS[view]() : ''}
    ${group('typed', '自訂', '例如多一點賦予或細工，用箭頭調整或直接輸入數字', rows, () => rows.map((r) => amountRow(r, columns, plays, picked)).join(''))}</tbody></table></div>
    <div class="g-gainfoot" data-live><span>${changes ? `和現況不同：${changes} 項` : '和現況相同'}</span><button type="button" class="btn line" data-act="gain-undo"${changes ? '' : ' disabled'}>還原</button></div>
    ${compareHtml(p.tiles, ui)}
    <div data-live>${steps.length ? `<ul class="g-lines">${steps.map((s) => `<li><span>${esc(nameOf(s))} ${s.from} → ${s.to}</span><b>${s.add === null ? '加再多也不夠' : `治癒效果再 +${shown(s.add)}%`}</b></li>`).join('')}</ul>` : ''}${missing.length ? `<p class="g-note g-warn">不完整，缺：${esc(missing.join('、'))}。</p>` : ''}</div></section>`;
}

/** The part the card is on. */
export const shownPart = (parts, ui) => parts.find((p) => p.key === ui.gainTab) ?? parts[0];

export function gainsSection(parts, ui, dolls) {
  const now = shownPart(parts, ui);
  const tabs = parts.length > 1 ? `<div class="g-gaintabs" role="group" aria-label="看哪一類">${parts.map((p) => `<button type="button" class="btn line" data-gaintab="${p.key}" aria-pressed="${p === now}">${p.title}</button>`).join('')}</div>` : '';
  return table(now, ui, tabs, dolls);
}
