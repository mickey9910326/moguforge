import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { detailOf } from '../public/_shared/gear/detail.js';
import { STATS } from '../public/_shared/gear/info.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { statGroups } from '../public/_shared/gear/columns.js';
import { CARDS, createFolds } from '../public/_shared/gear/folds.js';

const tables = {
  gear_item_name: [{ item_id: 1, local_name: '雙槍' }, { item_id: 2, local_name: '鐮刀' }, { item_id: 9, local_name: '模型', description: '[*暴擊傷害:+5%]' }],
  arcana: [{ class_id: 7, local_name: '幻變槍手' }, { class_id: 2, local_name: '聖詠者' }, { class_id: 5, local_name: '聖盾守衛' }],
  farm_facility: [{ facility_id: 2, kit_item_id: 9 }],
  skill_rank: [{ skill_id: 54303, skill_level: 15, race: 'base', var2: 1300, effect_description: '1300%' }],
  metalware_ability: [{ ability_id: 5430302, name: '十字槍擊傷害值倍率', ability_code: 'SkillVar2:54303', initial_value: 5, value_per_level: 5, standard: 1, sub_desc: '% 增加' }],
  ego_ability: [{ ego_ability_id: 170102, ego_weapon_type: 17, local_name: '精靈打磨', description: '武器暴擊傷害值[*3%]增加', max_level: 5 }, { ego_ability_id: 170203, ego_weapon_type: 17, local_name: '幸運一擊', description: '以[10%]的機率[*0.5秒]間', max_level: 5 }],
  optionset: [{ optionset_id: 21651, local_name: '關鍵的' }],
};
const data = buildGearData(tables);
const gear = (classId = 7) => ({
  v: 1, name: '測試', panel: { charType: 10002, level: 200, parts: { str: [100, 0, 0, 0, 7, 0] }, limits: {} },
  profile: { titles: { titleId: 0, optionTitleId: 0 }, multiClass: { currentClassId: classId, classes: [] } }, skillRanks: { 54303: 15 },
  items: [{ pocket: 10, item: { id: 1, attackMin: 26, attackMax: 158, enchantPrefix: 21651, metalware: [{ id: 5430302, level: 12 }], metadata: 'EHTY:2:1024;EHLV:4:7;IMEET:1:1;IMEEL:2:50;' } }, { pocket: 11, item: { id: 2 } }],
  farm: [{ facility: 2, text: '' }],
});
const ui = (more = {}) => ({ ...freshUi(), img: (kind, id) => `https://img/${kind}/${id}.png`, ...more });
const page = (g, u = ui(), d = data) => renderPage(buildModel(g, d, u), u);

test('names from the code are escaped', () => {
  assert.ok(!page({ ...gear(), name: '<img src=x>' }).includes('<img src=x>'));
  const u = ui({ manualFarm: [{ name: '<b>x</b>', effects: [{ stat: 'critDamage', value: 1 }] }] });
  assert.ok(!page(gear(), u).includes('<b>x</b>'));
});

test('eight sections in order', () => {
  const html = page(gear());
  const at = ['綜合資訊', '基本資訊', '素質資訊', '秘法技能倍率', '素質來源', '明細', '素質來源總表', '普洛貓指令'].map((t) => html.indexOf(`>${t}<`));
  assert.ok(at.every((v, i) => v > 0 && (i === 0 || v > at[i - 1])), String(at));
});

test('other arcana: the command says why it is missing, rates say unsupported', () => {
  const html = page(gear(5));
  assert.ok(html.includes('普洛貓目前不支援聖盾守衛') && html.includes('這個秘法還沒支援'));
  assert.ok(!html.includes('!varigunslinger_dmg_calc'));
});

test('gamedata failure still renders, with ids for names and a retry button', () => {
  const html = page(gear(), ui({ failed: ['gear_item_name'] }), buildGearData({}));
  assert.ok(html.includes('#1') && html.includes('data-act="retry"'));
});

test('main hand is the default detail: enhancement, erg, enchant and reforge in % with the level small', () => {
  const s = renderSections(buildModel(gear(), data, ui()), ui());
  for (const t of ['雙槍', '特殊改造 R7', '聚能 S50', '26 ~ 158', '關鍵的', '60%', 'Lv.12']) assert.ok(s.detail.includes(t), t);
});

