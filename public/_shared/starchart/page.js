import { imageUrl, table } from '../gamedata.js';
import { decodeGear, ERROR_TEXT, PREFIX } from '../gear/codec.js';
import { SIZE, SKILLS } from './layout.js';
import { buildRules, change, countOf, emptyChart, refusal, repaired } from './model.js';
import { chartsOfGear, decodeChart, encodeChart } from './share.js';
import { CHARTS, createState, SHARED } from './state.js';
import { reasonText, renderBoard, renderEffects, renderFilter, renderProblems, renderScore, renderSkills, renderSummary, renderTip } from './view.js';

const $ = (sel) => document.querySelector(sel);
const app = $('#star-app');
const status = $('#star-status');
const error = $('#star-error');
const code = $('#star-code');
const state = createState((() => { try { return localStorage; } catch { return null; } })());

let rules = null;
let at = 0; // the chosen skill and slot
let slot = 0;
let type = 0; // the type of effects on show, 0 for all

const say = (text) => { status.textContent = text; };
const fail = (text) => { error.textContent = text; error.hidden = !text; };

/** Puts new HTML into a part; the focus stays on the same button, and a scrolled list where it was. */
function draw(sel, html, scroll = null) {
  const el = $(sel);
  const active = el.contains(document.activeElement) ? document.activeElement : null;
  const key = active && ['star', 'step', 'skill', 'effect', 'filter', 'act', 'chart', 'save'].find((k) => k in active.dataset);
  const top = scroll && el.querySelector(scroll)?.scrollTop;
  el.innerHTML = html;
  if (top) el.querySelector(scroll).scrollTop = top;
  if (key) el.querySelector(`[data-${key}="${active.dataset[key]}"]`)?.focus({ preventScroll: true });
}

/** The tip is of the star under the mouse, else of the one that was pressed last, while something is in it. */
let held = false;
let hovered = null;
let hoverTimer = 0;
function drawTip() {
  const tip = $('#star-tip');
  const [i, j] = hovered ?? [at, slot];
  const own = held && i === at && j === slot && state.chart.slots[at][slot] > 0;
  tip.hidden = !hovered && !own;
  if (tip.hidden) return;
  tip.innerHTML = renderTip({ rules, chart: state.chart }, i, j, own);
  // Away from the middle, where fewer stars are, and inside the board.
  const board = $('#star-board');
  const [x, y] = SKILLS[i].stars[j].map((v) => (v / SIZE) * board.clientWidth);
  const gap = 16;
  const top = y < board.clientWidth / 2 ? y - gap - tip.offsetHeight : y + gap;
  tip.style.left = `${Math.max(4, Math.min(board.clientWidth - tip.offsetWidth - 4, x - tip.offsetWidth / 2))}px`;
  tip.style.top = `${top < 4 ? y + gap : top}px`;
}
/** With a delay, so that the way to the button of a tip can lead over other stars. */
function hover(star) {
  clearTimeout(hoverTimer);
  if (String(star) !== String(hovered)) hoverTimer = setTimeout(() => { hovered = star; drawTip(); }, star && !held ? 40 : 180);
}

function render(sameList = true) {
  const { chart } = state;
  const view = { rules, chart, at, slot, type };
  draw('#star-charts', state.charts.map((c, i) => `<button type="button" class="btn line" data-chart="${i}" aria-pressed="${i === state.at}">${i === SHARED ? '分享' : `${i + 1} 號風格`}<small>${countOf(c)}</small></button>`).join(''));
  draw('#star-save', state.at === SHARED ? `<span>這份星盤還沒存到你的風格，存到：</span>${Array.from({ length: CHARTS }, (_, i) => `<button type="button" class="btn line" data-save="${i}">${i + 1} 號${countOf(state.charts[i]) ? '（取代）' : ''}</button>`).join('')}` : '');
  $('#star-save').hidden = state.at !== SHARED;
  draw('#star-score', renderScore(view, imageUrl));
  draw('#star-board', renderBoard(view));
  draw('#star-skills', renderSkills(view, imageUrl));
  draw('#star-filter', renderFilter(view, imageUrl));
  draw('#star-panel', renderEffects(view, imageUrl), sameList ? '.s-effects' : null);
  const wrong = renderProblems(view);
  draw('#star-problems', wrong);
  $('#star-problems').hidden = !wrong;
  $('#star-summary').innerHTML = renderSummary(view, imageUrl);
  drawTip();
  $('[data-act="undo"]').disabled = !state.canUndo;
  $('[data-act="clear"]').disabled = $('[data-act="share"]').disabled = !countOf(chart);
}

