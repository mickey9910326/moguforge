import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { allArcana, arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { HIGHLIGHTS, isBright, overviewOf, renderOverview } from '../public/_shared/gear/overview.js';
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
  assert.deepEqual([o.name, o.race, o.titles, o.arcana], ['<b>測試</b>', '人類', [['主稱號', '第一個'], ['第二稱號', '第二個']], '幻變槍手']);
  assert.ok(!renderOverview(buildModel(gear(), data, ui()), ui()).includes('<b>測試'));
});

test('the attack follows the headline of the arcana; critical and extra damage are always there', () => {
  const labels = (id) => over(gear(id)).main.map((m) => m.label);
  assert.deepEqual(labels(7), ['最大傷害', '最小傷害']);
  assert.deepEqual(labels(2), ['治癒效果', '生命的帳幕傷害減少率']);
  assert.deepEqual(labels(8), ['鍊金術傷害（火）', '鍊金術傷害（水）', '鍊金術傷害（風）', '鍊金術傷害（土）']);
  assert.deepEqual(over(gear(2)).cells, [], 'its own numbers stand for all of these');
  for (const id of [7, 8]) assert.deepEqual(over(gear(id)).cells.slice(0, 4).map((m) => m.label), ['暴擊率', '暴擊傷害', '額外傷害', '秘法額外傷害']);
});

test('the numbers are the ones of the stat panel', () => {
  const model = buildModel(gear(), data, ui());
  const { stats } = renderSections(model, ui());
  const [max, min] = ['最大傷害', '最小傷害'].map((l) => new RegExp(`${l}</span><b>([^<]*)`).exec(stats)[1]);
  assert.deepEqual(overviewOf(model).main.map((m) => m.value), [max, min]);
});

test('every arcana names highlights that exist, and has some', () => {
  for (const id of [2, 3, 4, 6, 7, 8, 9, 999]) {
    const { highlights } = arcanaOf(id);
    assert.ok(highlights.length && highlights.every((h) => Object.hasOwn(HIGHLIGHTS, h)), String(id));
  }
});

test('the puppet has cells for its arcana only', () => {
  const cells = (id) => Object.fromEntries(over(gear(id)).cells.map((f) => [f.label, f.value]));
  assert.ok(!Object.keys(cells(7)).some((l) => l.includes('人偶')));
  assert.equal(cells(9)['人偶最大傷害'], '尚無法計算');
});

test('the weapon with its upgrades, and the circles in use', () => {
  const circles = { magicCircles: { sets: [[{ ability: 999, level: 10 }, null, null], [null, null, null], [null, null, null], [null, null, null]] } };
  assert.deepEqual(over(gear()).weapon, { name: '魂雙槍', upgrades: '特殊改造 R7・聚能 S50' });
  assert.deepEqual(over(gear(7, circles), ui({ circles: 0 })).circles, { lines: [['讀不到的魔法陣', '10 級']] });
  assert.deepEqual(over(gear(7, circles), ui({ circles: 'none' })).circles, { text: '沒有使用' });
  assert.equal(over(gear()).circles, null, 'the code has no sets');
  assert.ok(!renderOverview(buildModel(gear(7, circles), data, ui({ circles: 0 })), ui()).includes('第 1 組'));
});

test('the ogham combination in use, with its runes; none and not read are told apart', () => {
  const tables = buildGearData({ ogham_combination: [{ combination_id: 1, class_id: 7, local_name: '重裝武力:齊射', frame1_id: 3, frame3_id: 12, frame5_id: 22, rarity_point: 8, skill_id: 59121 }],
    ogham_script: [[3, '費爾恩'], [12, '戈爾特'], [22, '奧爾']].map(([ogham_script_id, short_name]) => ({ ogham_script_id, short_name })) });
  const runes = [[2, 12, 3], [1, 3, 3], [3, 22, 2], [4, 3, 1]].map(([slot, kind, level]) => ({ slot, kind, level, options: [] }));
  const model = (ogham) => buildModel(gear(7, { ogham }), tables, ui());
  const ogham = (list) => overviewOf(model(list)).ogham;
  const icons = [{ kind: 3, name: '費爾恩', level: 3 }, { kind: 12, name: '戈爾特', level: 3 }, { kind: 22, name: '奧爾', level: 2 }];
  assert.deepEqual(ogham(runes), { runes: icons, combo: { skill: 59121, name: '重裝武力：齊射', points: 8 } });
  assert.deepEqual(ogham(runes.slice(1)), { runes: [icons[0], icons[2]], text: '沒有組合' });
  assert.deepEqual(ogham(undefined), { runes: [], text: '代碼沒有歐甘資料' });
  // The runes are pictures and numbers only, but their names are there for a pointer and a screen reader.
  const html = renderOverview(model(runes), ui());
  assert.match(html, /role="img" aria-label="費爾恩 3 級" title="費爾恩 3 級"><img class="g-icon" src="https:\/\/img\/ogham\/3\.png" width="32"[^>]*><b>3<\/b>/);
  assert.match(html, /<b aria-label="合計 8 分">8<\/b><span>重裝武力：齊射<\/span>/);
  assert.ok(!html.replace(/<[^>]*>/g, '').includes('費爾恩'));
});

