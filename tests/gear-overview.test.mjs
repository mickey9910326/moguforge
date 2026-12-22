import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { HIGHLIGHTS, overviewOf, renderOverview } from '../public/_shared/gear/overview.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const rank = (skill_id, vars, effect_description) => ({ skill_id, skill_level: 15, race: 'base', ...vars, effect_description });
const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '魂雙槍' }],
  item_set_element: [{ item_id: 5, set_element_id: 1, points_min: 1, points_max: 1, element_name: 'x' }],
  arcana: [{ class_id: 7, local_name: '幻變槍手' }],
  title: [{ title_id: 5, local_name: '第一個' }, { title_id: 6, local_name: '第二個' }],
  skill_rank: [rank(54303, { var2: 1300 }, '1300%'), rank(59121, { var3: 6 }, '基本傷害的600% + 十字槍擊傷害'), rank(54305, { var1: 4, var2: 300 }, '1200%'), rank(59123, { var3: 7 }, '基本傷害的700%'),
    rank(54101, { var1: 392, var4: 392, var5: 560 }, '傷害值倍率1344%(392%+392%+560%)'), rank(59161, { var1: 5 }, '基本傷害的500%'), rank(54105, { var1: 2580, var5: 100 }, '2580% 100%'), rank(59163, {}, '第七幕傷害')],
});
const gear = (classId = 7, more = {}) => ({
  v: 1, name: '<b>測試</b>', panel: { charType: 10002, level: 200, parts: { attackMax: [100.7, 0, 0, 0], attackMin: [50, 0, 0, 0], str: [100, 0, 0, 0, 7, 0] }, limits: {} },
  profile: { titles: { titleId: 5, optionTitleId: 6 }, multiClass: { currentClassId: classId, classes: [] } },
  skillRanks: { 54303: 15, 59121: 15, 54305: 15, 59123: 15, 54101: 15, 59161: 15, 54105: 15, 54306: 15, 59122: 15, 59163: 15 },
  items: [{ pocket: 10, item: { id: 1, attackMin: 26, attackMax: 158, metadata: 'EHTY:2:1024;EHLV:4:7;IMEET:1:1;IMEEL:2:50;' } }],
  ...more,
});
const ui = (more = {}) => ({ ...freshUi(), img: (kind, id) => `https://img/${kind}/${id}.png`, ...more });
const over = (g, u = ui()) => overviewOf(buildModel(g, data, u));

test('who it is: name, race, both titles and the arcana', () => {
  const o = over(gear());
  assert.deepEqual([o.name, o.race, o.title, o.secondTitle, o.arcana], ['<b>測試</b>', '人類', '第一個', '第二個', '幻變槍手']);
  assert.ok(!renderOverview(buildModel(gear(), data, ui()), ui()).includes('<b>測試'));
});

test('the attack follows the headline of the arcana; critical and extra damage are always there', () => {
  const labels = (id) => over(gear(id)).main.map((m) => m.label);
  assert.deepEqual(labels(7), ['最大傷害', '最小傷害', '暴擊傷害', '額外傷害', '秘法技能額外傷害']);
  assert.deepEqual(labels(2), ['魔法攻擊力', '暴擊傷害', '額外傷害', '秘法技能額外傷害']);
  assert.deepEqual(labels(8), ['鍊金術傷害（火）', '鍊金術傷害（水）', '鍊金術傷害（風）', '鍊金術傷害（土）', '暴擊傷害', '額外傷害', '秘法技能額外傷害']);
});

test('the numbers are the ones of the stat panel', () => {
  const model = buildModel(gear(), data, ui());
  const { stats } = renderSections(model, ui());
  const [max, min] = ['最大傷害', '最小傷害'].map((l) => new RegExp(`${l}</span><b>([^<]*)`).exec(stats)[1]);
  assert.deepEqual(overviewOf(model).main.slice(0, 2).map((m) => m.value), [max, min]);
});

test('every arcana names highlights that exist, and has some', () => {
  for (const id of [2, 3, 4, 6, 7, 8, 9, 999]) {
    const { highlights } = arcanaOf(id);
    assert.ok(highlights.length && highlights.every((h) => Object.hasOwn(HIGHLIGHTS, h)), String(id));
  }
});

test('other facts: the weapon with its upgrades, the circles in use, the puppet for its arcana only', () => {
  const circles = { magicCircles: { sets: [[{ ability: 999, level: 10 }, null, null], [null, null, null], [null, null, null], [null, null, null]] } };
  const facts = (g, u) => Object.fromEntries(over(g, u).facts.map((f) => [f.label, f]));
  const gun = facts(gear(7, circles), ui({ circles: 0 }));
  assert.deepEqual([gun['主手武器'].value, gun['主手武器'].note], ['魂雙槍', '特殊改造 R7・聚能 S50']);
  assert.equal(gun['魔法陣'].value, '');
  assert.ok(!Object.keys(gun).some((l) => l.includes('人偶')));
  assert.ok(!('魔法陣' in facts(gear())), 'the code has no sets');
  assert.equal(facts(gear(9))['人偶最大傷害'].value, '尚無法計算');
});

