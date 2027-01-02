// Turns a decoded code into HTML strings. No DOM here, so the tests can read the result.
import { finalTotalText } from './final-damage.js';
import { STATS } from './info.js';
import { esc, pair, skillName, stat, statValue } from './html.js';
import { arcanaRelics } from './bonuses.js';
import { oghamFact, renderOverview, tellsFrom } from './overview.js';
import { LOGIN_AGAIN, doubtsHtml, fromSmall } from './doubts.js';
import { lacksHtml, lacksOf } from './lacks.js';
import { arcanaOf } from './arcana/index.js';
import { basicInfo } from './basic.js';
import { BLESSING_STAGES, sourceTable } from './total.js';
import { statGroups, tableColumns } from './columns.js';
import { RANK_NAMES } from './base.js';
import { FOLDED_LISTS, listFold } from './folds.js';
import { debuffRows } from './debuffs.js';
import { debuffSets } from './debuff-sets.js';
import { astrologySection } from './astrology-section.js';
import { debuffSection } from './debuff-section.js';
import { petsSection, traitsSection } from './extras-section.js';
import { derivedRows, placeDerived } from './derived.js';
import { factorText, rateFormula } from './rates.js';
import { COMMANDS, noProcat, renderProcat, withDolls } from './commands.js';
import { withoutBuffs } from './buffs.js';
import { DOLLS, dollState, kindOf, songBuff, statsOfDolls, totalOf } from './dolls.js';
import { SUMMON_AGAIN, dollsSection } from './dolls-section.js';
import { pickCircles } from './circles.js';
import { bestNumbers } from './best-sets.js';
import { numbersOf } from './candidates.js';
import { lookedAt } from './look.js';
import { withPartColumn } from './part-column.js';
import { partySection } from './party-section.js';
import { compareSets } from './ranking.js';
import { rankingSection } from './ranking-section.js';
import { unreadKeys } from './keys.js';
import { sharpnessOf, withSharpness } from './sharpness.js';
import { gainsOf, START_GAINS, START_TRIAL } from './gains.js';
import { gainsSection } from './gains-section.js';
import { START_DAMAGE, damageModel } from './damage-model.js';
import { damageSection } from './damage-section.js';
import { OWN, fieldsSection } from './procat-section.js';
import { DEFAULT_BUFFS } from './song-buffs.js';
import { weaponPockets } from './sources.js';
import { critOf, critParts, detailGroups, withCritCap } from './crit.js';
import { detailOf, finalDamageText, mainWeapon, shown, signed } from './detail.js';

export const freshUi = () => ({ weaponSet: 'I', selected: 'p:10', detailSet: null, open: new Set(), ranks: {}, manual: {}, manualFarm: [], blessing: 0, circles: 'auto', chart: null, buffs: DEFAULT_BUFFS, dolls: null, dollsAll: null, dollEffect: '', damage: START_DAMAGE, damageLog: null, damageError: '', gains: START_GAINS, trial: START_TRIAL, gainTab: 'debuff', gainColumn: {}, gainView: {}, gainMost: true, unmet: new Set(), curiosity: 0, tried: false, fieldFolds: {}, failed: [], debugData: 'all', shareName: '', calc: null, isOpen: () => false, img: () => '' });

/** The weapon set in use, where the page starts. A code without it starts at I. */
const setInUse = (gear) => (gear?.panel?.weaponSet === 1 ? { weaponSet: 'II', selected: `p:${weaponPockets('II')[0]}` } : {});

/** For the next gear: the ticked buffs and the like are the player's, not of the code. Those of a share are of who made it, so only the way of looking stays. keepDolls: each arcana wants others. */
export const nextUi = (ui, keepDolls, gear) => ({
  ...freshUi(), ...setInUse(gear),
  ...(ui && { gainTab: ui.gainTab, gainColumn: ui.gainColumn, gainView: ui.gainView, gainMost: ui.gainMost }),
  ...(ui && !ui.shared && { damage: ui.damage, damageLog: ui.damageLog, buffs: ui.buffs, curiosity: ui.curiosity, dolls: keepDolls ? ui.dolls : null }),
});

/** The pages with one calculator, by the part of `party` they are about (ui.calc): their cards in order. */
export const CALCS = {
  music: { gains: '調整裝備', rates: '技能效果', detail: '娃娃背包', procat: '普洛貓指令' },
  debuff: { gains: '調整裝備', rates: '技能效果' },
};
/** What such a page has of `party`. It has no stat panel, so nothing is told apart from one. */
const partyFor = (party, calc) => party?.filter((p) => p.key === calc).map((p) => ({ ...p, groups: p.groups.map((g) => ({ ...g, from: { ...g.from, apart: '' } })) })) ?? null;

/** Which gear each song is taken from, for its command: { [battle, vivace, march]: { gear, weaponSet, name, part: with all songs } }, or null without an instrument. */
function songGears(party, candidates, options) {
  const groups = party?.find((p) => p.key === 'music')?.groups ?? [];
  if (!groups.length) return null;
  return Object.fromEntries(options.arcana.party.music.map((song) => {
    const { from } = groups.find((g) => g.plain.some((p) => p.key.startsWith(song)));
    const c = candidates.find((x) => x.index === from.index && x.weaponSet === from.weaponSet);
    return [song, { gear: c.gear, weaponSet: c.weaponSet, name: from.name, part: numbersOf(c, options).part('music') }];
  }));
}

