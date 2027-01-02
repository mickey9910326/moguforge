import { codeInHash, decodeGear, ERROR_TEXT } from './codec.js';
import { applyAdjust, packAdjust, readAdjust } from './adjust.js';
import { imageUrl, latest, table } from '../gamedata.js';
import { loadGearData } from './data.js';
import { loadDebugData, loadExtraData } from './extra-data.js';
import { buildModel, DEBUG_CARDS, mergeFormulas, nextUi, rateFormulas, renderPage, renderSections } from './view.js';
import { CALC_KEY, CARDS, createFolds, INNER } from './folds.js';
import { readLogFile } from './combat-log.js';
import { START_DAMAGE, noStates } from './damage-model.js';
import { damageInput } from './damage-section.js';
import { shownPart } from './gains-section.js';
import { GAINS, START_GAINS, amountOf, isZero, pickStep, stepBy, tryOut, undoTrial, stepAmount } from './gains.js';
import { foldAll, foldOpen, isUntouched } from './procat-section.js';
import { pickDoll, stepDoll } from './dolls.js';
import { tickBuff } from './song-buffs.js';
import { anonymousChoice, fetchShare, isSharePath, sendShare, shareIdIn } from './share-client.js';
import { anonymousName } from './share-name.js';
import { pauseLeft } from './share-pause.js';
import { renderSupport } from './support.js';
import { createUsage } from './usage.js';

const $ = (sel, root = document) => root.querySelector(sel);
/** The part of 提升效益 a page with one calculator is about; null on /gear/, the only one with shares and the list of arcana. */
const calc = $('main').dataset.calc ?? null;
const form = $('#gear-form');
const code = $('#gear-code');
const error = $('#gear-error');
const status = $('#gear-status');
const intro = $('#gear-intro');
const result = $('#gear-result');
const exampleNote = $('#gear-example-note');
const examples = [...document.querySelectorAll('[data-example]')];
const actions = [...document.querySelectorAll('[data-procat]')];
const shareButton = $('#gear-share');
const anonymous = $('#gear-anonymous');
const sharedRow = $('#gear-shared');
const sharedUrl = $('#gear-share-url');
const sharing = calc ? [] : [shareButton, anonymous.closest('label')];

const oneColumn = matchMedia('(max-width: 899px)'); // the breakpoint of .g-top in gear.css
const folds = createFolds((() => { try { return localStorage; } catch { return null; } })(), calc ? CALC_KEY : undefined);
const countUsage = createUsage();
const isOpen = (id) => folds.isOpen(id, !calc && oneColumn.matches);

let gear = null;
let data = null;
let ui = null;
let model = null;
let shown = {};
let reading = 0;
let example = null; // the button of the sample on show
let adjust = null; // of a shared gear, until all of it is on the page

