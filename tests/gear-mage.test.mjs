import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateRows } from '../public/_shared/gear/rates.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { byKey, character, circle, circlesOf, erg, ergs, glove, held, rank, reforge, relic, relicOption, rune, set, setItem, tables } from './fixtures/gear/fake.mjs';

// tw v176 numbers, texts shortened.
const data = tables({
  skill_rank: [rank(30202, 18, { var1: 70000, var2: 101000 }, '700%~1010%'), rank(30302, 18, { var1: 4500, var2: 13000 }, '45%~130%'), rank(27012, 18, { var1: 1620 }, '1620%'),
    rank(30101, 18, { var1: 2000, var2: 4000, var4: 28 }, '20%~40% 28%'), rank(30102, 18, { var1: 6000, var2: 20000 }, '60%~200%'), rank(30018, 18, { var1: 15 }, '15%'), rank(30019, 15, { var1: 15 }, '15%'),
    rank(59041, 15, { var3: 35000, var4: 55500, var8: 0.1, var11: 0.3 }, '350%~555% 10% 30%'),
    rank(30016, 18, { var1: 15 }, '15%'), rank(30017, 18, { var1: 15 }, '15%'), rank(59040, 15, { var2: 400000, var3: 500000 }, '4000%~5000%'),
    rank(59042, 15, { var2: 60000, var3: 86000 }, '600%~860%'), rank(59047, 15, { var2: 520000, var3: 650000, var4: 8 }, '5200%~6500% 800%')],
  metalware_ability: [reforge(1, 'SkillVar2:30202', 3), reforge(2, 'SkillVar1:30016', 0.5), reforge(3, 'SkillVar2:30101', 0.1), reforge(4, 'SkillVar3:30101', 0.03), reforge(5, 'SkillVar1:30019', 1)],
  ogham_ability: [rune(1, 'SkillVar3:59040', 125)],
  erg_weapon_ability: [erg(9, { add_var3: 10 }), erg(9, { base_var1: 7 }, 1)],
  optionset: [relicOption(73007, 59040, 9, 100), relicOption(73009, 59042, 6, 0.001)],
  magic_circle_ability: [circle(227, 30202, 2, 5)],
  set_element: [set(139, '精通屬性')], item_set_element: [setItem(9, 139)],
  title: [{ title_id: 1, local_name: 'a', effect_description: '火焰最大傷害5%\\n箭系魔法傷害3%\\n箭系組合魔法傷害2%' }, { title_id: 2, local_name: 'b', effect_description: '箭系魔法最大傷害增加8%' }, { title_id: 10104, local_name: 'c', effect_description: '火屬性魔法的效率增加 10%' }, { title_id: 10119, local_name: 'd', effect_description: '箭系組合魔法攻擊力增加 5%' }],
  arcana_level: [{ class_id: 3, arcana_level: 10, var17: 10, var18: 15, var19: 250, description: '魔法才能和縛魂者技能傷害增加\\n(裝備魔杖時{16}%,裝備集魔杖時{17}%)' },
    { class_id: 3, arcana_level: 6, var17: 5, var18: 10, var19: 250, description: '魔法才能技能傷害增加\\n(裝備魔杖時{16}%,裝備集魔杖時{17}%)' }],
});
const ranks = { 30202: 18, 30302: 18, 27012: 18, 30016: 18, 30017: 18, 30018: 18, 30019: 15, 30101: 18, 30102: 18, 59041: 15, 59040: 15, 59042: 15, 59047: 15 };
const mage = (items, more = {}) => character(3, items, { ranks, arcanaLevel: 10, ...more });
const STAFF = 1230039; // 中級魔法 35%
const WAND = 1050002;
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.1, `${a} is not ${b}`);

test('a talent skill has the weapon, the erg, the mastery and the sync; the dark erg adds to the sync', () => {
  const r = byKey(rateRows(mage([held(10, STAFF, ergs(9, true)), glove([1, 20], [2, 20])]), data, {}));
  near(r.fireball.total, (1010 + 60) * 1.35 * 1.1 * 1.4 * 1.22); // 精通 15 + 10 + 15 of the set
  near(r.fireballMin.total, 700 * 1.35 * 1.1 * 1.4 * 1.22);
  near(r.iceSpear.total, 130 * 1.35 * 1.1 * 1.3 * 1.22);
});

test('an arcana skill has the sync from the level that speaks of it, and the dark erg only through the talent skill', () => {
  const rows = (item, arcanaLevel) => byKey(rateRows(mage([held(10, item, ergs(9, true))], { arcanaLevel }), data, {}));
  near(rows(STAFF, 10).flame.total, 5000 * 1.15 * 1.15 * 1.3);
  near(rows(WAND, 10).flame.total, 5000 * 1.15 * 1.1 * 1.3);
  const six = rows(STAFF, 6);
  near(six.flame.total, 5000 * 1.15 * 1.3);
  near(six.fireball.total, 1010 * 1.35 * 1.1 * 1.15 * 1.17);
  near(six.flame.combined, six.flame.total + six.fireball.total * 1.3);
});

test('the relic of 龍焰 multiplies both parts, and the one of 寒冰送葬 raises no damage', () => {
  const r = byKey(rateRows(mage([held(10, STAFF), relic(32, 73007, 20), relic(33, 73009, 5000)], { ogham: [{ slot: 1, kind: 1, level: 5, options: [1] }] }), data, {}));
  near(r.flame.total, 5125 * 1.15 * 1.15 * 1.3 * 1.2);
  near(r.flame.combined, r.flame.total + r.fireball.total * 1.3 * 1.2);
  assert.equal(r.storm.relic, 0);
  near(r.storm.combined, 860 * 1.15 * 1.15 + r.iceSpear.total);
});

