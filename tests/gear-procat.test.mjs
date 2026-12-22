import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGearData } from '../public/_shared/gear/data.js';
import { TEMPLATE, FIELDS, autoFields } from '../public/_shared/gear/procat.js';
import { COMMANDS, renderProcat } from '../public/_shared/gear/commands.js';

const golden = readFileSync(new URL('fixtures/gear/procat-gunslinger.txt', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const fields = TEMPLATE.filter(Array.isArray);

test('the template with the sample values equals the sample byte for byte', () => {
  const lines = golden.split('\n');
  assert.equal(lines.length, TEMPLATE.length);
  const values = Object.fromEntries(TEMPLATE.flatMap((t, i) => (Array.isArray(t) ? [[t[1], lines[i].slice(t[0].length + 1)]] : [])));
  assert.equal(renderProcat(COMMANDS.gunslinger, values), golden);
});

test('every template field is described once, and defaults fill what is missing', () => {
  assert.deepEqual(fields.map((f) => f[1]).sort(), Object.keys(FIELDS).sort());
  const out = renderProcat(COMMANDS.gunslinger, {});
  assert.ok(out.includes('\n　十字槍擊：4\n') && out.includes('　　　　　　　　　目標防禦：688\n'));
  assert.ok(!/undefined|NaN|null/.test(out));
});

test('values of the sample character are not defaults', () => {
  for (const f of ['attackMax', 'attackMin', 'balance', 'armorPierce', 'sharpness', 'farmCrit', 'circleBulletCap', 'circleRetreat', 'relicScope', 'relicArtillery', 'specialR', 'outfitSun', 'outfitAcademy']) assert.equal(FIELDS[f].default, 0, f);
});

const row = (ability_id, ability_code) => ({ ability_id, ability_code, name: ability_code, initial_value: 1, value_per_level: 1, standard: 1 });
const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '雙槍' }, { item_id: 2, local_name: '特別的日月之神魅力服裝(男性用)' }, { item_id: 85629, local_name: '達可達的強力威光' }, { item_id: 6, local_name: '終焉蓋亞斯破壞手套' }, { item_id: 7, local_name: '終焉蓋亞斯破壞靴子(男性用)' },
    { item_id: 5030526, local_name: '結界', description: '[*暴擊上限增加: +1%]' }, { item_id: 9, local_name: '模型', description: '[*暴擊傷害:+5%,額外傷害值:+2%]' }],
  farm_facility: [{ facility_id: 1218, kit_item_id: 5030526 }, { facility_id: 2, kit_item_id: 9 }],
  metalware_ability: [row(5430702, 'SkillVar2:54307'), row(5430602, 'SkillVar2:54306'), row(5440201, 'SkillVar1:54402')],
  set_element: [{ set_element_id: 87, name: 'continuityattack_probability', local_name: '連續攻擊發動機率增加', threshold_points: 10, condition_id: 500 }, { set_element_id: 49, name: 'CriticalDamageUp', threshold_points: 10, condition_id: 324 }],
  item_set_element: [6, 7].flatMap((item_id) => [{ item_id, set_element_id: 87, element_name: 'x', points_min: 5, points_max: 5 }, { item_id, set_element_id: 49, element_name: 'y', points_min: 5, points_max: 5 }]),
  title: [{ title_id: 5, local_name: 'T', effect: ': : SetParamOnEquip(bonusdamage, +1);' }],
  erg_weapon_ability: [{ weapon_set_id: 1, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 20, add_var1: '50', add_var2: 80, add_var3: 20 }],
  ego_ability: [[101, '武器攻擊力[*2]增加', 5], [102, '武器暴擊傷害值[*3%]增加', 5], [105, '武器最終暴擊機率[5%]增加 (超過上限套用)', 1],
    [202, '針對出血的敵人給予才能攻擊額外傷害值 [*2%]', 5], [304, '精靈雙槍實體化增益效果額外傷害值[*3%]增加', 5]].map(([id, description, max_level]) => ({ ego_ability_id: 170000 + id, ego_weapon_type: 17, local_name: '', description, max_level })),
  optionset: [{ optionset_id: 73, description: '死亡準星傷害增加{0}%', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.4, 59123, 3, 100);' }],
});
const main = (metadata = '', more = {}) => ({ pocket: 10, item: { id: 1, metadata, ...more } });
const values = (gear, set = 'I') => Object.fromEntries(Object.entries(autoFields(gear, data, { weaponSet: set, manualFarm: [] })).map(([k, v]) => [k, v.value]));