const support = $('#gear-support');
if (support) {
  support.innerHTML = renderSupport();
  $('button', support).addEventListener('click', ({ currentTarget: b }) => b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true')));
}

let loading = false; // the status tells of something that is on its way
const say = (text, busy = false) => { status.textContent = text; status.hidden = !text; loading = busy; };

// A skill icon that is not there leaves its place empty. Errors do not bubble, so this listens on the way down.
result.addEventListener('error', ({ target }) => {
  if (!target.matches?.('.g-icon')) return;
  const { fallback } = target.dataset;
  if (fallback) { delete target.dataset.fallback; target.src = fallback; return; }
  target.style.visibility = 'hidden';
  target.closest('.g-trait')?.removeAttribute('data-category'); // and with it the frame
  target.closest('.g-mark')?.classList.add('g-named');
}, true);

function readImages(root) {
  // An image that is not published yet gives way to the name of the item.
  for (const img of root.querySelectorAll('.g-slot img')) {
    img.addEventListener('error', () => { img.nextElementSibling.hidden = false; img.remove(); }, { once: true });
  }
}

/** The scroll areas inside a section, by name. */
const scrollAreas = (el) => [...el.querySelectorAll('[data-keep-scroll]')];

function renderAll() {
  model = buildModel(gear, data, ui);
  shown = renderSections(model, ui);
  result.innerHTML = renderPage(model, ui, isOpen);
  result.hidden = false;
  readImages(result);
  for (const b of actions) { b.hidden = false; b.disabled = !model.procat; b.title = model.noProcat; }
  for (const el of sharing) el.hidden = pauseLeft() > 0;
  hideShared();
}

/** Folding only hides: typed values and scroll positions stay in the page. */
function applyFolds() {
  for (const id of CARDS) {
    const head = $(`[data-fold="${id}"]`, result);
    if (!head) continue; // not every card is on every page
    head.setAttribute('aria-expanded', String(isOpen(id)));
    $(`#gear-${id}-body`, result).hidden = !isOpen(id);
  }
}

function reveal(id) {
  folds.show(id);
  applyFolds();
}

/** Puts new HTML into a section; focus and scroll positions stay. */
function draw(id, html) {
  const el = $(`[data-section="${id}"]`, result);
  const focused = el.contains(document.activeElement) ? selectorOf(document.activeElement) : null;
  const at = scrollAreas(el).map((a) => [a.dataset.keepScroll, a.scrollLeft, a.scrollTop]);
  el.innerHTML = html;
  readImages(el);
  for (const [name, left, top] of at) $(`[data-keep-scroll="${name}"]`, el)?.scrollTo(left, top);
  if (focused) $(focused, el)?.focus({ preventScroll: true });
  shown[id] = html;
}

/** What the link on show stands for: the link goes when the page no longer shows that. */
let onShow = null;
const stateNow = () => JSON.stringify([packAdjust(ui, model), anonymous.checked]);
function hideShared() {
  onShow = null;
  if (sharedRow) sharedRow.hidden = true;
}

/** Re-renders the sections that changed. keep: the section being typed in, left alone so it keeps focus. */
function update(keep) {
  model = buildModel(gear, data, ui);
  if (onShow && onShow !== stateNow()) hideShared();
  const next = renderSections(model, ui);
  for (const [id, html] of Object.entries(next)) {
    if (id === keep) { shown[id] = null; continue; } // what is typed is in the page only, so it is drawn anew next time, whatever it was before
    if (html !== shown[id]) draw(id, html);
  }
  if (keep === 'rates') refreshRates(next.rates);
  if (keep === 'gains' || keep === 'damage') refreshLive(keep, next[keep]);
  if (keep === 'fields') refreshFields(next.fields);
  const formulas = $('.g-raised', result);
  if (formulas) formulas.innerHTML = rateFormulas(model.rates);
  const merged = $('.g-merged', result);
  if (merged) merged.innerHTML = mergeFormulas(model.rates);
}

/** While a number of the table is typed: every cell but the one with the input. Another number can also make another equipment set the best. */
function refreshRates(html) {
  const table = $('.g-rates', result);
  const fresh = document.createElement('template');
  fresh.innerHTML = html;
  const [old, now] = [table, fresh.content].map((root) => [...root.querySelectorAll('.g-rates th, .g-rates td')]);
  if (old.length !== now.length) return; // a column came or went; the section is drawn anew at the next change
  old.forEach((cell, i) => { if (!cell.contains(document.activeElement) && cell.innerHTML !== now[i].innerHTML) cell.innerHTML = now[i].innerHTML; });
}

/** While an amount is typed: all that changes in the card is marked, and no input is in it. */
function refreshLive(id, html) {
  const fresh = document.createElement('template');
  fresh.innerHTML = html;
  const now = [...fresh.content.querySelectorAll('[data-live]')];
  $(`[data-section="${id}"]`, result).querySelectorAll('[data-live]').forEach((el, i) => { if (el.innerHTML !== now[i].innerHTML) el.innerHTML = now[i].innerHTML; });
}

/** While a field of the command is typed in: whether it was changed, and how many of its group were. The inputs stay. */
function refreshFields(html) {
  const fresh = document.createElement('template');
  fresh.innerHTML = html;
  const [old, now] = [$('[data-section="fields"]', result), fresh.content].map((root) => (sel) => [...root.querySelectorAll(sel)]);
  old('[data-live]').forEach((el, i) => { el.innerHTML = now('[data-live]')[i].innerHTML; });
  const cells = now('[data-cell]');
  old('[data-cell]').forEach((el, i) => {
    if (el.className === cells[i].className) return;
    el.className = cells[i].className;
    for (const sel of ['label', '[data-reset]']) $(sel, el).replaceWith($(sel, cells[i]));
  });
}

function selectorOf(el) {
  if (el.dataset?.act?.endsWith('-all')) return '[data-act$="-all"]'; // 全部展開 turns into 全部收合
  for (const name of ['select', 'fold', 'set', 'gearset', 'look', 'open', 'act', 'rank', 'field', 'blessing', 'met', 'circles', 'chart', 'try', 'step', 'gainstep', 'gain', 'gaintab', 'gaincol', 'gainview', 'gainmost', 'pick', 'doll', 'dollstep', 'dollscope', 'dolleffect', 'dollpreset', 'curiosity', 'damage', 'fieldfold', 'reset', 'tried']) {
    if (el.dataset?.[name] !== undefined) return `[data-${name}="${CSS.escape(el.dataset[name])}"]`;
  }
  return null;
}

/** The log is read in the browser and goes nowhere. */
async function readDamageLog(file) {
  if (!file) return;
  const run = reading;
  Object.assign(ui, { damageReading: true, damageError: '' });
  update();
  let log = null;
  try { log = await readLogFile(file); } catch (e) { console.error(e); }
  if (run !== reading) return; // another gear by now
  Object.assign(ui, { damageReading: false, damageError: log?.me ? '' : log ? '這不是 mogugi 的副本紀錄，或紀錄裡找不到你的角色。' : '檔案讀不出來，可能已經損壞。' });
  if (log?.me) { ui.damageLog = log; ui.damage = { ...damageInput(ui.damage, 'target', null), manual: false }; }
  update();
}

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(model.command);
    say('已複製指令');
  } catch {
    reveal('procat'); // hidden text cannot be selected
    getSelection().selectAllChildren($('#gear-command'));
    say('瀏覽器不讓網頁複製。指令已選取，請按 Ctrl+C 複製。');
  }
}