const firstEmpty = (i) => Math.max(0, state.chart.slots[i].indexOf(0));

const namesOf = (i, ids) => ids.map((id) => `「${rules.effect(i, id)?.name ?? `#${id}`}」`).join('');

function pickEffect(id) {
  const { chart } = state;
  const has = chart.slots[at].indexOf(id);
  if (has >= 0) {
    drop(`${at},${has}`);
    return;
  }
  const no = refusal(rules, chart, at, slot, id);
  if (no) { say(`無法放入：${reasonText(no, rules, at)}`); return; }
  const put = change(rules, chart, at, slot, id);
  state.edit(put.chart);
  // On to the next empty slot, so that several can be put in one after the other.
  const slots = state.chart.slots[at];
  const next = [...slots.keys()].map((i) => (slot + 1 + i) % slots.length).find((i) => !slots[i]);
  if (next !== undefined) slot = next;
  say(put.fallen.length ? `${namesOf(at, put.fallen)}缺少前置，一起移除了` : '');
}

async function copyLink() {
  const link = `${location.origin}${location.pathname}#${encodeChart(state.chart)}`;
  try {
    await navigator.clipboard.writeText(link);
    say('已複製分享連結');
  } catch {
    code.value = link;
    code.select();
    say('無法自動複製，連結已放在上面的輸入框');
  }
}

const ACTS = {
  repair() { state.edit(repaired(rules, state.chart)); say('已移除不符合條件的效果，可以按「復原」'); },
  clear() { state.edit(emptyChart()); slot = 0; say('已清空，可以按「復原」'); },
  undo() { state.undo(); say('已復原'); },
  share: copyLink,
};

// In one column (the breakpoint is in starchart.css) the effects come up from below, with the board above them, so that nobody has to scroll between the two.
const oneColumn = matchMedia('(max-width: 899px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let shownHalf = null;
const isOpen = () => app.classList.contains('s-open');
/** Scrolls in 0.2 s: the smooth scrolling of the browser takes up to a second, too long between two stars. */
let gliding = 0;
function glide(to) {
  const id = ++gliding;
  if (calm.matches) { scrollTo(0, to); return; }
  const from = scrollY;
  const start = performance.now();
  const step = (now) => {
    if (id !== gliding) return;
    const part = Math.max(0, Math.min(1, (now - start) / 200));
    scrollTo(0, from + (to - from) * (1 - (1 - part) ** 3));
    if (part < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
window.addEventListener('touchstart', () => { gliding++; }, { passive: true }); // a finger on the screen wins
function openSheet() {
  if (!oneColumn.matches) return;
  // Half of the board stays in sight: the upper, the middle or the lower one, whichever has the skill. It only moves when another half is needed.
  const { turn } = SKILLS[at];
  const half = turn === null ? 0.5 : 0.5 - Math.sign(Math.round(Math.cos((turn * Math.PI) / 4) * 10)) / 4;
  if (isOpen() && half === shownHalf) return;
  shownHalf = half;
  app.classList.add('s-open');
  const board = $('#star-board').getBoundingClientRect();
  const seen = innerHeight - $('#star-sheet').offsetHeight;
  const inBoard = Math.max(-4, Math.min(board.height - seen + 4, half * board.height - seen / 2));
  glide(scrollY + board.top + inBoard);
}
function closeSheet() {
  held = false;
  drawTip();
  if (!isOpen()) return;
  const inside = $('#star-sheet').contains(document.activeElement);
  app.classList.remove('s-open');
  if (inside) $('.s-star[aria-pressed="true"]')?.focus({ preventScroll: true });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

/** The star nearest to a press on the board, up to 24 px away: on a phone the stars themselves are too small to hit. */
function nearestStar({ target, clientX, clientY }) {
  if (!target.closest('#star-board') || target.closest('.s-skill')) return null;
  const away = (el) => { const r = el.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - clientX, r.top + r.height / 2 - clientY); };
  const [near] = [...document.querySelectorAll('.s-star')].map((el) => [away(el), el]).sort((a, b) => a[0] - b[0]);
  return near[0] <= 24 ? near[1] : null;
}

const placeOf = (el) => el.dataset.star.split(',').map(Number);
/** Empties a slot, "skill,slot", and goes there, so that something else can be put in. */
function drop(where) {
  const [i, j] = where.split(',').map(Number);
  if (!state.chart.slots[i][j]) return;
  const gone = state.chart.slots[i][j];
  const { chart, fallen } = change(rules, state.chart, i, j, 0);
  const same = i === at;
  [at, slot, held, hovered] = [i, j, false, null];
  clearTimeout(hoverTimer);
  state.edit(chart);
  const inList = document.activeElement?.dataset?.effect;
  render(same);
  if (!inList) $('.s-star[aria-pressed="true"]')?.focus({ preventScroll: true });
  say(`已移除${namesOf(i, [gone, ...fallen])}，可以按「復原」`);
}

const mouse = matchMedia('(hover: hover)');
const wrap = $('.s-boardwrap');
wrap.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || !rules) return;
  if (event.target.closest('#star-tip')) { clearTimeout(hoverTimer); return; }
  const star = nearestStar(event);
  hover(star && placeOf(star));
});
wrap.addEventListener('pointerleave', () => hover(null));
wrap.addEventListener('contextmenu', (event) => {
  const star = mouse.matches && rules ? nearestStar(event) : null; // not for a long press on a phone
  if (!star) return;
  event.preventDefault();
  drop(star.dataset.star);
});
wrap.addEventListener('keydown', (event) => {
  if (!['Delete', 'Backspace'].includes(event.key) || !event.target.dataset.star) return;
  event.preventDefault();
  drop(event.target.dataset.star);
});
window.addEventListener('resize', () => { if (rules) drawTip(); });

app.addEventListener('click', (event) => {
  const b = (event.detail ? nearestStar(event) : null) ?? // detail 0: from the keyboard
    event.target.closest('button');
  if (!b && event.target.closest('#star-board')) closeSheet();
  if (!b || !rules) return;
  if ('close' in b.dataset) { closeSheet(); return; }
  if (b.dataset.drop) { drop(b.dataset.drop); return; }
  if (b.dataset.act === 'remove') { drop(`${at},${slot}`); return; }
  const { star, skill, effect, filter, act, chart, save } = b.dataset;
  const before = `${at}|${type}`;
  held = Boolean(star);
  hovered = null;
  clearTimeout(hoverTimer);
  if (star) [at, slot] = star.split(',').map(Number);
  else if (skill) { at = Number(skill); slot = firstEmpty(at); }
  else if (filter) type = Number(filter);
  else if (effect) pickEffect(Number(effect));
  else if (chart) { state.show(Number(chart)); slot = firstEmpty(at); say(''); }
  else if (save) { state.saveTo(Number(save)); say(`已存到 ${Number(save) + 1} 號風格`); }
  else if (act) ACTS[act]();
  else return;
  render(before === `${at}|${type}`);
  if (star || skill) openSheet();
});

$('#star-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!rules) return;
  const text = code.value;
  fail('');
  const chart = decodeChart(text);
  if (chart) {
    state.share(chart);
    say('已載入分享的星盤');
  } else {
    if (!text.includes(PREFIX)) { fail('請貼上 mogugi 的裝備代碼，或這一頁的分享連結'); return; }
    const read = await decodeGear(text);
    if (!read.ok) { fail(ERROR_TEXT[read.error]); return; }
    const charts = chartsOfGear(read.gear);
    if (!charts.length) { fail(read.gear.astrology?.charts ? '這份代碼的四組星盤都是空的' : '這份代碼沒有星盤資料，請用新版 mogugi 重新匯出'); return; }
    state.take(charts, (charts.find((c) => c.active) ?? charts[0]).index);
    say(`已載入 ${charts.map((c) => c.index + 1).join('、')} 號風格，原本的可以按「復原」找回`);
  }
  code.value = '';
  slot = firstEmpty(at);
  render(false);
});

function readHash() {
  const chart = decodeChart(location.hash);
  if (!chart) { if (location.hash.startsWith('#s1-')) fail('分享連結不完整，請重新複製整段連結'); return; }
  state.share(chart);
  slot = firstEmpty(at);
}
window.addEventListener('hashchange', () => { if (rules) { fail(''); readHash(); render(false); } });

async function start() {
  say('載入中…');
  $('#star-retry').hidden = true;
  try {
    rules = buildRules(...await Promise.all(['astrologist_effect', 'astrologist_effect_skill', 'astrologist_skill_type'].map(table)));
  } catch {
    say('');
    fail('星盤資料載入失敗，請檢查網路後再試一次。');
    $('#star-retry').hidden = false;
    return;
  }
  say('');
  fail('');
  readHash();
  slot = firstEmpty(at);
  render(false);
  app.hidden = false;
}
$('#star-retry').addEventListener('click', start);
start();
