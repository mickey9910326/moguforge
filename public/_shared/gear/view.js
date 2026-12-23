// Turns a decoded code into HTML strings. No DOM here, so the tests can read the result.
import { finalTotalText } from './final-damage.js';
import { STATS } from './info.js';
import { esc, pair, skillName, stat, statValue } from './html.js';
import { arcanaRelics } from './bonuses.js';
import { oghamFact, renderOverview } from './overview.js';
import { arcanaOf } from './arcana/index.js';
import { basicInfo } from './basic.js';
import { BLESSING_STAGES, sourceTable } from './total.js';
import { statGroups, tableColumns } from './columns.js';
import { RANK_NAMES } from './base.js';
import { FOLDED_LISTS, listFold } from './folds.js';
import { derivedRows, placeDerived } from './derived.js';
import { rateFormula, rateRows } from './rates.js';
import { COMMANDS, PROCAT_ONLY, renderProcat } from './commands.js';
import { pickCircles } from './circles.js';
import { weaponPockets } from './sources.js';
import { critOf, critParts, withCritCap } from './crit.js';
import { detailOf, finalDamageText, mainWeapon, shown, signed } from './detail.js';

export const freshUi = () => ({ weaponSet: 'I', selected: 'p:10', open: new Set(), ranks: {}, manual: {}, manualFarm: [], blessing: 0, circles: 'auto', unmet: new Set(), moreFields: false, addingFarm: false, failed: [], isOpen: () => false, img: () => '' });

/** Everything the sections need, computed once per change. */
export function buildModel(gear, data, ui) {
  const { weaponSet, manualFarm, manual, ranks, blessing, unmet } = ui;
  const classId = gear.profile?.multiClass?.currentClassId;
  const arcana = arcanaOf(classId);
  const sources = sourceTable(gear, data, { weaponSet, manualFarm, blessing, unmet });
  const derived = derivedRows(arcana, { gear, data, totals: sources.totals, weaponSet });
  const table = { ...sources, groups: placeDerived(sources.groups, derived) };
  const procat = COMMANDS[arcana.command] ?? null;
  const circles = pickCircles(gear, data, arcana, ui.circles);
  const auto = procat ? procat.auto({ gear, data, weaponSet, manualFarm, table, circles, manual }) : {};
  const values = Object.fromEntries(Object.entries(procat?.FIELDS ?? {}).map(([f, d]) => [f, manual[f] ?? auto[f]?.value ?? d.default]));
  return {
    gear, data, arcana, badge: data.arcana[classId]?.icon ? classId : null, table, procat, auto, values, circles,
    ogham: oghamFact(gear, data),
    relics: arcanaRelics(gear, data),
    info: basicInfo(gear, data),
    crit: critParts(gear, data, { totals: table.totals, weaponSet }),
    rates: rateRows(gear, data, { weaponSet, ranks, manual, circles }),
    derived,
    weapon: mainWeapon(gear, data, weaponSet),
    detail: detailOf(ui.selected, gear, data, { weaponSet, groups: [...table.lists, ...table.groups], unmet }),
    command: procat ? renderProcat(procat, values) : null,
  };
}

const inline = (text) => `<small class="g-inline">${esc(text)}</small>`;

function basicSection({ info, gear }, ui) {
  const by = Object.fromEntries(info.map((r) => [r.label, r]));
  const rows = (...labels) => `<div class="g-block">${labels.map((l) => pair(l, by[l].value, by[l].missing ? `<small>缺：${esc(by[l].missing)}</small>` : '', by[l].state)).join('')}</div>`;
  const options = [0, ...BLESSING_STAGES].map((n) => `<option value="${n}"${n === ui.blessing ? ' selected' : ''}>${n ? `第 ${n} 階` : '未填'}</option>`).join('');
  const blessing = gear.blessing === undefined
    ? `<div class="g-pair"><span>布蘿妮的祝福</span><select data-blessing="stage" aria-label="布蘿妮的祝福階數">${options}</select><small>代碼沒有階數，請自己選。</small></div>`
    : pair('布蘿妮的祝福', gear.blessing ? `第 ${gear.blessing} 階` : '無');
  return `<div><div class="g-name">${esc(by['角色名稱'].value)}</div><div class="g-dim">${esc(by['種族'].value)}</div></div>
    ${rows('稱號', '第二稱號')}${rows('當前秘法', '當前秘法等級', '秘法同步等級', '秘法覺醒等級', '秘法綜合等級')}${rows('當前一代宗師', '一代宗師戰鬥才能')}${rows('角色等級', '累積等級')}
    <div class="g-block">${blessing}</div>`;
}

