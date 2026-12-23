import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { critCap, critOf, withCritCap } from '../public/_shared/gear/crit.js';
import { tableColumns } from '../public/_shared/gear/columns.js';
import { displayed } from '../public/_shared/gear/info.js';
import { echoList, passiveList } from '../public/_shared/gear/bonuses.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const BONUS = ': : SetParamOnEquip(critical_rate_bonus, +250); : : SetParamOnEquip(Str, +1);';
const data = buildGearData({
  gear_item_name: [{ item_id: 5030526, local_name: '結界', description: '[*暴擊率上限增加: +1%]' }],
  farm_facility: [{ facility_id: 1218, kit_item_id: 5030526, additional_bonus_id: 191 }],
  talent: [{ talent_id: 1, local_name: '近戰' }],
  talent_title: [{ talent_title_id: 11, talent_id1: 1, talent_level1: 16 }],
  talent_level_bonus: [{ talent_id: 1, talent_level: 16, race_mask: 7, bonus: BONUS }],
  ego_ability: [17, 1].map((type) => ({ ego_ability_id: type * 10000 + 105, ego_weapon_type: type, local_name: type === 1 ? '精靈封印解除' : '', description: type === 1 ? '武器最終暴擊機率增加[5%](超過上限套用)' : '武器最終暴擊機率[6%]增加 (超過上限套用)', max_level: 1 })),
  skill_rank: [
    { skill_id: 23060, skill_level: 15, race: 'base', effect_description: '裝備弓時\\n遠距離攻擊最小傷害值增加15\\n遠距離攻擊最大傷害增加30' },
    { skill_id: 23061, skill_level: 15, race: 'base', effect_description: '裝備弩時\\n遠距離攻擊最小傷害值增加10\\n遠距離攻擊最大傷害增加20\\n暴擊+15\\n防禦貫通+18' },
    { skill_id: 54302, skill_level: 15, race: 'base', effect_description: '裝備雙槍時\\n最大傷害增加30\\n最小傷害增加15\\n暴擊率+6%' }],
});
const gear = (more = {}, panel = {}) => ({
  panel: { charType: 9002, level: 1, ...(panel.dualWield && { dualWield: true }), parts: { will: [110, 0, 0, 0, 0, 0], luck: [210, 0, 0, 0, 0, 0], ...panel.parts }, limits: { will: 0, luck: 0, critical: 14, ...panel.limits } },
  profile: { talent: { ownedTitleIds: [11] } }, skillRanks: { 23060: 15, 23061: 15, 54302: 15 }, farm: [],
  items: [{ pocket: 10, item: { id: 1040007, critical: 45, prefixEffects: [{ code: 19, value: 18 }] } }], ...more,
});

test('the critical rate is luck / 5 + will / 10, the weapon and the enchants', () => {
  const { totals } = sourceTable(gear(), data, {});
  assert.equal(totals.critRate.value, 40 + 10 + 45 + 18);
  assert.equal(displayed('critRate', 479.775), 479.8);
});

test('what no source explains is only known when the code has all three parts', () => {
  assert.equal(sourceTable(gear(), data, {}).unclassified.critRate, null);
  assert.equal(sourceTable(gear({}, { parts: { critRate: [0, 18, 51] } }), data, {}).unclassified.critRate, 6);
  assert.equal(sourceTable(gear({}, { dualWield: true, parts: { critRate: [0, 18, 0] } }), data, {}).unclassified.critRate, null, 'the server clears stat 115 for two weapons');
});

test('the cap: 30, grandmaster talents, the arcana levels and the farm model', () => {
  assert.equal(critCap(gear(), data).value, 30 + 2.5 + 14);
  assert.equal(critCap(gear({ farm: [{ facility: 1218, text: '' }, { facility: 1218, text: '' }] }), data).value, 47.5);
  assert.equal(critCap(gear({}, { limits: { critical: null } }), data).value, null);
  assert.deepEqual(critCap(gear({ farm: undefined }), data).missing, ['農場']);
  // The page does not list the parts; mogugi does.
  assert.deepEqual(critCap(gear(), data).parts.map((p) => p.value), [30, 2.5, 14, 0]);
});

const model = (g, ui = {}) => buildModel(g, data, { ...freshUi(), img: () => '', ...ui });
const ego = (pocket, type) => [{ pocket, type, options: '105:1' }];

test('the final critical chance of the ego weapon in use goes on top of the cap', () => {
  const of = (g, ui) => { const { value, final } = critOf(model(g, ui).crit); return [value, final]; };
  assert.deepEqual(of(gear()), [46.5, 0]);
  assert.deepEqual(of(gear({ egoWeapons: ego(10, 1) })), [51.5, 5]);
  assert.deepEqual(of(gear({ egoWeapons: ego(10, 17) })), [52.5, 6]);
  assert.deepEqual(of(gear({ egoWeapons: ego(11, 1) })), [46.5, 0], 'the other weapon set');
  assert.deepEqual(of(gear({ egoWeapons: ego(10, 1), items: [] }, { parts: { luck: [35, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0] } })), [10, 5], 'below the cap');
});