/** What is chosen in the details for the dolls, which are no source of the page. */
const OF_DOLLS = 'group:doll';

/** Everything the sections need, computed once per change. */
export function buildModel(gear, data, given) {
  const { weaponSet, manualFarm, manual, ranks, blessing, unmet } = given;
  const classId = gear.profile?.multiClass?.currentClassId;
  const arcana = arcanaOf(classId);
  const dolls = dollState(gear, data, given, kindOf(arcana));
  const forSongs = dolls.kind === 'music';
  // The songs count the dolls as one more thing that is ticked.
  const ui = forSongs && dolls.chosen.length ? { ...given, buffs: [...given.buffs, songBuff(dolls)] } : given;
  const sourcesWith = (more) => sourceTable(gear, data, { weaponSet, manualFarm, blessing, unmet, ...more });
  const sources = sourcesWith({ dolls: statsOfDolls(totalOf(dolls.dolls, dolls.out ?? []).effects) });
  const derived = derivedRows(arcana, { gear, data, totals: sources.totals, weaponSet });
  const table = { ...sources, groups: placeDerived(sources.groups, derived) };
  const procat = COMMANDS[arcana.command] ?? null;
  const circles = pickCircles(gear, data, arcana, ui.circles);
  // The set of circles the page is on; without one of the arcana, the one about these skills.
  const weaken = { weaponSet, ranks, circles: circles?.chosen ?? ui.circles };
  const best = debuffSets(gear, data, weaken);
  const comparison = compareSets(gear, data, ui);
  const { candidates, options, rates, party: parts, figures } = bestNumbers(gear, data, ui);
  const party = ui.calc ? partyFor(parts, ui.calc) : parts;
  if (forSongs) { const best = dolls.best(); options.dolls = { chosen: ui.buffs.find((b) => b.kind === DOLLS), best: songBuff(best) }; }
  const gains = gainsOf(party, candidates, options, ui.gains, ui.trial);
  const autoOf = (songs) => (procat ? withDolls(procat, procat.auto({ gear, data, weaponSet, manualFarm, table, circles, manual, arcana, buffs: options.buffs, curiosity: ui.curiosity, songs }), dolls, () => [table, sourcesWith({ trial: statsOfDolls(dolls.effects) })]) : {});
  const now = autoOf(songGears(party, candidates, options));
  // The command can also be of the gear with what is tried in 提升效益.
  const changes = procat?.part && gains?.find((p) => p.key === procat.part);
  const tried = changes && ui.tried ? changes.tried() : null;
  const auto = tried ? Object.fromEntries(Object.entries(autoOf(tried.songs)).map(([f, a]) => [f, a.value === now[f]?.value ? now[f] : { ...a, detail: `${ui.calc ? '' : '提升效益'}修改後，原本 ${now[f]?.value ?? '讀不到'}` }])) : now;
  const values = Object.fromEntries(Object.entries(procat?.FIELDS ?? {}).map(([f, d]) => [f, manual[f] ?? auto[f]?.value ?? d.default]));
  const wornPart = Object.keys(arcana.party ?? {}).map((key) => numbersOf(candidates.find((c) => c.from.worn && c.weaponSet === weaponSet), options).part(key)).find((p) => p?.column);
  const look = lookedAt({ gear, table, unmet, ui, candidates, options });
  return {
    gear, data, arcana, weaponSet, badge: data.arcana[classId]?.icon ? classId : null, table, procat, auto, values, circles, canTry: Boolean(changes), untold: tried ? procat.untoldOf(tried) : [],
    ogham: oghamFact(gear, data),
    relics: arcanaRelics(gear, data),
    damage: ui.calc ? null : damageModel(gear, data, { table: sources, circles, ui, dolls: dolls.out === null ? null : statsOfDolls(totalOf(dolls.dolls, dolls.out ?? []).effects) }),
    info: basicInfo(gear, data),
    crit: critParts(gear, data, { totals: table.totals, weaponSet }),
    sharpness: sharpnessOf(gear, data, weaponSet),
    rates, party, figures,
    gains,
    dolls: { ...dolls, inSources: forSongs || dolls.dolls.known },
    partColumn: wornPart?.column ?? null,
    debuffs: best?.rows ?? debuffRows(gear, data, weaken),
    debuffSets: best?.sets ?? 0,
    derived,
    comparison,
    candidates: candidates.length,
    weapon: mainWeapon(gear, data, weaponSet),
    look,
    selected: look.selected,
    detail: look.selected === OF_DOLLS ? { label: '其他加成', name: '娃娃背包', sections: [] } : look.settle(detailOf(look.selected, look.gear, data, { weaponSet, groups: detailGroups(look.table, look.gear, data, weaponSet), unmet: look.unmet })),
    command: procat ? renderProcat(procat, values) : null,
    noProcat: procat ? '' : noProcat(data.arcana[classId]?.local_name),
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
    <div class="g-block">${blessing}</div>${gear.source ? `<p class="g-note">由 ${esc(gear.source.app)} ${esc(gear.source.version)} 產生</p>` : ''}`;
}

/** Numbers of the current arcana below the stats: the value or what is missing. What they are made of is in the source table, never here. */
function derivedBlock(rows) {
  if (!rows.length) return '';
  return `<div class="g-block g-derived">${rows.map((r) => (r.value === null ? pair(r.label, '尚無法計算', `<small>缺：${esc(r.missing.join('、'))}</small>`)
    : pair(r.label, `${shown(r.value)}${r.unit}`))).join('')}</div>`;
}

/** The rate of the panel and the cap, with the final chance of the ego weapon in it like the column of the source table. The one that counts is in the overview. */
function critBlock({ critRate }, crit) {
  const { panel, cap, total } = critOf(crit);
  const small = (text) => (text ? `<small>${esc(text)}</small>` : '');
  return `<div class="g-block g-derived">${pair(stat('critRate').label, panel === null ? '—' : `${shown(panel)}%`, small(critRate.partial))}${cap.value === null
    ? pair('暴擊率上限', '—', small('上限未知：代碼沒有秘法等級獎勵')) : pair('暴擊率上限', `${shown(total)}%`, small(cap.missing.length ? `上限未含${cap.missing.join('、')}` : ''))}</div>`;
}

function statsSection({ table: { totals, groups, finalDamage }, arcana, derived, crit, sharpness }, ui) {
  const { headline, damage, attributes, pools, defence, others } = Object.fromEntries(statGroups(arcana).map((g) => [g.id, g.keys]));
  const open = ui.isOpen('otherStats');
  const block = (keys) => `<div class="g-block g-two">${keys.map((k) => pair(stat(k).label, statValue(totals, k), totals[k].partial ? `<small>${totals[k].partial}</small>` : '')).join('')}</div>`;
  const assuming = groups.flatMap((g) => g.rows).filter((r) => r.assumed);
  const assumed = assuming.length ? `<p class="g-note g-warn">有 ${assuming.reduce((n, r) => n + r.assumed, 0)} 項附魔加成是假設條件成立：${esc(assuming.map((r) => r.name ?? r.label).join('、'))}。不符合的話，在素質來源點該裝備取消勾選。</p>` : '';
  const capUnknown = STATS.some(({ key }) => totals[key].capUnknown);
  return `${block([...headline, ...damage].filter((key) => key !== 'critRate'))}${finalDamage.length ? `<div class="g-block">${finalDamage.map((f) => pair(f.name, finalDamageText(f.percent))).join('')}${finalDamage.length > 1 ? pair('最終傷害合計', finalTotalText(finalDamage)) : ''}</div>` : ''}
    ${critBlock(totals, crit)}<div class="g-block g-derived">${pair('銳利', sharpness ? shown(sharpness.value) : '—', sharpness ? '' : '<small>代碼沒有主手的銳利</small>')}</div>${derivedBlock(derived)}${block(attributes)}${block(pools)}${block(defence)}
    ${others.length ? `<div class="g-block"><button type="button" class="g-fold" data-fold="otherStats" aria-expanded="${open}">其他素質（${others.length} 項）</button></div>${open ? block(others) : ''}` : ''}
    <p class="g-note">由基礎值與讀得到的來源加總，部分來源未計入，遊戲改版後可能失真。${capUnknown ? '素質上限未知。' : ''}</p>${assumed}`;
}

const input = (field, value, label) => `<input type="number" inputmode="decimal" step="any" data-field="${field}" value="${esc(value)}" aria-label="${esc(label)}">`;

/** What each raised rate is made of. The page refreshes it while a number of the table is typed. */
export const rateFormulas = (rates) => rates.filter((r) => r.total !== null && r.total !== r.base)
  .map((r) => `<li>${esc(r.name)}＝${esc(rateFormula(r))}＝<b>${shown(r.total)}%</b></li>`).join('');

/** 衝射 408% × 4 發 × 同步 1.1, or null for a talent skill that counts once as it is. */
const hitsText = ({ name, each, hits, unit, sync, share, factors }) => (each !== null && (hits > 1 || sync.length || share !== 100 || factors.length)
  ? `${name} ${shown(each)}%${share === 100 ? '' : ` × ${shown(share)}%`}${hits > 1 ? ` × ${hits} ${unit}` : ''}${sync.map((v) => ` × 同步 ${shown(1 + v / 100)}`).join('')}${factors.map((f) => ` ${factorText({ ...f, parts: [] })}`).join('')}` : null);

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
  if (!circles) return `<p class="g-note">代碼沒有魔法陣資料。請開著 mogugi，${LOGIN_AGAIN}${arcana.rates ? '；也可以手動填寫' : ''}${procat && Object.keys(arcana.circles).some((f) => f in procat.FIELDS) ? '（在普洛貓指令的「${OWN}」）' : ''}。</p>`;
  const { sets, auto, chosen } = circles;
  const at = gear.magicCircles.setsAt?.slice(0, 16).replace('T', ' ');
  const option = (value, text, disabled = false) => `<option value="${value}"${String(ui.circles) === String(value) ? ' selected' : ''}${disabled ? ' disabled' : ''}>${text}</option>`;
  const options = [option('auto', `自動（${auto === null ? '沒有相關的組合' : `第 ${auto + 1} 組`}）`),
    ...sets.map((s, i) => { const empty = s.cells.every((c) => !c); return option(i, `第 ${i + 1} 組${empty ? '（空的）' : ''}`, empty); }), option('none', '不使用')].join('');
  const cells = chosen === null ? [] : sets[chosen].cells.filter(Boolean);
  const line = (c) => (c.text === null ? `<li class="g-warn">讀不到這個魔法陣${c.id ? `（#${esc(c.id)}）` : ''}</li>` : `<li>${esc(c.text)}<small>${esc(c.level)} 級</small></li>`);
  return `<div class="g-circles"><label class="g-pair"><span>魔法陣組合</span><select data-circles="set" aria-label="魔法陣組合">${options}</select></label>
    ${cells.length ? `<ul>${cells.map(line).join('')}</ul>` : ''}<p class="g-note">取自登入時${at ? `（${esc(at)}）` : ''}，改過要${LOGIN_AGAIN}。</p></div>`;
}

/** Where the formulas from the Korean calculator are from, and by name what they are not sure of. */
function basisNote({ korean, unsure, differs }) {
  if (!korean) return '';
  const more = [[unsure, '韓服工具沒有，照台服說明計算'], [differs, '和台服的說明或資料不一致']].filter(([list]) => list.length).map(([list, label]) => `<li>${label}：${esc(list.join('；'))}。</li>`).join('');
  return `<p class="g-note g-basis">倍率的算法依據韓服的計算工具，數值用台服的，還沒和台服的實際傷害核對。</p>${more ? `<ul class="g-note g-basis">${more}</ul>` : ''}`;
}

function ratesSection(model, ui) {
  const { rates, procat, party } = model;
  if (party) return partySection(party, ui, circlesBlock(model, ui));
  if (!rates) return `<p class="g-dim">這個秘法還沒支援</p>`;
  const percent = (v) => (v ? `${shown(v)}%` : '—');
  const kindOf = (echo) => (echo ? '回音石' : '細工');
  const merged = rates.filter((r) => r.borrowed);
  const open = ui.isOpen('rateParts');
  const leftOut = [...new Set(['額外傷害', '秘法額外傷害', ...rates.flatMap((r) => r.leftOut)])];
  const hasErg = rates.some((r) => r.erg || r.own || r.weapon || r.sets || r.setAdd);
  const hasSync = rates.some((r) => r.sync.length || r.fromSync);
  const hasFactors = rates.some((r) => r.factors.length);
  const factorCell = (r) => r.factors.map((f) => `<small>${esc(f.name)}${f.times === null ? ' 尚無資料' : ` ×${esc(Math.round(f.times * 1000) / 1000)}`}${f.assumed ? '（假設最高段位）' : ''}</small>`).join('') || '—';
  const syncCell = (r) => (r.fromSync ? percent(r.base) : r.sync.map((v) => `×${shown(1 + v / 100)}`).join('<br>') || '—');
  const rows = rates.map((r) => {
    const missing = [...new Set([...r.missing, ...(r.borrowed?.missing ?? [])])];
    const options = RANK_NAMES.map((name, i) => `<option value="${i + 1}"${i + 1 === r.rank ? ' selected' : ''}>${name}</option>`).join('');
    const rank = r.assumedRank || ui.ranks[r.skill] ? `<select data-rank="${r.skill}" aria-label="${esc(r.name)}段位">${options}</select>${r.assumedRank ? '<small>假設最高段位</small>' : ''}` : '';
    // A circle bonus that is also a field of the command is typed there.
    const circle = r.circleField && !(procat && r.circleField in procat.FIELDS) ? input(r.circleField, r.circle, `${r.name}魔法陣`) : percent(r.circle);
    return `<tr><th scope="row">${skillName(ui, r.skill, r.name, 28)}<small class="g-phone">合計 <b data-total="${r.key}">${percent(r.total)}</b></small>${r.borrowed ? `<small class="g-phone">合併 <b data-combined="${r.key}">${percent(r.combined)}</b></small>` : ''}${tellsFrom(r, ui.weaponSet) ? fromSmall(r.from) : ''}${rank}${missing.length ? `<small class="g-warn">不完整，缺：${esc(missing.join('、'))}</small>` : ''}</th>
      <td class="g-wide">${r.fromSync ? '—' : r.base === null ? '尚無資料' : `${percent(r.base)}${r.fixed.map(([label, v]) => `<small>${esc(label)} +${shown(v)}%</small>`).join('')}`}</td><td>${percent(r.reforge)}${r.reforgeLevel ? `<small>${kindOf(r.fromEcho)} Lv.${esc(r.reforgeLevel)}</small>` : ''}${r.unused ? `<small>${kindOf(r.unused.echo)} ${percent(r.unused.value)}（Lv.${esc(r.unused.level)}）未生效</small>` : ''}</td>
      <td>${percent(r.ogham)}</td><td>${circle}</td><td>${percent(r.relic)}</td>${hasErg ? `<td>${percent(r.erg)}${r.own ? `<small>武器 +${shown(r.own)}%</small>` : ''}${r.weapon ? `<small>武器 ×${shown(1 + r.weapon / 100)}</small>` : ''}${r.setAdd ? `<small>套裝 +${shown(r.setAdd)}%</small>` : ''}${r.sets ? `<small>套裝 ×${shown(1 + r.sets / 100)}</small>` : ''}</td>` : ''}${hasSync ? `<td>${syncCell(r)}</td>` : ''}${hasFactors ? `<td class="g-times">${factorCell(r)}</td>` : ''}<td class="g-sum" data-total="${r.key}">${percent(r.total)}</td>${!merged.length ? '' : r.borrowed ? `<td>${percent(r.borrowed.total)}<small>${skillName(ui, r.borrowed.rows[0].skill, hitsText(r.borrowed) ?? r.borrowed.name, 20)}</small></td><td class="g-sum" data-combined="${r.key}">${percent(r.combined)}</td>` : '<td>—</td><td>—</td>'}</tr>`;
  }).join('');
  const unfit = rates.filter((r) => !r.from).map((r) => r.name);
  const picked = rates.some((r) => tellsFrom(r, ui.weaponSet)) ? `<p class="g-note">每個技能各取倍率最高的一組，${model.candidates > 2 ? '額外裝備欄的各組與' : ''}武器組 I、II 都算；相同時以${model.candidates > 2 ? '原裝備、編號低的' : '武器組 I '}為準。素質資訊是目前穿著的武器組 ${ui.weaponSet} 的數字。</p>` : '';
  return `<div class="g-scroll" data-keep-scroll="rates" tabindex="0" role="region" aria-label="秘法技能倍率表"><table class="g-table g-rates"><thead><tr><th scope="col">技能</th><th scope="col" class="g-wide">基礎</th><th scope="col">細工/回音</th><th scope="col">歐甘</th><th scope="col">魔法陣</th><th scope="col">遺物</th>${hasErg ? '<th scope="col">聚能/武器</th>' : ''}${hasSync ? '<th scope="col">秘法<br>同步</th>' : ''}${hasFactors ? '<th scope="col">其他<br>倍數</th>' : ''}<th scope="col">合計</th>${merged.length ? '<th scope="col">對應技能</th><th scope="col">合併</th>' : ''}</tr></thead><tbody>${rows}</tbody></table></div>
    ${picked}${unfit.length ? `<p class="g-note">主手的武器都不合，用目前穿著的武器組 ${ui.weaponSet} 計算：${esc(unfit.join('、'))}。</p>` : ''}${circlesBlock(model, ui)}
    <button type="button" class="g-fold" data-fold="rateParts" aria-expanded="${open}">倍率的組成</button>
    ${open ? `<ul class="g-note g-formulas g-raised" aria-label="倍率的組成">${rateFormulas(rates)}</ul>${merged.length ? `<ul class="g-note g-formulas g-merged" aria-label="合併倍率的組成">${mergeFormulas(rates)}</ul>` : ''}` : ''}
    ${basisNote(model.arcana)}<p class="g-note">${model.arcana.korean ? '' : '倍率未經實際傷害驗證。'}未計入：${esc(leftOut.join('、'))}。${model.arcana.conditions ? `計算條件：${esc(model.arcana.conditions)}。` : ''}</p>`;
}

const SLOTS = [[16, '左飾品'], [8, '頭'], [17, '右飾品'], ['main', '主手'], [5, '衣服'], ['off', '副手'], [6, '手'], [7, '腳'], [9, '長袍']];

const foldButton = (id, count, open) => `<button type="button" class="g-fold" data-fold="${listFold(id)}" aria-expanded="${open}">各項（${count}）</button>`;

function sourcesSection({ look, selected, dolls }, ui) {
  const { gear, table } = look;
  const item = (p) => (gear.items ?? []).find((e) => e.pocket === p)?.item;
  const slot = (key, label, image, name) => `<button type="button" class="g-slot" data-select="${esc(key)}" aria-pressed="${selected === key}" aria-label="${esc(`${label}：${name ?? '空'}`)}">${image ? `<img alt="" src="${esc(image)}" loading="lazy"><span hidden>${esc(name ?? label)}</span>` : `<span>${esc(name ?? label)}</span>`}</button>`;
  const worn = (p, label) => { const it = item(p); return slot(`p:${p}`, label, it && ui.img('inv', it.id), it && (table.groups.flatMap((g) => g.rows).find((r) => r.pocket === p)?.name ?? `#${it.id}`)); };
  const [main, ...offs] = weaponPockets(ui.weaponSet);
  const off = offs.filter(item);
  const grid = SLOTS.map(([p, label]) => {
    if (p === 'main') return worn(main, label);
    if (p !== 'off') return worn(p, label);
    return off.length > 1 ? `<div class="g-split">${off.map((o) => worn(o, `副手（${o}）`)).join('')}</div>` : worn(off[0] ?? offs[0], label);
  }).join('');
  const oghams = table.groups.find((g) => g.id === 'ogham').rows.map((r) => slot(`ogham:${r.slot}`, `歐甘 ${r.slot}`, r.kind && ui.img('ogham', r.kind), r.name)).join('');
  const block = (title, cls, body, extra = '') => `<div class="g-part"><div class="g-parthead"><h3>${title}</h3>${extra}</div><div class="${cls}">${body}</div></div>`;
  const sets = ['I', 'II'].map((s) => `<button type="button" data-set="${s}" aria-pressed="${ui.weaponSet === s}" aria-label="武器組 ${s}">${s}</button>`).join('');
  const others = ['farm', 'totem', 'skill', 'talent', 'arcana', 'condition'].map((id) => { const g = [...table.lists, ...table.groups].find((x) => x.id === id); return !g ? '' : `<button type="button" class="g-item" data-select="group:${id}" aria-pressed="${selected === `group:${id}`}"><span>${g.name}</span><b>${g.rows.length || '—'}${g.rows.length ? ' 項' : ''}</b></button>`; }).join('')
    + (dolls.inSources ? `<button type="button" class="g-item g-dollitem" data-select="${OF_DOLLS}" aria-pressed="${selected === OF_DOLLS}" title="${esc(dolls.name)}"><span>娃娃背包</span><b>${esc(dolls.name || '選擇')}</b></button>` : '');
  return `${gearMenu(look)}<div class="g-sources">${block('裝備', 'g-grid', grid, `<div class="g-sets">${sets}</div>`)}
    <div class="g-side">${block('遺物', 'g-row g-4', [32, 33, 34, 35].map((p, i) => worn(p, `遺物 ${i + 1}`)).join(''))}
    ${block('回音石', 'g-row g-3', [62, 63, 64].map((p, i) => worn(p, `回音石 ${i + 1}`)).join(''))}${block('歐甘符文', 'g-row g-5', oghams)}
    ${block('威光・星塵', 'g-row g-2', worn(51, '威光') + worn(54, '星塵'))}</div></div>
    ${block('其他加成', 'g-others', others)}`;
}

/** Which equipment set the grid and the details show; '' when the code has only one gear. */
function gearMenu({ sets, index }) {
  if (!sets.length) return '';
  const option = ({ value, text }) => `<option value="${value}"${value === (index ?? '') ? ' selected' : ''}>${esc(text)}</option>`;
  return `<label class="g-gearset"><span>看哪一組裝備</span><select data-gearset="set">${sets.map(option).join('')}</select></label>`;
}

/** Above the details: whose they are, and the way back. */
function lookLine({ sets, index, name, uncertain, lacks }) {
  if (!sets.length) return '';
  if (index === null) return '<p class="g-looking"><span>正在看<b>目前穿著</b>的裝備</span></p>';
  return `<div class="g-looking g-other"><p><span>正在看<b>${esc(name)}</b>${index === -1 ? '' : '的裝備'}</span><button type="button" class="btn line" data-look="">回到目前穿著</button></p>
    ${doubtsHtml(uncertain)}${lacks.length ? `<small class="g-warn">${esc(`這組另外缺：${lacks.join('、')}`)}</small>` : ''}<small>只有裝備格與明細換成這一組，其他數值不變。</small></div>`;
}

function detailSection({ detail: d, look, selected, dolls, procat }, ui) {
  const line = (r) => (r.check ? `<label class="g-ask"><input type="checkbox" data-met="${esc(r.check)}"${r.on ? ' checked' : ''}><span>${esc(r.text)}<small>${r.on ? '代碼看不出是否符合，先當作符合；不符合請取消勾選' : '你取消了，沒有計入'}</small></span></label>`
    : r.text !== undefined ? `<p class="g-text">${esc(r.text)}</p>`
    : pair(r.label, r.value, r.note ? inline(r.note) : r.help ? `<small>${esc(r.help)}</small>` : ''));
  return `${lookLine(look)}<div><div class="g-dim">${esc(d.label)}</div><div class="g-name g-name2">${esc(d.name)}</div>${d.sub ? `<div class="g-dim">${esc(d.sub)}</div>` : ''}</div>
    ${d.sections.filter((s) => s.rows.length).map((s) => {
      const folds = FOLDED_LISTS.includes(s.list);
      const open = !folds || ui.isOpen(listFold(s.list));
      return `<div class="g-block g-detail"><h3>${folds ? foldButton(s.list, s.rows.length, open) : esc(s.title)}</h3>${open ? s.rows.map(line).join('') : ''}</div>`;
    }).join('')}${selected === OF_DOLLS ? `${dollsSection(dolls, ui)}${dollsNote(dolls.kind === 'music' ? '會算進音樂效果與普洛貓指令' : procat ? '只用在普洛貓指令' : '只供比較')}` : ''}`;
}

const HEAD = {
  attackMax: '最大<br>傷害', attackMin: '最小<br>傷害', magicAttack: '魔法<br>攻擊', alchemyFire: '鍊金<br>火', alchemyWater: '鍊金<br>水',
  alchemyWind: '鍊金<br>風', alchemyEarth: '鍊金<br>土', critRate: '暴擊<br>率', critCap: '暴擊率<br>上限', critDamage: '暴擊<br>傷害', extraDamage: '額外<br>傷害', arcanaDamage: '秘法<br>額外', balance: '平衡<br>性', healing: '治癒<br>效果', armorPierce: '防禦<br>貫通',
};

/** The key of a row with parts among what is open. The button that opens all leaves these shut: there are over 200 skills. */
const foldOf = (g, r) => (r.children ? `${g.id}:${r.id}` : null);

/** The column of a part is of the gear of the table, like all of it. This tells where the section of the part has its number from, when that is another gear. */
function partNote(party, column, ui) {
  const group = party?.flatMap((p) => p.groups).find((g) => g.column);
  if (!group) return '';
  const { from, title, column: { label } } = group;
  if (from.worn && from.weaponSet === ui.weaponSet) return '';
  const where = from.worn ? `武器組 ${from.weaponSet}` : from.name;
  if (column) return `這一欄是目前穿著的武器組 ${ui.weaponSet}，「${title}」用的是${where}。`;
  return from.worn ? `${label}用${where} 計算，切換過去就會列出這一欄。` : `${label}用${where}計算，沒有列在這張表。`;
}

const buffsNote = ({ on, gaps }) => (gaps ? `<p class="g-note">產生代碼時身上有${esc(on.join('、'))}，最大傷害與最小傷害的未知差值已經扣掉這些增益，其他欄位沒有扣。</p>`
  : `<p class="g-note g-warn">產生代碼時身上有${esc(on.join('、'))}，但代碼沒有增益的數值，最大傷害與最小傷害的未知差值會不準：請用新版 mogugi 重新複製。</p>`);

function totalSection({ gear, data, table, arcana, derived, party, partColumn: wanted, dolls }, ui) {
  const capped = withCritCap(table.groups, gear, data, ui.weaponSet);
  const sharp = withSharpness(capped.groups, gear, data, ui.weaponSet);
  const elsewhere = partNote(party, wanted, ui);
  const { groups, columns: added, note } = withPartColumn(sharp.groups, wanted);
  const others = arcana.others.length;
  const columns = tableColumns(arcana, [...derived, capped.column, sharp.column, ...added], ui.isOpen('otherColumns'));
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
  const buffs = withoutBuffs(gear, table, statsOfDolls(totalOf(dolls.dolls, dolls.out ?? []).effects));
  const gaps = columns.map(({ key, unit }) => { const v = buffs?.gaps?.[key] ?? table.unclassified[key]; return Number.isFinite(v) ? `<td>${v ? `${shown(v)}${unit}` : '0'}</td>` : '<td class="g-none">—</td>'; }).join('');
  const check = `<tr class="g-check"><th scope="row">未知差值</th>${gaps}<td class="g-none">—</td></tr>`;
  return `<div class="g-bar">${others ? `<button type="button" class="btn line" data-fold="otherColumns" aria-expanded="${ui.isOpen('otherColumns')}">${ui.isOpen('otherColumns') ? '只顯示主要欄位' : `顯示全部欄位（還有 ${others} 欄）`}</button>` : ''}<button type="button" class="btn line" data-act="${all ? 'close-all' : 'open-all'}">${all ? '全部收合' : '全部展開'}</button></div>
    <div class="g-scroll g-tall" data-keep-scroll="total" tabindex="0" role="region" aria-label="素質來源總表"><table class="g-table g-total"><thead><tr><th scope="col">來源</th>${columns.map(({ key, label }) => `<th scope="col">${HEAD[key] ?? label.replace(/(?=(?:最大|最小|暴擊)傷害$)/, '<br>')}</th>`).join('')}<th scope="col">技能倍率</th></tr></thead>
    <tbody>${body}${check}</tbody>
    <tfoot><tr><th scope="row">素質資訊</th>${columns.map(({ key, unit, value }) => `<td>${value === undefined ? statValue(table.totals, key) : value === null ? '—' : `${shown(value)}${unit}`}</td>`).join('')}<td class="g-none">—</td></tr></tfoot></table></div>${note || elsewhere ? `<p class="g-note">${esc(note + elsewhere)}</p>` : ''}${dolls.out === null ? `<p class="g-note g-warn">未知差值含召喚中的娃娃背包：${SUMMON_AGAIN}。</p>` : ''}${buffs ? buffsNote(buffs) : ''}`;
}

function commandSection({ procat, command, noProcat: why }) {
  return procat ? `<pre id="gear-command" tabindex="0">${esc(command)}</pre><button type="button" class="btn primary" data-act="copy">複製指令</button>` : `<p class="g-dim">${esc(why)}</p>`;
}

/** A page of CALCS has no numbers of an arcana without `party`, so there nothing is missing for them. */
function noticeSection({ gear, arcana, party }, ui) {
  const lost = ui.lost?.length ? `<p>這些調整無法還原：${ui.lost.map(esc).join('、')}</p>` : '';
  return (ui.calc && !party ? '' : lacksHtml(lacksOf(gear, arcana, ui.calc))) + lost + (ui.failed.length ? `<p>有 ${ui.failed.length} 份遊戲資料沒有載入，部分名稱與數值會缺少。</p><button type="button" class="btn line" data-act="retry">重新載入</button>` : '');
}

/** The cards behind 除錯 whose game data page.js loads only once that is open; ui.debugData is false until then. */
export const DEBUG_CARDS = ['astrology', 'traits', 'pets'];

const dollsNote = (text) => `<p class="g-note">${text}，不加進素質。</p>`;
/** renderSections() of a page of CALCS. For a code it has no numbers of there is only the card that says why. */
function calcSections(model, ui) {
  const { party, gains, dolls } = model;
  const notice = noticeSection(model, ui);
  if (!party) return { notice, rates: '<p class="g-dim">這個計算機只支援聖詠者，這份代碼目前的秘法不是聖詠者。</p>' };
  const rates = ratesSection(model, ui);
  if (!gains) return { notice, rates };
  const all = { gains: () => gainsSection(gains, ui, dolls), rates: () => rates, detail: () => dollsSection(dolls, ui) + dollsNote('會算進音樂效果與普洛貓指令') };
  return { notice, ...Object.fromEntries(Object.keys(CALCS[ui.calc]).filter((id) => all[id]).map((id) => [id, all[id]()])),
    ...('procat' in CALCS[ui.calc] && { fields: fieldsSection(model, ui), command: commandSection(model) }) };
}

/** { [section id]: html }; page.js puts each into its own element. Those of DEBUG_CARDS are only there when the code has something to show in them, compare only for a code with extra equipment sets, gains for one with the songs or the healing. */
export function renderSections(model, ui) {
  if (ui.calc) return calcSections(model, ui);
  const unread = unreadSection(model.gear);
  const extras = { astrology: astrologySection(model, ui), traits: traitsSection(model, ui), pets: petsSection(model) };
  return {
    ...(unread && { unread }), ...Object.fromEntries(DEBUG_CARDS.filter((id) => extras[id] !== undefined).map((id) => [id, ui.debugData ? extras[id] : '<p class="g-dim">載入中…</p>'])),
    notice: noticeSection(model, ui), overview: renderOverview(model, ui), ...(model.damage && { damage: damageSection(model.damage, ui) }), ...(model.gains && { gains: gainsSection(model.gains, ui, model.dolls) }), ...(model.comparison && { compare: rankingSection(model.comparison, model.arcana, ui) }), basic: basicSection(model, ui), stats: statsSection(model, ui), rates: ratesSection(model, ui), debuffs: debuffSection(model.debuffs, ui, model.debuffSets), sources: sourcesSection(model, ui),
    detail: detailSection(model, ui), total: totalSection(model, ui), fields: fieldsSection(model, ui), command: commandSection(model),
  };
}

const TITLES = { overview: '綜合資訊', damage: '傷害模擬', gains: '提升效益', compare: '額外裝備欄比較', basic: '基本資訊', stats: '素質資訊', rates: '秘法技能倍率', debuffs: '破防數值', sources: '素質來源', detail: '明細', total: '素質來源總表', astrology: '星盤與卡牌', pets: '寵物', traits: '戰鬥特性', procat: '普洛貓指令', todo: 'Todo', unread: '代碼帶了但還沒支援的欄位' };
/** Beside the title, in sight when the card is folded too. */
const TAGS = { damage: '測試中', debuffs: '試算', procat: 'Made by ropkcat' };
const TODO = `<ul>${['編輯素質'].map((t) => `<li>${t}</li>`).join('')}</ul>`;

/** Fields of a code no calculation reads yet; '' when it has none, as all codes from before v0.8.1. */
function unreadSection(gear) {
  const rows = unreadKeys(gear).map(({ key, items, values }) => `<li><code>${esc(key)}</code>（${items} 件）${esc(values.join('、'))}</li>`).join('');
  return rows && `<ul>${rows}</ul>`;
}

/** For checking the page, not for players: a switch nothing else on the page points to, and its cards only once it is on. No cards, no switch. */
const debugArea = (open, cards) => cards && `<div class="g-debug"><button type="button" data-fold="debug" aria-expanded="${open}" aria-controls="gear-debug-body">除錯</button><div id="gear-debug-body"${open ? '' : ' hidden'}>${cards}</div></div>`;

/** The whole result area. isOpen: (card id) => whether it is unfolded. */
export function renderPage(model, ui, isOpen = () => true) {
  const s = renderSections(model, ui);
  const card = (id, body, attrs) => `<section class="card g-${id}" id="gear-${id}"><h2><button type="button" class="g-head" data-fold="${id}" aria-expanded="${isOpen(id)}" aria-controls="gear-${id}-body">${CALCS[ui.calc]?.[id] ?? (id === 'rates' && model.party ? '秘法技能效果' : TITLES[id])}${TAGS[id] ? `<span class="g-tag">${TAGS[id]}</span>` : ''}</button></h2><div id="gear-${id}-body" ${attrs}${isOpen(id) ? '' : ' hidden'}>${body}</div></section>`;
  const plain = (id) => card(id, s[id], `class="g-body" data-section="${id}"`);
  const commands = () => card('procat', `<div data-section="fields">${s.fields}</div><div data-section="command">${s.command}</div>`, 'class="g-commands"');
  const noticeRow = `<div class="g-notice" data-section="notice">${s.notice}</div>`;
  if (ui.calc) return noticeRow + Object.keys(CALCS[ui.calc]).map((id) => (id === 'procat' ? (s.fields === undefined ? '' : commands()) : s[id] === undefined ? '' : plain(id))).join('');
  const [large, small] = [['compare', 'unread', 'astrology'], ['traits', 'pets']].map((ids) => ids.filter((id) => s[id] !== undefined).map(plain).join(''));
  return `${noticeRow}
    ${plain('overview')}${s.damage === undefined ? '' : plain('damage')}${s.gains === undefined ? '' : plain('gains')}
    <div class="g-top">${plain('basic')}${plain('stats')}${plain('rates')}</div>${plain('debuffs')}<div class="g-mid">${plain('sources')}${plain('detail')}</div>${plain('total')}
    ${commands()}
    ${card('todo', TODO, '')}${debugArea(isOpen('debug'), `${large}${small && `<div class="g-small">${small}</div>`}`)}`;
}

export { esc, signed };
