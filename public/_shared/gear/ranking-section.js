// The card that compares the extra equipment sets (ranking.js). Only for a code that has them.
import { shown } from './detail.js';
import { LOGIN_AGAIN, doubtsHtml } from './doubts.js';
import { esc, skillName, stat, statValue } from './html.js';

const FIRST = 5; // places in sight; the set in use is always shown
const rounded = (v) => Math.round(v).toLocaleString('en-US');
const scoreText = (item, v) => (item.trial ? rounded(v) : `${shown(v)}${item.unit}`);
const warn = (text) => (text ? `<small class="g-warn">${esc(text)}</small>` : '');
/** Shows the set in the details further down; see look.js. */
const lookButton = ({ index, name }) => `<button type="button" class="g-link" data-look="${index}" aria-label="看${esc(name)}的明細">看明細</button>`;
const inUse = ({ active }) => (active ? '<span class="g-used">使用中</span>' : '');

/** What every number of a ranking lacks is said once for the whole card. */
function commonGaps(items) {
  const all = items.flatMap((i) => [...i.entries, ...i.unknown]).map((e) => e.missing);
  return all.length ? all[0].filter((text) => all.every((list) => list.includes(text))) : [];
}

/** Without the ticks no set changes the stones, which is said once for the card and not for every set: { sets, items, noTicks }. */
function withoutTicks({ sets, items }) {
  const unread = (u) => u.why === 'echoUnread';
  const noTicks = sets.some((s) => s.uncertain.some(unread)) && sets.every((s) => s.active || s.uncertain.some(unread));
  const quiet = (list) => (noTicks ? list.map((s) => ({ ...s, uncertain: s.uncertain.filter((u) => !unread(u)) })) : list);
  return { sets: quiet(sets), items: items.map((i) => ({ ...i, entries: quiet(i.entries) })), noTicks };
}

function rankBlock(item, ui, common) {
  const open = ui.open.has(`rank:${item.key}`);
  const seen = item.entries.filter((e, i) => open || i < FIRST || e.active);
  const hidden = item.entries.length - item.entries.filter((e, i) => i < FIRST || e.active).length;
  const line = (e) => {
    const gaps = e.missing.filter((text) => !common.includes(text));
    return `<li${e.place === 1 ? ' class="g-first"' : ''}><span class="g-place">${e.place}</span><div><span class="g-setname">${esc(e.name)}</span>${inUse(e)}${lookButton(e)}<small>${esc([e.weapon, e.note].filter(Boolean).join('・'))}</small>${doubtsHtml(e.uncertain)}${warn(gaps.length ? `不完整，缺：${gaps.join('、')}` : '')}</div>
      <div class="g-score"><b>${esc(scoreText(item, e.score))}</b><small>${e.place === 1 ? '最高' : `${shown(e.gap)}%`}</small></div></li>`;
  };
  const others = (list, title, text) => (list.length ? `<p class="g-note">${title}：${esc(list.map(text).join('、'))}</p>` : '');
  return `<section class="g-sec"><h3>${skillName(ui, item.skill, item.name, 28)}${item.trial ? '<span class="g-trialmark">試算</span>' : ''}${item.what ? `<small>${esc(item.what)}</small>` : ''}</h3>
    ${seen.length ? `<ol class="g-places">${seen.map(line).join('')}</ol>` : '<p class="g-dim">沒有可以排名的組。</p>'}
    ${hidden ? `<button type="button" class="g-fold" data-open="rank:${esc(item.key)}" aria-expanded="${open}">${open ? '只看前幾名' : `其餘 ${hidden} 組`}</button>` : ''}
    ${others(item.unknown, '無法計算', (e) => `${e.name}（缺${e.missing.join('、')}）`)}${others(item.unfit, '武器不符', (e) => `${e.name}（${e.weapon ?? '空手'}）`)}</section>`;
}