/** The data of the cards behind 除錯, only once that is open. What failed is asked for again when it is opened again. */
async function loadDebug() {
  if (!isOpen('debug') || ui.debugData === 'all' || model?.gear !== gear) return; // a code that is still loading comes here itself
  const run = reading;
  const { extra, complete } = await loadDebugData(gear, { latest, table });
  if (run !== reading) return;
  data = { ...data, extra: { ...data.extra, ...extra } };
  ui.debugData = complete ? 'all' : 'some';
  model = { ...model, data };
  const next = renderSections(model, ui);
  for (const id of DEBUG_CARDS) if (next[id] !== undefined && next[id] !== shown[id]) draw(id, next[id]); // the others stay as they are: something may be typed there
}

async function load(run = ++reading) {
  say('正在載入遊戲資料…', true);
  const [loaded, more] = await Promise.all([loadGearData(table), loadExtraData({ latest, table })]);
  if (run !== reading) return;
  data = { ...loaded.data, extra: more.extra };
  ui.failed = [...loaded.failed, ...more.failed];
  ui.debugData = false;
  try {
    if (adjust) {
      const { ui: next, lost } = applyAdjust(ui, adjust, (u) => buildModel(gear, data, u));
      ui = { ...next, lost };
      if (!lost.length || !ui.failed.length) adjust = null; // a table that did not load may be why, so 重新載入 tries again
    }
    renderAll();
  } catch (e) {
    console.error(e);
    result.hidden = true;
    for (const b of [...actions, ...sharing]) b.hidden = true;
    hideShared();
    error.textContent = '這份代碼的內容有問題，無法顯示';
    error.hidden = false;
    say('');
    return;
  }
  loadDebug();
  if (!calc) countUsage(gear, example ? 'example' : isSharePath(location.pathname) ? 'shared' : 'own');
  say(example ? '' : `已讀取${gear.name ? `「${gear.name}」` : ''}的裝備代碼。`);
}

oneColumn.addEventListener('change', applyFolds);

