// What a code does not tell, said before all else on the page: a part that was not read is left out of a code, one that is empty is not.
import { LOGIN_AGAIN } from './doubts.js';
import { esc } from './html.js';

const AGAIN = '用新版 mogugi 重新輸出代碼';
/** calcs: the pages of one calculator (CALCS of view.js) that count it. */
const PARTS = [
  { key: 'farm', name: '農場', how: '開著 mogugi 進一次自己的農場，再重新輸出代碼', calcs: ['music'] },
  { key: 'totems', name: '圖騰', how: AGAIN, calcs: ['music', 'debuff'] },
  { key: 'skillRanks', name: '技能段位', how: AGAIN, calcs: ['music', 'debuff'] },
  { key: 'magicCircles', name: '魔法陣', how: `開著 mogugi，${LOGIN_AGAIN}`, calcs: ['music', 'debuff'], needs: (arcana) => Boolean(arcana.circles) },
  { key: 'extraSets', name: '額外裝備欄', how: AGAIN, calcs: ['music', 'debuff'] },
  { key: 'ogham', name: '歐甘', how: AGAIN, calcs: ['debuff'] },
  { key: 'egoWeapons', name: '精靈武器', how: AGAIN, calcs: ['debuff'] },
  { key: 'conditions', name: '身上的狀態', how: AGAIN, calcs: ['music'] },
  { key: 'stardust', name: '星塵', how: AGAIN, calcs: [] },
  { key: 'blessing', name: '布蘿妮的祝福', how: '在「基本資訊」自己選階數', calcs: [] },
];

/** The parts the page counts and the code lacks. calc: ui.calc. */
export const lacksOf = (gear, arcana, calc = null) => PARTS.filter(({ key, calcs, needs }) => gear[key] === undefined && (!calc || calcs.includes(calc)) && (!needs || needs(arcana)));

/** '' when there is nothing to say. */
export function lacksHtml(lacks) {
  if (!lacks.length) return '';
  const ways = new Map();
  for (const { name, how } of lacks) ways.set(how, [...(ways.get(how) ?? []), name]);
  return `<div class="g-lacks"><p><strong>這份代碼少了：${esc(lacks.map((l) => l.name).join('、'))}。</strong>相關的加成沒有算進去，數字會不準。</p>
    <ul>${[...ways].map(([how, names]) => `<li>${esc(names.join('、'))}：${esc(how)}</li>`).join('')}</ul></div>`;
}
