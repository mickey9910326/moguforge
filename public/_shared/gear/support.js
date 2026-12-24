// How far each arcana is supported, beside the title of /gear/. The levels are in the definitions of the arcana.
import { allArcana } from './arcana/index.js';
import { esc } from './html.js';

export const LEVELS = [
  ['ready', '已支援', '有技能倍率與普洛貓指令，素質和遊戲視窗核對過'],
  ['trial', '試算中', '有技能倍率與普洛貓指令，算法依據韓服工具，還沒和遊戲核對；聖詠者是音樂增益、回復與破防的數值，其中三首歌與沒有增益時的生命的帳幕傷害減少率已核對'],
  ['panel', '只有面板素質', '沒有技能倍率與普洛貓指令'],
];

/** [{ level, label, text, names }]: every arcana once. One beyond the panel without a command says so. */
export const supportOf = (arcana = allArcana) => LEVELS.map(([level, label, text]) => ({
  level, label, text, names: arcana.filter((a) => a.support === level).map((a) => `${a.name}${a.support !== 'panel' && !a.command ? '（無指令）' : ''}`),
}));

export const renderSupport = () => `<button type="button" class="g-supportbtn" aria-expanded="false" aria-controls="gear-support-list">秘法支援</button>
  <dl id="gear-support-list">${supportOf().map((s) => `<div class="g-level g-${s.level}" title="${esc(s.text)}"><dt>${esc(s.label)}</dt><dd>${s.names.map((n) => `<span>${esc(n)}</span>`).join('')}<small>${esc(s.text)}</small></dd></div>`).join('')}</dl>`;
