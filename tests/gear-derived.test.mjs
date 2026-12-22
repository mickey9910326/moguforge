import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { derivedRows } from '../public/_shared/gear/derived.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const rank = (skill_id, vars, skill_level = 15) => ({ skill_id, skill_level, race: 'base', ...vars });
const tables = {
  skill_rank: [rank(54081, { var2: 80, var3: 190 }), rank(54082, { var2: 80, var3: 190 }), rank(54082, { var2: 70, var3: 170 }, 14), rank(54001, { var1: 30, var2: 55 }), rank(59160, { var1: 20, var2: 25 })],
  erg_weapon_ability: [{ weapon_set_id: 4, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 150 }],
  metalware_ability: [{ ability_id: 5400102, name: '人偶操縱術連結人偶時最大傷害值獎勵', ability_code: 'SkillVar2:54001', initial_value: 1, value_per_level: 1, standard: 1 }],
  title: [{ title_id: 8104, local_name: '特別絕對支配', effect: ': : SetParamOnEquip(marionette_damage_max, +8);' }],
};
const data = buildGearData(tables);
// The puppeteer of iruneko puppet-damage.md, 2026-10-31: window 1269 to 2559, puppet window 1979 to 3479.
const gear = () => ({
  profile: { multiClass: { currentClassId: 9, classes: [] } }, skillRanks: { 54001: 15, 54081: 15, 54082: 15, 59160: 15, 54103: 18, 54104: 18 },
  items: [
    { pocket: 6, item: { id: 1, metalware: [{ id: 5400102, level: 20 }], prefixEffects: [{ code: 178, value: 164 }] } },
    { pocket: 10, item: { id: 1070014, metadata: 'IMEET:1:1;IMEEL:2:50;IMEWSI:2:4;', prefixEffects: [{ code: 178, value: 50, cond: { func: 14, a: 54103, b: 18 << 8 } }],
      suffixEffects: [{ code: 177, value: 80 }, { code: 178, value: 65, cond: { func: 14, a: 54104, b: 18 << 8 } }] } },
  ],
});
const totals = { attackMax: { value: 2559.7 }, attackMin: { value: 1269 } };
const rows = (g, t = totals, weaponSet = 'I') => derivedRows(arcanaOf(9), { gear: g, data, totals: t, weaponSet });

test('the attack of the puppet gives the two window screenshots', () => {
  const [max, min] = rows(gear());
  assert.deepEqual([max.label, max.value, min.label, min.value], ['人偶最大傷害', 3479, '人偶最小傷害', 1979]);
  assert.deepEqual(max.parts.map((p) => p.value), [2559, 279, 190, 1, 200, 150, 20, 55, 25]);
  assert.deepEqual(min.parts.map((p) => p.value), [1269, 80, 80, 200, 150, 150, 30, 20]);
  for (const r of [max, min]) assert.equal(r.parts.reduce((n, p) => n + p.value, 0), r.value);
});

test('the part the server keeps apart from the owner matches the packets: 469 and 310', () => {
  const [max, min] = rows(gear());
  assert.deepEqual([max.fixed, min.fixed], [469, 310]);
});

test('an enchant line whose rank is not met does not count', () => {
  const g = gear();
  g.skillRanks[54104] = 15;
  assert.equal(rows(g)[0].value, 3479 - 65);
});

test('the second share of the erg in the minimum is its own line, marked as assumed', () => {
  const [max, min] = rows(gear());
  assert.deepEqual(min.parts.filter((p) => p.assumed).map((p) => [p.label, p.value]), [['手把聚能的第二份', 150]]);
  assert.ok(!max.parts.some((p) => p.assumed));
});

test('reforges, ogham and echo stones with puppet damage count', () => {
  const d = buildGearData({ ...tables, metalware_ability: [...tables.metalware_ability,
    { ability_id: 3000, name: '人偶最大傷害值', ability_code: 'marionette_damage_max', initial_value: 1, value_per_level: 1, standard: 1 },
    { ability_id: 3001, name: '人偶最小傷害值', ability_code: 'marionette_damage_min', initial_value: 0.5, value_per_level: 0.5, standard: 1 }],
  ogham_ability: [{ ogham_ability_id: 130, ability_code: 'marionette_damage_max', value: 10, description: '人偶最大傷害值增加[*1] ' }] });
  const of = (change) => { const g = gear(); change(g); return derivedRows(arcanaOf(9), { gear: g, data: d, totals, weaponSet: 'I' }).map((r) => r.value); };
  assert.deepEqual(of((g) => g.items[1].item.metalware = [{ id: 3000, level: 20 }, { id: 3001, level: 20 }]), [3499, 1989]);
  assert.deepEqual(of((g) => { g.ogham = [{ kind: 1, slot: 1, options: [130] }]; }), [3489, 1979]);
  assert.deepEqual(of((g) => g.items.push({ pocket: 62, item: { id: 53935, metadata: '', awakening: [{ code: 178, level: 3 }, { code: 177, level: 2 }] } })), [3482, 1980]);
});

test('titles count too', () => {
  const g = gear();
  g.profile.titles = { titleId: 0, optionTitleId: 8104 };
  assert.equal(rows(g)[0].value, 3487);
});