test('ego texts show the number of the current level', () => {
  const s = renderSections(buildModel({ ...gear(), egoWeapons: [{ pocket: 10, type: 17, options: '102:5,203:3' }] }, data, ui()), ui()).detail;
  assert.ok(s.includes('武器暴擊傷害值15%增加') && s.includes('以10%的機率1.5秒間'));
});

test('the command asks for skill uses, and a phone sees the total beside the skill name', () => {
  const s = renderSections(buildModel(gear(), data, ui()), ui());
  assert.ok(s.fields.includes('十字槍擊 次數'));
  assert.equal(s.rates.match(/data-total="cross"/g).length, 2);
});

test('the rates show what each total is made of when unfolded, and that nothing is checked with damage', () => {
  const s = renderSections(buildModel(gear(), data, { ...ui(), manual: { circleCross: 30 } }), { ...ui(), isOpen: () => true }).rates;
  assert.match(s, /<li>十字槍擊＝技能 1300＋細工 60＋魔法陣 30＝<b>1390%<\/b><\/li>/);
  assert.ok(s.includes('倍率未經實際傷害驗證'));
});

test('a rate that lacks game data is marked beside its total', () => {
  const data = buildGearData({ ...tables, item_set_element: [{ item_id: 5, set_element_id: 1, points_min: 1, points_max: 1, element_name: 'x' }] });
  const g = gear();
  g.items[0].item.metalware.push({ id: 999, level: 1 });
  const s = renderSections(buildModel(g, data, ui()), ui()).rates;
  assert.match(s, /十字槍擊[^]*?不完整，缺：細工 #999/);
  const cross = (html) => html.slice(html.indexOf('十字槍擊'), html.indexOf('彈雨')); // this data has only this skill
  assert.ok(!cross(renderSections(buildModel(gear(), data, ui()), ui()).rates).includes('不完整'));
});

test('damage says beside the number when the attribute part is unknown; magic attack has no such mark', () => {
  const blank = (g) => ({ ...g, panel: { ...g.panel, parts: {} } });
  const s = renderSections(buildModel(blank(gear()), data, ui()), ui()).stats;
  assert.ok(!/最大傷害<\/span><b>[^<]*<\/b><small>未含/.test(renderSections(buildModel(gear(), data, ui()), ui()).stats));
  assert.match(s, /最大傷害<\/span><b>[^<]*<\/b><small>未含素質換算/);
  const singer = { ...gear(), profile: { multiClass: { currentClassId: 2, classes: [] } } };
  const other = renderSections(buildModel(blank(singer), data, ui()), ui()).stats;
  assert.ok(/最大傷害<\/span><b>—?[^<]*<\/b><small>未含素質換算/.test(other) && !/魔法攻擊力<small>/.test(other));
});

test('enchant lines that are not counted are mentioned in the detail', () => {
  const g = gear();
  g.items[0].item.prefixEffects = [{ code: 9999, value: 3 }, { code: 16, value: 5, condSkill: 54303, condRank: 1 }];
  const u = ui({ open: new Set(['weapon']) });
  const known = renderSections(buildModel(g, data, u), u);
  assert.ok(known.detail.includes('另有 1 項') && !known.total.includes('另有'));
  delete g.skillRanks;
  assert.ok(renderSections(buildModel(g, data, u), u).detail.includes('沒有技能段位資料，有 1 項加成沒有計入'));
});

test('a relic shows its enchant', () => {
  const g = gear();
  g.items.push({ pocket: 32, item: { id: 9, enchantSuffix: 21651, suffixEffects: [{ code: 16, value: 16 }], metadata: 'IMROM:4:1;' } });
  const u = ui({ selected: 'p:32' });
  assert.match(renderSections(buildModel(g, data, u), u).detail, /關鍵的[\s\S]*最大傷害[\s\S]*\+16/);
});

for (const [title, names, want] of [
  ['shows its second name, the one of the game', { local_name: '甲名', local_name2: '乙名' }, '乙名'],
  ['with an empty second name shows the first', { local_name: '甲名', local_name2: '' }, '甲名'],
  ['of tables without the second name shows the first', { local_name: '甲名' }, '甲名'],
  ['without any name shows its id', {}, '#7'],
]) {
  test(`an enchant ${title}`, () => {
    const d = buildGearData({ optionset: [{ optionset_id: 7, ...names }] });
    const g = { items: [{ pocket: 16, item: { id: 1, enchantPrefix: 7, enchantSuffix: 7 } }] };
    const { sections } = detailOf('p:16', g, d, { weaponSet: 0, groups: [], unmet: new Set() });
    const rows = sections.find((s) => s.title === '魔力賦予').rows;
    assert.deepEqual(rows.map((r) => [r.label, r.value]), [['接頭', want], ['接尾', want]]);
  });
}

test('the balance field tells the cap most characters reach', () => {
  const g = gear();
  assert.ok(!renderSections(buildModel(g, data, ui()), ui()).fields.includes('多數角色'));
  g.panel.limits = { balance: 4 };
  assert.ok(renderSections(buildModel(g, data, ui()), ui()).fields.includes('多數角色會到上限 84'));
});

test('every stat has one place, the important ones first; only the ones an arcana names are folded away', () => {
  for (const id of [2, 3, 4, 6, 7, 8, 9, 999]) assert.deepEqual(statGroups(arcanaOf(id)).flatMap((g) => g.keys).sort(), STATS.map((s) => s.key).sort(), id);
  for (const id of [7, 9]) {
    assert.deepEqual(statGroups(arcanaOf(id)), [
      { id: 'headline', keys: ['attackMax', 'attackMin'] }, { id: 'damage', keys: ['critRate', 'critDamage', 'extraDamage', 'arcanaDamage', 'balance', 'armorPierce'] },
      { id: 'attributes', keys: ['str', 'int', 'dex', 'will', 'luck'] }, { id: 'pools', keys: ['life', 'mana', 'stamina'] },
      { id: 'defence', keys: ['defense', 'protection', 'magicDefense', 'magicProtection'] },
      { id: 'others', keys: ['magicAttack', 'alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'] }]);
  }
  const bishop = statGroups(arcanaOf(2));
  assert.deepEqual(bishop.at(-1), { id: 'others', keys: [] });
  assert.deepEqual(bishop[1].keys, ['critRate', 'critDamage', 'extraDamage', 'arcanaDamage', 'balance', 'armorPierce', 'attackMax', 'attackMin', 'alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth']);
});

test('the other stats are folded in the panel and left out of the table until they are opened', () => {
  const shut = renderSections(buildModel(gear(), data, ui()), ui());
  assert.match(shut.stats, /data-fold="otherStats" aria-expanded="false"[^>]*>其他素質（5 項）/);
  assert.ok(!shut.stats.includes('魔法攻擊力') && !shut.total.includes('魔法<br>攻擊'));
  assert.match(shut.total, /data-fold="otherColumns" aria-expanded="false"[^>]*>顯示全部欄位（還有 5 欄）/);
  const u = ui({ isOpen: () => true });
  const open = renderSections(buildModel(gear(), data, u), u);
  assert.ok(open.stats.includes('魔法攻擊力') && open.total.includes('魔法<br>攻擊') && open.total.includes('只顯示主要欄位'));
  assert.equal(shut.total.match(/<th scope="col">/g).length + 5, open.total.match(/<th scope="col">/g).length);
  assert.ok(!renderSections(buildModel(gear(2), data, ui()), ui()).stats.includes('otherStats'));
});

test('the numbers of the puppet are columns of its arcana only', () => {
  const total = (id) => renderSections(buildModel(gear(id), data, ui()), ui()).total;
  assert.ok(['人偶<br>最大傷害', '人偶<br>最小傷害', '人偶<br>暴擊傷害'].every((t) => total(9).includes(t)));
  assert.ok(!total(7).includes('人偶'));
});

test('the talent skill of an arcana skill is in the table, what they are made of folds', () => {
  const g = gear();
  g.skillRanks = { 54303: 15, 59121: 15 };
  const d = buildGearData({ ...tables, skill_rank: [...tables.skill_rank, { skill_id: 59121, skill_level: 15, race: 'base', var3: 6, effect_description: '基本傷害的600% + 十字槍擊傷害' }] });
  const shut = renderSections(buildModel(g, d, ui()), ui()).rates;
  assert.match(shut, /<td>1360%<small><span class="g-skill"><img [^>]*>十字槍擊<\/span><\/small><\/td><td class="g-sum" data-combined="artillery">1960%<\/td>/);
  assert.match(shut, /data-fold="rateParts" aria-expanded="false"/);
  assert.ok(!shut.includes('g-merged'));
  const u = ui({ isOpen: () => true });
  const open = renderSections(buildModel(g, d, u), u).rates;
  assert.match(open, /重裝武力＝本身 600%＋十字槍擊 1360%＝<b>1960%<\/b><ul><li>本身＝技能 600<\/li><li>十字槍擊＝技能 1300＋細工 60<\/li><\/ul>/);
});

test('a talent skill of several bullets shows the rate of one and how many', () => {
  const g = gear();
  g.skillRanks = { 54305: 15, 59123: 15 };
  const row = (skill_id, vars, effect_description) => ({ skill_id, skill_level: 15, race: 'base', ...vars, effect_description });
  const d = buildGearData({ ...tables, skill_rank: [row(54305, { var1: 4, var2: 300 }, '1200%'), row(59123, { var3: 7 }, '基本傷害的700%')] });
  const u = ui({ isOpen: () => true });
  const { rates } = renderSections(buildModel(g, d, u), u);
  assert.match(rates, /<td>1200%<small><span class="g-skill"><img [^>]*>退遠 300% × 4 發<\/span><\/small><\/td><td class="g-sum" data-combined="scope">1900%/);
  assert.match(rates, /死亡準星＝本身 700%＋退遠 300% × 4 發＝<b>1900%<\/b>/);
});

test('the rank of a skill is not shown; the list to pick one from names it like the game', () => {
  const g = gear();
  g.skillRanks = Object.fromEntries(arcanaOf(7).rates.map((r) => [r.skill, 15]));
  const known = renderSections(buildModel(g, data, ui()), ui()).rates;
  assert.ok(!/\d+ 段/.test(known) && !known.includes('data-rank='));
  delete g.skillRanks;
  const guessed = renderSections(buildModel(g, data, ui()), ui()).rates;
  const list = /<select data-rank="54303"[^>]*>(.*?)<\/select>/.exec(guessed)[1];
  assert.deepEqual([...list.matchAll(/value="(\d+)"[^>]*>([^<]*)</g)].map((m) => `${m[1]}=${m[2]}`), ['1=F', '2=E', '3=D', '4=C', '5=B', '6=A',
    '7=9', '8=8', '9=7', '10=6', '11=5', '12=4', '13=3', '14=2', '15=1', '16=1 段', '17=2 段', '18=3 段']);
  assert.match(list, /value="15" selected/);
  assert.ok(guessed.includes('假設最高段位'));
});

test('alchemy says when the shared part is missing, and stats show no fraction', () => {
  const g = gear();
  const u = ui({ isOpen: () => true });
  assert.match(renderSections(buildModel(g, data, u), u).stats, /鍊金術傷害（火）<\/span><b>—<\/b><small>未含素質換算/);
  Object.assign(g.panel.parts, { will: [1200.5, 0, 0, 0, 0, 0], base: { life: 1500, mana: 1500, stamina: 1500 } });
  const s = renderSections(buildModel(g, data, u), u).stats;
  assert.ok(s.includes('<b>301</b>') && s.includes('<b>1200</b>') && !s.includes('1200.5'));
});

test('the armour pierce of the command comes from the stat panel until the player types one', () => {
  const g = gear();
  g.panel.parts.dex = [310, 0, 0, 0, 0, 0];
  assert.ok(buildModel(g, data, ui()).values.armorPierce === 20);
  assert.equal(buildModel(g, data, ui({ manual: { armorPierce: 7 } })).values.armorPierce, 7);
});

test('the attack and balance of the command come from the stat panel, without the bullets, until the player types them', () => {
  const g = gear();
  Object.assign(g.panel, { limits: { balance: 4 }, parts: { ...g.panel.parts, attackMax: [0, 0, 0, 0], attackMin: [0, 0, 0, 0], balance: [0, 0, 0], str: [100, 0, 0, 0, 0, 0], int: [10, 0, 0, 0, 0, 0], dex: [1000, 0, 0, 0, 0, 0], will: [10, 0, 0, 0, 0, 0], luck: [10, 0, 0, 0, 0, 0] } });
  g.items[0].item.id = 1270029;
  g.items[0].item.metadata += 'GBAMAX:2:5;GBAMIN:2:4;';
  const m = buildModel(g, data, ui());
  const { attackMax, attackMin, balance } = m.table.totals;
  assert.ok(attackMax.value > 0 && attackMin.value > 0);
  assert.deepEqual([m.values.attackMax, m.values.attackMin, m.values.balance], [Math.trunc(attackMax.value) - 5, Math.trunc(attackMin.value) - 4, Math.trunc(balance.value)]);
  assert.match(m.auto.attackMax.detail, /扣掉子彈 5/);
  assert.equal(m.values.bulletAttack, 5);
  assert.equal(buildModel(g, data, ui({ manual: { attackMax: 2617 } })).values.attackMax, 2617);
});

test('an attack or balance the page cannot tell in full is left to the player', () => {
  const g = gear(); // no dexterity, no balance limit
  Object.assign(g.panel.parts, { attackMax: [0, 0, 0, 0], attackMin: [0, 0, 0, 0], balance: [0, 0, 0] });
  g.items[0].item.id = 1270029;
  const m = buildModel(g, data, ui());
  assert.ok(m.table.totals.attackMax.value > 0 && m.table.totals.attackMax.partial && m.table.totals.balance.partial);
  assert.deepEqual([m.auto.attackMax, m.auto.attackMin, m.auto.balance], [undefined, undefined, undefined]);
  assert.match(renderSections(m, ui()).fields, /最大攻擊力（沒裝子彈）<\/span><small class="g-warn">請自填/);
});

test('the battle service has a line of its own in the stats, the source table and the details', () => {
  const g = { ...gear(), conditions: [{ id: 747, params: '' }] };
  const u = ui({ open: new Set(['condition']), selected: 'group:condition' });
  const s = renderSections(buildModel(g, data, u), u);
  for (const id of ['stats', 'total', 'detail']) assert.match(s[id], /優質戰鬥服務[\s\S]*最終傷害 ×1\.01/, id);
  assert.match(s.stats, /最終傷害 ×1\.01/);
  assert.ok(!renderSections(buildModel(gear(), data, ui()), ui()).stats.includes('最終傷害'));
});

const CIRCLES = buildGearData({ ...tables, magic_circle_ability: [[295, 54303, 'addskillvar(54303, var2, *5);', '十字槍擊<b>傷害值倍率增加 [*5]% (*1等級)'], [277, 54105, 'addskillvar(54105, var1, *8);', '第七幕傷害值倍率增加[*8]%  (*1等級)']]
  .map(([ability_id, skill_id, ability_code, description]) => ({ ability_id, type: 2, skill_id, ability_code, description })) });
const NONE = [null, null, null];
const withCircles = (...sets) => ({ ...gear(), magicCircles: { sets: [...sets, NONE, NONE, NONE, NONE].slice(0, 4) } });

test('the circle set in use is chosen in the rates and goes to the rates and the command', () => {
  const g = withCircles([{ ability: 277, level: 10 }, null, null], [{ ability: 295, level: 10 }, { ability: 0, level: 0 }, null]);
  const m = buildModel(g, CIRCLES, ui());
  assert.equal(m.rates[0].total, 1300 + 60 + 50);
  assert.ok(m.command.includes('　魔法陣十字槍擊倍率增傷％：50'));
  const s = renderSections(m, ui());
  assert.match(s.rates, /<select data-circles[^>]*><option value="auto" selected>自動（第 2 組）<\/option>/);
  assert.match(s.rates, /<option value="2" disabled>第 3 組（空的）/);
  assert.ok(s.rates.includes('十字槍擊&lt;b&gt;傷害值倍率增加 50%') && s.rates.includes('讀不到這個魔法陣') && s.rates.includes('改過要關掉遊戲再登入，然後重新輸出代碼。'));
  const off = ui({ circles: 'none' });
  assert.equal(buildModel(g, CIRCLES, off).rates[0].total, 1300 + 60);
  assert.match(renderSections(buildModel(g, CIRCLES, off), off).rates, /<option value="none" selected>不使用/);
  assert.equal(buildModel(g, CIRCLES, ui({ manual: { circleCross: 5 } })).values.circleCross, 5);
});

test('the choice of the circle set tells when the sets were read, when the code does', () => {
  const g = withCircles([null, null, null], [{ ability: 295, level: 10 }, null, null]);
  const rates = () => renderSections(buildModel(g, CIRCLES, ui()), ui()).rates;
  assert.ok(rates().includes('取自登入時，'));
  g.magicCircles.setsAt = '2026-12-22T16:38:12+08:00';
  assert.ok(rates().includes('取自登入時（2026-12-22 16:38），'));
});

test('without circles in the code the player fills them in; an arcana without rates has no choice', () => {
  const s = renderSections(buildModel(gear(), CIRCLES, ui()), ui()).rates;
  assert.ok(!s.includes('data-circles') && s.includes('代碼沒有魔法陣資料。請開著 mogugi，關掉遊戲再登入，然後重新輸出代碼；也可以手動填寫'));
  assert.ok(!renderSections(buildModel(gear(2), CIRCLES, ui()), ui()).rates.includes('魔法陣組合'));
  const m = buildModel(withCircles(), CIRCLES, ui());
  assert.equal(m.auto.circleCross.value, 0);
  assert.match(renderSections(m, ui()).rates, /自動（沒有相關的組合）/);
});

test('reached goals are coloured, and the stats warn about game updates', () => {
  const s = renderSections(buildModel(gear(), data, ui()), ui());
  assert.match(s.basic, /<b class="g-ok">200\/200<\/b>/);
  const low = gear();
  low.panel.level = 5;
  assert.match(renderSections(buildModel(low, data, ui()), ui()).basic, /<b class="g-short">5\/200<\/b>/);
  assert.ok(s.stats.includes('遊戲改版後可能失真'));
});

const memory = (start = {}) => ({ ...start, getItem(k) { return this[k] ?? null; }, setItem(k, v) { this[k] = v; } });
const openOf = (folds, narrow) => CARDS.filter((id) => folds.isOpen(id, narrow));

test('a wide page starts open, a one-column page with the overview only', () => {
  const folds = createFolds(memory());
  assert.deepEqual(openOf(folds, false), ['overview', 'damage', 'gains', 'basic', 'stats', 'rates', 'debuffs', 'sources', 'detail', 'total', 'astrology', 'procat', 'todo', 'compare', 'unread'], 'all but the part for checking, which has the last two in it, and the small cards');
  assert.deepEqual(openOf(folds, true), ['overview', 'compare', 'unread'], 'one column');
});

test('the part for checking is off at every width until its switch is pressed, and stays as it was left', () => {
  const store = memory();
  const folds = createFolds(store);
  assert.deepEqual([folds.isOpen('debug', false), folds.isOpen('debug', true)], [false, false]);
  folds.set('debug', true);
  assert.deepEqual([createFolds(store).isOpen('debug', false), createFolds(store).isOpen('debug', true)], [true, true]);
});

test('the unimportant stats start folded at every width and are remembered like a card', () => {
  const store = memory();
  const folds = createFolds(store);
  for (const id of ['otherStats', 'otherColumns']) assert.ok(!folds.isOpen(id, false) && !folds.isOpen(id, true));
  folds.set('otherStats', true);
  assert.ok(createFolds(store).isOpen('otherStats', true) && !createFolds(store).isOpen('otherColumns', true));
});

test('what the player folds is remembered; what the page opens by itself is not', () => {
  const store = memory();
  const folds = createFolds(store);
  folds.set('overview', false);
  folds.set('stats', true);
  folds.show('detail');
  assert.deepEqual(openOf(folds, true), ['stats', 'detail', 'compare', 'unread']);
  assert.deepEqual(openOf(createFolds(store), true), ['stats', 'compare', 'unread']);
  assert.deepEqual(openOf(createFolds(store), false), ['damage', 'gains', 'basic', 'stats', 'rates', 'debuffs', 'sources', 'detail', 'total', 'astrology', 'procat', 'todo', 'compare', 'unread'], 'the same choices in a wide window');
  folds.set('detail', false);
  folds.show('detail');
  assert.ok(folds.isOpen('detail', true) && !createFolds(store).isOpen('detail', false));
});

test('folding works without storage and with junk in it', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  for (const store of [null, broken, memory({ 'mw-gear-folds': '{' }), memory({ 'mw-gear-folds': 'null' }), memory({ 'mw-gear-folds': '{"stats":"x"}' })]) {
    const folds = createFolds(store);
    assert.ok(folds.isOpen('overview', true));
    folds.set('overview', false);
    assert.ok(!folds.isOpen('overview', true));
  }
});

