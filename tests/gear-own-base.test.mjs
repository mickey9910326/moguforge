import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { characterBase } from '../public/_shared/gear/base.js';
import { panelFields } from '../public/_shared/gear/procat.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const data = buildGearData({
  arcana: [{ class_id: 7, local_name: '幻變槍手' }], arcana_class_level: [{ level: 1, exp: 0 }], arcana_class_level_bonus: [{ class_id: 7, level: 1, stat_bonus: '25|25|50|100|0|0|0|0' }],
  arcana_level: [{ class_id: 7, arcana_level: 10, stat_bonus: '0|100|80|0|0|0|0|0|0|0|0|0|0|5|0|0|0|0' }, { class_id: 1, arcana_level: 10, stat_bonus: '300|0|0|0|0|0|0|0' }],
  talent: [{ talent_id: 17, local_name: '雙槍手' }],
  skill: [{ skill_id: 1, local_name: '精通' }], skill_rank: [{ skill_id: 1, race: 'base', skill_level: 1, bonus_str: 10, bonus_life: 5 }],
});
const zeros = Object.fromEntries(['int', 'dex', 'will', 'luck'].map((k) => [k, [0, 0, 0, 0, 0, 0]]));
const gear = {
  v: 1, panel: { charType: 10002, level: 101, exploLevel: 11, lifeMax: 400, limits: {}, parts: { ...zeros, str: [900, 20, 0, 0, 40, 0], base: { life: 390, mana: 1, stamina: 1 } } },
  profile: { trainingTalent: 17, multiClass: { currentClassId: 7, classes: [{ classId: 7, exp: 0 }] } }, skillRanks: { 1: 1 }, items: [],
};
const table = (g = gear) => sourceTable(g, data, { baseMode: 'computed' });
const group = (t, id) => t.groups.find((g) => g.id === id);
const without = (key) => ({ ...gear, profile: { ...gear.profile, ...(key === 'trainingTalent' && { trainingTalent: undefined }) }, ...(key === 'skillRanks' && { skillRanks: undefined }) });

test('attributes and pools are what we can explain; the base of the server does not go in', () => {
  const t = table();
  // start 55, 110 levels of 0.75 + 0.25, skill 10, arcana 100, eweca 40
  assert.equal(t.totals.str.value, 55 + 110 + 10 + 100 + 40);
  assert.equal(t.totals.life.value, 107 + 110 + 5 + 25 + 31); // eweca life follows its strength
  const other = structuredClone(gear);
  other.panel.parts.str[0] = 1; other.panel.parts.base.life = 1;
  assert.deepEqual([table(other).totals.str.value, table(other).totals.life.value], [t.totals.str.value, t.totals.life.value]);
});

test('what the server has more of is the unknown rest', () => {
  assert.equal(table().unclassified.str, 900 + 20 + 40 - 315);
  assert.equal(table().unclassified.life, 400 - 278);
});

const PARTS = [['', '初始值', 55], ['雙槍手', '等級 101', 100], ['雙槍手', '探險等級 11', 10], ['', '技能加成', 10], ['', '秘法等級加成', 100]];
const base = (t) => group(t, 'base').rows.map((r) => [r.label, r.name, r.stats.str]);
test('what the base is made of are its rows', () => assert.deepEqual(base(table()), PARTS));

test('for now the base of the server counts; the last row is what we cannot explain of it', () => {
  const t = sourceTable(gear, data, {});
  assert.deepEqual(base(t), [...PARTS, ['', '未知差值', 625]]);
  assert.deepEqual([group(t, 'base').sum.str, t.totals.str.value, t.unclassified.str], [900, 940, 20]);
  assert.equal(t.totals.life.value, 390 + 31);
});

test('with the base of the server a code without the training talent has the same totals', () => {
  const old = sourceTable(without('trainingTalent'), data, {});
  assert.deepEqual(old.totals, sourceTable(gear, data, {}).totals);
  assert.ok(group(old, 'base').rows.some((r) => r.name === '沒讀到修練才能，無法計算等級成長'));
  assert.equal(group(old, 'base').rows.at(-1).stats.str, 735);
});

test('the sync level of the current arcana is part of the base, the one of another arcana is not', () => {
  const g = structuredClone(gear);
  g.profile.multiClass.classes = [{ classId: 7, exp: 0, arcanaLevel: 10 }, { classId: 1, exp: 0, arcanaLevel: 10 }];
  const [now, before] = [g, gear].map((x) => sourceTable(x, data, {}));
  const row = (t, name) => group(t, 'base').rows.find((r) => r.name === name)?.stats;
  assert.deepEqual(row(now, '秘法同步加成'), { mana: 100, stamina: 80 });
  assert.equal(row(before, '秘法同步加成'), undefined);
  assert.deepEqual(['life', 'mana', 'stamina'].map((k) => row(before, '未知差值')[k] - (row(now, '未知差值')[k] ?? 0)), [0, 100, 80]);
  assert.deepEqual(now.totals, before.totals, 'the base of the server counts, so no total moves');
  assert.equal(characterBase(g, data, 'computed').mana - characterBase(gear, data, 'computed').mana, 100);
});