test('both puppets are listed when their ranks give other numbers', () => {
  const g = gear();
  g.skillRanks[54082] = 14;
  assert.deepEqual(rows(g).map((r) => [r.label, r.value]), [['小丑人偶最大傷害', 3479], ['小丑人偶最小傷害', 1979], ['巨像人偶最大傷害', 3459], ['巨像人偶最小傷害', 1969]]);
});

test('what is missing is named instead of guessed', () => {
  const missing = (r) => r.map((x) => [x.value, x.missing.join('、')]);
  assert.deepEqual(missing(rows({ ...gear(), skillRanks: undefined })), [[null, '技能段位'], [null, '技能段位']]);
  assert.deepEqual(missing(rows(gear(), { attackMax: { value: null }, attackMin: { value: 1, partial: '未含素質換算' } })), [[null, '角色最大傷害'], [null, '角色最小傷害']]);
  assert.deepEqual(missing(rows(gear(), totals, 'II')), [[null, '主手沒有拿手把'], [null, '主手沒有拿手把']]);
});

test('a table without a row or a column is missing, never 0', () => {
  const of = (change, g = gear()) => {
    const t = structuredClone(tables);
    change(t);
    return derivedRows(arcanaOf(9), { gear: g, data: buildGearData(t), totals, weaponSet: 'I' }).map((r) => [r.label, r.value, r.missing.join('、')]);
  };
  const both = (...m) => m.map((text, i) => [['人偶最大傷害', '人偶最小傷害'][i], null, text]);
  // The short skill_rank of mogugi: rows without var1 to var3.
  const short = of((t) => { t.skill_rank = t.skill_rank.map(({ skill_id, skill_level, race }) => ({ skill_id, skill_level, race })); });
  assert.deepEqual(short, both(...Array(2).fill('遊戲資料：技能 54081、54001、59160 的數值')));
  assert.deepEqual(of((t) => { for (const r of t.skill_rank) if (r.skill_id === 54001) delete r.var2; }), [['人偶最大傷害', null, '遊戲資料：技能 54001 的數值'], ['人偶最小傷害', 1979, '']]);
  assert.deepEqual(of((t) => { t.skill_rank = t.skill_rank.filter((r) => r.skill_id !== 59160); }), both(...Array(2).fill('遊戲資料：技能 59160 的數值')));
  assert.deepEqual(of((t) => { t.erg_weapon_ability = []; }), both(...Array(2).fill('遊戲資料：聚能 50 級的數值')));
  assert.deepEqual(of((t) => { delete t.erg_weapon_ability[0].base_var1; }), both(...Array(2).fill('遊戲資料：聚能 50 級的數值')));
  assert.deepEqual(of((t) => { t.metalware_ability = []; }), both(...Array(2).fill('遊戲資料：細工 #5400102')));
  const titled = { ...gear() };
  titled.profile.titles = { titleId: 0, optionTitleId: 8104 };
  assert.deepEqual(of((t) => { t.title = []; }, titled), both(...Array(2).fill('遊戲資料：稱號 #8104')));
  assert.deepEqual(of(() => {}, { ...gear(), ogham: [{ kind: 1, slot: 1, options: [130] }] }), both(...Array(2).fill('遊戲資料：歐甘 #130')));
});

test('a character without a source has 0 of it, which is not missing', () => {
  const g = gear();
  g.items[1].item.metadata = ''; // no erg
  g.items[0].item.metalware = [];
  assert.deepEqual(rows(g).map((r) => [r.value, r.missing]), [[3479 - 150 - 20, []], [1979 - 300, []]]);
  g.items[1].item.id = 1070001; // a handle known to have no puppet damage
  assert.deepEqual(rows(g).map((r) => r.value), [3479 - 170 - 200, 1979 - 500]);
});

test('the extra option of a charm raises the puppet: 20 the maximum, 41 the minimum', () => {
  const of = (metadata) => rows({ ...gear(), totems: [{ pocket: 114, item: { id: 5160381, metadata } }] });
  assert.deepEqual(of('MIETBI:2:20;MIETBV:2:11;').map((r) => r.value), [3490, 1979]);
  const min = of('MIETBI:2:41;MIETBV:2:7;');
  assert.deepEqual(min.map((r) => r.value), [3479, 1986]);
  assert.deepEqual(min[1].parts.filter((p) => p.label.includes('護身符')).map((p) => [p.value, p.assumed]), [[7, true]]);
  assert.deepEqual(of('MIETBI:2:59;MIETBV:2:3;').map((r) => r.value), [3479, 1979]);
});

test('the page shows the puppet, its parts, and that the sum was checked; other arcana have no such block', () => {
  const stats = (g) => { const u = freshUi(); return renderSections(buildModel(g, data, u), u).stats; };
  const html = stats(gear());
  assert.match(html, /人偶最大傷害/);
  assert.ok(html.includes('尚無法計算') && html.includes('缺：角色最大傷害')); // no panel in this code
  const g = gear();
  g.profile.multiClass.currentClassId = 7;
  assert.doesNotMatch(stats(g), /人偶最大傷害/);
  assert.deepEqual(derivedRows(arcanaOf(7), { gear: g, data, totals, weaponSet: 'I' }), []);
});