test('each card has a real button that controls its body, with nothing but the title in it', () => {
  const u = ui();
  const g = gear();
  Object.assign(g.panel.parts, { attackMax: [0], attackMin: [0] });
  const m = buildModel(g, data, u);
  const html = renderPage(m, u, (id) => id !== 'total');
  for (const id of CARDS.filter((c) => !['compare', 'unread', 'debug', 'damage', 'gains', 'astrology', 'pets', 'traits'].includes(c))) {
    const open = id !== 'total';
    assert.ok(html.includes(`<button type="button" class="g-head" data-fold="${id}" aria-expanded="${open}" aria-controls="gear-${id}-body">`), id);
    assert.match(html, new RegExp(`id="gear-${id}-body"[^>]*?${open ? '(?<! hidden)' : ' hidden'}>`), id);
  }
  const titles = (page) => [...page.matchAll(/<button type="button" class="g-head"[^>]*>(.*?)<\/button>/gs)].map(([, inner]) => inner);
  const all = ['綜合資訊', '傷害模擬<span class="g-tag">測試中</span>', '基本資訊', '素質資訊', '秘法技能倍率', '破防數值<span class="g-tag">試算</span>', '素質來源', '明細', '素質來源總表', '普洛貓指令<span class="g-tag">Made by ropkcat</span>', 'Todo'];
  assert.deepEqual(titles(html), all);
  assert.deepEqual(titles(renderPage(m, u, () => false)), all, 'folded too');
  const other = buildModel(gear(5), data, u);
  assert.ok(renderSections(other, u).command.includes('普洛貓目前不支援聖盾守衛'), 'said in the card itself');
  assert.ok(renderSections(buildModel({ ...g, profile: {} }, data, u), u).command.includes('普洛貓目前不支援這個秘法'), 'no arcana in the code');
  assert.ok(renderSections(other, u).rates.includes('這個秘法還沒支援'));
  assert.ok(!renderPage(buildModel({ ...gear(), name: '<b>x' }, data, u), u).includes('<b>x'));
});

