// The card of 傷害模擬 (damage-model.js). page.js puts in anew only what is marked with data-live while something is typed, so no input loses its focus.
import { RAIN_MORE } from './damage-gunner.js';
import { CARD_SKILLS, MOST, START_DAMAGE, cardSkills } from './damage-model.js';
import { shown } from './detail.js';
import { esc } from './html.js';

const number = (v) => Math.round(v).toLocaleString('en-US');
const big = (v) => (v >= 1e8 ? `${shown(v / 1e8)} 億` : v >= 1e4 ? `${Math.round(v / 1e4).toLocaleString('en-US')} 萬` : number(v));
const percent = (v) => `${v < 0 ? '−' : '+'}${(Math.round(Math.abs(v) * 10) / 10).toFixed(1)}%`;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
const small = (v, digits) => String(Math.round(v * 10 ** digits) / 10 ** digits);

const field = (id, label, value, most, least = 0) => `<label class="g-dfield"><span>${label}</span><input type="number" inputmode="decimal" min="${least}" max="${most}" step="any" data-damage="${id}" value="${esc(value)}"></label>`;
const act = (id, label) => `<button type="button" class="btn line" data-act="${id}">${label}</button>`;

function cardBlock({ input }) {
  const option = (at) => ([value, label]) => `<option value="${value}"${input.card[at] === value ? ' selected' : ''}>${label}</option>`;
  return `<fieldset class="g-dcard"><legend>連續技能卡片</legend>${input.card.map((_, i) => `<select data-damage="card|${i}" aria-label="卡片第 ${i + 1} 格">${[['', '—'], ...CARD_SKILLS].map(option(i)).join('')}</select>`).join('')}</fieldset>`;
}

/** The hits in 轉化領域, which no log tells. */
const fieldsBlock = ({ input, stats: { fields, aim } }) => `<fieldset class="g-dfields g-dareas"><legend>踩到轉化領域的命中比例</legend>${field('field1', '1 個（%）', input.field1, MOST.field)}${field('field2', '2 個以上（%）', input.field2, MOST.field)}</fieldset>
    <p class="g-note">重裝武力與毀滅砲擊踩到 1 個領域傷害 +${shown(fields[0])}%，2 個以上 +${shown(fields[1])}%。紀錄看不出每一下踩到幾個，所以用你填的比例算平均；預設值是從 7 場布里萊赫的傷害反推的。死亡準星一律當作滿瞄準，傷害 +${shown(aim)}%。</p>`;