test('雷矢 adds up its increases, and 暗雷連結 has 1.1 times of it', () => {
  const r = byKey(rateRows(mage([held(10, STAFF, ergs(9, true)), glove([3, 20], [4, 20], [5, 20])]), data, {}));
  near(r.bolt.total, (40 + 2 + 0.6) * (1 + 0.3 + 0.15 + 0.2 + 0.28 + 1.5) * 1.22); // the lightning mastery with 15% of the set, bolts 15% and 20%, the fullest cast
  near(r.boltMin.total, (20 + 0.6) * 3.43 * 1.22);
  near(r.chain.combined, 555 * 1.3 * 1.15 + r.bolt.total * 1.1);
  near(r.thunder.total, 200 * 6 * 1.35 * 1.1 * 1.1 * 1.3 * 1.22); // five strikes, the last one twice; 35% and 10% of the staff, 10% of the erg
});

test('潛伏點燃 takes 800% of 信念解放', () => {
  const r = byKey(rateRows(mage([held(10, STAFF)]), data, {}));
  assert.equal(r.release.total, 1620);
  near(r.ignition.combined, (6500 + 1620 * 8) * 1.15 * 1.15);
});

test('the sync gives magic attack, and the overview shows the largest rates only', () => {
  const row = sourceTable(mage([]), data, {}).groups.find((g) => g.id === 'arcana').rows[0];
  assert.deepEqual(row.stats, { magicAttack: 250 });
  const ui = { ...freshUi(), img: () => '' };
  const { overview } = renderSections(buildModel(mage([held(10, STAFF)]), data, ui), ui);
  assert.ok(overview.includes('龍焰') && overview.includes('潛伏點燃') && !overview.includes('（最小）') && !overview.includes('火球'));
});

test('the command reads the weapon, both hands, the titles and the circles', () => {
  const ui = { ...freshUi(), img: () => '' };
  const of = (items, titleId = 0, optionTitleId = 0) => {
    const gear = mage(items, { magicCircles: circlesOf([227, 10]) });
    gear.profile.titles = { titleId, optionTitleId };
    return buildModel(gear, data, ui);
  };
  const v = of([held(10, WAND, 'IMRBT:1:6;IMRBV:f:56;'), held(12, 7, 'IMRBT:1:6;IMRBV:f:28;'), glove([1, 20])], 1, 10104).values;
  assert.deepEqual([v.wand, v.staff, v.weaponBonus, v.fireballMax, v.setMastery, v.circleFireball, v.weaponCompose], [1, 0, 84, 20, 15, 50, 35]);
  assert.deepEqual([v.titleFirebolt, v.titleBolt, v.titleCompose, v.titleFire, v.titleLightning, v.masterCompose], [5, 3, 2, 10, 0, 0]);
  const master = of([held(10, STAFF)], 10119, 2);
  assert.deepEqual([master.values.masterCompose, master.values.titleCompose, 'titleBolt' in master.auto], [1, 0, false]);
  assert.equal(of([held(10, STAFF)], 0, 10119).values.masterCompose, 0);
  assert.ok(!('enchantFire' in of([held(10, STAFF), { pocket: 7, item: { id: 5, metadata: '', enchantSuffix: 31685 } }]).auto));
  assert.ok(!('weaponMastery' in master.auto));
});

test('the 火雷 of the bolt combination: both bolts together, 0.85 times of 130% and what raises the combination', () => {
  const more = tables({
    skill_rank: [rank(30453, 15, { var1: 130, var2: 0.85 }, '箭系組合魔法攻擊力追加30%'), rank(30201, 18, { var1: 2100, var2: 3000 }, '21%~30%'),
      rank(30101, 18, { var1: 2000, var2: 4000, var4: 28 }, '20%~40% 28%'), rank(30016, 18, { var1: 15 }, '15%'), rank(30018, 18, { var1: 15 }, '15%'), rank(30019, 15, { var1: 15 }, '15%')],
    metalware_ability: [reforge(1, 'SkillVar2:30201', 10, 0.01), reforge(2, 'SkillVar1:30453', 1), reforge(3, 'SkillVar1:30019', 1)],
    erg_weapon_ability: [erg(8, { add_var3: 10 }), erg(8, { base_var1: 7 }, 1)], set_element: [set(201, '箭系組合')], item_set_element: [setItem(9, 201)],
    arcana_level: [{ class_id: 3, arcana_level: 10, var17: 10, var18: 15, description: '魔法才能和縛魂者技能傷害增加' }], magic_circle_ability: [circle(5, 30453, 1, 1)],
  });
  const at = { ranks: { ...ranks, 30453: 15, 30201: 18 }, arcanaLevel: 10 };
  const r = byKey(rateRows(character(3, [held(10, WAND, ergs(8, true)), glove([1, 20], [2, 20], [3, 20])], at), more, { manual: { circleCompose: 20 } }));
  const talent = 1 + 0.10 + 0.07;
  const fire = (30 + 2) * 6.25 * (1 + 1.5 + 0.15 + 0.15 + 0.2) * talent;
  const bolt = 40 * (1 + 0.28 + 1.5 + 0.15 + 0.15 + 0.2) * talent;
  near(r.firebolt.total, fire);
  near(r.bolt.total, bolt);
  const share = 0.85 * (1.3 + 0.2 + 0.2) * 1.35 * 1.1 * 1.1; // the wand has 35%, the set 10% and the erg 10%
  assert.ok(Math.abs(r.compose.combined / ((fire + bolt) * share) - 1) < 1e-4, String(r.compose.combined));
  const ui = { ...freshUi(), img: () => '' };
  const { overview } = renderSections(buildModel(character(3, [held(10, WAND)], at), more, ui), ui);
  assert.ok(overview.includes('火雷') && !overview.includes('火焰'));
});