test('weapon set II shows the other weapon, and selecting the farm shows its items', () => {
  const two = ui({ weaponSet: 'II', selected: 'p:11' });
  assert.ok(renderSections(buildModel(gear(), data, two), two).detail.includes('鐮刀'));
  const farm = ui({ selected: 'group:farm', isOpen: () => true });
  assert.match(renderSections(buildModel(gear(), data, farm), farm).detail, /模型[\s\S]*暴擊傷害[\s\S]*5%/);
});

test('groups are folded until opened; the table ends with totals and the check rows', () => {
  const closed = renderSections(buildModel(gear(), data, ui()), ui()).total;
  assert.ok(!closed.includes('>主手<'));
  const u = ui({ open: new Set(['weapon']) });
  const open = renderSections(buildModel(gear(), data, u), u).total;
  assert.ok(open.includes('>主手<') && open.includes('>副手<'));
  assert.match(open, /data-open="eweca"[^>]*>艾維卡<\/button>/);
  assert.ok(!open.includes('只供對照') && open.indexOf('未知差值') > open.indexOf('艾維卡'));
});

test('manual fields go to the command and the rates', () => {
  const u = ui({ manual: { circleCross: 30, attackMax: 2617 } });
  const m = buildModel(gear(), data, u);
  assert.ok(m.command.includes('最大攻擊力（沒裝子彈）：2617') && m.command.includes('　魔法陣十字槍擊倍率增傷％：30'));
  assert.equal(m.rates[0].total, 1300 + 60 + 30);
  assert.ok(renderSections(m, u).fields.includes('請自填'));
});

