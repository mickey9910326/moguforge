import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { critCap, critOf } from '../public/_shared/gear/crit.js';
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
  ego_ability: [17, 1].map((type) => ({ ego_ability_id: type * 10000 + 105, ego_weapon_type: type, local_name: '', description: type === 1 ? '武器最終暴擊機率增加[5%](超過上限套用)' : '武器最終暴擊機率[6%]增加 (超過上限套用)', max_level: 1 })),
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

test('the cap: 33, grandmaster talents, the arcana levels and the farm model', () => {
  assert.equal(critCap(gear(), data).value, 33 + 2.5 + 14);
  assert.equal(critCap(gear({ farm: [{ facility: 1218, text: '' }, { facility: 1218, text: '' }] }), data).value, 50.5);
  assert.equal(critCap(gear({}, { limits: { critical: null } }), data).value, null);
  assert.deepEqual(critCap(gear({ farm: undefined }), data).missing, ['農場']);
  assert.deepEqual(critCap(gear(), data).parts.map((p) => p.value), [33, 2.5, 14, 0]);
});

const model = (g, ui = {}) => buildModel(g, data, { ...freshUi(), img: () => '', ...ui });
const ego = (pocket, type) => [{ pocket, type, options: '105:1' }];

test('the final critical chance of the ego weapon in use goes on top of the cap', () => {
  const of = (g, ui) => { const { value, final } = critOf(model(g, ui).crit); return [value, final]; };
  assert.deepEqual(of(gear()), [49.5, 0]);
  assert.deepEqual(of(gear({ egoWeapons: ego(10, 1) })), [54.5, 5]);
  assert.deepEqual(of(gear({ egoWeapons: ego(10, 17) })), [55.5, 6]);
  assert.deepEqual(of(gear({ egoWeapons: ego(11, 1) })), [49.5, 0], 'the other weapon set');
  assert.deepEqual(of(gear({ egoWeapons: ego(10, 1), items: [] }, { parts: { luck: [35, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0] } })), [10, 5], 'below the cap');
});

test('the stat panel lists the panel number, the cap, the final chance and the sum; the parts of the cap are behind a fold, one on each line', () => {
  const html = renderSections(model(gear({ egoWeapons: ego(10, 1) })), { ...freshUi() }).stats;
  for (const t of ['目前算出的暴擊率', '113%', '暴擊率上限', '精靈武器最終暴擊機率', '+5%', '實際暴擊率', '54.5%']) assert.ok(html.includes(t), t);
  assert.ok(!html.includes('等級獎勵') && html.includes('data-fold="critCap" aria-expanded="false"'));
  const open = renderSections(model(gear()), { ...freshUi(), isOpen: (id) => id === 'critCap' }).stats;
  assert.match(open, /<ul class="g-parts"><li><span>基礎<\/span><b>33%<\/b><\/li><li><span>才能等級獎勵<\/span><b>2\.5%<\/b><\/li><li><span>秘法等級獎勵<\/span><b>14%<\/b><\/li><li><span>上限<\/span><b>49\.5%<\/b><\/li><\/ul>/);
  assert.ok(!/基礎 ?33＋/.test(open));
  assert.ok(renderSections(model(gear({}, { limits: { critical: null } })), { ...freshUi() }).stats.includes('上限未知'));
});

test('the overview shows the limited rate with both numbers beside it', () => {
  const fact = (g) => overviewOf(buildModel(g, data, { ...freshUi(), img: () => '' })).cells.find((f) => f.label === '暴擊率');
  assert.deepEqual(fact(gear()), { label: '暴擊率', value: '49.5%', note: '' });
  assert.deepEqual(fact(gear({}, { limits: { critical: null } })), { label: '暴擊率', value: '113%', note: '上限未知' });
  assert.deepEqual(fact(gear({ egoWeapons: ego(10, 1) })), { label: '暴擊率', value: '54.5%', note: '' });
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