/** What a number is made of, one part on each line. */
const partList = (parts, unit) => `<ul class="g-parts">${parts.map(({ label, value }) => `<li><span>${esc(label)}</span><b>${shown(value)}${unit}</b></li>`).join('')}</ul>`;

/** Numbers of the current arcana below the stats: the value or what is missing, and behind a fold what they are made of. */
function derivedBlock(rows, ui) {
  if (!rows.length) return '';
  const known = rows.filter((r) => r.value !== null);
  const open = ui.isOpen('derivedParts');
  const parts = known.length ? `<button type="button" class="g-fold" data-fold="derivedParts" aria-expanded="${open}">以上數值的組成</button>${
    open ? known.map((r) => `<h4>${esc(r.label)}</h4>${partList([...r.parts, { label: '合計', value: r.value }], r.unit)}`).join('') : ''}` : '';
  return `<div class="g-block g-derived">${rows.map((r) => (r.value === null ? pair(r.label, '尚無法計算', `<small>缺：${esc(r.missing.join('、'))}</small>`)
    : pair(r.label, `${shown(r.value)}${r.unit}`))).join('')}${parts}</div>`;
}

/** From the rate we work out to the one that counts. The cap has the final chance of the ego weapon in it, so that is only listed where the cap is not
 * what counts. That the final chance goes on top of the cap is assumed from its text. */
function critBlock(crit) {
  const { panel, value, cap, final, total } = critOf(crit);
  if (panel === null) return '';
  const small = (text) => `<small>${esc(text)}</small>`;
  return `<div class="g-block g-derived">${pair('目前算出的暴擊率', `${shown(panel)}%`)}${cap.value === null ? pair('暴擊率上限', '—', small('上限未知：代碼沒有秘法等級獎勵'))
    : pair('暴擊率上限', `${shown(total)}%`, cap.missing.length ? small(`上限未含${cap.missing.join('、')}`) : '')}
    ${final && !(total !== null && value === total) ? pair('精靈武器最終暴擊機率', `+${shown(final)}%`) : ''}${value === null ? '' : pair('實際暴擊率', `${shown(value)}%`)}</div>`;
}

function statsSection({ table: { totals, groups, finalDamage }, arcana, derived, crit }, ui) {
  const { headline, damage, attributes, pools, defence, others } = Object.fromEntries(statGroups(arcana).map((g) => [g.id, g.keys]));
  const open = ui.isOpen('otherStats');
  const block = (keys) => `<div class="g-block g-two">${keys.map((k) => pair(stat(k).label, statValue(totals, k), totals[k].partial ? `<small>${totals[k].partial}</small>` : '')).join('')}</div>`;
  const assuming = groups.flatMap((g) => g.rows).filter((r) => r.assumed);
  const assumed = assuming.length ? `<p class="g-note g-warn">有 ${assuming.reduce((n, r) => n + r.assumed, 0)} 項附魔加成是假設條件成立：${esc(assuming.map((r) => r.name ?? r.label).join('、'))}。不符合的話，在素質來源點該裝備取消勾選。</p>` : '';
  const capUnknown = STATS.some(({ key }) => totals[key].capUnknown);
  return `${block([...headline, ...damage])}${finalDamage.length ? `<div class="g-block">${finalDamage.map((f) => pair(f.name, finalDamageText(f.percent))).join('')}${finalDamage.length > 1 ? pair('最終傷害合計', finalTotalText(finalDamage)) : ''}</div>` : ''}
    ${critBlock(crit)}${derivedBlock(derived, ui)}${block(attributes)}${block(pools)}${block(defence)}
    ${others.length ? `<div class="g-block"><button type="button" class="g-fold" data-fold="otherStats" aria-expanded="${open}">其他素質（${others.length} 項）</button></div>${open ? block(others) : ''}` : ''}
    <p class="g-note">由基礎值與讀得到的來源加總，部分來源未計入，遊戲改版後可能失真。${capUnknown ? '素質上限未知。' : ''}</p>${assumed}`;
}