test('an empty code renders every section', () => {
  assert.ok(page({ v: 1, items: [] }).includes('>素質來源總表</button>'));
});

test('the blessing is chosen in the basic card, empty at first, and then listed as a source', () => {
  const without = renderSections(buildModel(gear(), data, ui()), ui());
  assert.match(without.basic, /<select data-blessing="stage" aria-label="布蘿妮的祝福階數"><option value="0" selected>未填<\/option>/);
  assert.ok(!without.total.includes('布蘿妮的祝福'));
  const u = ui({ blessing: 4 });
  const s = renderSections(buildModel(gear(), data, u), u);
  assert.match(s.basic, /<option value="4" selected>第 4 階<\/option>/);
  assert.ok(s.total.includes('布蘿妮的祝福'));
});

test('a code that tells the stage of the blessing shows it and asks nothing', () => {
  const basic = (blessing) => renderSections(buildModel({ ...gear(), blessing }, data, ui()), ui()).basic;
  assert.match(basic(3), /布蘿妮的祝福<\/span><b>第 3 階/);
  assert.match(basic(0), /布蘿妮的祝福<\/span><b>無/);
  assert.ok(!basic(3).includes('data-blessing'));
});

test('event bonuses are one of the other sources, only when there are any', () => {
  const s = (g) => renderSections(buildModel(g, data, ui()), ui()).sources;
  assert.match(s({ ...gear(), conditions: [{ id: 1175, params: '6:f:36' }] }), /data-select="group:condition"[^>]*><span>活動增益<\/span><b>1 項/);
  assert.ok(!s(gear()).includes('group:condition'));
});