test('weapon, erg and ego fields come from the main hand', () => {
  const v = values({ items: [main('IMRBT:1:6;IMRBV:f:112;IMEET:1:1;IMEEL:2:50;IMEWSI:2:1;', { metalware: [{ id: 5430702, level: 12 }] })], egoWeapons: [{ pocket: 10, type: 17, options: '101:5,102:5,105:1,202:5,304:5' }] });
  assert.deepEqual([v.weaponBonus, v.ergCharge, v.ergCooldown], [112, 80, 20]);
  assert.ok(!('ergBullet' in v) && !('chargeMultiply' in v), 'not known for this gun');
  const soul = values({ items: [{ pocket: 10, item: { id: 1270029, metadata: '' } }] });
  assert.deepEqual([soul.ergBullet, soul.chargeMultiply], [20, 20]);
  assert.deepEqual([v.egoAttack, v.egoCrit, v.egoFinalCrit, v.egoWeakness, v.egoSummon], [10, 15, 5, 10, 25]);
});

test('reforge fields are levels: worn total or echo stone, whichever is larger', () => {
  const g = (level) => ({ items: [main('', { metalware: [{ id: 5430702, level: 12 }] }), { pocket: 6, item: { id: 6, metalware: [{ id: 5430702, level }, { id: 5440201, level: 17 }] } },
    { pocket: 62, item: { id: 53935, awakening: [{ code: 155, level: 20, skill: 54307, var: 2 }] } }] });
  assert.deepEqual([values(g(5)).reforgeBulletHit, values(g(11)).reforgeBulletHit, values(g(5)).reforgeFrenzy, values(g(5)).reforgeCross], [20, 23, 17, 0]);
});

test('lists and flags', () => {
  const gear = { items: [main(), { pocket: 5, item: { id: 2 } }, { pocket: 51, item: { id: 85629 } }, { pocket: 6, item: { id: 6 } }, { pocket: 7, item: { id: 7 } }, { pocket: 32, item: { id: 3600007, metadata: 'IMROM:4:73;', relicEffects: [{ code: 1, value: 360 }] } }],
    farm: [{ facility: 1218, text: '' }, { facility: 2, text: '' }], totems: [], profile: { titles: { titleId: 5, optionTitleId: 0 } } };
  const v = values(gear);
  assert.deepEqual([v.farmCrit, v.farmBonus, v.totemCrit, v.totemBonus, v.titleBonus, v.setCrit], [5, 2, 0, 0, 1, 7]);
  assert.deepEqual([v.auraDakoda, v.farmBarrier, v.outfitSun, v.outfitAcademy, v.setGaius, v.setFinalGaius], [1, 1, 1, 0, 0, 1]);
  assert.deepEqual([v.relicScope, v.relicCannon, v.relicArtillery], [360, 0, 0]);
});

test('the battle service is read from the conditions, when the code has them', () => {
  assert.equal(values({ conditions: [{ id: 747, params: '' }] }).shopService, 1);
  assert.equal(values({ conditions: [] }).shopService, 0);
  assert.equal(values({}).shopService, undefined);
});

test('what the code does not carry is left to the player', () => {
  const v = values({ items: [main()] });
  for (const f of ['farmCrit', 'farmBarrier', 'totemCrit', 'titleBonus', 'egoAttack', 'weaponBonus', 'ergBullet', 'balance', 'attackMax']) assert.ok(!(f in v), f);
});

test('a table that did not load leaves its fields to the player instead of giving 0', () => {
  const g = { items: [main()], farm: [{ facility: 2, text: '' }], totems: [] };
  const without = (...names) => {
    const tables = { gear_item_name: [{ item_id: 1 }], farm_facility: [{ facility_id: 2, kit_item_id: 9 }], set_element: [{ set_element_id: 49 }], item_set_element: [{ item_id: 7, set_element_id: 49, element_name: 'y' }] };
    for (const n of names) delete tables[n];
    return autoFields(g, buildGearData(tables), {});
  };
  assert.ok('farmCrit' in without() && 'setCrit' in without());
  for (const [table, field] of [['gear_item_name', 'farmCrit'], ['farm_facility', 'farmCrit'], ['farm_facility', 'farmBarrier'], ['item_set_element', 'setCrit']]) assert.ok(!(field in without(table)), `${table} ${field}`);
});

test('each auto field says where it came from', () => {
  const a = autoFields({ items: [main('IMRBT:1:6;IMRBV:f:112;', { metalware: [{ id: 5430702, level: 12 }] })] }, data, { weaponSet: 'I', manualFarm: [] });
  assert.equal(a.weaponBonus.detail, '雙槍');
  assert.equal(a.reforgeBulletHit.detail, '雙槍 12');
});

test('the piercing level of the gun and its enchants goes in by itself, when the code has LP', () => {
  const gun = (metadata) => ({ items: [main(metadata, { suffixEffects: [{ code: 109, value: 3 }] })] });
  assert.deepEqual(autoFields(gun('LP:1:5;'), data, { weaponSet: 'I' }).sharpness, { value: 8, detail: '雙槍 5＋附魔 3。依複製代碼當下穿戴的裝備計算，沒穿長袍就不含長袍；各件相加為推定' });
  assert.ok(!('sharpness' in autoFields(gun(''), data, { weaponSet: 'I' })));
});
