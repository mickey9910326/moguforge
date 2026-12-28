// What a code does not tell is said before all else on the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lacksOf } from '../public/_shared/gear/lacks.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { character, held, tables } from './fixtures/gear/fake.mjs';

const FULL = { farm: [], totems: [], magicCircles: { sets: Array(4).fill([null, null, null]) }, ogham: [], egoWeapons: [], conditions: [], blessing: 0, stardust: { grade: 0 }, extraSets: { active: -1, sets: [] } };
const gearOf = (more = {}, classId = 2) => character(classId, [held(10, 1650001)], { ...FULL, ...more });
const names = (gear, calc = null) => lacksOf(gear, arcanaOf(gear.profile.multiClass.currentClassId), calc).map((l) => l.name);
const notice = (gear, ui = {}) => { const all = { ...freshUi(), ...ui }; return renderSections(buildModel(gear, tables({}), all), all).notice; };

test('nothing is said of a code that has it all, also when it is empty', () => {
  assert.deepEqual(names(gearOf()), []);
  assert.equal(notice(gearOf()), '');
});

test('each part that was not read is named, with how to get it', () => {
  assert.deepEqual(names(gearOf(Object.fromEntries(Object.keys(FULL).map((k) => [k, undefined])))), ['農場', '圖騰', '魔法陣', '額外裝備欄', '歐甘', '精靈武器', '身上的狀態', '星塵', '布蘿妮的祝福']);
  const html = notice(gearOf({ farm: undefined, magicCircles: undefined }));
  assert.match(html, /這份代碼少了：農場、魔法陣/);
  assert.match(html, /進一次自己的農場/);
  assert.match(html, /關掉遊戲再登入/);
  const noRanks = gearOf(); delete noRanks.skillRanks;
  assert.deepEqual(names(noRanks), ['技能段位']);
});

test('only what the page counts is named', () => {
  const bare = gearOf({ farm: undefined, ogham: undefined, blessing: undefined });
  assert.deepEqual([names(bare, 'music'), names(bare, 'debuff')], [['農場'], ['歐甘']]);
  assert.deepEqual(names(gearOf({ magicCircles: undefined }, 999)), [], 'no circle raises a skill of this one');
  assert.match(notice(bare, { calc: 'music' }), /這份代碼少了：農場。/);
});

test('a calculator without numbers of the arcana asks for nothing, but still tells of tables that failed', () => {
  const html = notice(gearOf({ farm: undefined }, 999), { calc: 'music', failed: ['skill'] });
  assert.ok(!html.includes('這份代碼少了') && html.includes('沒有載入'));
});

test('it comes before every card', () => {
  const ui = freshUi();
  const html = renderPage(buildModel(gearOf({ farm: undefined }), tables({}), ui), ui);
  assert.ok(html.indexOf('這份代碼少了') > 0 && html.indexOf('這份代碼少了') < html.indexOf('<section'));
});
