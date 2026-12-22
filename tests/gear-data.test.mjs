import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData, loadGearData, TABLES } from '../public/_shared/gear/data.js';

// Values are from tw v175.
const tables = {
  gear_item_name: [{ item_id: 5030525, local_name: '羅西尼特別模型', description: '[*耐力 +15]' }, { item_id: 40001, local_name: '劍' }],
  farm_facility: [{ facility_id: 1217, kit_item_id: 5030525, additional_bonus_id: 261 }, { facility_id: 9 }],
  talent_title: [{ talent_title_id: 10016, talent_id1: 0, talent_level1: 16 }, { talent_title_id: 12231, talent_id1: 23, talent_level1: 15 },
    { talent_title_id: 20000, talent_id1: 0, talent_level1: 5, talent_id2: 1, talent_level2: 5 }],
  talent_level_bonus: [{ talent_id: 3, talent_level: 16, race_mask: 1, bonus: ': : SetParamOnEquip(Dex, +90);' },
    { talent_id: 3, talent_level: 16, race_mask: 2, bonus: ': : SetParamOnEquip(Dex, +80);' }, { talent_id: 3, talent_level: 15, race_mask: 7, bonus: ': : SetParamOnEquip(Dex, +70);' }],
  arcana_awakening_level: [{ awakening_level: 15, exp: 87835 }, { awakening_level: 16, exp: 99585 }, { awakening_level: 20, exp: 153955 }, { awakening_level: 21, exp: 169389 }, { awakening_level: 22, exp: 185560 }],
  arcana_class_level_bonus: [{ class_id: 4, level: 1, stat_bonus: '1|0|2' }, { class_id: 4, level: 2, stat_bonus: '1|0|2' }, { class_id: 4, level: 2, race: 'elf', stat_bonus: '0|0|0|9' }],
  arcana_class_level: [{ level: 1, exp: 600 }, { level: 2, exp: 1206 }, { level: 3, exp: 0 }],
  arcana_awakening_bonus: [{ class_id: 7, awakening_level: 22, attack_min: 11, attack_max: 11, arcana_skill_bonus_damage: 22 }],
  erg_weapon_ability: [{ weapon_set_id: 4, is_dark: 1, erg_type_id: 1, erg_level: 38, base_var1: 266 }, { weapon_set_id: 4, is_dark: 0, erg_type_id: 1, erg_level: 38, base_var1: 90 }],
  erg_weapon_set: [{ weapon_set_id: 4, effect_text: '第七幕 : 狂亂的奔走傷害增加 {0}%' }],
  ego_ability: [{ ego_ability_id: 10102, ego_weapon_type: 1, local_name: '精靈打磨', description: '武器暴擊傷害值[*3%]增加', max_level: 5 },
    { ego_ability_id: 10105, ego_weapon_type: 1, local_name: '精靈封印解除', description: '武器最終暴擊機率[5%]增加', max_level: 1 }],
  skill_rank: [{ skill_id: 1, race: 'base', skill_level: 15, var1: 1 }, { skill_id: 1, race: 'giant', skill_level: 15, var1: 2 }],
  metalware_ability: [{ ability_id: 5430302, name: '十字槍擊 傷害', initial_value: 5 }],
  echostone_ability: [{ ability_id: 13001, ability_code: 'SkillVar3:20012', level_max: 20, level_effect: 16 }],
};

test('farm models, names and talent titles', () => {
  const d = buildGearData(tables);
  assert.equal(d.farm.facilities[1217], 5030525);
  assert.deepEqual(d.farm.items, { 5030525: [{ stat: 'stamina', value: 15 }] });
  assert.equal(d.names[40001], '劍');
  assert.deepEqual([d.talentTitle[10016], d.talentTitle[12231], d.talentTitle[20000]], [{ talent: 0, level: 16 }, { talent: 23, level: 15 }, undefined]);
});

test('a model with a bonus but no numbers in its text says so', () => {
  const d = buildGearData({ gear_item_name: [{ item_id: 7, local_name: '畫架' }, { item_id: 8, local_name: '普通' }],
    farm_facility: [{ facility_id: 1, kit_item_id: 7, additional_bonus_id: 3 }, { facility_id: 2, kit_item_id: 8 }] });
  assert.deepEqual(d.farm.items, { 7: [{ raw: '說明沒有寫數值' }] });
});