const input = (field, value, label) => `<input type="number" inputmode="decimal" step="any" data-field="${field}" value="${esc(value)}" aria-label="${esc(label)}">`;

/** What each raised rate is made of. The page refreshes it while a number of the table is typed. */
export const rateFormulas = (rates) => rates.filter((r) => r.total !== null && r.total !== r.base)
  .map((r) => `<li>${esc(r.name)}＝${esc(rateFormula(r))}＝<b>${shown(r.total)}%</b></li>`).join('');

/** 衝射 408% × 4 發, or null for a talent skill that counts once. */
const hitsText = ({ name, each, hits, unit }) => (hits > 1 && each !== null ? `${name} ${shown(each)}% × ${hits} ${unit}` : null);

/** What each arcana skill is made of, with the parts of the talent skill it also deals the damage of. */
export const mergeFormulas = (rates) => rates.filter((r) => r.combined !== null).map((r) => {
  const { name, how, total, rows } = r.borrowed;
  const own = how === 'share' ? '比例' : r.ownName;
  return `<li>${esc(r.name)}＝${how === 'share' ? `${esc(name)} ${shown(total)}% × 比例 ${shown(r.total)}%` : `${own} ${shown(r.total)}%＋${esc(hitsText(r.borrowed) ?? `${name} ${shown(total)}%`)}`}＝<b>${shown(r.combined)}%</b><ul>${
    [[own, r], ...rows.map((x) => [x.name, x])].map(([label, x]) => `<li>${esc(label)}＝${esc(rateFormula(x))}</li>`).join('')}</ul></li>`;
}).join('');

