// The card of the skills that break the defence of a target (debuffs.js).
import { rankText } from './base.js';
import { shown } from './detail.js';
import { esc, skillName } from './html.js';
import { timeText } from './songs.js';

const valueText = (v, unit) => (v === null ? '—' : unit === 's' ? timeText(v) : `${shown(v)}${unit}`);
const cell = ({ label, unit, value, parts }) => `<div><span>${esc(label)}</span><b>${valueText(value, unit)}</b>${
  parts.length ? `<small>${parts.map(([name, v]) => `${esc(name)}&nbsp;${shown(v)}${unit === 's' ? '&nbsp;秒' : unit}`).join('＋')}</small>` : ''}</div>`;

function block(row, ui) {
  const { skill, name, weapon, available, reason, otherSet, rank, assumed, numbers, missing, from } = row;
  const sub = available ? `${weapon}・${rank ? rankText(rank) : '練習段位'}` : weapon;
  const why = `<p class="g-dim">${esc(reason)}</p>${otherSet ? `<p class="g-note">武器組 ${otherSet} 的主手是${esc(weapon)}，切換過去就會列出。</p>` : ''}`;
  const unsure = from?.uncertain.length ? `<small class="g-warn">不確定：${esc(from.uncertain.map((u) => u.label).join('、'))}</small>` : '';
  const lacks = from?.lacks.length ? `<small>這組另外缺：${esc(from.lacks.join('、'))}，不影響這個技能</small>` : '';
  const source = from ? `<p class="g-from"><span class="g-setname">${esc(from.name)}</span>${from.active ? '<span class="g-used">使用中</span>' : ''}<small>${esc([from.weapon, from.weaponSet === 'II' ? '武器組 II' : ''].filter(Boolean).join('・'))}</small>${unsure}${lacks}</p>` : '';
  return `<section class="g-debuff" aria-label="${esc(name)}"><h3>${skillName(ui, skill, name, 28)}<small>${esc(sub)}</small></h3>
    ${source}${available ? `<div class="g-cells">${numbers.map(cell).join('')}</div>` : why}${
    available && missing.length ? `<p class="g-note g-warn">不完整，缺：${esc(missing.join('、'))}。</p>` : ''}${
    available && assumed ? '<p class="g-note g-warn">代碼沒有這個技能的段位，假設是最高段位。</p>' : ''}</section>`;
}

// Says how the sets are compared: `best` of the skills in debuffs.js.
const COMPARED = '螺旋勾拳與海德拉鍊成先比保護、再比防禦，死神烙印先比受到傷害增加、再比套裝';

/** sets: how many equipment sets the rows are the best of, 0 when they are of what is worn. */
export const debuffSection = (rows, ui, sets = 0) => `<div class="g-debuffs">${rows.map((r) => block(r, ui)).join('')}</div>
  ${sets ? `<p class="g-note">三招分別挑出最高的一組，共比較 ${sets} 組（含原裝備），武器組 I、II 都算。${COMPARED}；相同時以編號低的為準，原裝備排在第 1 組之前。</p>` : ''}<p class="g-note">固定值與百分比是兩項各自的減少，沒有合併。還沒和遊戲核對。</p>`;