test('an enchant condition the code cannot tell is assumed, said in plain sight, and can be switched off', () => {
  const d = { ...data, optionsets: { 7: { local_name: '鱷魚', description: '在幫助巨人時力量增加20', option_list: ': IsSupportRace(2) : SetParamOnEquip(Str, +20);' } } };
  const g = { ...gear(), items: [{ pocket: 16, item: { id: 1, enchantSuffix: 7, suffixEffects: [{ code: 10, value: 20, condSkill: 2 }] } }] };
  const show = (more) => { const u = ui({ selected: 'p:16', open: new Set(['armour']), ...more }); return renderSections(buildModel(g, d, u), u); };
  const on = show();
  assert.match(on.detail, /<input type="checkbox" data-met="16:s:0" checked>/);
  assert.match(on.detail, /在幫助巨人時力量增加20/);
  assert.match(on.detail, /力量<\/span><b>\+20/);
  assert.match(on.stats, /1 項附魔加成是假設條件成立/);
  const off = show({ unmet: new Set(['16:s:0']) });
  assert.match(off.detail, /data-met="16:s:0">/);
  assert.ok(!/力量<\/span><b>\+20/.test(off.detail));
  assert.ok(!off.stats.includes('假設條件成立'));
});

test('the detail tells why a condition of an enchant is not met', () => {
  const d = { ...data, optionsets: { 7: { local_name: '鱷魚', description: '在幫助巨人時力量增加20', option_list: ': IsSupportRace(2) : SetParamOnEquip(Str, +20);' } } };
  const g = { ...gear(), profile: { supportRace: 1 }, items: [{ pocket: 16, item: { id: 1, enchantSuffix: 7, suffixEffects: [{ code: 10, value: 20, condSkill: 2, cond: { func: 21, a: 2, b: 0 } }] } }] };
  const u = ui({ selected: 'p:16' });
  assert.match(renderSections(buildModel(g, d, u), u).detail, /條件不符合，沒有生效：在幫助巨人時力量增加20/);
});