test('the ogham combination in use, with its runes; none and not read are told apart', () => {
  const tables = buildGearData({ ogham_combination: [{ combination_id: 1, class_id: 7, local_name: '重裝武力:齊射', frame1_id: 3, frame3_id: 12, frame5_id: 22, rarity_point: 8, skill_id: 59121 }],
    ogham_script: [[3, '費爾恩'], [12, '戈爾特'], [22, '奧爾']].map(([ogham_script_id, short_name]) => ({ ogham_script_id, short_name })) });
  const runes = [[2, 12, 3], [1, 3, 3], [3, 22, 2], [4, 3, 1]].map(([slot, kind, level]) => ({ slot, kind, level, options: [] }));
  const fact = (ogham) => overviewOf(buildModel(gear(7, { ogham }), tables, ui())).facts.find((f) => f.label === '歐甘組合');
  assert.deepEqual(fact(runes), { label: '歐甘組合', value: '重裝武力：齊射', note: '合計 8 分', lines: [['費爾恩', '3 級'], ['戈爾特', '3 級'], ['奧爾', '2 級']] });
  assert.equal(fact(runes.slice(1)).value, '沒有組合');
  assert.equal(fact(undefined).value, '代碼沒有歐甘資料');
});

test('the relics of the arcana, a level that cannot be told is not guessed', () => {
  const relics = [{ name: '重拍強音', level: 0 }, { name: '間奏斬擊', level: 10 }, { name: '壯麗終曲', level: null }];
  assert.deepEqual(HIGHLIGHTS.relics({ relics }), [{ label: '遺物', value: '', lines: [['重拍強音', '0 級'], ['間奏斬擊', '10 級'], ['壯麗終曲', '等級不明']] }]);
  assert.deepEqual(HIGHLIGHTS.relics({ relics: [] }), []);
});

test('rates: arcana skills first with the finished number, the hits of act 2 together, short marks', () => {
  const gun = over(gear()).rates;
  assert.deepEqual(gun[0], { skill: 59121, name: '重裝武力', value: '1900%', marks: [] });
  assert.deepEqual(gun.find((r) => r.name === '死亡準星'), { skill: 59123, name: '死亡準星', value: '1900%', marks: [] });
  assert.deepEqual(gun.find((r) => r.name === '毀滅砲擊').marks, ['不完整']);
  assert.deepEqual(gun.find((r) => r.name === '十字槍擊').value, '1300%');
  const puppet = over(gear(9)).rates;
  assert.deepEqual(puppet.filter((r) => r.name === '第二幕').map((r) => r.value), ['392／392／560%']);
  assert.deepEqual(puppet.find((r) => r.name === '壯麗終曲'), { skill: 59163, name: '壯麗終曲', value: '—', marks: ['不完整'] });
  assert.equal(over(gear(2)).rates, null);
});

test('the overview is the first card, and icons keep their place', () => {
  const s = renderSections(buildModel(gear(), data, ui()), ui());
  assert.equal(Object.keys(s).filter((k) => k !== 'notice')[0], 'overview');
  assert.match(s.overview, /<img class="g-icon" src="https:\/\/img\/skill\/59121\.png" width="24" height="24" alt=""/);
  assert.match(s.rates, /<th scope="row"><span class="g-skill"><img class="g-icon" src="https:\/\/img\/skill\/54303\.png" width="28" height="28" alt=""[^>]*>十字槍擊<\/span>/);
  assert.ok(!renderOverview(buildModel(gear(), data, freshUi()), freshUi()).includes('<img'), 'no address, no picture');
});

test('no stat of the panel is larger than the others', () => {
  const s = renderSections(buildModel(gear(), data, ui()), ui()).stats;
  assert.ok(!s.includes('g-big'));
  assert.ok(s.indexOf('最大傷害') < s.indexOf('暴擊傷害'));
});

test('each magic circle has a line of its own, with its level', () => {
  const circles = { chosen: 0, sets: [{ cells: [{ id: 1, level: 10, text: '甲增加 5%' }, null, { id: 2, level: 7, text: null }] }] };
  assert.deepEqual(HIGHLIGHTS.circles({ circles }), [{ label: '魔法陣', value: '', lines: [['甲增加 5%', '10 級'], ['讀不到的魔法陣', '7 級']] }]);
});
