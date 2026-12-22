import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { derivedRows, placeDerived } from '../public/_shared/gear/derived.js';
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
const totals = { attackMax: { value: 2559.7 }, attackMin: { value: 1269 }, critDamage: { value: 129 } };
const attack = (list) => list.filter((r) => !r.key.startsWith('puppet-crit'));
const rows = (g, t = totals, weaponSet = 'I') => attack(derivedRows(arcanaOf(9), { gear: g, data, totals: t, weaponSet }));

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
  const of = (change) => { const g = gear(); change(g); return attack(derivedRows(arcanaOf(9), { gear: g, data: d, totals, weaponSet: 'I' })).map((r) => r.value); };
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
  assert.deepEqual(missing(rows(gear(), { ...totals, attackMax: { value: null }, attackMin: { value: 1, partial: '未含素質換算' } })), [[null, '角色最大傷害'], [null, '角色最小傷害']]);
  assert.deepEqual(missing(rows(gear(), totals, 'II')), [[null, '主手沒有拿手把'], [null, '主手沒有拿手把']]);
});

test('a table without a row or a column is missing, never 0', () => {
  const of = (change, g = gear()) => {
    const t = structuredClone(tables);
    change(t);
    return attack(derivedRows(arcanaOf(9), { gear: g, data: buildGearData(t), totals, weaponSet: 'I' })).map((r) => [r.label, r.value, r.missing.join('、')]);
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
  assert.ok(!html.includes('derivedParts'), 'nothing worked out, nothing to open');
  const g = gear();
  g.profile.multiClass.currentClassId = 7;
  assert.doesNotMatch(stats(g), /人偶最大傷害/);
  assert.deepEqual(derivedRows(arcanaOf(7), { gear: g, data, totals, weaponSet: 'I' }), []);
});

const CRIT = [[103, 'marionette_critical_damage', '人偶暴擊傷害值倍率80% 增加'], [162, 'marionette_critical_damage_sp', '人偶操縱術暴擊傷害增加60%'], [229, 'marionette_critical_damage_90', '人偶的暴擊傷害值倍率90%增加']]
  .map(([set_element_id, name, description]) => ({ set_element_id, name, local_name: name, description, threshold_points: 10, condition_id: set_element_id }));
const half = (item_id, set_element_id, points = 5) => ({ item_id, set_element_id, element_name: 'x', points_min: points, points_max: points });
const critOf = (change = () => {}, item_set_element = [half(1070014, 103), half(1, 103)], t = { critDamage: { value: 129 } }, weaponSet = 'I') => {
  const g = gear();
  change(g);
  return derivedRows(arcanaOf(9), { gear: g, data: buildGearData({ ...tables, set_element: CRIT, item_set_element }), totals: { ...totals, ...t }, weaponSet }).find((r) => r.key === 'puppet-crit');
};

test('the critical damage of the puppet is that of its owner and the sets that raise it', () => {
  const r = critOf();
  assert.deepEqual([r.label, r.unit, r.value, r.parts.map((p) => p.value)], ['人偶暴擊傷害', '%', 209, [129, 80]]);
  assert.equal(critOf(() => {}, [half(1070014, 103), half(1, 103, 3)]).value, 129); // 8 of 10 points
  assert.equal(critOf(() => {}, [half(1070014, 103, 10), half(1, 229, 10)]).value, 129 + 80 + 90);
});

test('what the critical damage of the puppet lacks is named', () => {
  assert.deepEqual([critOf(undefined, undefined, { critDamage: { value: null } }).value, critOf(undefined, undefined, { critDamage: { value: null } }).missing], [null, ['角色暴擊傷害']]);
  assert.deepEqual(critOf(undefined, []).missing, ['遊戲資料：套裝']);
  assert.deepEqual(critOf(undefined, undefined, undefined, 'II').missing, ['主手沒有拿手把']);
  const rolled = [{ item_id: 1070014, set_element_id: 103, element_name: 'x', points_min: 1, points_max: 5 }];
  assert.deepEqual(critOf(undefined, rolled).missing, ['套裝「marionette_critical_damage」的點數']);
});

test('the source table gets a column for each number, and its rows add up to it', () => {
  const g = gear();
  g.profile.titles = { titleId: 0, optionTitleId: 8104 };
  g.totems = [{ pocket: 114, item: { id: 5160381, metadata: 'MIETBI:2:20;MIETBV:2:11;ISBCRIDMG:f:0.05;' } }];
  g.panel = { charType: 10002, level: 200, limits: { balance: 4 }, parts: { attackMax: [0, 0, 0, 0], attackMin: [0, 0, 0, 0], str: [500, 0, 0, 0, 0, 0], int: [10, 0, 0, 0, 0, 0], dex: [900, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0], luck: [10, 0, 0, 0, 0, 0] } };
  const d = buildGearData({ ...tables, set_element: CRIT, item_set_element: [half(1070014, 103), half(1, 103)] });
  const m = buildModel(g, d, freshUi());
  assert.equal(m.derived.length, 3);
  // The numbers alone; their parts are behind one fold, one on each line.
  const block = (open) => renderSections(m, { ...freshUi(), isOpen: (id) => open && id === 'derivedParts' }).stats.match(/<div class="g-block g-derived">(?:(?!<div class="g-block).)*人偶最大傷害.*?(?=<div class="g-block)/s)[0];
  assert.match(block(false), /data-fold="derivedParts" aria-expanded="false">以上數值的組成<\/button>/);
  assert.doesNotMatch(block(false), /＋|<small|g-parts|手把聚能/);
  assert.match(block(true), /<h4>人偶最大傷害<\/h4><ul class="g-parts">.*<li><span>手把聚能<\/span><b>150<\/b><\/li>.*<li><span>合計<\/span><b>/s);
  assert.match(block(true), /<h4>人偶暴擊傷害<\/h4><ul class="g-parts"><li><span>角色暴擊傷害<\/span><b>[\d.]+%<\/b>/);
  assert.equal((block(true).match(/<ul class="g-parts">/g)).length, 3);
  for (const r of m.derived) {
    assert.ok(r.value > 0, r.label);
    const sum = m.table.groups.reduce((n, x) => n + (x.sum[r.key] ?? 0), 0);
    assert.equal(Math.floor(sum), Math.floor(r.value), r.label);
    for (const x of m.table.groups) assert.equal(x.rows.reduce((n, y) => n + (y.stats[r.key] ?? 0), 0), x.sum[r.key] ?? 0, `${r.label} ${x.name}`);
  }
  const at = (id, find) => m.table.groups.find((x) => x.id === id).rows.find(find).stats;
  const [max, min, crit] = m.derived.map((r) => r.key);
  assert.equal(at('armour', (r) => r.pocket === 6)[max], 164 + 20); // enchant and reforge
  assert.deepEqual([at('weapon', (r) => r.label === '主手')[max], at('weapon', (r) => r.label === '主手')[min]], [50 + 65 + 200, 80 + 200]);
  assert.equal(at('weapon', (r) => r.label === '聚能')[max], 150);
  assert.equal(at('title', (r) => r.label === '第二稱號')[max], 8);
  assert.equal(at('totem', (r) => r.itemId === 5160381)[max], 11);
  assert.equal(at('armour', (r) => r.label === '套裝')[crit], 80);
  assert.equal(at('puppet', (r) => r.name === '人偶操縱術')[max], 55);
  assert.ok(!('attackMax' in m.table.groups.find((x) => x.id === 'owner').sum)); // the columns of the owner stay as they were
});

test('an effect of an echo stone goes to that stone; a source without a row gets one', () => {
  const part = (value, spot) => ({ label: 'x', value, assumed: true, from: [{ ...spot, value }] });
  const groups = [{ id: 'echo', name: '回音石', rows: [{ pocket: 62, stats: { str: 1 } }], sum: { str: 1 } }];
  const out = placeDerived(groups, [{ key: 'k', value: 5, parts: [part(3, { pocket: 62 }), part(2, { group: 'echo', label: '別的' })] }]);
  assert.deepEqual(out[0], { id: 'echo', name: '回音石', rows: [{ pocket: 62, stats: { str: 1, k: 3 }, guessed: true }, { label: '別的', name: null, stats: { k: 2 }, guessed: true }], sum: { str: 1, k: 5 } });
  assert.deepEqual(groups[0].sum, { str: 1 });
});
