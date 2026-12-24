// Small pieces of HTML shared by the sections.
import { displayed, STATS } from './info.js';
import { shown } from './detail.js';

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export const stat = (key) => STATS.find((s) => s.key === key);
export const statValue = (totals, key) => (totals[key].value === null ? '—' : `${shown(displayed(key, totals[key].value))}${stat(key).unit}`);
export const pair = (label, value, extra = '', state = '') => `<div class="g-pair"><span>${esc(label)}</span><b${state && ` class="g-${state}"`}>${esc(value)}</b>${extra}</div>`;

/** A skill name with its picture. The name is right beside it, so the picture has an empty alt; page.js hides one that does not load. */
export function skillName(ui, skill, name, size) {
  const src = ui.img('skill', skill);
  return `<span class="g-skill">${src ? `<img class="g-icon" src="${esc(src)}" width="${size}" height="${size}" alt="" loading="lazy">` : ''}${esc(name)}</span>`;
}

/** The equipment set a number is of. hands: the weapon set, '' to leave it out; apart: how it differs from the rest of the page. */
export const fromLine = ({ name, active, weapon, hands, uncertain, note = '', apart = '' }) => `<p class="g-from"><span class="g-setname">${esc(name)}</span>${active ? '<span class="g-used">使用中</span>' : ''}<small>${esc([weapon, hands && `武器組 ${hands}`].filter(Boolean).join('・'))}</small>${
  uncertain.length ? `<small class="g-warn">不確定：${esc(uncertain.map((u) => u.label).join('、'))}</small>` : ''}${note ? `<small>${esc(note)}</small>` : ''}${apart ? `<small class="g-warn">${esc(apart)}</small>` : ''}</p>`;
