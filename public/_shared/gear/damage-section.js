// The card of 傷害模擬 (damage-model.js). page.js puts in anew only what is marked with data-live while something is typed, so no input loses its focus.
import { RAIN_MORE } from './damage-gunner.js';
import { CARD_SKILLS, MOST, START_DAMAGE } from './damage-model.js';
import { shown } from './detail.js';
import { esc } from './html.js';

const number = (v) => Math.round(v).toLocaleString('en-US');
const big = (v) => (v >= 1e8 ? `${shown(v / 1e8)} 億` : v >= 1e4 ? `${Math.round(v / 1e4).toLocaleString('en-US')} 萬` : number(v));
const percent = (v) => `${v < 0 ? '−' : '+'}${(Math.round(Math.abs(v) * 10) / 10).toFixed(1)}%`;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
const small = (v, digits) => String(Math.round(v * 10 ** digits) / 10 ** digits);

const field = (id, label, value, most) => `<label class="g-dfield"><span>${label}</span><input type="number" inputmode="decimal" min="0" max="${most}" step="any" data-damage="${id}" value="${esc(value)}"></label>`;
const tick = (id, label, on) => `<label class="g-dtick"><input type="checkbox" data-damage="${id}"${on ? ' checked' : ''}><span>${label}</span></label>`;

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

function logPart({ log, card, arcana, stats }) {
  const { targets, target, rows, strikes, bare, full, all, factor, cards, other, seconds, active, noPanel } = log;
  if (!target) return '<p class="g-warn">這份紀錄沒有讀到你的傷害。請用 mogugi 錄到完整進場的副本紀錄。</p>';
  const options = targets.slice(0, 20).map((t) => `<option value="${esc(t.id)}"${t.id === target.id ? ' selected' : ''}>${targetName(t)}・${big(t.damage)}</option>`).join('');
  const off = (m, a) => (a ? percent((m / a - 1) * 100) : '—');
  const share = (r) => `${small(r.actual / full.actual * 100, 1)}%`;
  const line = (r) => `<tr><th scope="row">${esc(r.name)}</th><td>${off(r.model, r.actual)}</td><td>${r.hits}${r.crits ? `<small>暴擊 ${r.crits}</small>` : ''}</td><td>${number(r.model / r.hits)}</td><td>${number(r.actual / r.hits)}</td><td>${share(r)}</td></tr>`;
  const both = [[BARE, bare], [FULL, full]].map(([name, r]) => `<tr><th scope="row">${name}</th>${['model', 'actual'].map((k) => `<td>${big(r[k] / seconds)}${active ? `<small>活躍 ${big(r.active[k] / active)}</small>` : ''}</td>`).join('')}<td>${off(r.model, r.actual)}</td></tr>`).join('');
  const notes = [
    ...(cards || card.length || !arcana.puppets ? [] : ['還沒選連續技能卡片，有放卡片的招式會少算。']),
    ...(factor !== 1 ? [`模擬已乘上 ×${factor}：這是從 ${arcana.logs} 場布里萊赫紀錄量出來的差距，<b>來源還不知道</b>。不乘的話誤差是 ${off(full.model / factor, full.actual)}。`] : []),
    ...(target.known ? [] : ['不知道這個目標的保護，當作 0，模擬會比實際高很多。']),
    ...(target.known?.guessed ? ['紀錄沒有寫是哪一隻木頭人，先當作「與雷楠的米勒同樣強健的木頭人」。打別隻的話模擬不準。'] : []),
    ...(arcana.notes[target.race] ? [`用紀錄核對過：${arcana.notes[target.race]}。`] : []),
    ...(noPanel ? ['紀錄沒有面板明細（要 2026-12-24 之後的 mogugi），攻擊力改用代碼的數值。'] : []),
    ...(arcana.guns ? [`彈雨與迅捷連射裡的彈雨已乘上 ×${RAIN_MORE}，也是量出來的，來源還不知道。`] : []),
    'DPS 的時間和 mogugi 相同：從你的第一下到最後一下；活躍 DPS 再扣掉開場 5 秒、王無敵與你死亡的時間。',
    '代碼要和紀錄同一時間、同一套裝備才準。暴擊、連續技獎勵、連續攻擊與星塵有沒有發動，都照紀錄裡的實際結果。',
  ];
  return `<label class="g-dfield"><span>目標</span><select data-damage="target">${options}</select></label>
    <div data-live>${table('兩種算法的 DPS', 'damage-both', ['算法', '模擬 DPS', '實際 DPS', '誤差'], both, ' g-damageboth')}
    <div class="g-dtiles">${tile('戰鬥時間', clock(seconds), `活躍 ${clock(active)}`)}${tile('你的總傷害', big(all.actual), `DPS ${big(all.actual / seconds)}${active ? `<br>活躍 DPS ${big(all.active.actual / active)}` : ''}`)}${tile('未計入的傷害', `${small(other / target.damage * 100, 1)}%`, othersNote(log))}</div>
    ${rows.length ? table('模擬與實際傷害對照表', 'damage-log', ['招式', '誤差', '命中', '模擬每下', '實際每下', '占比'], [...rows, ...strikes].map(line).join('')) : '<p class="g-dim">沒有打中${arcana.name}的招式。</p>'}
    ${notes.map((n) => `<p class="g-note">${n}</p>`).join('')}</div>`;
}

