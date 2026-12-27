// HTML of the star chart page. Everything is drawn from { rules, chart, at, slot }.
// esc is written here: ../gear/html.js would load half of the gear page.
import { CORE, SIZE, SKILLS } from './layout.js';
import { countOf, problems, refusal, skillTypes, styleOf, sums, TYPE_NAMES, TYPES } from './model.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const IMG = '/_shared/starchart/img/';
const SLOTS = SKILLS.flatMap((s) => s.stars).length;
const pct = (n) => `${+((n / SIZE) * 100).toFixed(3)}%`;
const place = (x, y, w, h) => `left:${pct(x)};top:${pct(y)};width:${pct(w)};height:${pct(h)}`;
const typeText = (types) => types.map((t) => TYPE_NAMES[t]).join('／');

export function reasonText(p, rules, at) {
  const name = (id) => rules.effect(at, id)?.name ?? `#${id}`;
  switch (p.why) {
    case 'before': return `要先放「${name(p.id)}」`;
    case 'block': return `不能和「${name(p.id)}」同時放`;
    case 'style': return `整體風格是${TYPE_NAMES[p.type]}時才能放`;
    case 'twice': return '這個技能已經放了相同的效果';
    default: return '這個技能沒有這個效果';
  }
}

export function renderScore({ rules, chart }, img) {
  const { scores, types } = styleOf(rules, chart);
  const count = countOf(chart);
  return `<dl class="s-types">${TYPES.map((t) => `<div data-type="${t}"${types.includes(t) ? ' class="s-lead"' : ''}><dt><img src="${esc(img('astrologistcardtype', t))}" alt="" width="19" height="21">${TYPE_NAMES[t]}</dt><dd>${scores[t]}</dd></div>`).join('')}</dl>
    <p class="s-total"><span>配置的效果 <b>${count}/${SLOTS}</b></span><span>整體風格 <b>${typeText(types)}${types.length > 1 ? '（同分）' : ''}</b></span></p>`;
}

export function renderBoard({ rules, chart, at, slot }) {
  const bad = new Set(problems(rules, chart).map((p) => `${p.at}|${p.slot}`));
  const color = (i) => skillTypes(rules, chart, i)[0];
  const arcs = SKILLS.map(({ turn }, i) => (turn === null ? '' : `<img class="s-arc" src="${IMG}arc-${color(i)}.webp" alt="" style="${place(167, -14, 178, 150)};--turn:${turn * 45}deg">`)).join('');
  const gems = SKILLS.map(({ turn }, i) => {
    if (turn === null) return '';
    const a = (turn * Math.PI) / 4;
    return `<img class="s-gem" src="${IMG}gem-${color(i)}.webp" alt="" style="${place(256 + 235 * Math.sin(a) - 6, 256 - 235 * Math.cos(a) - 7, 12, 14)};--turn:${turn * 45}deg">`;
  }).join('');
  const core = SKILLS.findIndex((s) => s.skill === CORE);
  const coreType = styleOf(rules, chart).types[0]; // the middle has the colour of the whole chart
  const lines = SKILLS.map(({ stars }, i) => stars.map(([x, y], j) => {
    const next = i === core ? (j + 1) % stars.length : j + 1;
    if (next >= stars.length || !chart.slots[i][j] || !chart.slots[i][next]) return '';
    return `<line x1="${x}" y1="${y}" x2="${stars[next][0]}" y2="${stars[next][1]}"/>`;
  }).join('')).join('');
  const stars = SKILLS.map(({ name, stars: list }, i) => list.map(([x, y], j) => {
    const id = chart.slots[i][j];
    const e = id ? rules.effect(i, id) : null;
    const size = i === core ? 40 : 26; // the stars of the ring are as close as 26 px
    const what = id ? e?.name ?? `#${id}` : '空格';
    const wrong = bad.has(`${i}|${j}`);
    return `<button type="button" class="s-star${i === core ? ' s-big' : ''}${i === at ? ' s-of' : ''}${wrong ? ' s-bad' : ''}" data-star="${i},${j}" aria-pressed="${i === at && j === slot}" aria-label="${esc(`${name}第 ${j + 1} 格：${what}${wrong ? '（不符合條件）' : ''}`)}" style="${place(x - size / 2, y - size / 2, size, size)}">${
      id ? `<img src="${IMG}${i === core ? 'core-' : ''}star-${e?.type ?? 1}.webp" alt="">` : ''}</button>`;
  }).join('')).join('');
  // Where the pictures of the skills are in the frame.
  const skills = SKILLS.map(({ name, turn }, i) => {
    if (turn === null) return '';
    const a = (turn * Math.PI) / 4;
    return `<button type="button" class="s-skill" data-skill="${i}" aria-pressed="${i === at}" aria-label="${esc(name)}" title="${esc(name)}" style="${place(256 + 205 * Math.sin(a) - 27, 256 - 205 * Math.cos(a) - 27, 54, 54)};--turn:${turn % 2 ? 0 : 45}deg"></button>`;
  }).join('');
  return `<img class="s-sky" src="${IMG}sky.webp" alt="">${arcs}<img class="s-core" src="${IMG}core-${coreType}.webp" alt="" style="${place(204, 204, 104, 104)}">
    <svg viewBox="0 0 ${SIZE} ${SIZE}" aria-hidden="true">${lines}</svg><img class="s-sky" src="${IMG}frame.webp" alt="">${gems}${skills}${stars}`;
}

