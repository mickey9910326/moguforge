// The card of the skills that break the defence of a target (debuffs.js).
import { rankText } from './base.js';
import { shown } from './detail.js';
import { esc, skillName } from './html.js';
import { timeText } from './songs.js';

const valueText = (v, unit) => (v === null ? '—' : unit === 's' ? timeText(v) : `${shown(v)}${unit}`);
const cell = ({ label, unit, value, parts }) => `<div><span>${esc(label)}</span><b>${valueText(value, unit)}</b>${
  parts.length ? `<small>${parts.map(([name, v]) => `${esc(name)}&nbsp;${shown(v)}${unit === 's' ? '&nbsp;秒' : unit}`).join('＋')}</small>` : ''}</div>`;

function block(row, ui) {
  const { skill, name, weapon, available, reason, otherSet, rank, assumed, numbers, missing } = row;
  const sub = available ? `${weapon}・${rank ? rankText(rank) : '練習段位'}` : weapon;
  const why = `<p class="g-dim">${esc(reason)}</p>${otherSet ? `<p class="g-note">武器組 ${otherSet} 的主手是${esc(weapon)}，切換過去就會列出。</p>` : ''}`;
  return `<section class="g-debuff" aria-label="${esc(name)}"><h3>${skillName(ui, skill, name, 28)}<small>${esc(sub)}</small></h3>
    ${available ? `<div class="g-cells">${numbers.map(cell).join('')}</div>` : why}${
    available && missing.length ? `<p class="g-note g-warn">不完整，缺：${esc(missing.join('、'))}。</p>` : ''}${
    available && assumed ? '<p class="g-note g-warn">代碼沒有這個技能的段位，假設是最高段位。</p>' : ''}</section>`;
}

export const debuffSection = (rows, ui) => `<div class="g-debuffs">${rows.map((r) => block(r, ui)).join('')}</div>
  <p class="g-note">固定值與百分比是兩項各自的減少，沒有合併。還沒和遊戲核對。</p>`;
