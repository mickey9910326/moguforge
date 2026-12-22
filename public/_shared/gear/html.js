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