/** What is in a slot, beside its star. held: it was pressed, so the pointer can go to the button. */
export function renderTip({ rules, chart }, at, slot, held) {
  const id = chart.slots[at][slot];
  const where = `<small>${esc(SKILLS[at].name)}・第 ${slot + 1} 格</small>`;
  if (!id) return `${where}<span>空格</span>`;
  const e = rules.effect(at, id);
  const wrong = problems(rules, chart).find((p) => p.at === at && p.slot === slot);
  return `${where}<b data-type="${e?.type ?? 0}">${esc(e?.name ?? `#${id}`)}</b>${e ? `<span>${esc(e.text)}</span><small>${TYPE_NAMES[e.type]}・${e.score} 分</small>` : ''}${wrong ? `<span class="s-why">${esc(reasonText(wrong, rules, at))}</span>` : ''}${
    held ? `<button type="button" class="btn line" data-drop="${at},${slot}">移除</button>` : '<small class="s-hint">按右鍵移除</small>'}`;
}

export function renderSkills({ rules, chart, at }, img) {
  return SKILLS.map(({ skill, name }, i) => `<button type="button" data-skill="${i}" aria-pressed="${i === at}" data-type="${skillTypes(rules, chart, i)[0] ?? 0}"><img src="${esc(img('skill', skill))}" alt="" width="28" height="28"><span>${esc(name)}</span><small>${chart.slots[i].filter(Boolean).length}/${chart.slots[i].length}</small></button>`).join('');
}

/** Which type of effects is listed, 0 for all; it stays when another skill is chosen. */
export function renderFilter({ type }, img) {
  return [0, ...TYPES].map((t) => `<button type="button" data-filter="${t}" data-type="${t}" aria-pressed="${t === type}">${t ? `<img src="${esc(img('astrologistcardtype', t))}" alt="" width="17" height="19">${TYPE_NAMES[t]}` : '全體'}</button>`).join('');
}

/** The effects of the chosen skill: a press puts one into the chosen slot, or takes it off. */
export function renderEffects({ rules, chart, at, slot, type = 0 }, img) {
  const { name } = SKILLS[at];
  const placed = chart.slots[at];
  const rows = rules.choices[at].map((e) => {
    const on = placed.includes(e.id);
    const no = on ? null : refusal(rules, chart, at, slot, e.id);
    return [e.type, `<li><button type="button" data-effect="${e.id}" aria-pressed="${on}"${no ? ' aria-disabled="true"' : ''}>${e.icon ? `<img src="${esc(img('astrologisteffect', e.id))}" alt="" width="36" height="36" loading="lazy">` : ''}<span><b>${esc(e.name)}</b><small>${esc(e.text)}</small>${no ? `<small class="s-why">${esc(reasonText(no, rules, at))}</small>` : ''}</span><i>${on ? '✕ 移除' : `${e.score} 分`}</i></button></li>`];
  });
  const groups = TYPES.filter((t) => !type || t === type).map((t) => [t, rows.filter(([of]) => of === t)]).filter(([, list]) => list.length);
  const now = placed[slot];
  // For the sheet of a phone, where half of the board is out of sight.
  const step = (by, sign, word) => { const to = (at + by + SKILLS.length) % SKILLS.length; return `<button type="button" class="s-step" data-skill="${to}" data-step="${by}" aria-label="${word}一個技能：${esc(SKILLS[to].name)}">${sign}</button>`; };
  const here = now ? rules.effect(at, now) : null;
  return `<div class="s-slot"><h2>${step(-1, '‹', '上')}${esc(name)} <small>第 ${slot + 1} 格</small>${step(1, '›', '下')}</h2>${now ? `<div class="s-now"><p data-type="${here?.type ?? 0}"><b>${esc(here?.name ?? `#${now}`)}</b><small>${esc(here?.text)}</small></p><button type="button" class="btn line" data-act="remove">移除</button></div>` : '<span>空格，選一個效果放進來</span>'}</div>
    <div class="s-effects" tabindex="0" role="group" aria-label="${esc(name)}可以放的效果">${groups.map(([t, list]) => `<h3 data-type="${t}">${TYPE_NAMES[t]}</h3><ul data-type="${t}">${list.map(([, html]) => html).join('')}</ul>`).join('')}</div>`;
}

export function renderProblems({ rules, chart }) {
  const list = problems(rules, chart);
  if (!list.length) return '';
  const lines = list.map((p) => `<li><button type="button" data-star="${p.at},${p.slot}">${esc(SKILLS[p.at].name)}</button>「${esc(rules.effect(p.at, p.of)?.name ?? `#${p.of}`)}」：${esc(reasonText(p, rules, p.at))}</li>`);
  return `<h2>有不符合條件的效果</h2><ul>${lines.join('')}</ul><button type="button" class="btn line" data-act="repair">移除不符合的效果</button>`;
}

const signed = (n) => `${n > 0 ? '+' : '−'}${Math.abs(+n.toFixed(2))}`;
export function renderSummary({ rules, chart }, img) {
  const cards = SKILLS.map(({ skill, name }, i) => {
    const effects = chart.slots[i].filter(Boolean).map((id) => rules.effect(i, id)).filter(Boolean).sort((a, b) => a.type - b.type || a.order - b.order);
    if (!effects.length) return '';
    const total = sums(effects).map((s) => `<span>${s.label} <b>${signed(s.value)}${s.unit}</b></span>`).join('');
    const types = skillTypes(rules, chart, i);
    return `<section class="card"><h3><img src="${esc(img('skill', skill))}" alt="" width="28" height="28">${esc(name)}${skill === CORE ? '' : `<small>${typeText(types)}${types.length > 1 ? '（同分）' : ''}</small>`}</h3>${total ? `<p class="s-sums">${total}</p>` : ''}<ul>${effects.map((e) => `<li data-type="${e.type}"><b>${esc(e.name)}</b>${esc(e.text)}</li>`).join('')}</ul></section>`;
  }).join('');
  return cards || '<p class="s-dim">還沒有放效果。</p>';
}