test('the unclassified row tells a match with the server from a number it does not have', () => {
  const model = buildModel(gear(), data, ui());
  model.table.unclassified = { ...Object.fromEntries(STATS.map((s) => [s.key, null])), attackMax: 0, attackMin: -0, critDamage: 2.5 };
  const row = /<tr class="g-check">.*?<\/tr>/s.exec(renderSections(model, ui()).total)[0];
  const cells = [...row.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]);
  assert.deepEqual(cells.slice(0, 5), ['0', '0', '—', '—', '2.5%']); // attack, critical rate, its cap, critical damage
});

test('the card of the command names who made 普洛貓, and the command itself does not change', () => {
  for (const id of [2, undefined]) {
    const html = renderPage(buildModel(gear(id), data, ui()), ui());
    const card = html.slice(html.indexOf('id="gear-procat"'));
    assert.match(card, /<button [^>]*>普洛貓指令<span class="g-tag">Made by ropkcat<\/span><\/button><\/h2>/, 'in the title, so a folded card has it too');
    assert.equal(card.match(/ropkcat/g).length, 1);
    assert.ok(!/<pre[^>]*>[^<]*ropkcat/.test(card));
  }
});

test('the page ends with what is still to come', () => {
  const html = page(gear());
  const last = html.slice(html.lastIndexOf('<section'));
  assert.match(last, /^<section class="card g-todo" id="gear-todo">.*>Todo<\/button>/);
  assert.deepEqual([...last.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]), ['編輯素質']);
});