const rowsOf = (html) => [...html.matchAll(/<span>([^<]*)<\/span><b[^>]*>([^<]*)<\/b>/g)].map((m) => [m[1], m[2]]).filter(([label]) => /暴擊率|精靈/.test(label));

test('the stat panel has the critical rate once and the cap with the ego weapon, not what counts, and never what the cap is made of', () => {
  const statsOf = (g) => renderSections(model(g), { ...freshUi() }).stats;
  const html = statsOf(gear({ egoWeapons: ego(10, 1) }));
  assert.deepEqual(rowsOf(html), [['暴擊率', '113%'], ['暴擊率上限', '51.5%']]);
  assert.deepEqual(rowsOf(statsOf(gear({ egoWeapons: ego(10, 1), items: [] }, { parts: { luck: [35, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0] } }))), [['暴擊率', '5%'], ['暴擊率上限', '51.5%']], 'below the cap');
  assert.deepEqual(rowsOf(statsOf(gear({ egoWeapons: ego(10, 1) }, { limits: { critical: null } }))), [['暴擊率', '113%'], ['暴擊率上限', '—']]);
  assert.deepEqual(rowsOf(statsOf(gear({}, { parts: { luck: null } }))).map(([label]) => label), ['暴擊率', '暴擊率上限'], 'both stay when the rate is not known');
  const open = renderSections(model(gear()), { ...freshUi(), isOpen: () => true }).stats;
  for (const text of [html, open]) assert.ok(!/上限的組成|critCap|等級獎勵|結界模型/.test(text));
  assert.ok(renderSections(model(gear({}, { limits: { critical: null } })), { ...freshUi() }).stats.includes('上限未知'));
  assert.ok(renderSections(model(gear({ farm: undefined })), { ...freshUi() }).stats.includes('上限未含農場'));
});

test('the overview shows the limited rate with both numbers beside it', () => {
  const fact = (g) => overviewOf(buildModel(g, data, { ...freshUi(), img: () => '' })).cells.find((f) => f.label === '暴擊率');
  assert.deepEqual(fact(gear()), { label: '暴擊率', value: '46.5%', note: '' });
  assert.deepEqual(fact(gear({}, { limits: { critical: null } })), { label: '暴擊率', value: '113%', note: '上限未知' });
  assert.deepEqual(fact(gear({ egoWeapons: ego(10, 1) })), { label: '暴擊率', value: '51.5%', note: '' });
});

test('weapon masteries count with their own weapon only', () => {
  const of = (id) => Object.fromEntries(passiveList(gear(), data, id).flatMap((p) => p.effects).map((e) => [e.stat, e.value]));
  assert.deepEqual(of(1040007), { attackMin: 15, attackMax: 30 });
  assert.deepEqual(of(1040055), { attackMin: 10, attackMax: 20, critRate: 15 });
  assert.deepEqual(of(1270029), { critRate: 6 });
  assert.deepEqual(of(40002), {});
});

test('a black echo stone gives its number to life, mana and stamina each', () => {
  const [stone] = echoList({ items: [{ pocket: 63, item: { id: 53938, metadata: 'MIESBG:4:30;MIESUI:s:60,34,;' } }] }, data);
  assert.deepEqual(stone.effects, ['life', 'mana', 'stamina'].map((stat) => ({ stat, value: 95 })));
});