test('relics are the picture of their skill and a level; one that is not worn looks different, one that cannot be told is ?', () => {
  const model = { ...buildModel(gear(), data, ui()), relics: [{ skillId: 1, name: '甲', level: 0 }, { skillId: 2, name: '乙', level: 10 }, { skillId: 3, name: '丙', level: null }] };
  const html = renderOverview(model, ui());
  assert.match(html, /class="g-mark g-off" role="img" aria-label="甲 0 級" title="甲 0 級"><img class="g-icon" src="https:\/\/img\/skill\/1\.png" width="32"[^>]*><b>0<\/b>/);
  assert.match(html, /class="g-mark" role="img" aria-label="乙 10 級"[^>]*><img[^>]*><b>10<\/b>/);
  assert.match(html, /aria-label="丙 等級不明"[^>]*><img[^>]*><b>\?<\/b>/);
  assert.ok(renderOverview(model, freshUi()).includes('乙<b>10</b>'), 'without a picture the name is written');
  assert.ok(!renderOverview({ ...model, relics: [] }, ui()).includes('遺物'));
});

test('the title bar has the colour of the arcana, or the one of the site', () => {
  assert.match(renderOverview(buildModel(gear(), data, ui()), ui()), /^<div class="g-overview" style="--arcana: #[0-9a-f]{6}">/);
  assert.match(renderOverview(buildModel(gear(99), data, ui()), ui()), /^<div class="g-overview">/);
});

test('only a colour too bright for white text gives the title dark text', () => {
  assert.deepEqual(allArcana.filter((a) => isBright(a.color)).map((a) => a.name), ['聖盾守衛']);
  const title = (id) => /class="g-title[^"]*"/.exec(renderOverview(buildModel(gear(id), data, ui()), ui()))[0];
  assert.deepEqual([title(5), title(2), title(99)], ['class="g-title g-bright"', 'class="g-title"', 'class="g-title"']);
});

test('rates: arcana skills first with the finished number, the hits of act 2 added up, short marks', () => {
  const gun = over(gear()).rates;
  assert.deepEqual(gun[0], { skill: 59121, name: '重裝武力', value: '1900%', marks: [] });
  assert.deepEqual(gun.find((r) => r.name === '死亡準星'), { skill: 59123, name: '死亡準星', value: '1900%', marks: [] });
  assert.deepEqual(gun.find((r) => r.name === '毀滅砲擊').marks, ['不完整']);
  assert.deepEqual(gun.find((r) => r.name === '十字槍擊').value, '1300%');
  const puppet = over(gear(9)).rates;
  assert.deepEqual(puppet.filter((r) => r.name === '第二幕').map((r) => r.value), ['1344%']);
  assert.deepEqual(puppet.find((r) => r.name === '壯麗終曲'), { skill: 59163, name: '壯麗終曲', value: '—', marks: ['不完整'] });
  assert.equal(over(gear(2)).rates, null);
});

test('the overview is the first card, and icons keep their place', () => {
  const s = renderSections(buildModel(gear(), data, ui()), ui());
  assert.equal(Object.keys(s).filter((k) => k !== 'notice')[0], 'overview');
  assert.match(s.overview, /<img class="g-icon" src="https:\/\/img\/skill\/59121\.png" width="36" height="36" alt=""/);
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
  assert.deepEqual(overviewOf({ ...buildModel(gear(), data, ui()), circles }).circles, { lines: [['甲增加 5%', '10 級'], ['讀不到的魔法陣', '7 級']] });
});

test('hits that share an entry have no sum while one of them is unknown', () => {
  const model = buildModel(gear(9), data, ui());
  const rates = model.rates.map((r) => (r.key === 'act2b' ? { ...r, total: null } : r));
  assert.equal(overviewOf({ ...model, rates }).rates.find((r) => r.name === '第二幕').value, '—');
});

test('the levels have a line of their own under the arcana and the race', () => {
  const classes = [{ classId: 9, arcanaLevel: 10, exp: 0, awakeningExp: 0 }];
  const html = renderOverview(buildModel(gear(9, { profile: { titles: {}, multiClass: { currentClassId: 9, classes } } }), data, ui()), ui());
  const [, who, levels] = html.match(/<div class="g-sub">(.*?)<\/div>\s*<div class="g-sub g-levels">(.*?)<\/div>/s);
  assert.doesNotMatch(who, /等級|同步|覺醒/);
  assert.match(levels, /<span>同步 10\/10<\/span>/);
});

test('the ogham combination has a row with its name, above the row of its runes', () => {
  const model = buildModel(gear(9), data, ui());
  const ogham = { runes: [{ kind: 1, name: '甲', level: 3 }, { kind: 2, name: '乙', level: 2 }], combo: { skill: 59121, name: '組合', points: 5 } };
  const html = renderOverview({ ...model, ogham }, ui());
  assert.match(html, /<h3>歐甘組合<\/h3><div class="g-mark g-combo"><img [^>]*skill\/59121[^>]*><b aria-label="合計 5 分">5<\/b><span>組合<\/span><\/div><ul class="g-marks">/);
  assert.deepEqual([...html.matchAll(/aria-label="(甲 3 級|乙 2 級)"/g)].map((m) => m[1]), ['甲 3 級', '乙 2 級']);
  const none = renderOverview({ ...model, ogham: { runes: ogham.runes, text: '沒有組合' } }, ui());
  assert.match(none, /<h3>歐甘組合<\/h3><p class="g-dim">沒有組合<\/p><ul class="g-marks">/);
});

test('the badge of the arcana stands in the title bar when it is published, with the skill picture to fall back on', () => {
  const title = (icon) => {
    const tables = { ...data, arcana: { ...data.arcana, 7: { ...data.arcana[7], ...(icon ? { icon } : {}) } } };
    return renderOverview(buildModel(gear(), tables, ui()), ui()).match(/<div class="g-title">(<img[^>]*>)/)[1];
  };
  assert.match(title('sha'), /src="https:\/\/img\/arcana\/7\.png" width="36" height="36" [^>]*data-fallback="https:\/\/img\/skill\/59121\.png"/);
  assert.match(title(null), /src="https:\/\/img\/skill\/59121\.png"/);
  assert.doesNotMatch(title(null), /arcana|data-fallback/);
});