function markExample(button) {
  example = button;
  for (const b of examples) b.setAttribute('aria-pressed', String(b === button));
  exampleNote.hidden = !button;
  exampleNote.textContent = button ? `目前顯示的是範例角色（${button.textContent}），不是你的角色。貼上自己的代碼後按「讀取」就會換掉。` : '';
}

/** id: of a share. */
async function open(run, id) {
  const classOf = (g) => g?.profile?.multiClass?.currentClassId;
  const keepDolls = !gear.dolls && classOf(model?.gear) === classOf(gear);
  ui = { ...nextUi(ui, keepDolls, gear), img: imageUrl, isOpen, calc, shareName: id && !gear.name ? anonymousName(id, classOf(gear)) : '' };
  if (intro) intro.hidden = true;
  await load(run);
}

/** The code of a sample stays out of the input, so it is not mistaken for the player's own. */
async function openExample(button) {
  const run = ++reading;
  error.hidden = true;
  code.removeAttribute('aria-invalid');
  say('正在載入範例…', true);
  let r = null;
  try {
    const res = await fetch(`/_shared/gear/examples/${button.dataset.example}.txt`);
    if (res.ok) r = await decodeGear((await res.text()).trim());
  } catch { /* offline: r stays null */ }
  if (run !== reading) return;
  if (!r?.ok) {
    error.textContent = '範例載入失敗，請稍後再試';
    error.hidden = false;
    say('');
    return;
  }
  gear = r.gear;
  adjust = null;
  markExample(button);
  dropHash();
  await open(run);
}

for (const b of examples) b.addEventListener('click', () => openExample(b));

const TITLE = calc ? document.title : '裝備模擬‧魔古工坊';

/** Takes the code or the share out of the address bar, which must not name another character than the page. Other anchors stay. keep: the code of the link is the one that is read. */
function dropHash(keep = false) {
  const shared = isSharePath(location.pathname);
  const hash = codeInHash(location.hash) !== null && !keep ? '' : location.hash;
  if (!shared && hash === location.hash) return;
  history.replaceState(history.state, '', shared ? `/gear/${hash}` : location.pathname + location.search + hash);
  document.title = TITLE;
}

let typed = 0;
/** A code that cannot be read changes nothing on the page, nor does it stop what is loading. */
async function readCode() {
  const [mine, before] = [++typed, reading];
  const r = await decodeGear(code.value);
  if (mine !== typed || before !== reading) return;
  error.hidden = r.ok;
  code.setAttribute('aria-invalid', String(!r.ok));
  if (!r.ok) {
    error.textContent = ERROR_TEXT[r.error];
    if (!loading) say('');
    return;
  }
  const run = ++reading;
  gear = r.gear;
  adjust = null;
  markExample(null);
  dropHash(code.value === codeInHash(location.hash)); // the code of the link itself stays, for a reload or a bookmark
  await open(run);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  readCode();
});

/** As if the code in the link were pasted and read. */
function readHash() {
  const text = codeInHash(location.hash);
  if (text === null) return;
  code.value = text;
  readCode();
}

addEventListener('hashchange', readHash);

const SHARE_ERRORS = { gone: '這個分享不存在或已過期', offline: '目前連不上，請稍後再試' };

/** In the background, the picture of a share that has none: drawn from what is shared, so nothing that is changed on the page gets into it. */
async function givePicture(id, shared) {
  if (ui.failed.length) return; // not all numbers are there
  await import('./card-image.js').then(({ giveCard }) => giveCard(id, { ...shared, data }), () => {});
}

