// The star charts and cards of the astrologist, as the code has them. Nothing on the page is calculated from them.
import { NO_EXTRA } from './extra-data.js';
import { esc } from './html.js';
import { shown } from './detail.js';
import { ASTROLOGY_SLOTS } from './keys.js';

const VARS = 10;
const filled = (slots) => Boolean(slots?.some(Boolean));
const isFilled = (chart) => Boolean(chart?.some(filled));

/** `{0}` is var1. A number that is not known, as when the level was not read, is a question mark. */
const fill = (text, vars) => String(text ?? '').replace(/\{(\d)\}/g, (_, n) => (Number(n) < VARS && Number.isFinite(vars?.[`var${Number(n) + 1}`]) ? shown(vars[`var${Number(n) + 1}`]) : '?'));
/** A picture only where the game data has one, so that none is asked for in vain. */
const picture = (ui, has, kind, id, width, height = width) => (has ? `<img class="g-icon" src="${esc(ui.img(kind, id))}" width="${width}" height="${height}" alt="" loading="lazy">` : '');

/** The chart on show: the chosen one, else the one in use, else the first with something in it. */
function shownChart({ active, charts }, ui) {
  return ui.chart ?? active ?? Math.max(0, charts.findIndex(isFilled));
}

function chartPart(astrology, data, extra, ui) {
  const { active, charts } = astrology;
  if (!charts) return '<h3>星盤</h3><p class="g-dim">代碼沒有星盤資料</p>';
  if (!charts.some(isFilled)) return '<h3>星盤</h3><p class="g-dim">沒有星盤</p>';
  const at = shownChart(astrology, ui);
  const buttons = charts.map((c, i) => `<button type="button" class="btn line" data-chart="${i}" aria-pressed="${i === at}"${!isFilled(c) && i !== at ? ' disabled' : ''}>第 ${i + 1} 組${i === active ? '<small>使用中</small>' : ''}</button>`).join('');
  const line = (id, skill) => {
    const effect = extra.effect(id, skill);
    return effect ? `<li>${picture(ui, effect.icon, 'astrologisteffect', id, 21)}<div>${esc(effect.name)}<small>${esc(effect.text)}</small></div></li>` : `<li class="g-idonly">#${esc(id)}</li>`;
  };
  const skills = ASTROLOGY_SLOTS.map(([skill], i) => [skill, charts[at]?.[i]]).filter(([, slots]) => filled(slots)).map(([skill, slots]) => {
    const row = data.skills[skill];
    return `<section><h4>${picture(ui, row?.icon, 'skill', skill, 24)}${esc(row?.local_name ?? `#${skill}`)}</h4><ul>${slots.filter(Boolean).map((id) => line(id, skill)).join('')}</ul></section>`;
  }).join('');
  return `<div class="g-bar"><h3>星盤</h3><div class="g-charttabs" role="group" aria-label="星盤">${buttons}</div></div>
    ${skills ? `<div class="g-chart">${skills}</div>` : '<p class="g-dim">這一組是空的</p>'}`;
}

/**
 * The bonuses for cards of one type: { sure, open }. Whether a card that is there twice counts twice is not known, so a bonus is only sure
 * when different cards are enough for it, and open tells that one hangs on such a card.
 */
function synergiesOf(deck, extra) {
  const count = (cards, type) => cards.filter((id) => extra.cards[id]?.card_type === type).length;
  const cards = deck.filter(Boolean);
  const met = (list) => extra.synergies.filter((s) => count(list, s.card_type) >= s.card_type_count);
  const sure = met([...new Set(cards)]);
  return { sure, open: met(cards).length > sure.length };
}

function deckPart({ deck, cardLevels }, extra, ui) {
  if (!deck) return '<h3>牌組</h3><p class="g-dim">代碼沒有牌組資料</p>';
  if (!filled(deck)) return '<h3>牌組</h3><p class="g-dim">沒有放卡片</p>';
  const place = (id) => {
    if (!id) return '<li class="g-dim">空</li>';
    const card = extra.cards[id];
    const type = extra.cardTypes[card?.card_type]?.local_name;
    const level = cardLevels?.[id - 1];
    return `<li>${picture(ui, card?.icon, 'astrologistcard', id, 36, 61)}<div><span>${esc(card?.local_name ?? `#${id}`)}</span>${level === undefined ? '' : ` <b>Lv.${esc(level)}</b>`}${type ? ` <small class="g-type">${esc(type)}</small>` : ''}${
      card ? `<small>${esc(fill(card.description, extra.grade(id, level)))}</small>` : ''}</div></li>`;
  };
  const { sure, open } = synergiesOf(deck, extra);
  const bonuses = sure.map((s) => `<li><span>${esc(extra.cardTypes[s.card_type]?.local_name)} ${esc(s.card_type_count)} 張</span> ${esc(fill(s.description, s))}</li>`).join('');
  return `<h3>牌組</h3><ol class="g-deck">${deck.map(place).join('')}</ol>${bonuses ? `<ul class="g-synergies">${bonuses}</ul>` : ''}${open ? '<p class="g-note">有重複的卡片，同類型加成是否成立還沒確認。</p>' : ''}`;
}

/** The cards that are not in the deck, by type. */
function restPart({ deck, cardLevels }, extra, ui) {
  if (!cardLevels) return '';
  const types = new Map();
  cardLevels.forEach((level, i) => {
    if (deck?.includes(i + 1)) return;
    const card = extra.cards[i + 1];
    const type = card?.card_type ?? null;
    if (!types.has(type)) types.set(type, []);
    types.get(type).push(`<li>${esc(card?.local_name ?? `#${i + 1}`)} <b>Lv.${esc(level)}</b></li>`);
  });
  const rows = [...types].map(([type, cards]) => {
    const row = extra.cardTypes[type];
    return `<div>${row ? `<h4>${picture(ui, row.icon, 'astrologistcardtype', type, 17, 19)}${esc(row.local_name)}</h4>` : ''}<ul>${cards.join('')}</ul></div>`;
  }).join('');
  return rows && `<h3>${filled(deck) ? '其他卡片' : '卡片'}</h3><div class="g-cards">${rows}</div>`;
}

/** undefined when the code has no star chart, or nothing in it: the page then has no such card. */
export function astrologySection({ gear, data }, ui) {
  const { astrology } = gear;
  if (!astrology || !(astrology.charts?.some(isFilled) || filled(astrology.deck) || filled(astrology.cardLevels))) return undefined;
  const extra = data.extra ?? NO_EXTRA;
  return [chartPart(astrology, data, extra, ui), deckPart(astrology, extra, ui), restPart(astrology, extra, ui)].filter(Boolean).map((part) => `<div class="g-astro">${part}</div>`).join('');
}