/** The numbers behind the places, one line for each set. */
function numbersTable({ sets, items }, arcana) {
  const found = (item, s) => [...item.entries, ...item.unknown].find((e) => e.index === s.index);
  const keys = [...new Set([...arcana.headline, ...(items.some((i) => i.trial) ? ['balance', 'critDamage', 'extraDamage', 'arcanaDamage'] : [])])];
  const partsOf = (s) => items.map((i) => found(i, s)?.parts).find(Boolean);
  const own = !items.some((i) => i.trial) ? [] : [['平均傷害', (p) => rounded(p.attack)], ['有效暴擊率', (p) => `${shown(p.critRate)}%`], ['武器額外', (p) => `${shown(p.weaponExtra)}%`], ['最終傷害', (p) => `×${Math.round(p.final * 10000) / 10000}`]];
  const cells = (s) => [
    ...items.map((i) => { const e = found(i, s); return !e ? '—' : i.trial ? (e.parts.rate === null ? '—' : `${shown(e.parts.rate)}%`) : e.score === null ? '—' : scoreText(i, e.score); }),
    ...own.map(([, text]) => { const p = partsOf(s); return p && !Object.values(p).includes(null) ? text(p) : '—'; }), ...keys.map((key) => statValue(s.stats, key))];
  return `<div class="g-scroll" data-keep-scroll="compare" tabindex="0" role="region" aria-label="各組的數值"><table class="g-table g-setnumbers"><thead><tr><th scope="col">組</th>${[...items.map((i) => `${i.name}${i.trial ? '倍率' : ''}`), ...own.map(([name]) => name), ...keys.map((key) => stat(key).label)].map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${sets.map((s) => `<tr><th scope="row">${esc(s.name)}${s.active ? '<small>使用中</small>' : ''}</th>${cells(s).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function equipmentList(s) {
  const doubt = (slot) => s.uncertain.filter((u) => u.slot === slot);
  const kept = (e) => !e.own && s.index !== -1 && e.names.length && !doubt(e.slot).some((u) => u.why === 'original'); // that one says so itself
  const row = (label, kept, body) => `<li${kept ? ' class="g-kept"' : ''}><span>${label}</span><b>${body}</b></li>`;
  const titleRow = s.titles ? row('稱號', s.titles.kept, `${esc(s.titles.names.join('、'))}${s.titles.kept && !doubt('titles').length ? '<small>沿用原稱號</small>' : ''}${doubtsHtml(doubt('titles'))}`) : '';
  const stoneText = ({ name, kept: same, off }) => (off ? '<small>這組會拿下一顆</small>' : name && `${esc(name)}${same ? '<small>沿用</small>' : ''}`);
  const stoneRow = s.stones ? row('回音石', s.stones.some((e) => e.name) && s.stones.every((e) => !e.off && (e.kept || !e.name)), `${s.stones.map(stoneText).filter(Boolean).join('、') || '—'}${doubtsHtml(doubt('echo'))}`) : '';
  return `<div class="g-setitems"><h4>${esc(s.name)}${inUse(s)}${lookButton(s)}</h4>${s.upgrades ? `<small>${esc(s.upgrades)}</small>` : ''}
    <ul class="g-lines">${titleRow}${s.equipment.map((e) => `<li${e.own || s.index === -1 ? '' : ' class="g-kept"'}><span>${e.label}</span><b>${esc(e.names.join('、') || '—')}${kept(e) ? '<small>沿用原裝備</small>' : ''}${e.off ? '<small>這組會脫下</small>' : ''}${doubtsHtml(doubt(e.slot))}</b></li>`).join('')}${stoneRow}</ul>
    <small>套裝：${esc(s.effects.join('、') || '沒有生效的套裝')}</small></div>`;
}

const AVERAGE = {
  physical: '平均傷害＝最小傷害＋（最大傷害－最小傷害）× 平衡性', magic: '平均傷害用魔法攻擊力，倍率用最大倍率', alchemy: '平均傷害用四屬性鍊金術傷害的平均', puppet: '平均傷害用小丑人偶的最大、最小傷害與平衡性，暴擊傷害用人偶的',
};

function notes({ ranking }, extras) {
  const damage = ranking.filter((r) => r.attack);
  const talents = damage.filter((r) => r.skill < 59000).map((r) => r.name);
  return `<p class="g-note">每一組都整組換上，套裝效果重新計算，${extras ? '裝備、稱號與回音石照該組的設定替換，' : ''}角色的其他部分不變；不會混搭各組的裝備。以武器組 I 計算，倍率的條件同秘法技能倍率。</p>
    ${damage.length ? `<p class="g-note">試算的傷害指數＝平均傷害 × 技能倍率 ×（1＋暴擊率 × 暴擊傷害）×（1＋額外傷害＋秘法額外傷害）×（1＋武器等級額外傷害）× 最終傷害，只用來比較自己的各組，不是實際傷害。${esc([...new Set(damage.map((r) => AVERAGE[r.attack]))].join('；'))}。${talents.length ? `${esc(talents.join('、'))}是才能技能，不計秘法額外傷害。` : ''}${damage.map((r) => r.note).filter(Boolean).map(esc).join('')}</p>
    <p class="g-note">未計入：目標的防禦與保護、防禦貫通、銳利、精靈武器對目標的加成、箭矢倍率、連續技卡片。</p>` : ''}`;
}

export function rankingSection(comparison, arcana, ui) {
  if (comparison.reason) return `<p class="g-dim">${esc(comparison.reason)}</p>`;
  const { sets, items, noTicks } = withoutTicks(comparison);
  const common = commonGaps(items);
  const fold = (id, text, body) => { const open = ui.isOpen(id); return `<button type="button" class="g-fold" data-fold="${id}" aria-expanded="${open}">${text}</button>${open ? body() : ''}`; };
  return `<div class="g-ranks">${items.map((i) => rankBlock(i, ui, common)).join('')}</div>
    ${common.length ? `<p class="g-note g-warn">各組都不完整，缺：${esc(common.join('、'))}。</p>` : ''}
    ${noTicks ? `<p class="g-note g-warn">代碼沒有各組回音石的勾選，所以每一組都用目前的回音石計算。要補上請開著 mogugi，${LOGIN_AGAIN}。</p>` : ''}
    ${fold('setNumbers', '各組的數值', () => numbersTable(comparison, arcana))}
    ${fold('setItems', sets.some((s) => s.stones) ? '各組的裝備、稱號與回音石' : '各組的裝備與套裝', () => `<div class="g-setlist">${sets.map(equipmentList).join('')}</div>`)}
    ${notes(arcana, sets.some((s) => s.stones))}`;
}