/** What the link of a share stands for. The code stays out of the input, which is for the player's own. */
async function openShare(id) {
  const run = ++reading;
  error.hidden = true;
  if (pauseLeft()) { say('短網址暫停服務，12/28（一）早上 8 點恢復。分享的裝備都還在，到時用同一個網址就能打開。'); return; }
  say('正在載入分享…', true);
  const share = await fetchShare(id, { fetch: (...args) => fetch(...args) });
  const r = share.ok ? await decodeGear(share.code) : null;
  if (run !== reading) return;
  if (!r?.ok) {
    error.textContent = share.ok ? ERROR_TEXT[r.error] : SHARE_ERRORS[share.error];
    if (share.error === 'offline') {
      const retry = Object.assign(document.createElement('button'), { type: 'button', className: 'btn line', textContent: '重試' });
      retry.addEventListener('click', () => openShare(id));
      error.append(' ', retry);
    }
    error.hidden = false;
    say('');
    return;
  }
  gear = r.gear;
  adjust = share.adjust;
  markExample(null);
  ui = null; // nothing of what was on the page before
  await open(run, id);
  if (run === reading && !share.card && !result.hidden) givePicture(id, { gear: r.gear, adjust: share.adjust });
}

const ACTIONS = {
  retry: () => load(),
  copy: copyCommand,
  edit: () => { reveal('procat'); $('#gear-procat')?.scrollIntoView({ block: 'start' }); },
  'fields-open-all': () => { ui.fieldFolds = foldAll(model, true); update(); },
  'fields-close-all': () => { ui.fieldFolds = foldAll(model, false); update(); },
  'open-all': () => { ui.open = new Set(model.table.groups.map((g) => g.id)); update(); },
  'gain-undo': () => {
    const { key } = shownPart(model.gains, ui);
    ui.trial = undoTrial(ui.trial, key);
    ui.gains = { ...ui.gains, ...Object.fromEntries(GAINS.filter((g) => g.part === key).map((g) => [g.id, START_GAINS[g.id]])) };
    update();
  },
  'damage-clear': () => { ui.damageLog = null; ui.damageError = ''; update(); },
  'damage-usual': () => { ui.damage = { ...START_DAMAGE, manual: Boolean(ui.damageLog) }; update(); },
  'damage-none': () => { ui.damage = noStates(model.damage.arcana, model.damage.input); update(); },
  'damage-try': () => { ui.damage = { ...model.damage.log.own, manual: true }; update(); },
  'damage-back': () => { ui.damage = { ...START_DAMAGE, field1: ui.damage.field1, field2: ui.damage.field2, card: ui.damage.card, target: ui.damage.target }; update(); },
  'dolls-best': () => { ui.dolls = model.dolls.best().bots; update(); },
  'dolls-none': () => { ui.dolls = []; update(); },
  'close-all': () => { ui.open = new Set(); update(); },
};

for (const b of actions) b.addEventListener('click', () => ACTIONS[b.dataset.procat]());

result.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el) return;
  const { act, select, set, open, fold, look, gaintab } = el.dataset;
  if (el.dataset.gainstep) {
    const [id, by] = el.dataset.gainstep.split('|');
    const text = stepAmount(id, ui.gains[id], Number(by));
    if (text === ui.gains[id]) return;
    ui.gains = { ...ui.gains, [id]: text };
    ui.trial = tryOut(ui.trial, id, !isZero(text));
    update();
  } else if (el.dataset.step) {
    const [id, by] = el.dataset.step.split('|');
    stepRow(id, Number(by));
    return;
  }
  const { fieldfold, reset, tried } = el.dataset;
  if (el.dataset.dollstep) {
    const [bot, by] = el.dataset.dollstep.split('|').map(Number);
    ui.dolls = stepDoll(model.dolls.dolls, model.dolls.chosen ?? [], bot, by, model.dolls.most(bot));
    update();
  } else if (el.dataset.dollscope) {
    ui.dollsAll = el.dataset.dollscope === 'all';
    update();
  } else if (el.dataset.chart) {
    ui.chart = Number(el.dataset.chart);
    update();
  } else if (tried) {
    ui.tried = tried === 'after';
    update();
  } else if (fieldfold) {
    ui.fieldFolds = { ...ui.fieldFolds, [fieldfold]: !foldOpen(ui, fieldfold) };
    update();
  } else if (reset) {
    delete ui.manual[reset];
    update();
    $(`[data-section="fields"] [data-field="${reset}"]`, result)?.focus({ preventScroll: true }); // the button is gone
  } else if (gaintab) {
    ui.gainTab = gaintab;
    update();
  } else if (fold) {
    folds.set(fold, !isOpen(fold));
    if (INNER.includes(fold)) update(); else applyFolds();
    if (fold === 'debug') loadDebug();
  } else if (act) ACTIONS[act]?.();
  else if (set && set !== ui.weaponSet) {
    // Keep looking at the same hand after the switch.
    const pocket = ui.selected === 'p:10' || ui.selected === 'p:11' ? `p:${set === 'I' ? 10 : 11}` : ui.selected;
    ui = { ...ui, weaponSet: set, selected: pocket };
    update();
  } else if (look !== undefined) {
    ui.detailSet = look === '' ? null : Number(look);
    update();
    if (look === '') $('[data-gearset]', result)?.focus({ preventScroll: true });
    else {
      for (const id of ['sources', 'detail']) reveal(id);
      $('#gear-sources', result).scrollIntoView({ block: 'start' });
    }
  } else if (open) {
    if (!ui.open.delete(open)) ui.open.add(open);
    update();
  } else if (select) {
    ui.selected = select;
    update();
    reveal('detail');
    const detail = $('#gear-detail', result);
    if (el.closest('[data-section="gains"]') || detail.getBoundingClientRect().top > innerHeight * 0.6) detail.scrollIntoView({ block: 'start' });
  }
});

