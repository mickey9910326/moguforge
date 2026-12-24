// What the page says about the slots of an extra equipment set it is not sure of. The same words everywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doubtsHtml, doubtsOf } from '../public/_shared/gear/doubts.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, tables } from './fixtures/gear/fake.mjs';

const at = (why, ...slots) => slots.map((slot) => ({ slot, why }));
const said = (uncertain) => doubtsOf(uncertain).map((d) => [d.text, d.warn]);

test('slots with the same reason are one phrase, and only what is taken for granted has no warning', () => {
  assert.deepEqual(said([...at('original', 4), ...at('unread', 0), ...at('original', 7)]), [['沿用目前的長袍、左飾品', false], ['讀不到衣服', true]]);
  assert.deepEqual(said(at('offGone', 6)), [['當作沒有副手', false]]);
  assert.deepEqual(said(at('noWeapon', 5, 6)), [['不確定主手、副手會不會沿用', true]]);
  assert.deepEqual([said(at('offHand', 6)), said(at('offHand', 5)), said(at('offPair', 6))], [[['不確定副手會不會留著', true]], [['不確定主手會不會留著', true]], [['不確定換掉哪一件副手', true]]]);
  assert.deepEqual(said([]), []);
});

test('hand and foot are named as gear', () => {
  assert.deepEqual(said([...at('original', 1, 2), ...at('unread', 3)]), [['沿用目前的手部裝備、腳部裝備', false], ['讀不到頭部裝備', true]]);
});

test('every phrase explains itself on hover, and one with a warning has its colour', () => {
  const html = doubtsHtml([...at('original', 4), ...at('unread', 0)]);
  assert.match(html, /^<small title="[^"]{10,}">沿用目前的長袍<\/small><small class="g-warn" title="[^"]{10,}">讀不到衣服<\/small>$/);
});

test('the ranking, the debuffs, the parts of 聖詠者 and the list of the sets say the same, the overview nothing', () => {
  const [KNUCKLE, HARP, SWORD] = [1260001, 45145, 1000059];
  const data = tables({ skill_rank: [rank(24201, 18, { var3: 103, var4: 23, var6: 80, var7: 300000, var11: 22, var12: 11 }), rank(53101, 15, { var3: 30000, var5: 20, var6: 20, var7: 11 })], arcana: [{ class_id: 2, local_name: '聖詠者' }] });
  const sets = [{ index: 0, items: [{ slot: 5, item: { id: SWORD, metadata: '' } }] }, ...[HARP, KNUCKLE].map((id, i) => ({ index: i + 1, items: [{ slot: 5, item: { id, metadata: '' } }, { slot: 0, item: { id: 'x' } }] }))];
  // The first set is in use and has no robe, so the robe that is worn is taken for the own one.
  const gear = normalizeGear({ v: 1, ...character(2, [held(10, SWORD), held(9, 77)], { ranks: { 24201: 18 } }), extraSets: { active: 0, sets } });
  const ui = { ...freshUi(), isOpen: () => true };
  const s = renderSections(buildModel(gear, data, ui), ui);
  for (const [name, html] of [['ranking', s.compare.split('各組的裝備與套裝')[0]], ['list', s.compare.split('各組的裝備與套裝')[1]], ['debuffs', s.debuffs], ['section', s.rates]]) {
    assert.ok(/<small title="[^"]+">沿用目前的長袍<\/small>/.test(html), `${name} robe`);
    assert.ok(/<small class="g-warn" title="[^"]+">讀不到衣服<\/small>/.test(html), `${name} clothes`);
    assert.ok(!html.includes('不確定：'), name);
  }
  assert.ok(!/沿用目前的|讀不到衣服/.test(s.overview));
});

test('when no set has the ticks of its stones, the comparison says it once and how to get them', () => {
  const [KNUCKLE, SWORD] = [1260001, 1000059];
  const data = tables({ skill_rank: [rank(24201, 18, { var3: 103, var4: 23, var6: 80, var7: 300000, var11: 22, var12: 11 })], arcana: [{ class_id: 2, local_name: '聖詠者' }] });
  const compare = (ticks) => {
    const sets = [0, 1, 2].map((index) => ({ index, items: [{ slot: 5, item: { id: index ? KNUCKLE : SWORD, metadata: '' } }], echoStones: [], ...ticks[index] }));
    const gear = normalizeGear({ v: 1, ...character(2, [held(10, SWORD)], { ranks: { 24201: 18 } }), extraSets: { active: 0, sets } });
    const ui = { ...freshUi(), isOpen: () => true };
    return renderSections(buildModel(gear, data, ui), ui).compare;
  };
  const times = (html, words) => html.split(words).length - 1;
  const none = compare([{}, {}, {}]);
  assert.deepEqual([times(none, '回音石沿用目前的'), times(none, '代碼沒有各組回音石的勾選')], [0, 1]);
  assert.ok(none.includes('關掉遊戲再登入，或先登入別的角色再換回來，然後重新輸出代碼'));
  const some = compare([{ echoSwap: 0 }, { echoSwap: 0 }, {}]);
  assert.ok(times(some, '回音石沿用目前的') > 0 && !some.includes('代碼沒有各組回音石的勾選'), 'a set of its own says so itself');
});
