// The list to choose the bags of dolls from. It is in 提升效益 for the songs and in the details of 素質來源 for the others.
import { EFFECTS, RANKED_BY, effectText, mainEffects, pointsOf, timesText, totalOf } from './dolls.js';
import { esc } from './html.js';

export const SUMMON_AGAIN = '代碼看不出召喚中的是哪個娃娃背包，請重新召喚後再複製代碼';

/** How many effects are told of a bag that has none of those the arcana needs. */
const FEW = 3;

export function dollsSection(state, ui) {
  const { dolls, kind, read, all, chosen, name, weight, effects, partial, unknown, out } = state;
  const rows = state.list.map((d) => ({ ...d, ...totalOf(dolls, [d.bot]) }));
  const used = EFFECTS.filter(({ key }) => rows.some((r) => r.effects[key] > 0));
  const wanted = used.some(({ key }) => key === ui.dollEffect) ? ui.dollEffect : '';
  const worth = (r) => (wanted ? r.effects[wanted] : pointsOf(kind, r.effects));
  const shown = rows.filter((r) => !wanted || r.effects[wanted] > 0).sort((a, b) => worth(b) - worth(a) || a.weight - b.weight);
  const keys = [...mainEffects(kind), wanted];
  const count = (bots, bot) => bots?.filter((b) => b === bot).length ?? 0;
  /** Only where a second one can be chosen, or already is. */
  const stepper = ({ bot, name: of }) => {
    const n = count(chosen, bot);
    if (!n || (n < 2 && state.most(bot) < 2)) return '';
    const button = (by, sign, label, off) => `<button type="button" data-dollstep="${bot}|${by}" aria-label="${esc(of)}${label}"${off ? ' aria-disabled="true"' : ''}>${sign}</button>`;
    return `<span class="g-stepper" role="group" aria-label="${esc(of)}的數量">${button(-1, '−', '少一個', false)}<output>${n}</output>${button(1, '+', '多一個', !state.room(bot))}</span>`;
  };
  const line = (r) => `<li><label title="${esc(effectText(r.effects))}"><input type="checkbox" data-doll="${r.bot}"${chosen?.includes(r.bot) ? ' checked' : ''}><span>${esc(r.name)}${out?.includes(r.bot) ? `<small>召喚中${timesText(count(out, r.bot))}</small>` : ''}${r.partial ? '<small class="g-warn">資料不全</small>' : ''}</span><small>${esc(effectText(r.effects, keys) || effectText(r.effects).split('、').slice(0, FEW).join('、') || '—')}</small><i title="召喚重量">${r.weight}</i></label>${stepper(r)}</li>`;
  const scope = [['own', '身上有的', !all], ['all', '全部', all]].map(([id, text, on]) => `<button type="button" class="btn line" data-dollscope="${id}" aria-pressed="${on}">${text}</button>`).join('');
  const notes = [out === null && SUMMON_AGAIN, partial && '選的娃娃背包有遊戲資料查不到的成員，加成不完整', unknown && `有 ${unknown} 種娃娃背包查不到資料`].filter(Boolean);
  return `<div class="g-dolls"><div class="g-dollbar">${read ? `<div class="g-gaintabs" role="group" aria-label="列出哪些娃娃背包">${scope}</div>` : ''}
    <button type="button" class="btn line" data-act="dolls-best" title="${esc(`依${RANKED_BY[kind]}`)}">最佳組合</button><button type="button" class="btn line" data-act="dolls-none"${chosen?.length ? '' : ' disabled'}>清除</button>
    <select data-dolleffect aria-label="只看有這個效果的"><option value="">所有效果</option>${used.map(({ key, label }) => `<option value="${key}"${key === wanted ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></div>
    ${chosen?.length ? `<p class="g-dollsum"><b>${esc(name)}</b><small>重量 ${weight}／1・${esc(effectText(effects) || '沒有加成')}</small></p>` : ''}
    ${shown.length ? `<ul data-keep-scroll="dolls">${shown.map(line).join('')}</ul>` : `<p class="g-dim">${read && !all ? '身上沒有娃娃背包' : '沒有資料'}</p>`}
    ${notes.map((n) => `<p class="g-note g-warn">${esc(n)}。</p>`).join('')}</div>`;
}