/** One step of a row of 還沒有或還沒拉滿的. */
function stepRow(id, by) {
  const row = shownPart(model.gains, ui).sources.find((r) => r.id === id);
  const trial = row && stepBy(ui.trial, row, by);
  if (!row || trial === ui.trial) return;
  ui.trial = trial;
  update();
}
let stepped = 0;
// The arrow keys do the same as the two buttons, from anywhere in the row.
result.addEventListener('keydown', (e) => {
  const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  const row = by && !e.altKey && !e.ctrlKey && !e.metaKey && e.target.closest('[data-steps]');
  if (!row) return;
  e.preventDefault();
  if (e.repeat && e.timeStamp < stepped) return; // a key held down is faster than the page is drawn
  stepRow(row.dataset.steps, by);
  stepped = performance.now();
});

result.addEventListener('input', (e) => {
  const { field, rank, blessing, met, circles, gearset, gain, gaincol, gainview, gainmost, pick, damage } = e.target.dataset;
  if (field) {
    // A half-typed or cleared number goes back to the automatic or default value.
    const value = e.target.type === 'checkbox' ? Number(e.target.checked) : e.target.value === '' ? NaN : Number(e.target.value);
    if (Number.isFinite(value) && !isUntouched(field, value, model)) ui.manual[field] = value; else delete ui.manual[field];
    update(e.target.closest('[data-section]').dataset.section);
  } else if (damage === 'file') {
    readDamageLog(e.target.files[0]);
  } else if (damage) {
    const { type, checked, value } = e.target;
    ui.damage = damageInput(ui.damage, damage, type === 'checkbox' ? checked : value, model.damage.input.card);
    update(type === 'number' ? 'damage' : undefined);
  } else if (gain) {
    ui.gains = { ...ui.gains, [gain]: e.target.value };
    const counts = amountOf(gain, e.target.value) !== null;
    const zero = isZero(e.target.value);
    e.target.setAttribute('aria-invalid', String(!counts && !zero));
    if (zero || (counts && !ui.trial.on.includes(gain))) { // what is typed counts, like a step; only the box and the mark of the row are not drawn anew
      ui.trial = tryOut(ui.trial, gain, counts);
      const line = e.target.closest('tr');
      line.classList.toggle('g-changed', counts);
      Object.assign($('[data-try]', line), { checked: counts, disabled: zero });
    }
    update('gains');
  } else if (met) {
    if (e.target.checked) ui.unmet.delete(met); else ui.unmet.add(met);
    update();
  } else if (e.target.dataset.try?.startsWith('buff:')) {
    ui.buffs = tickBuff(ui.buffs, e.target.dataset.try.slice('buff:'.length), e.target.checked);
    update();
  } else if (e.target.dataset.try) {
    ui.trial = tryOut(ui.trial, e.target.dataset.try, e.target.checked);
    update();
  } else if (pick) {
    ui.trial = pickStep(ui.trial, shownPart(model.gains, ui).sources.find((r) => r.id === pick), Number(e.target.value));
    update();
  } else if (e.target.dataset.doll) {
    ui.dolls = pickDoll(model.dolls.dolls, model.dolls.chosen ?? [], Number(e.target.dataset.doll), e.target.checked);
    update();
  } else if (e.target.dataset.dollpreset) {
    const { id, bots } = model.dolls.presets().find((c) => c.id === e.target.value) ?? {};
    if (!bots) return;
    ui.dolls = bots;
    if (id === 'own' || id === 'all') ui.dollsAll = id === 'all'; // the list then has them
    update();
  } else if (e.target.dataset.dolleffect !== undefined) {
    ui.dollEffect = e.target.value;
    update();
  } else if (e.target.dataset.curiosity !== undefined) {
    ui.curiosity = Number(e.target.value);
    update();
  } else if (gainview !== undefined || gainmost !== undefined) {
    if (gainview !== undefined) ui.gainView = { ...ui.gainView, [shownPart(model.gains, ui).key]: e.target.value }; else ui.gainMost = e.target.checked;
    update();
  } else if (gaincol) {
    ui.gainColumn = { ...ui.gainColumn, [gaincol]: Number(e.target.value) };
    update();
  } else if (gearset) {
    ui.detailSet = e.target.value === '' ? null : Number(e.target.value);
    update();
  } else if (circles) {
    const { value } = e.target;
    ui.circles = Number.isNaN(Number(value)) ? value : Number(value);
    for (const typed of Object.keys(model.arcana.circles)) delete ui.manual[typed]; // the chosen set replaces typed numbers
    update();
  } else if (blessing) {
    ui.blessing = Number(e.target.value);
    update();
  } else if (rank) {
    ui.ranks[rank] = Number(e.target.value);
    update();
  }
});

