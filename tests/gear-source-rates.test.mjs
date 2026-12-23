// Where the skill rates of runes, relics and echo stones, and the weapon damage of the server, come from in the source table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { detailOf } from '../public/_shared/gear/detail.js';
import { rateRows } from '../public/_shared/gear/rates.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const step = (ability_code, description, each, local_name = '增加') => ({ ability_code, description: `${description} (每1等級增加${each})`, local_name, initial_value: each, value_per_level: each, standard: 1 });
const data = buildGearData({
  metalware_realview: [step('SkillVar2:23002', '精通格鬥最大傷害值', 1), step('dualgun_attack_max', '雙槍最大傷害', 5), step('dualgun_attack_min', '雙槍最小傷害', 3), step('SkillVar2:54305', '退遠每1發傷害值倍率', 1, '% 增加'),
    { ...step('SkillVar8:20018', '憤怒衝擊冷卻時間減少', -1), local_name: '秒 減少' }],
  skill: [{ skill_id: 23002, local_name: '精通格鬥' }, { skill_id: 54302, local_name: '精通雙槍' }],
  skill_rank: [{ skill_id: 23002, skill_level: 18, race: 'base', var1: 13, var2: 26 }, { skill_id: 54302, skill_level: 15, race: 'base', var4: 15, var5: 30 },
    { skill_id: 54305, skill_level: 15, race: 'base', var1: 4, var2: 300, effect_description: '300%' }, { skill_id: 59123, skill_level: 15, race: 'base', var3: 6, effect_description: '600%' }],
  talent: [{ talent_id: 17, local_name: '雙槍手' }], talent_title: [{ talent_title_id: 11, talent_id1: 17, talent_level1: 16 }],
  talent_level_bonus: [{ talent_id: 17, talent_level: 16, race_mask: 7, bonus: ': : SetParamOnEquip(dualgun_attack_max, +18); : : SetParamOnEquip(dualgun_attack_min, +15);' }],
  ogham_ability: [{ ogham_ability_id: 1, ability_code: 'dualgun_attack_max', value: 10, description: '雙槍最大傷害增加[*1] ' }, { ogham_ability_id: 2, ability_code: 'SkillVar2:54305', value: 7.8, description: '退遠每1發傷害值倍率增加[*1] %' },
    { ogham_ability_id: 3, ability_code: 'SkillVar3:59123', value: 0.27, description: '死亡準星傷害值倍率增加[*100] %' }, { ogham_ability_id: 4, ability_code: 'SkillVar6:59064', value: 0.54, description: '三重極限傷害值倍率增加[*100] %' }],
  optionset: [{ optionset_id: 73021, local_name: '穆利亞斯的遺物', description: '死亡準星傷害增加{0}%', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.4, 59123, 3, 100);' }],
});
const line = (skill, variable, level) => ({ code: 155, skill, var: variable, level });
const stone = (pocket, ...awakening) => ({ pocket, item: { id: 53934 + pocket - 62, metadata: 'MIESBG:4:30;', awakening } });
const make = (classId, main, weaponAttack, items = [], more = {}) => ({
  v: 1, panel: { charType: 10002, parts: { weaponAttack } }, profile: { talent: { ownedTitleIds: [11] }, multiClass: { currentClassId: classId, classes: [] } },
  skillRanks: { 23002: 18, 54302: 15, 54305: 15, 59123: 15 }, items: [{ pocket: 10, item: { id: main, metalware: [] } }, ...items], ...more,
});
const PUPPET = make(9, 1070014, { melee: [13, 43], dualGun: [30, 48] }, [stone(62, line(23002, 2, 17)), stone(64, line(20018, 8, 19))]);
const GUN = make(7, 1270029, { melee: [13, 26], dualGun: [30, 178] }, [{ pocket: 16, item: { id: 1, metalware: [{ id: 0, code: 195, level: 22 }] } }], { ogham: [{ kind: 1, level: 1, slot: 1, options: [1, 2, 3] }, { kind: 1, level: 1, slot: 2, options: [1] }] });
const group = (g, id) => sourceTable(g, data, {}).groups.find((x) => x.id === id);
const weapon = (g) => { const [row] = group(g, 'mastery').rows; return { sum: row.stats, parts: (row.children ?? []).map((c) => [c.label, c.name, c.stats]) }; };

test('the weapon damage of the server is split into its sources, and the sum stays what the server says', () => {
  assert.deepEqual(weapon(PUPPET), { sum: { attackMax: 43, attackMin: 13 }, parts: [['技能', '精通格鬥', { attackMax: 26, attackMin: 13 }], ['回音石', '精通格鬥最大傷害值', { attackMax: 17 }]] });
  assert.deepEqual(weapon(GUN), { sum: { attackMax: 178, attackMin: 30 }, parts: [['技能', '精通雙槍', { attackMax: 30, attackMin: 15 }], ['才能等級', '雙槍手', { attackMax: 18, attackMin: 15 }],
    ['細工', '雙槍最大傷害', { attackMax: 110 }], ['歐甘符文', '雙槍最大傷害', { attackMax: 20 }]] });
});

test('what the sources do not explain is a row of its own, so a wrong rule shows', () => {
  const more = structuredClone(PUPPET);
  more.panel.parts.weaponAttack.melee = [13, 50];
  assert.deepEqual(weapon(more).parts.at(-1), ['', '未知差值', { attackMax: 7 }]);
  const less = structuredClone(PUPPET);
  less.panel.parts.weaponAttack.melee = [13, 26];
  assert.deepEqual(weapon(less), { sum: { attackMax: 26, attackMin: 13 }, parts: [...weapon(PUPPET).parts, ['', '未知差值', { attackMax: -17 }]] });
});

test('an echo stone with dual gun damage is a source like the reforges: the larger counts, and the total is never raised twice', () => {
  const of = (server, reforge) => {
    const g = structuredClone(GUN);
    g.panel.parts.weaponAttack.dualGun = [30, server];
    g.items = g.items.filter((e) => reforge || e.pocket !== 16).concat(stone(63, { code: 195, skill: 0, var: 0, level: 3 }));
    // Every row of the table: only the row of the server has the damage, whatever is unfolded below it.
    const max = sourceTable(g, data, {}).groups.flatMap((x) => x.rows).reduce((n, r) => n + (r.stats?.attackMax ?? 0), 0);
    return { ...weapon(g), max };
  };
  const without = of(83, false);
  assert.deepEqual([without.sum.attackMax, without.max, without.parts[2]], [83, 83, ['回音石', '雙槍最大傷害', { attackMax: 15 }]]);
  assert.ok(!without.parts.some(([, name]) => name === '未知差值'));
  const both = of(178, true);
  assert.deepEqual([both.max, both.parts.map(([label]) => label)], [178, ['技能', '才能等級', '細工', '歐甘符文']]);
});

test('a kind of weapon without known sources, and a code without the numbers, have nothing to unfold', () => {
  assert.equal(group(make(7, 1280001, { shuriken: [10, 20] }), 'mastery').rows[0].children, undefined);
  assert.equal(group(make(7, 1270029, undefined), 'mastery').rows[0].children, undefined);
});

test('runes and relics have their skill rates in their own rows, and the rows add up to the rate table', () => {
  const g = { ...GUN, items: [...GUN.items, { pocket: 32, item: { id: 3600007, metadata: 'IMROM:4:73021;', relicEffects: [{ code: 2558, value: 400 }] } }] };
  assert.deepEqual(group(g, 'ogham').rows.map((r) => r.rates ?? []).slice(0, 2), [[{ name: '退遠（每發）', value: 7.8 }, { name: '死亡準星', value: 27 }], []]);
  assert.deepEqual(group(g, 'relic').rows[0].rates, [{ name: '死亡準星', value: 400 }]);
  const [retreat, scope] = ['retreat', 'scope'].map((k) => rateRows(g, data, {}).find((r) => r.key === k));
  assert.deepEqual([retreat.ogham, scope.ogham, scope.relic], [7.8, 27, 400]);
  const archer = make(4, 1040007, {}, [], { ogham: [{ kind: 1, level: 1, slot: 1, options: [4] }] });
  assert.deepEqual(group(archer, 'ogham').rows[0].rates, [{ name: '三重極限（一般）', value: 54 }, { name: '三重極限（終結）', value: 54 }], 'one line of a rune raises both');
});

test('every awakening of an echo stone is named in its row, whatever it raises', () => {
  const rows = group(PUPPET, 'echo').rows;
  assert.deepEqual(rows[0].awakening, [{ name: '精通格鬥最大傷害值', level: 17, value: 17, unit: '' }]);
  assert.deepEqual(rows[2].awakening, [{ name: '憤怒衝擊冷卻時間減少', level: 19, value: -19, unit: '秒' }]);
  const inDetail = (pocket) => detailOf(`p:${pocket}`, PUPPET, data, { weaponSet: 'I', groups: [], unmet: new Set() }).sections.find((s) => s.title === '覺醒能力').rows.map((r) => r.value);
  assert.deepEqual([62, 64].map(inDetail), [['+17'], ['-19秒']]);
  const ui = { ...freshUi(), open: new Set(['echo', 'mastery', 'mastery:weapon']) };
  const { total } = renderSections(buildModel(PUPPET, data, ui), ui);
  for (const t of ['<small>精通格鬥最大傷害值 +17</small>', '<small>憤怒衝擊冷卻時間減少 -19秒</small>', '<small>回音石</small>精通格鬥最大傷害值']) assert.ok(total.includes(t), t);
});