function typedPart({ typed, input, outfit, strikes: has, arcana, stats }) {
  const { rows, strikes, bare, full, seconds, states } = typed;
  const share = (r) => (full ? `${small(r.count * r.mean / full * 100, 1)}%` : '—');
  const body = rows.map((r) => `<tr><th scope="row">${esc(r.name)}</th><td><input type="number" inputmode="decimal" min="0" max="${MOST.count}" step="any" data-damage="count|${r.key}" value="${esc(input.counts[r.key] ?? '')}" aria-label="${esc(r.name)}的命中數"></td>
    ${[`${number(r.min)}～${number(r.max)}`, `${number(r.critMin)}～${number(r.critMax)}`, number(r.mean), share(r)].map((v) => `<td data-live>${v}</td>`).join('')}</tr>`).join('')
    + strikes.map((r) => `<tr><th scope="row">${esc(r.name)}</th>${[r.count ? small(r.count, 1) : '—', '—', '—', r.count ? number(r.mean) : '—', share(r)].map((v) => `<td data-live>${v}</td>`).join('')}</tr>`).join('');
  const dps = (name, v) => tile(name, v ? `${big(v / seconds)}` : '—', v ? 'DPS' : '填入命中數後計算');
  const [area, single] = ['area', 'single'].map((kind) => has.find((s) => s.kind === kind));
  const chances = has.filter((s) => s.on && s.kind !== 'single').map((s) => `${esc(s.name)}：${s.stardust ? arcana.rolls : '每下命中'} ${small(s.chance, 1)}% 機率，傷害是那一下的 ${small(s.rates[0] * 100, 1)}%${s.stardust ? '，發動後休息 2 秒' : ''}。`);
  if (area?.on === null) chances.push(`代碼沒有讀到星塵的開關，沒有計入${esc(area.name)}。`);
  if (single?.on) chances.push(`沒有計入${esc(single.name)}：不知道${arcana.single}多久發動一次。`);
  return `<div class="g-dfields">${field('seconds', '循環（秒）', input.seconds, MOST.seconds)}${field('protection', '目標保護', input.protection, MOST.protection)}${field('song', '序曲（%）', input.song, MOST.song)}</div>
    <div class="g-dfields g-dticks">${tick('potion', '物理攻擊力增加藥水', input.potion)}${tick('bishop', '聖詠者演奏', input.bishop)}${tick('weak', '弱點分析', input.weak)}${tick('rage', '狂暴化', input.rage)}${arcana.puppets ? tick('web', '弦音編織', input.web) : ''}${arcana.guns ? `${tick('eye', `槍手之眼（+${shown(Math.round((stats.eye - 1) * 1000) / 10)}%）`, input.eye)}${tick('frenzy', `雙槍射擊（+${shown(stats.frenzy)}%）`, input.frenzy)}` : ''}</div>
    <div class="g-dtiles" data-live>${dps(BARE, bare)}${dps(FULL, full)}</div>
    ${table('單招傷害表', 'damage-typed', ['招式', '命中數', '一般', '暴擊', '平均每下', '占比'], body)}
    <p class="g-note">命中數是一個循環內打中幾下，不是施放幾次。目標保護填減益之後的數字，0 是木樁，不是對王的傷害。${arcana.guns ? `彈雨與迅捷連射裡的彈雨已乘上 ×${RAIN_MORE}，是從紀錄量出來的，來源還不知道。` : ''}</p>${chances.map((c) => `<p class="g-note">${c}</p>`).join('')}${outfit ? `<p class="g-note" data-live>${states ? `特別的日月之神服裝已計入平均：太陽 ${small(states.sun * 100, 1)}%、月亮 ${small(states.moon * 100, 1)}%、日蝕 ${small(states.eclipse * 100, 1)}% 的時間。` : '特別的日月之神服裝填入命中數後才計入。'}</p>` : ''}`;
}

/** ui.damageError: text of what went wrong with the file; ui.damageReading: while it is read. */
export function damageSection(model, ui) {
  const { arcana, stats, missing, log } = model;
  if (!stats) return `<p class="g-dim">無法模擬，缺：${esc(missing.join('、'))}。</p>`;
  const lacks = missing.length ? `<p class="g-note g-warn">缺${esc(missing.join('、'))}，當作 0。</p>` : '';
  const file = `<div class="g-dfile"><label class="btn line"><input type="file" data-damage="file" accept=".ndjson,.gz"${ui.damageReading ? ' disabled' : ''}>${ui.damageReading ? '讀取中…' : log ? '換一份紀錄' : '讀取戰鬥紀錄'}</label>${log ? '<button type="button" class="btn line" data-act="damage-clear">改用手填</button>' : ''}
    <small>mogugi 的 dungeon_….ndjson.gz，只在你的瀏覽器裡讀，不會上傳。</small></div>${ui.damageError ? `<p class="g-warn" role="alert">${esc(ui.damageError)}</p>` : ''}`;
  return `${lacks}${file}${arcana.puppets && !log?.cards ? cardBlock(model) : ''}${arcana.guns ? fieldsBlock(model) : ''}${log ? logPart(model) : typedPart(model)}
    <h3>提升效益</h3><div data-live>${gainsBlock((log ?? model.typed).gains)}</div>
    <p class="g-note">保護與銳利的算法依據玩家工具的實測，不是官方公布。物理攻擊力增加藥水當作主人攻擊力 +20%，依據玩家 wiki，並用木頭人的紀錄核對過。提升效益是目前的素質直接往上加，不管回音石取代、重疊與上限；連續攻擊與星塵是其他招式傷害的固定比例，不影響效益。未計入：防禦、防禦貫通，以及表上沒有的技能。</p>`;
}

/** What the player did in the card: the next ui.damage. id: of data-damage. */
export function damageInput(damage = START_DAMAGE, id, value) {
  const [name, at] = id.split('|');
  if (name === 'count') return { ...damage, counts: { ...damage.counts, [at]: value } };
  if (name === 'card') return { ...damage, card: damage.card.map((c, i) => (i === Number(at) ? value : c)) };
  return { ...damage, [name]: value };
}