const choice = anonymousChoice((() => { try { return localStorage; } catch { return null; } })());
/** Before that a link that is pasted would be kept without its picture, by Discord for one. */
const COPY_WAIT = 10_000;
const copyButton = $('#gear-share-copy');
const NOT_SHARED = {
  perHour: '你分享得太頻繁，請稍後再試', perDay: '你分享得太頻繁，請稍後再試',
  today: '今天的分享名額已用完，請明天早上 8 點後再試', full: '目前無法建立新的分享', tooBig: '這份裝備的內容太大，無法分享',
};

function startSharing() {
  anonymous.checked = choice.get();
  anonymous.addEventListener('change', () => { choice.set(anonymous.checked); hideShared(); });

  shareButton.addEventListener('click', async () => {
    const [run, state] = [reading, stateNow()];
    shareButton.disabled = true;
    say('');
    const adjust = packAdjust(ui, model);
    const shared = { gear: anonymous.checked ? { ...gear, name: undefined } : gear, adjust: readAdjust(JSON.parse(JSON.stringify(adjust))) };
    const made = await sendShare({ gear, adjust, anonymous: anonymous.checked }, { fetch });
    shareButton.disabled = false;
    if (run !== reading || state !== stateNow()) return; // something else is on the page by now
    if (!made.ok) { hideShared(); say(NOT_SHARED[made.error] ?? '分享失敗，請稍後再試'); return; }
    onShow = state;
    sharedUrl.value = made.url;
    sharedRow.hidden = false;
    copyButton.disabled = !made.card;
    if (made.card) return;
    await Promise.race([givePicture(made.id, shared), new Promise((r) => setTimeout(r, COPY_WAIT))]);
    if (onShow === state && sharedUrl.value === made.url) copyButton.disabled = false;
  });

  sharedUrl.addEventListener('focus', () => sharedUrl.select());

  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(sharedUrl.value);
      say('已複製短網址');
    } catch {
      sharedUrl.select();
      say('瀏覽器不讓網頁複製。短網址已選取，請按 Ctrl+C 複製。');
    }
  });
}

if (!calc) startSharing();
if (isSharePath(location.pathname)) openShare(shareIdIn(location.pathname));
else if (calc && codeInHash(location.hash) === null) openExample(examples[0]); // something to calculate with from the start
else readHash();