test('the single skills and arcanas are still there to look at', () => {
  assert.deepEqual(sourceTable(gear, data, {}).lists.map((l) => [l.name, l.rows.length, l.sum.str]), [['技能加成', 1, 10], ['秘法等級加成', 1, 100]]);
});

test('a code without the training talent says so on every number it touches, and the calculator does not take them', () => {
  const t = table(without('trainingTalent'));
  assert.ok(base(t).some(([, name]) => name === '沒讀到修練才能，無法計算等級成長'));
  for (const k of ['str', 'luck', 'life', 'attackMax', 'attackMin', 'critRate', 'balance', 'alchemyFire', 'defense', 'magicAttack', 'magicDefense', 'magicProtection', 'armorPierce']) assert.match(t.totals[k].partial ?? '', /缺修練才能/, k);
  assert.equal(t.totals.extraDamage.partial, undefined);
  assert.deepEqual(panelFields(t), {});
  assert.equal(table().totals.str.partial, undefined);
});

test('a code without skill ranks is as incomplete', () => {
  assert.match(table(without('skillRanks')).totals.dex.partial, /缺技能段位/);
});

test('a percentage of the base is one of ours', () => {
  assert.deepEqual(['str', 'life'].map((k) => characterBase(gear, data, 'computed')[k]), [275, 247]);
  assert.deepEqual(characterBase({ v: 1 }, data, 'computed'), {});
});

const NOW = structuredClone(gear);
NOW.profile.multiClass.classes = [{ classId: 7, exp: 0, arcanaLevel: 10 }];

test('the rows of the base that are a sum have what they are made of', () => {
  const rows = group(sourceTable(NOW, data, {}), 'base').rows;
  const parts = Object.fromEntries(rows.filter((r) => r.children).map((r) => [r.id, r.children.map((c) => [c.label, c.name, c.stats])]));
  const common = (n) => ({ life: n, mana: n, stamina: n, str: 0.75 * n, int: 0.75 * n, dex: 0.75 * n, will: 0.75 * n, luck: 0.75 * n });
  assert.deepEqual(parts, {
    level: [['', '每級成長', common(100)], ['修練才能', '雙槍手', { str: 25, int: 25 }]],
    explo: [['', '每級成長', common(10)], ['修練才能', '雙槍手', { str: 2.5, int: 2.5 }]],
    skill: [['段位 F', '精通', { life: 5, str: 10 }]],
    arcana: [['Lv.1', '幻變槍手', { life: 25, mana: 25, stamina: 50, str: 100 }]],
    sync: [['同步 Lv.10', '幻變槍手', { mana: 100, stamina: 80 }]],
  });
  for (const r of rows.filter((x) => x.children)) {
    const sum = {};
    for (const c of r.children) for (const [k, v] of Object.entries(c.stats)) sum[k] = (sum[k] ?? 0) + v;
    assert.deepEqual(sum, { ...r.stats }, r.name);
  }
  assert.ok(rows.filter((r) => ['初始值', '未知差值'].includes(r.name)).every((r) => !r.children && !r.id));
});

test('a stat the server did not send is in no part either', () => {
  const g = structuredClone(NOW);
  delete g.panel.parts.base.mana;
  const rows = group(sourceTable(g, data, {}), 'base').rows;
  assert.ok(rows.every((r) => !('mana' in r.stats) && (r.children ?? []).every((c) => !('mana' in c.stats))));
});

test('the parts of a row of the base start folded in the source table, and the button that opens all leaves them so', () => {
  const show = (open) => { const ui = { ...freshUi(), open: new Set(open) }; return renderSections(buildModel(NOW, data, ui), ui).total; };
  assert.ok(!show([]).includes('data-open="base:skill"'));
  const shut = show(['base']);
  assert.match(shut, /data-open="base:skill" aria-expanded="false">技能加成/);
  assert.ok(!shut.includes('段位 F'));
  const open = show(['base', 'base:skill']);
  assert.match(open, /<tr class="g-child g-deep"><th scope="row"><small>段位 F<\/small>精通<\/th>/);
  assert.ok(!open.includes('同步 Lv.10</small>'));
  const all = show(sourceTable(NOW, data, {}).groups.map((g) => g.id));
  assert.ok(all.includes('data-act="close-all"') && !all.includes('g-deep'));
});

test('the arcana list has the stats of the sync level in one row with its attack, as the base has', () => {
  const list = sourceTable(NOW, data, {}).lists.find((l) => l.id === 'arcana');
  const rows = list.rows.filter((r) => r.label === '同步 Lv.10');
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].stats.mana, rows[0].stats.stamina, list.sum.mana], [100, 80, 125]);
});