test('talent bonus takes the row of that level and race only', () => {
  const d = buildGearData(tables);
  assert.deepEqual(d.talentBonus(3, 16, 'elf'), [{ stat: 'dex', value: 80 }]);
  assert.deepEqual(d.talentBonus(3, 16, 'human'), [{ stat: 'dex', value: 90 }]);
  assert.deepEqual(d.talentBonus(3, 16, 'giant'), []);
  assert.deepEqual(d.talentBonus(3, 15, 'giant'), [{ stat: 'dex', value: 70 }]);
});

test('awakening level is the first one whose total exp is not used up', () => {
  const d = buildGearData(tables);
  assert.deepEqual([95200, 140650, 170800].map(d.awakeningLevel), [16, 20, 22]);
  assert.equal(d.awakeningLevel(undefined), null);
  assert.deepEqual([d.awakeningMax, buildGearData({}).awakeningMax], [22, null]);
  assert.deepEqual([0, 600, 1206, 99999].map(d.arcanaLevel), [1, 2, 3, 3]);
  assert.equal(d.awakeningBonus(7, 22).arcana_skill_bonus_damage, 22);
});

test('race rows win over base, and base fills the gaps', () => {
  const d = buildGearData(tables);
  assert.equal(d.rank(1, 15, 'giant').var1, 2);
  assert.equal(d.rank(1, 15, 'elf').var1, 1);
  assert.equal(d.arcanaBonus(4, 2, 'elf').stat_bonus, '0|0|0|9');
  assert.equal(d.arcanaBonus(4, 1, 'elf').stat_bonus, '1|0|2');
});

test('erg needs the dark flag and the type together; ego reads its starred number', () => {
  const d = buildGearData(tables);
  assert.equal(d.erg({ dark: true, type: 1, level: 38, weaponSet: 4 }).base_var1, 266);
  assert.equal(d.erg({ dark: false, type: 1, level: 38, weaponSet: 4 }).base_var1, 90);
  assert.deepEqual(d.ego(1, 102), { name: '精靈打磨', description: '武器暴擊傷害值[*3%]增加', max: 5, perLevel: 3 });
  assert.equal(d.ego(1, 105).perLevel, null);
  assert.equal(d.echo[13001].level_effect, 16);
  assert.equal(d.metalware[5430302].initial_value, 5);
});

test('missing tables give null lookups, not errors', () => {
  const d = buildGearData({});
  assert.deepEqual([d.rank(1, 1, 'human'), d.awakeningLevel(5), d.arcanaBonus(1, 1, 'human'), d.awakeningBonus(1, 1), d.erg({}), d.ego(1, 101)], [null, null, null, null, null, null]);
  assert.deepEqual([d.talentBonus(1, 1, 'human'), d.farm, { ...d.names }], [[], { facilities: {}, items: {}, kinds: {}, pets: {}, sets: [] }, {}]);
});

test('loading keeps what works and names what failed', async () => {
  const { data, failed } = await loadGearData(async (name) => {
    if (name === 'skill_rank') throw new Error('HTTP 404');
    return tables[name] ?? [];
  });
  assert.deepEqual(failed, ['skill_rank']);
  assert.equal(data.names[40001], '劍');
  assert.equal(TABLES.includes('item') || TABLES.includes('race'), false);
});

test('an empty or null column is the same as one that is left out', () => {
  for (const none of ['', null]) {
    const d = buildGearData({
      arcana_class_level_bonus: [{ class_id: 4, level: 1, race: none, stat_bonus: '1|0|2' }, { class_id: 4, level: 1, race: 'elf', stat_bonus: '5|0|2' }],
    });
    assert.deepEqual([d.arcanaBonus(4, 1, 'human')?.stat_bonus, d.arcanaBonus(4, 1, 'elf')?.stat_bonus], ['1|0|2', '5|0|2']);
  }
});

test('the rows given are not changed', () => {
  const row = { class_id: 4, level: 1, race: '', stat_bonus: '1' };
  buildGearData({ arcana_class_level_bonus: [row] });
  assert.equal(row.race, '');
});