/** The cells of the cap column of the source table: { first cell of the row: cell }. */
function capColumn(html) {
  const text = (s) => s.replace(/<[^>]*>/g, '');
  const rows = [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map(([, r]) => [...r.matchAll(/<(?:th|td)[^>]*>(.*?)<\/(?:th|td)>/gs)].map(([, c]) => text(c)));
  const at = rows[0].indexOf('暴擊率上限');
  assert.equal(rows[0][at - 1], '暴擊率');
  return Object.fromEntries(rows.slice(1).map((r) => [r[0], r[at]]).filter(([, v]) => v !== '—'));
}
const openAll = (g) => new Set(model(g).table.groups.map((x) => x.id));
const totalOf = (g, open = openAll(g)) => renderSections(model(g, { open }), { ...freshUi(), open }).total;
const MODEL = [{ facility: 1218, text: '' }];

test('the source table has the parts of the cap in the rows they come from, and they add up to the cap', () => {
  const g = gear({ farm: MODEL, egoWeapons: ego(10, 1) });
  assert.deepEqual(capColumn(totalOf(g)), {
    武器: '5%', 精靈武器精靈封印解除: '5%', 基礎值: '30%', 暴擊率基礎上限: '30%', 農場物品: '1%', 農場結界: '1%', 才能等級加成: '2.5%', 'Lv.16近戰': '2.5%',
    '秘法同步・覺醒': '14%', 秘法等級獎勵: '14%', 素質資訊: '52.5%',
  }, 'with the final chance of the ego weapon');
  assert.deepEqual(capColumn(totalOf(g, new Set())), { 武器: '5%', 基礎值: '30%', 農場物品: '1%', 才能等級加成: '2.5%', '秘法同步・覺醒': '14%', 素質資訊: '52.5%' });
});

test('the final chance of an ego weapon is a row of its own and counts in the cap, for the weapon in use only', () => {
  const of = (egoWeapons, weaponSet = 'I') => {
    const g = gear({ egoWeapons });
    const { groups, column } = withCritCap(sourceTable(g, data, {}).groups, g, data, weaponSet);
    const { rows, sum } = groups.find((x) => x.id === 'weapon');
    assert.equal(critCap(g, data).value, 46.5, 'without the ego weapon');
    return [column.value, sum.critCap, rows.filter((r) => 'critCap' in r.stats).map(({ pocket, name, sub: effect, stats }) => [pocket, name, effect, stats])];
  };
  const row = (pocket, value, name = '精靈封印解除') => [pocket, '精靈武器', name, { critCap: value }];
  assert.deepEqual(of(ego(10, 1)), [51.5, 5, [row(10, 5)]]);
  assert.deepEqual(of([...ego(10, 1), ...ego(11, 17)]), [51.5, 5, [row(10, 5)]]);
  assert.deepEqual(of([...ego(10, 1), ...ego(11, 17)], 'II'), [52.5, 6, [row(11, 6, '最終暴擊機率')]], 'by its effect when the tables have no name');
  assert.deepEqual(of([]), [46.5, undefined, []]);
  assert.deepEqual(of([{ pocket: 10, type: 1, options: '105:0' }]), [46.5, undefined, []], 'not learned');
});

test('the stat panel and the last row of the source table have the same cap', () => {
  const shownCap = (g, ui) => { const m = model(g, ui); return [critOf(m.crit).total, withCritCap(m.table.groups, g, data, ui?.weaponSet).column.value]; };
  assert.deepEqual(shownCap(gear({ farm: MODEL, egoWeapons: ego(10, 1) })), [52.5, 52.5]);
  assert.deepEqual(shownCap(gear({ egoWeapons: ego(11, 17) }), { weaponSet: 'II' }), [52.5, 52.5]);
  assert.deepEqual(shownCap(gear({ egoWeapons: ego(10, 1) }, { limits: { critical: null } })), [null, null]);
});

test('a part of the cap the code lacks is said to be missing in the source table, not 0', () => {
  const noArcana = capColumn(totalOf(gear({}, { limits: { critical: null } })));
  assert.deepEqual([noArcana['秘法同步・覺醒'], noArcana['秘法等級獎勵'], noArcana['基礎值'], noArcana['素質資訊']], ['缺', '缺', '30%', undefined], 'no sum when the cap is not known');
  const noFarm = capColumn(totalOf(gear({ farm: undefined })));
  assert.deepEqual([noFarm['農場物品'], noFarm['素質資訊']], ['缺', '46.5%']);
  assert.equal(capColumn(totalOf(gear({ profile: {} })))['才能等級加成'], '缺');
});

test('the cap is in the source table only: no other section, count or shared default changes', () => {
  const g = gear({ farm: MODEL });
  const m = model(g);
  assert.ok(m.table.groups.every((x) => !('critCap' in x.sum) && x.rows.every((r) => !('critCap' in r.stats))));
  assert.ok(!tableColumns(m.arcana, [], true).some((c) => c.key === 'critCap'), 'mogugi passes no extra column');
  const { total, ...rest } = renderSections(m, { ...freshUi(), isOpen: () => true });
  assert.ok(total.includes('暴擊率<br>上限'));
  assert.ok(!/等級獎勵|基礎上限/.test(Object.values(rest).join('')));
});

test('the details of the farm, the talents and the arcana levels list what they add to the cap', () => {
  const detailOfGroup = (id, g) => model(g, { selected: `group:${id}` }).detail;
  const value = (d, title, label) => d.sections.find((s) => s.title === title).rows.find((r) => r.label?.includes(label));
  const g = gear({ farm: [{ facility: 1218, text: '' }] });
  const farm = detailOfGroup('farm', g);
  const name = data.names[data.farm.facilities[1218]] ?? `#${data.farm.facilities[1218]}`;
  assert.equal(value(farm, '合計', '暴擊率上限').value, '+1%');
  assert.deepEqual([value(farm, '各項', name).value, value(farm, '各項', name).note], ['暴擊率上限 +1%', ''], 'it is not among the effects without a stat any more');
  assert.equal(value(detailOfGroup('talent', g), '合計', '暴擊率上限').value, '+2.5%');
  assert.equal(value(detailOfGroup('arcana', g), '合計', '暴擊率上限').value, '+14%');
  assert.equal(value(detailOfGroup('arcana', g), '各項', '秘法等級獎勵').value, '暴擊率上限 +14%');
});

test('a part of the cap the code lacks leaves the details as they were', () => {
  const text = JSON.stringify(model(gear({ farm: undefined }), { selected: 'group:farm' }).detail);
  assert.match(text, /代碼沒有農場資料/);
  assert.doesNotMatch(text, /暴擊率上限|結界模型/);
});
