// The words for `uncertain` of wearSet(): what is taken for granted about a slot of an extra equipment set, and what is not known.
import { esc } from './html.js';

/** How to get what the game sends once for a character while it runs: the circles and the ticks. Logging in to the same one again is not enough. */
export const LOGIN_AGAIN = '關掉遊戲再登入，或先登入別的角色再換回來，然後重新輸出代碼';

export const SLOTS = ['衣服', '手', '腳', '頭', '長袍', '主手', '副手', '左飾品', '右飾品'];
const NAMES = SLOTS.map((name) => (['手', '腳', '頭'].includes(name) ? `${name}部裝備` : name));

/** text: of the names of the slots. hint: how the numbers take it. warn: false for what was right in nearly all recordings (fungarium moguforge/features/gear.md). */
const WORDS = {
  original: { text: (names) => `沿用目前的${names}`, hint: '使用中的那組沒有放這個部位，所以把身上這件當成你原本的裝備。如果是開著那組時才換上的，實際可能不同。' },
  offGone: { text: () => '當作沒有副手', hint: '身上的副手當成使用中那組的，換組時會一起拿下。' },
  unread: { text: (names) => `讀不到${names}`, hint: '代碼有這件裝備，但讀不出是什麼，所以沒有算進去。', warn: true },
  offHand: { text: (names) => `不確定${names}會不會留著`, hint: '這組只換主手或副手的其中一邊，另一邊原本的武器可能留著，也可能被拿下。這裡當作留著。', warn: true },
  offPair: { text: () => '不確定換掉哪一件副手', hint: '原本有兩件副手，這組只有一件。這裡當作兩件都換掉。', warn: true },
  titles: { text: () => '稱號沿用目前的', hint: '分不出現在戴的是原本的稱號，還是使用中那組的稱號。這裡當作是原本的。', warn: true },
  titlesUnread: { text: () => '讀不到這組的稱號', hint: '這組可能設定了自己的稱號。這裡用原本的稱號計算。', warn: true },
  echo: { text: () => '不確定換了哪幾顆回音石', hint: '同色回音石的對應和其他勾選的格子互相影響，換的先後會改變結果。這裡用其中一種結果計算。', warn: true },
  echoUnread: { text: () => '回音石沿用目前的', hint: '代碼缺少這組或使用中那組的回音石資料，所以沒有換。', warn: true },
  noWeapon: { text: (names) => `不確定${names}會不會沿用`, hint: '這組沒有放武器，有的角色會沿用原本的武器，有的會變成空手。這裡當作沿用。', warn: true },
};

/** [{ why, text, hint, warn }], one for each reason with all its slots in it. */
export function doubtsOf(uncertain) {
  return [...new Set(uncertain.map((u) => u.why))].map((why) => {
    const { text, hint, warn = false } = WORDS[why];
    return { why, text: text(uncertain.filter((u) => u.why === why).map((u) => NAMES[u.slot]).join('、')), hint, warn };
  });
}

export const doubtsHtml = (uncertain) => doubtsOf(uncertain).map(({ text, hint, warn }) => `<small${warn ? ' class="g-warn"' : ''} title="${esc(hint)}">${esc(text)}</small>`).join('');

/** The same in short, for one row of a table: 第 3 組・單手劍甲・武器組 II. */
export const fromSmall = ({ name, active, weapon, weaponSet, uncertain }) => `<small class="g-rowfrom">${esc([name, weapon, weaponSet === 'II' && '武器組 II'].filter(Boolean).join('・'))}${active ? '<span class="g-used">使用中</span>' : ''}</small>${doubtsHtml(uncertain)}`;

/** The equipment set a number is of. hands: the weapon set, '' to leave it out; apart: how it differs from the rest of the page. */
export const fromLine = ({ name, active, weapon, hands, uncertain, note = '', apart = '' }) => `<p class="g-from"><span class="g-setname">${esc(name)}</span>${active ? '<span class="g-used">使用中</span>' : ''}<small>${esc([weapon, hands && `武器組 ${hands}`].filter(Boolean).join('・'))}</small>${
  doubtsHtml(uncertain)}${note ? `<small>${esc(note)}</small>` : ''}${apart ? `<small class="g-warn">${esc(apart)}</small>` : ''}</p>`;