function gainsBlock(gains) {
  if (!gains) return '<p class="g-dim">讀取紀錄或填入命中數後計算。</p>';
  const rows = gains.rows.map((r, i, all) => `${r.group === all[i - 1]?.group ? '' : `<tr class="g-dgroup"><th scope="rowgroup" colspan="3">${r.group}</th></tr>`}<tr><th scope="row">${esc(r.label)}<small>${esc(r.unit)}</small></th><td>${r.percent ? `+${small(r.percent, 3)}%` : '0%'}${r.why ? `<small>${esc(r.why)}</small>` : ''}</td><td>${r.attack === null ? '—' : small(r.attack, 1)}</td></tr>`).join('');
  return `${gains.perPercent ? `<p>總傷害 1% ≈ 最大傷害 <b>${small(gains.perPercent, 1)}</b></p>` : ''}
    <div class="g-scroll" data-keep-scroll="damage-gains" tabindex="0" role="region" aria-label="傷害提升效益表"><table class="g-table g-damagegains"><thead><tr><th scope="col">項目</th><th scope="col">總傷害</th><th scope="col">等於最大傷害</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

const table = (name, keep, head, body, more = '') => `<div class="g-scroll" data-keep-scroll="${keep}" tabindex="0" role="region" aria-label="${name}"><table class="g-table g-damagerows${more}"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
const tile = (label, value, note = '') => `<div class="g-dtile"><span>${label}</span><b>${value}</b>${note ? `<small>${note}</small>` : ''}</div>`;

const GROUPS = { own: '自己的增益', boss: '王身上的增傷', guard: '王的保護減少' };
/** Every buff and debuff that counts: how often it was on, and what it gives. typed: whether the player fills it in. */
function statesTable(states, typed) {
  const gives = (v) => (v === null ? '—' : Math.abs(v) < 0.05 ? '0%' : percent(v));
  const body = states.map((s, i, all) => `${s.group === all[i - 1]?.group ? '' : `<tr class="g-dgroup"><th scope="rowgroup" colspan="4">${GROUPS[s.group]}</th></tr>`}<tr><th scope="row">${s.name}<small>${esc(s.effect)}</small></th>
    <td>${typed ? `<input type="number" inputmode="decimal" min="0" max="${MOST.cover}" step="any" data-damage="cover|${s.key}" value="${esc(s.typed)}" aria-label="${s.name}的覆蓋率（%）">` : `${small(s.cover, 0)}%`}</td>${[s.gives, s.left].map((v) => `<td${typed ? ' data-live' : ''}>${gives(v)}</td>`).join('')}</tr>`).join('');
  return `<h3>增益與減益</h3>${table('增益與減益的覆蓋率', 'damage-states', ['項目', typed ? '覆蓋率 %' : '覆蓋率', '目前多打', '補滿再多'], body, ' g-damagestates')}
    <p class="g-note">覆蓋率是你打中王的那些下有多少比例吃到，威力大的招式算得多，所以和 mogugi 依時間算的不同。「目前多打」是和完全沒有它相比，「補滿再多」是覆蓋率變成 100% 時總傷害再增加多少。</p>`;
}

/** Most monsters have only their id for a name in a log. */
const targetName = (t) => esc(t.known?.name ?? (/^\d*$/.test(t.name ?? '') ? null : t.name) ?? (t.race ? `怪物 #${t.race}` : '不明目標'));

const [BARE, FULL] = ['不含連續攻擊與星塵', '含連續攻擊與星塵'];

/** A line for each skill that is not simulated; those too small for the one decimal are put together. */
function othersNote({ others, target }) {
  const share = (damage) => damage / target.damage * 100;
  const named = others.filter((o) => share(o.damage) >= 0.05);
  const rest = share(others.reduce((n, o) => n + o.damage, 0) - named.reduce((n, o) => n + o.damage, 0));
  return [...named.map((o) => `${esc(o.name)} ${small(share(o.damage), 1)}%`), ...(others.length > named.length ? [`其餘 ${rest >= 0.05 ? small(rest, 1) : '不到 0.1'}%`] : [])].join('<br>');
}

const NO_PANEL = {
  none: '這份紀錄沒有能力值明細，照算會少一大半，所以不顯示結果。請用新版 mogugi 重新錄一場。',
  other: '代碼的平衡性和紀錄裡的都不同，看起來不是同一套裝備，所以不顯示結果。請改用打這場時的裝備代碼。',
};

function logPart({ log, card, arcana }) {
  const { targets, target, rows, strikes, bare, full, all, factor, cards, other, seconds, active, noPanel, own, mean } = log;
  if (!target) return '<p class="g-warn">這份紀錄沒有讀到你的傷害。請用 mogugi 錄到完整進場的副本紀錄。</p>';
  const options = targets.slice(0, 20).map((t) => `<option value="${esc(t.id)}"${t.id === target.id ? ' selected' : ''}>${targetName(t)}・${big(t.damage)}</option>`).join('');
  const picker = `<label class="g-dfield"><span>目標</span><select data-damage="target">${options}</select></label>`;
  if (noPanel) return `${picker}<p class="g-warn">${NO_PANEL[noPanel]}</p>`;
  const off = (m, a) => (a ? percent((m / a - 1) * 100) : '—');
  const share = (r) => `${small(r.actual / full.actual * 100, 1)}%`;
  const line = (r) => `<tr><th scope="row">${esc(r.name)}</th><td>${off(r.model, r.actual)}</td><td>${r.hits}${r.crits ? `<small>暴擊 ${r.crits}</small>` : ''}</td><td>${number(r.model / r.hits)}</td><td>${number(r.actual / r.hits)}</td><td>${share(r)}</td></tr>`;
  const both = [[BARE, bare], [FULL, full]].map(([name, r]) => `<tr><th scope="row">${name}</th>${['model', 'actual'].map((k) => `<td>${big(r[k] / seconds)}${active ? `<small>活躍 ${big(r.active[k] / active)}</small>` : ''}</td>`).join('')}<td>${off(r.model, r.actual)}</td></tr>`).join('');
  const notes = [
    ...(cards || !arcana.puppets ? [] : [card.length ? '紀錄沒有寫連續技獎勵，照上面的卡片順序推算，少數幾下會推錯。' : '還沒選連續技能卡片，有放卡片的招式會少算。']),
    ...(cards || arcana.puppets ? [] : ['紀錄沒有寫連續技獎勵，沒有計入，十字槍擊與彈雨會少算一點。']),
    ...(factor !== 1 ? [`模擬已乘上 ×${factor}：這是從 ${arcana.logs} 場布里萊赫紀錄量出來的差距，<b>來源還不知道</b>。不乘的話誤差是 ${off(full.model / factor, full.actual)}。`] : []),
    ...(target.known ? [] : ['不知道這個目標的保護，當作 0，模擬會比實際高很多。']),
    ...(target.known?.guessed ? ['紀錄沒有寫是哪一隻木頭人，先當作「與雷楠的米勒同樣強健的木頭人」。打別隻的話模擬不準。'] : []),
    ...(arcana.notes[target.race] ? [`用紀錄核對過：${arcana.notes[target.race]}。`] : []),
    ...(arcana.guns ? [`彈雨與迅捷連射裡的彈雨已乘上 ×${RAIN_MORE}，也是量出來的，來源還不知道。`] : []),
    'DPS 的時間和 mogugi 相同：從你的第一下到最後一下；活躍 DPS 再扣掉開場 5 秒、王無敵與你死亡的時間。',
    '代碼要和紀錄同一時間、同一套裝備才準。暴擊、連續技獎勵、連續攻擊與星塵有沒有發動，都照紀錄裡的實際結果。',
  ];
  return `${picker}
    <div data-live>${table('兩種算法的 DPS', 'damage-both', ['算法', '模擬 DPS', '實際 DPS', '誤差'], both, ' g-damageboth')}
    <div class="g-dtiles">${tile('戰鬥時間', clock(seconds), `活躍 ${clock(active)}`)}${tile('你的總傷害', big(all.actual), `DPS ${big(all.actual / seconds)}${active ? `<br>活躍 DPS ${big(all.active.actual / active)}` : ''}`)}${tile('未計入的傷害', `${small(other / target.damage * 100, 1)}%`, othersNote(log))}</div>
    ${rows.length ? table('模擬與實際傷害對照表', 'damage-log', ['招式', '誤差', '命中', '模擬每下', '實際每下', '占比'], [...rows, ...strikes].map(line).join('')) : `<p class="g-dim">沒有打中${arcana.name}的招式。</p>`}
    ${notes.map((n) => `<p class="g-note">${n}</p>`).join('')}${mean ? `${statesTable(mean.states, false)}
    <p class="g-note">其他參數：序曲 ${own.song}%、暴擊率 ${own.critRate}%、其他攻擊力 ${own.other}、連續技能卡片平均獎勵 ${cardSkills(arcana).map(([key, name]) => `${name} ${own.combos[key]}%`).join('、')}。這張表用平均覆蓋率計算，總傷害和逐下模擬差 ${percent((mean.bare / bare.model - 1) * 100)}。</p>
    <div class="g-dbuttons">${act('damage-try', '用這場的數字試算')}</div>` : ''}</div>`;
}

function typedPart({ typed, input, outfit, strikes: has, arcana, back }) {
  const { rows, strikes, bare, full, seconds, suit, states, times } = typed;
  const share = (r) => (full ? `${small(r.count * r.mean / full * 100, 1)}%` : '—');
  const body = rows.map((r) => `<tr><th scope="row">${esc(r.name)}</th><td><input type="number" inputmode="decimal" min="0" max="${MOST.count}" step="any" data-damage="count|${r.key}" value="${esc(input.counts[r.key])}" aria-label="${esc(r.name)}的命中數"></td>
    ${[`${number(r.min)}～${number(r.max)}`, `${number(r.critMin)}～${number(r.critMax)}`, number(r.mean), share(r)].map((v) => `<td data-live>${v}</td>`).join('')}</tr>`).join('')
    + strikes.map((r) => `<tr><th scope="row">${esc(r.name)}</th>${[r.count ? small(r.count, 1) : '—', '—', '—', r.count ? number(r.mean) : '—', share(r)].map((v) => `<td data-live>${v}</td>`).join('')}</tr>`).join('');
  const than = (v, before) => (before ? `，比帶入時 ${percent((v / seconds / before - 1) * 100)}` : '');
  const dps = (name, v, before) => tile(name, v ? `${big(v / seconds)}` : '—', v ? `DPS${than(v, before)}` : '填入命中數後計算');
  const [area, single] = ['area', 'single'].map((kind) => has.find((s) => s.kind === kind));
  const chances = has.filter((s) => s.on && s.kind !== 'single').map((s) => `${esc(s.name)}：${s.stardust ? arcana.rolls : '每下命中'} ${small(s.chance, 1)}% 機率，傷害是那一下的 ${small(s.rates[0] * 100, 1)}%${s.stardust ? '，發動後休息 2 秒' : ''}。`);
  if (area?.on === null) chances.push(`代碼沒有讀到星塵的開關，沒有計入${esc(area.name)}。`);
  if (single?.on) chances.push(`沒有計入${esc(single.name)}：不知道${arcana.single}多久發動一次。`);
  const combos = cardSkills(arcana).map(([key, name]) => field(`combo|${key}`, name, input.combos[key], MOST.combo)).join('');
  return `<div class="g-dbuttons">${act('damage-usual', '布里萊赫平均')}${act('damage-none', '全部歸零')}${back ? act('damage-back', '回到紀錄') : ''}</div>
    <div class="g-dfields">${field('seconds', '循環（秒）', input.seconds, MOST.seconds)}${field('protection', '目標保護', input.protection, MOST.protection)}${field('song', '序曲（%）', input.song, MOST.song)}${field('critRate', '暴擊率（%）', input.critRate, MOST.critRate)}${field('other', '其他攻擊力', input.other, MOST.other, -MOST.other)}</div>
    <fieldset class="g-dfields g-dareas"><legend>連續技能卡片平均獎勵（%）</legend>${combos}</fieldset>
    <div class="g-dtiles" data-live>${dps(BARE, bare, input.base?.bare)}${dps(FULL, full, input.base?.full)}</div>
    ${table('單招傷害表', 'damage-typed', ['招式', '命中數', '一般', '暴擊', '平均每下', '占比'], body)}
    ${statesTable(states.map((s) => ({ ...s, typed: input.cover[s.key] })), true)}
    <p class="g-note">沒改過的數字是 7 場布里萊赫紀錄的平均，每種秘法各取自一位玩家。讀取自己的紀錄再按「用這場的數字試算」會準得多。「全部歸零」是沒有隊友、打沒有保護的木樁。</p>
    <p class="g-note">命中數是一個循環內打中幾下，不是施放幾次。目標保護填減益之前的數字，布里萊赫的王是 297。其他攻擊力是裝備代碼沒有的部分，例如食物或換稱號，可以填負數。</p>
    ${times !== 1 ? `<p class="g-note">模擬已乘上 ×${times}：這是從 ${arcana.logs} 場布里萊赫紀錄量出來的差距，<b>來源還不知道</b>。</p>` : ''}${arcana.guns ? `<p class="g-note">彈雨與迅捷連射裡的彈雨已乘上 ×${RAIN_MORE}，是從紀錄量出來的，來源還不知道。</p>` : ''}${chances.map((c) => `<p class="g-note">${c}</p>`).join('')}${outfit ? `<p class="g-note" data-live>${suit ? `特別的日月之神服裝已計入平均：太陽 ${small(suit.sun * 100, 1)}%、月亮 ${small(suit.moon * 100, 1)}%、日蝕 ${small(suit.eclipse * 100, 1)}% 的時間。` : '特別的日月之神服裝填入命中數後才計入。'}</p>` : ''}`;
}

/** ui.damageError: text of what went wrong with the file; ui.damageReading: while it is read. */
export function damageSection(model, ui) {
  const { arcana, stats, missing, log, input, unread } = model;
  if (!stats) return `<p class="g-dim">無法模擬，缺：${esc(missing.join('、'))}。</p>`;
  const lacks = missing.length ? `<p class="g-note g-warn">缺${esc(missing.join('、'))}，當作 0。</p>` : '';
  const more = unread ? `<p class="g-note g-warn">遊戲面板的最大傷害比代碼算得出來的多 ${small(unread, 1)} 點，代表有東西沒讀到，模擬會偏低。最常見是農場擺設改過：進一次自己的農場，再重新複製代碼。</p>` : '';
  const file = `<div class="g-dfile"><label class="btn line"><input type="file" data-damage="file" accept=".ndjson,.gz"${ui.damageReading ? ' disabled' : ''}>${ui.damageReading ? '讀取中…' : log ? '換一份紀錄' : '讀取戰鬥紀錄'}</label>${log ? act('damage-clear', '改用手填') : ''}
    <small>mogugi 的 dungeon_….ndjson.gz，只在你的瀏覽器裡讀，不會上傳。</small></div>${ui.damageError ? `<p class="g-warn" role="alert">${esc(ui.damageError)}</p>` : ''}`;
  return `${lacks}${more}${file}${arcana.puppets && !log?.cards && !input.base ? cardBlock(model) : ''}${arcana.guns ? fieldsBlock(model) : ''}${log ? logPart(model) : typedPart(model)}
    ${log?.noPanel ? '' : `<h3>提升效益</h3><div data-live>${gainsBlock((log ?? model.typed).gains)}</div>`}
    <p class="g-note">保護與銳利的算法依據玩家工具的實測，不是官方公布。物理攻擊力增加藥水當作主人攻擊力 +20%，依據玩家 wiki，並用木頭人的紀錄核對過。提升效益是目前的素質直接往上加，不管回音石取代、重疊與上限；連續攻擊與星塵是其他招式傷害的固定比例，不影響效益。未計入：防禦、防禦貫通，以及表上沒有的技能。</p>`;
}

/** What the player did in the card: the next ui.damage. id: of data-damage. card: the one that is shown, when none was chosen yet. */
export function damageInput(damage = START_DAMAGE, id, value, card = ['', '', '', '', '', '']) {
  const [name, at] = id.split('|');
  if (name === 'count') return { ...damage, counts: { ...damage.counts, [at]: value } };
  if (name === 'cover') return { ...damage, cover: { ...damage.cover, [at]: value } };
  if (name === 'combo') return { ...damage, combos: { ...damage.combos, [at]: value } };
  if (name === 'card') return { ...damage, combos: {}, card: (damage.card ?? card).map((c, i) => (i === Number(at) ? value : c)) };
  return { ...damage, [name]: value };
}