/** Which magic circle set is in use, and what is in it. */
function circlesBlock({ circles, arcana, procat, gear }, ui) {
  if (!arcana.circles) return '';
  if (!circles) return `<p class="g-note">代碼沒有魔法陣資料，請開著 mogugi 重新登入後再輸出，或手動填寫${procat && Object.keys(arcana.circles).some((f) => f in procat.FIELDS) ? '（在普洛貓指令的「其他欄位」）' : ''}。</p>`;
  const { sets, auto, chosen } = circles;
  const at = gear.magicCircles.setsAt?.slice(0, 16).replace('T', ' ');
  const option = (value, text, disabled = false) => `<option value="${value}"${String(ui.circles) === String(value) ? ' selected' : ''}${disabled ? ' disabled' : ''}>${text}</option>`;
  const options = [option('auto', `自動（${auto === null ? '沒有相關的組合' : `第 ${auto + 1} 組`}）`),
    ...sets.map((s, i) => { const empty = s.cells.every((c) => !c); return option(i, `第 ${i + 1} 組${empty ? '（空的）' : ''}`, empty); }), option('none', '不使用')].join('');
  const cells = chosen === null ? [] : sets[chosen].cells.filter(Boolean);
  const line = (c) => (c.text === null ? `<li class="g-warn">讀不到這個魔法陣${c.id ? `（#${esc(c.id)}）` : ''}</li>` : `<li>${esc(c.text)}<small>${esc(c.level)} 級</small></li>`);
  return `<div class="g-circles"><label class="g-pair"><span>魔法陣組合</span><select data-circles="set" aria-label="魔法陣組合">${options}</select></label>
    ${cells.length ? `<ul>${cells.map(line).join('')}</ul>` : ''}<p class="g-note">取自登入時${at ? `（${esc(at)}）` : ''}，改過要重新登入再輸出代碼。</p></div>`;
}

function ratesSection(model, ui) {
  const { rates, procat } = model;
  if (!rates) return `<p class="g-dim">這個秘法還沒支援</p>`;
  const percent = (v) => (v ? `${shown(v)}%` : '—');
  const kindOf = (echo) => (echo ? '回音石' : '細工');
  const merged = rates.filter((r) => r.borrowed);
  const open = ui.isOpen('rateParts');
  const leftOut = [...new Set(['額外傷害', '秘法額外傷害', ...rates.flatMap((r) => r.leftOut)])];
  const hasErg = rates.some((r) => r.erg || r.own || r.weapon || r.sets);
  const rows = rates.map((r) => {
    const missing = [...new Set([...r.missing, ...(r.borrowed?.missing ?? [])])];
    const options = RANK_NAMES.map((name, i) => `<option value="${i + 1}"${i + 1 === r.rank ? ' selected' : ''}>${name}</option>`).join('');
    const rank = r.assumedRank || ui.ranks[r.skill] ? `<select data-rank="${r.skill}" aria-label="${esc(r.name)}段位">${options}</select>${r.assumedRank ? '<small>假設最高段位</small>' : ''}` : '';
    // A circle bonus that is also a field of the command is typed there.
    const circle = r.circleField && !(procat && r.circleField in procat.FIELDS) ? input(r.circleField, r.circle, `${r.name}魔法陣`) : percent(r.circle);
    return `<tr><th scope="row">${skillName(ui, r.skill, r.name, 28)}<small class="g-phone">合計 <b data-total="${r.key}">${percent(r.total)}</b></small>${r.borrowed ? `<small class="g-phone">合併 <b data-combined="${r.key}">${percent(r.combined)}</b></small>` : ''}${rank}${missing.length ? `<small class="g-warn">不完整，缺：${esc(missing.join('、'))}</small>` : ''}</th>
      <td class="g-wide">${r.base === null ? '尚無資料' : percent(r.base)}</td><td>${percent(r.reforge)}${r.reforgeLevel ? `<small>${kindOf(r.fromEcho)} Lv.${esc(r.reforgeLevel)}</small>` : ''}${r.unused ? `<small>${kindOf(r.unused.echo)} ${percent(r.unused.value)}（Lv.${esc(r.unused.level)}）未生效</small>` : ''}</td>
      <td>${percent(r.ogham)}</td><td>${circle}</td><td>${percent(r.relic)}</td>${hasErg ? `<td>${percent(r.erg)}${r.own ? `<small>武器 +${shown(r.own)}%</small>` : ''}${r.weapon ? `<small>武器 ×${shown(1 + r.weapon / 100)}</small>` : ''}${r.sets ? `<small>套裝 ×${shown(1 + r.sets / 100)}</small>` : ''}</td>` : ''}<td class="g-sum" data-total="${r.key}">${percent(r.total)}</td>${!merged.length ? '' : r.borrowed ? `<td>${percent(r.borrowed.total)}<small>${skillName(ui, r.borrowed.rows[0].skill, hitsText(r.borrowed) ?? r.borrowed.name, 20)}</small></td><td class="g-sum" data-combined="${r.key}">${percent(r.combined)}</td>` : '<td>—</td><td>—</td>'}</tr>`;
  }).join('');
  return `<div class="g-scroll" data-keep-scroll="rates" tabindex="0" role="region" aria-label="秘法技能倍率表"><table class="g-table g-rates"><thead><tr><th scope="col">技能</th><th scope="col" class="g-wide">基礎</th><th scope="col">細工/回音</th><th scope="col">歐甘</th><th scope="col">魔法陣</th><th scope="col">遺物</th>${hasErg ? '<th scope="col">聚能/武器</th>' : ''}<th scope="col">合計</th>${merged.length ? '<th scope="col">對應技能</th><th scope="col">合併</th>' : ''}</tr></thead><tbody>${rows}</tbody></table></div>
    ${circlesBlock(model, ui)}
    <button type="button" class="g-fold" data-fold="rateParts" aria-expanded="${open}">倍率的組成</button>
    ${open ? `<ul class="g-note g-formulas g-raised" aria-label="倍率的組成">${rateFormulas(rates)}</ul>${merged.length ? `<ul class="g-note g-formulas g-merged" aria-label="合併倍率的組成">${mergeFormulas(rates)}</ul>` : ''}` : ''}
    <p class="g-note">倍率未經實際傷害驗證。未計入：${esc(leftOut.join('、'))}。</p>`;
}

const SLOTS = [[16, '左飾品'], [8, '頭'], [17, '右飾品'], ['main', '主手'], [5, '衣服'], ['off', '副手'], [6, '手'], [7, '腳'], [9, '長袍']];

const foldButton = (id, count, open) => `<button type="button" class="g-fold" data-fold="${listFold(id)}" aria-expanded="${open}">各項（${count}）</button>`;

function sourcesSection({ gear, table }, ui, data) {
  const item = (p) => (gear.items ?? []).find((e) => e.pocket === p)?.item;
  const slot = (key, label, image, name) => `<button type="button" class="g-slot" data-select="${esc(key)}" aria-pressed="${ui.selected === key}" aria-label="${esc(`${label}：${name ?? '空'}`)}">${image ? `<img alt="" src="${esc(image)}" loading="lazy"><span hidden>${esc(name ?? label)}</span>` : `<span>${esc(name ?? label)}</span>`}</button>`;
  const worn = (p, label) => { const it = item(p); return slot(`p:${p}`, label, it && ui.img('inv', it.id), it && (table.groups.flatMap((g) => g.rows).find((r) => r.pocket === p)?.name ?? `#${it.id}`)); };
  const [main, ...offs] = weaponPockets(ui.weaponSet);
  const off = offs.filter(item);
  const grid = SLOTS.map(([p, label]) => {
    if (p === 'main') return worn(main, label);
    if (p !== 'off') return worn(p, label);
    return off.length > 1 ? `<div class="g-split">${off.map((o) => worn(o, `副手（${o}）`)).join('')}</div>` : worn(off[0] ?? offs[0], label);
  }).join('');
  const oghams = table.groups.find((g) => g.id === 'ogham').rows.map((r) => slot(`ogham:${r.slot}`, `歐甘 ${r.slot}`, r.kind && ui.img('ogham', r.kind), r.name)).join('');
  const block = (title, cls, body, extra = '', keep = '') => `<div class="g-part"><div class="g-parthead"><h3>${title}</h3>${extra}</div><div class="${cls}"${keep && ` data-keep-scroll="${keep}"`}>${body}</div></div>`;
  const brief = (stats) => STATS.filter(({ key }) => stats[key]).map(({ key, label, unit }) => `${label} ${shown(stats[key])}${unit}`);
  // The sum stays in sight; a source of FOLDED_LISTS shows its single items when unfolded.
  const listOf = (id, title, keyOf, footer = '') => {
    const g = table.groups.find((x) => x.id === id);
    const rows = g.rows.map((r, i) => { const b = brief(r.stats); return `<button type="button" class="g-item" data-select="${esc(keyOf(r, i))}" aria-pressed="${ui.selected === keyOf(r, i)}"><span>${esc(r.name ?? `#${r.itemId}`)}</span><b>${esc(b.length > 2 ? `${b.slice(0, 2).join('・')}…` : b.join('・') || '—')}</b></button>`; }).join('');
    const read = id === 'farm' ? gear.farm : gear.totems;
    const none = g.rows.length ? '' : `<p class="g-dim g-empty">${Array.isArray(read) ? '沒有會加素質的項目' : id === 'farm' ? '代碼沒有農場資料。進一次自己的農場再輸出代碼，或在下面自己新增。' : '代碼沒有圖騰資料。'}</p>`;
    if (g.rows.length && FOLDED_LISTS.includes(id)) {
      const open = ui.isOpen(listFold(id));
      const sum = `<div class="g-item g-listsum"><span>合計</span><b>${esc(brief(g.sum).join('・') || '—')}</b></div>`;
      return block(title, 'g-list', sum + foldButton(id, g.rows.length, open) + (open ? rows : '') + footer, `<span class="g-dim">${g.rows.length} 個</span>`, id);
    }
    return block(title, 'g-list', rows + none + footer, `<span class="g-dim">${g.rows.length} 個</span>`, id);
  };
  const statOptions = STATS.map(({ key, label }) => `<option value="${key}"${key === 'critDamage' ? ' selected' : ''}>${label}</option>`).join('');
  const farmFooter = ui.addingFarm
    ? `<form class="g-add" data-form="farm"><input name="name" placeholder="名稱（選填）" aria-label="名稱（選填）" maxlength="40"><select name="stat" aria-label="素質">${statOptions}</select><input name="value" type="number" step="any" required placeholder="數值" aria-label="數值"><button class="btn line" type="submit">新增</button></form>`
    : '<button type="button" class="g-item g-link" data-act="add-farm">＋ 新增農場物品</button>';
  const sets = ['I', 'II'].map((s) => `<button type="button" data-set="${s}" aria-pressed="${ui.weaponSet === s}" aria-label="武器組 ${s}">${s}</button>`).join('');
  const others = ['skill', 'talent', 'arcana', 'condition'].map((id) => { const g = [...table.lists, ...table.groups].find((x) => x.id === id); return !g ? '' : `<button type="button" class="g-item" data-select="group:${id}" aria-pressed="${ui.selected === `group:${id}`}"><span>${g.name}</span><b>${g.rows.length || '—'}${g.rows.length ? ' 項' : ''}</b></button>`; }).join('');
  return `<div class="g-sources">${block('裝備', 'g-grid', grid, `<div class="g-sets">${sets}</div>`)}
    <div class="g-side">${block('遺物', 'g-row g-4', [32, 33, 34, 35].map((p, i) => worn(p, `遺物 ${i + 1}`)).join(''))}
    ${block('回音石', 'g-row g-3', [62, 63, 64].map((p, i) => worn(p, `回音石 ${i + 1}`)).join(''))}${block('歐甘符文', 'g-row g-5', oghams)}
    ${block('威光・星塵', 'g-row g-2', worn(51, '威光') + worn(54, '星塵'))}</div></div>
    <div class="g-lists">${listOf('farm', '農場物品', (r) => `farm:${r.key}`, farmFooter)}${listOf('totem', '圖騰', (r, i) => `totem:${i}`)}</div>
    ${block('其他加成', 'g-others', others)}`;
}

function detailSection({ detail: d }, ui) {
  const line = (r) => (r.check ? `<label class="g-ask"><input type="checkbox" data-met="${esc(r.check)}"${r.on ? ' checked' : ''}><span>${esc(r.text)}<small>${r.on ? '代碼看不出是否符合，先當作符合；不符合請取消勾選' : '你取消了，沒有計入'}</small></span></label>`
    : r.text !== undefined ? `<p class="g-text">${esc(r.text)}</p>`
    : pair(r.label, r.value, r.note ? inline(r.note) : r.help ? `<small>${esc(r.help)}</small>` : ''));
  return `<div><div class="g-dim">${esc(d.label)}</div><div class="g-name g-name2">${esc(d.name)}</div>${d.sub ? `<div class="g-dim">${esc(d.sub)}</div>` : ''}</div>
    ${d.sections.filter((s) => s.rows.length).map((s) => {
      const folds = FOLDED_LISTS.includes(s.list);
      const open = !folds || ui.isOpen(listFold(s.list));
      return `<div class="g-block g-detail"><h3>${folds ? foldButton(s.list, s.rows.length, open) : esc(s.title)}</h3>${open ? s.rows.map(line).join('') : ''}</div>`;
    }).join('')}`;
}

const HEAD = {
  attackMax: '最大<br>傷害', attackMin: '最小<br>傷害', magicAttack: '魔法<br>攻擊', alchemyFire: '鍊金<br>火', alchemyWater: '鍊金<br>水',
  alchemyWind: '鍊金<br>風', alchemyEarth: '鍊金<br>土', critRate: '暴擊<br>率', critCap: '暴擊率<br>上限', critDamage: '暴擊<br>傷害', extraDamage: '額外<br>傷害', arcanaDamage: '秘法<br>額外', balance: '平衡<br>性', armorPierce: '防禦<br>貫通',
};

/** The key of a row with parts among what is open. The button that opens all leaves these shut: there are over 200 skills. */
const foldOf = (g, r) => (r.children ? `${g.id}:${r.id}` : null);

function totalSection({ gear, data, table, arcana, derived }, ui) {
  const { groups, column } = withCritCap(table.groups, gear, data, ui.weaponSet);
  const others = arcana.others.length;
  const columns = tableColumns(arcana, [...derived, column], ui.isOpen('otherColumns'));
  const cells = (stats) => columns.map(({ key, unit }) => { const v = stats[key]; return v === null ? '<td class="g-none">缺</td>' : v ? `<td>${shown(v)}${unit}</td>` : '<td class="g-none">—</td>'; }).join('');
  const rateCell = (r) => `<td class="g-ratecell">${(r.rates ?? []).map((x) => `${esc(x.name)} ${shown(x.value)}%${x.unused ? '<small>未生效</small>' : ''}`).join('<br>') || '—'}</td>`;
  const rates = (rows) => {
    const by = new Map();
    for (const r of rows.flatMap((x) => x.rates ?? []).filter((x) => !x.unused)) by.set(r.name, (by.get(r.name) ?? 0) + r.value);
    return `<td class="g-ratecell">${[...by].map(([n, v]) => `${esc(n)} ${shown(v)}%`).join('<br>') || '—'}</td>`;
  };
  const body = groups.map((g) => {
    const open = ui.open.has(g.id);
    const head = `<tr><th scope="row"><button type="button" class="g-fold" data-open="${g.id}" aria-expanded="${open}">${g.name}${g.note ? `<small>${g.note}</small>` : ''}</button></th>${cells(g.sum)}${rates(g.rows)}</tr>`;
    if (!open) return head;
    const rows = g.rows.length ? g.rows : [{ label: '沒有項目', name: null, stats: {} }];
    const line = (r, id, deep = '') => `<tr class="g-child${deep}"><th scope="row">${r.label ? `<small>${esc(r.label)}</small>` : ''}${
      id ? `<button type="button" class="g-fold" data-open="${id}" aria-expanded="${ui.open.has(id)}">${esc(r.name)}</button>` : esc(r.name ?? (r.itemId ? `#${r.itemId}` : '—'))}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}${(r.awakening ?? []).map((a) => `<small>${esc(a.name)}${a.value === null ? '' : ` ${signed(a.value)}${a.unit}`}</small>`).join('')}${r.finalDamage ? `<small>${finalDamageText(r.finalDamage)}</small>` : ''}${r.noFigure ? '<small class="g-warn">缺數值，沒有計入</small>' : ''}</th>${cells(r.stats)}${rateCell(r)}</tr>`;
    return head + rows.map((r) => { const id = foldOf(g, r); return line(r, id) + (id && ui.open.has(id) ? r.children.map((c) => line(c, null, ' g-deep')).join('') : ''); }).join('');
  }).join('');
  const all = table.groups.every((g) => ui.open.has(g.id));
  // Here 0 is news: our sources add up to what the server has. A dash means there is nothing to compare with.
  const gaps = columns.map(({ key, unit }) => { const v = table.unclassified[key]; return Number.isFinite(v) ? `<td>${v ? `${shown(v)}${unit}` : '0'}</td>` : '<td class="g-none">—</td>'; }).join('');
  const check = `<tr class="g-check"><th scope="row">未知差值</th>${gaps}<td class="g-none">—</td></tr>`;
  return `<div class="g-bar">${others ? `<button type="button" class="btn line" data-fold="otherColumns" aria-expanded="${ui.isOpen('otherColumns')}">${ui.isOpen('otherColumns') ? '只顯示主要欄位' : `顯示全部欄位（還有 ${others} 欄）`}</button>` : ''}<button type="button" class="btn line" data-act="${all ? 'close-all' : 'open-all'}">${all ? '全部收合' : '全部展開'}</button></div>
    <div class="g-scroll g-tall" data-keep-scroll="total" tabindex="0" role="region" aria-label="素質來源總表"><table class="g-table g-total"><thead><tr><th scope="col">來源</th>${columns.map(({ key, label }) => `<th scope="col">${HEAD[key] ?? label.replace(/(?=(?:最大|最小|暴擊)傷害$)/, '<br>')}</th>`).join('')}<th scope="col">技能倍率</th></tr></thead>
    <tbody>${body}${check}</tbody>
    <tfoot><tr><th scope="row">素質資訊</th>${columns.map(({ key, unit, value }) => `<td>${value === undefined ? statValue(table.totals, key) : value === null ? '—' : `${shown(value)}${unit}`}</td>`).join('')}<td class="g-none">—</td></tr></tfoot></table></div>`;
}

function fieldsSection({ gear, procat, auto, values }, ui) {
  if (!procat) return '';
  const { FIELDS, LABELS } = procat;
  const balanceCap = gear.panel?.limits?.balance;
  const hints = { balance: Number.isFinite(balanceCap) ? `多數角色會到上限 ${shown(80 + balanceCap)}` : '' };
  const field = (f) => {
    const d = FIELDS[f];
    const missing = ui.manual[f] === undefined && !auto[f] && (d.ask || d.from === 'auto');
    const note = auto[f] && ui.manual[f] === undefined ? '' : hints[f] ?? '';
    return `<label class="g-field"${auto[f] && ui.manual[f] === undefined ? ` title="${esc(auto[f].detail)}"` : ''}><span>${esc(LABELS[f])}${missing ? '<small class="g-warn">請自填</small>' : ''}${note ? `<small>${esc(note)}</small>` : ''}</span>${input(f, values[f], LABELS[f])}</label>`;
  };
  const names = Object.keys(FIELDS).filter((f) => FIELDS[f].from !== 'fixed');
  const first = names.filter((f) => FIELDS[f].common);
  const rest = names.filter((f) => !FIELDS[f].common);
  return `<h3>要自己填的欄位</h3><div class="g-fields">${first.map(field).join('')}</div>
    <button type="button" class="g-link" data-act="more" aria-expanded="${ui.moreFields}">${ui.moreFields ? '收合其他欄位 ▴' : `展開其他欄位（${rest.length}）▾`}</button>
    ${ui.moreFields ? `<div class="g-fields">${rest.map(field).join('')}</div>` : ''}`;
}

function commandSection({ procat, command }) {
  return procat ? `<pre id="gear-command" tabindex="0">${esc(command)}</pre><button type="button" class="btn primary" data-act="copy">複製指令</button>` : `<p class="g-dim">${PROCAT_ONLY}</p>`;
}

function noticeSection(ui) {
  return ui.failed.length ? `<p>有 ${ui.failed.length} 份遊戲資料沒有載入，部分名稱與數值會缺少。</p><button type="button" class="btn line" data-act="retry">重新載入</button>` : '';
}

/** { [section id]: html }; page.js puts each into its own element. */
export function renderSections(model, ui) {
  return {
    notice: noticeSection(ui), overview: renderOverview(model, ui), basic: basicSection(model, ui), stats: statsSection(model, ui), rates: ratesSection(model, ui), sources: sourcesSection(model, ui),
    detail: detailSection(model, ui), total: totalSection(model, ui), fields: fieldsSection(model, ui), command: commandSection(model),
  };
}

const TITLES = { overview: '綜合資訊', basic: '基本資訊', stats: '素質資訊', rates: '秘法技能倍率', sources: '素質來源', detail: '明細', total: '素質來源總表', procat: '普洛貓指令' };

/** One line per card, shown beside its title while it is folded. */
export function summaries({ info, table, arcana, rates, detail, procat, gear }) {
  const by = Object.fromEntries(info.map((r) => [r.label, r.value]));
  return {
    overview: `${by['角色名稱']}・${by['當前秘法']}`,
    basic: `${by['角色名稱']}・${by['當前秘法']}`,
    stats: arcana.headline.map((k) => `${stat(k).label} ${statValue(table.totals, k)}`).join('・'),
    rates: rates ? `${rates.length} 項倍率` : '這個秘法還沒支援',
    sources: `${gear.items?.length ?? 0} 件裝備`,
    detail: detail.name,
    total: `${table.groups.filter((g) => Object.keys(g.sum).length).length} 類來源`,
    procat: procat ? `${procat.name}指令` : PROCAT_ONLY,
  };
}

/** The whole result area. isOpen: (card id) => whether it is unfolded. */
export function renderPage(model, ui, isOpen = () => true) {
  const s = renderSections(model, ui);
  const line = summaries(model);
  const card = (id, body, attrs) => `<section class="card g-${id}" id="gear-${id}"><h2><button type="button" class="g-head" data-fold="${id}" aria-expanded="${isOpen(id)}" aria-controls="gear-${id}-body">${TITLES[id]}<small data-summary="${id}">${esc(line[id])}</small></button></h2><div id="gear-${id}-body" ${attrs}${isOpen(id) ? '' : ' hidden'}>${body}</div></section>`;
  const plain = (id) => card(id, s[id], `class="g-body" data-section="${id}"`);
  return `<div class="g-notice" data-section="notice">${s.notice}</div>
    ${plain('overview')}
    <div class="g-top">${plain('basic')}${plain('stats')}${plain('rates')}</div><div class="g-mid">${plain('sources')}${plain('detail')}</div>${plain('total')}
    ${card('procat', `<p class="g-dim g-author">普洛貓由 ropkcat 製作</p><div data-section="fields">${s.fields}</div><div data-section="command">${s.command}</div>`, 'class="g-commands"')}`;
}

export { esc, PROCAT_ONLY, signed };
