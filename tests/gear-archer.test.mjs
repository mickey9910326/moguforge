import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGearData } from '../public/_shared/gear/data.js';
import { COMMANDS, renderProcat } from '../public/_shared/gear/commands.js';
import { oghamCombo } from '../public/_shared/gear/bonuses.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const golden = readFileSync(new URL('fixtures/gear/procat-archer.txt', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const { TEMPLATE, FIELDS } = COMMANDS.archer;
const text = (skill_id, vars, effect_description) => ({ skill_id, skill_level: 15, race: 'base', ...vars, effect_description });
const ability = (id, code, value, description) => ({ ogham_ability_id: id, ability_id: id, ability_code: code, value, description, level: id % 100 });
const step = (ability_id, ability_code, per) => ({ ability_id, ability_code, name: ability_code, initial_value: per, value_per_level: per, standard: 1 });
const data = buildGearData({
  gear_item_name: [{ item_id: 1040007, local_name: '終焉毀滅之弓' }, { item_id: 1420001, local_name: '終焉毀滅之箭' }],
  arcana: [{ class_id: 4, local_name: '秘術遊俠' }],
  skill_rank: [text(21002, { var1: 590 }, '傷害 590%'), text(22011, { var2: 370 }, '碎片傷害值370%'), text(59060, { var2: 10.8 }, '基本傷害的1080%攻擊3次'), text(59061, { var5: 32.8 }, '基本傷害的3280%'),
    text(59062, { var2: 3 }, '300%'), text(59063, { var1: 10 }, '1000%'), text(59064, { var3: 15, var4: 44 }, '1500% 4400%')],
  metalware_ability: [step(2100201, 'SkillVar1:21002', 10), step(3501601, 'SkillVar1:35016', 0.5)],
  ogham_script: [{ ogham_script_id: 4, short_name: '薩列' }],
  ogham_ability: [ability(119, 'SkillVar1:21002', 19, '穿心箭[*1] %'), ability(101, 'SkillVar1:21002', 1, '穿心箭[*1] %'), ability(210, 'SkillVar5:59061', 1.5, '流水[*100] %'), ability(309, 'SkillVar6:59064', 0.54, '三重[*100] %')],
  ogham_combination: [{ class_id: 4, local_name: '流水射擊:激流', frame1_id: 4, frame3_id: 7, frame5_id: 19, rarity_point: 7, effect_description: 'x', skill_id: 59061 }],
  magic_circle_ability: [{ ability_id: 237, skill_id: 21002, ability_code: 'addskillvar(21002, var1, *10);', description: '穿心箭傷害 [*10]% 增加 (*1等級)' }],
  optionset: [{ optionset_id: 73012, description: '三重極限終結傷害增加 {0}%', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 1.5, 59064, 4, 100);' }],
  set_element: [{ set_element_id: 20, name: 'magnumshot_enhance', local_name: '強化穿心箭', threshold_points: 10, condition_id: 147 }],
  item_set_element: [{ item_id: 1040007, set_element_id: 20, element_name: 'magnumshot_enhance', points_min: 10, points_max: 10 }],
});
const none = [null, null, null];
const gear = (more = {}) => ({
  panel: { charType: 9002, level: 1, parts: {}, limits: {} }, profile: { multiClass: { currentClassId: 4, classes: [] } },
  skillRanks: Object.fromEntries([21002, 22011, 59060, 59061, 59062, 59063, 59064].map((s) => [s, 15])),
  items: [{ pocket: 10, item: { id: 1040007, metadata: 'IMRBT:1:6;IMRBV:f:42;LP:1:2;', prefixEffects: [{ code: 109, value: 3 }], metalware: [{ id: 2100201, level: 6 }] } },
    { pocket: 14, item: { id: 1420001, metadata: 'IMRBT:1:6;IMRBV:f:42;' } }, { pocket: 6, item: { id: 9, metalware: [{ id: 2100201, level: 20 }, { id: 3501601, level: 20 }] } }],
  ogham: [{ slot: 1, kind: 4, level: 3, options: [309, 210] }, { slot: 2, kind: 7, level: 3, options: [119] }, { slot: 3, kind: 19, level: 1, options: [101] }],
  magicCircles: { sets: [[null, null, { ability: 237, level: 10 }], none, none, none] }, conditions: [{ id: 747, params: '' }], ...more,
});
const ui = (more = {}) => ({ ...freshUi(), img: () => '', ...more });
const model = (g = gear(), u = ui()) => buildModel(g, data, u);

test('the template with its own values equals the sample byte for byte', () => {
  const lines = golden.split('\n');
  assert.equal(lines.length, TEMPLATE.length);
  const values = Object.fromEntries(TEMPLATE.flatMap((t, i) => (Array.isArray(t) ? [[t[1], lines[i].slice(t[0].length + 1)]] : [])));
  assert.equal(renderProcat(COMMANDS.archer, values), golden);
  assert.deepEqual(TEMPLATE.filter(Array.isArray).map((t) => t[1]).sort(), Object.keys(FIELDS).sort());
});

test('defaults that are not one character’s own are those of the sample, to the letter', () => {
  const out = renderProcat(COMMANDS.archer, {});
  for (const line of ['　力量團聚：00.00', '　戰場狂吼：39.00', '　　　　　　　　　目標防禦：687.70 - 00.00', '穿心箭－－－－－瞄準比例％：90']) assert.ok(out.includes(`\n${line}\n`), line);
  for (const f of ['attackMax', 'attackMin', 'balance', 'armorPierce', 'sharpness', 'farmCrit', 'totemCrit', 'totemArcana', 'magnumReforge', 'fireReforge']) assert.equal(FIELDS[f].default, 0, f);
});

test('what the code tells goes in by itself', () => {
  const { values: v } = model();
  assert.deepEqual([v.weaponBonus, v.arrowBonus, v.arrowRate, v.magnumAdd, v.crashAdd, v.magnumMultiply, v.crashMultiply, v.darkErg], [42, 42, 25, 100, 250, 0, 0, 0]);
  assert.deepEqual([v.magnumSet, v.magnumReforge, v.magnumCircle, v.magnumOgham, v.streamOgham, v.tripleOgham, v.burstOgham, v.fireReforge, v.waterReforge], [1, 26, 10, 20, 10, 9, 0, 20, 0]);
  assert.deepEqual([v.changed, v.shopService, v.sharpness, v.burstRelic], [2, 1, 5, 0]);
});

test('the piercing level adds up the worn items, a robe too, but not lines whose condition is not met', () => {
  const g = gear();
  g.items.push({ pocket: 9, item: { id: 19406, metadata: 'LP:1:3;' } }, { pocket: 11, item: { id: 1, metadata: 'LP:1:6;' } });
  g.items[0].item.suffixEffects = [{ code: 109, value: 1, condSkill: 22011, condRank: 18, cond: { func: 14, a: 22011, b: 4608 } }];
  assert.equal(model(g).values.sharpness, 8);
  assert.equal(model({ ...g, skillRanks: { ...g.skillRanks, 22011: 18 } }).values.sharpness, 9);
});

test('without the sharpness of the weapon, or with a relic whose level is unknown, the player fills it', () => {
  const g = gear();
  g.items[0].item.metadata = '';
  g.items.push({ pocket: 32, item: { id: 5, metadata: 'IMROM:4:73012;', relicEffects: [{ code: 1, value: 901 }] } });
  const { auto } = model(g);
  assert.ok(!('sharpness' in auto) && !('tripleRelic' in auto) && 'streamRelic' in auto);
});

test('the level of a relic is filled in, 0 for the ones not worn', () => {
  const g = gear();
  g.items.push({ pocket: 32, item: { id: 5, metadata: 'IMROM:4:73012;', relicEffects: [{ code: 1, value: 900 }] } });
  const { values } = model(g);
  assert.deepEqual([values.tripleRelic, values.streamRelic, values.burstRelic], [6, 0, 0]);
});

test('rates: the bow adds to the talent skill, and the arcana skill adds the talent skill', () => {
  const by = Object.fromEntries(model().rates.map((r) => [r.key, r]));
  assert.equal(by.magnum.total, (590 + 260 + 20 + 100 + 100) * 1.15);
  assert.equal(by.crash.total, 370 + 250);
  assert.equal(by.burst.combined, 1080 + 620);
  assert.equal(by.stream.total, 3280 + 150);
  assert.deepEqual([by.triple.total, by.tripleFinal.total], [1554, 4454]);
  assert.ok(by.stream.leftOut.join().includes('流水射擊:激流') && !by.burst.leftOut.join().includes('激流'));
});

test('a relic raises only the part it names', () => {
  const g = gear();
  g.items.push({ pocket: 32, item: { id: 5, metadata: 'IMROM:4:73012;', relicEffects: [{ code: 1, value: 900 }] } });
  const by = Object.fromEntries(model(g).rates.map((r) => [r.key, r.relic]));
  assert.deepEqual([by.triple, by.tripleFinal], [0, 900]);
});

test('the combination is read from the first three runes', () => {
  assert.equal(oghamCombo(gear(), data)?.local_name, '流水射擊:激流');
});

test('runes 2 and 3 form the combination in either order, rune 1 keeps its place', () => {
  const at = (slot) => gear().ogham.find((o) => o.slot === slot);
  const worn = (...from) => ({ ...gear(), ogham: from.map((slot, i) => ({ ...at(slot), slot: i + 1 })) });
  const levels = (g) => g.ogham.reduce((n, o) => n + o.level, 0);
  assert.equal(levels(worn(1, 3, 2)), 7);
  assert.equal(oghamCombo(worn(1, 3, 2), data)?.local_name, '流水射擊:激流');
  assert.equal(oghamCombo(worn(2, 1, 3), data), null);
  const twice = { ...gear(), ogham: [at(1), at(2), { ...at(2), slot: 3, level: at(3).level }] };
  assert.equal(oghamCombo(twice, data), null);
});

test('the page has the command, and typed circle numbers reach both it and the rates', () => {
  const m = model(gear(), ui({ manual: { circleMagnum: 50 } }));
  assert.ok(renderSections(m, ui()).command.includes('!alchshooter_dmg_calc'));
  assert.equal(m.values.magnumCircle, 5);
  assert.equal(m.rates.find((r) => r.key === 'magnum').circle, 50);
});
