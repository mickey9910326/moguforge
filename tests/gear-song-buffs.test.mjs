// The buffs of the songs the player ticks: what counts, what replaces what, and that all numbers of the page follow the same ticks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { BUFFS, DEFAULT_BUFFS, buffParts, tickBuff } from '../public/_shared/gear/song-buffs.js';
import { buildModel, freshUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, tables } from './fixtures/gear/fake.mjs';

const totals = (ticked, inCode = {}) => {
  const { all, songs, inCode: left } = buffParts(ticked, inCode);
  const sum = (parts) => parts.reduce((n, [, v]) => n + v, 0);
  return ['battle', 'vivace', 'march'].map((song) => sum(all) + sum(songs[song]) + left);
};

test('of the dragons each song takes the highest, and the rest adds up', () => {
  assert.deepEqual(totals(DEFAULT_BUFFS), [9, 9, 7]);
  assert.deepEqual(totals(['fireDragon', 'iceDragon', 'firstDragon']), [5, 5, 3]);
  assert.deepEqual([totals(['fireDragon']), totals(['iceDragon']), totals(['firstDragon'])], [[5, 3, 3], [3, 5, 3], [3, 3, 3]]);
  assert.deepEqual([totals(['bigDoll']), totals(['smallDoll']), totals(['potion']), totals(['bigHorn']), totals(['smallHorn']), totals([])], [2, 1, 2, 5, 3, 0].map((v) => [v, v, v]));
});

test('one doll bag and one horn at most, or none; the dragons stay', () => {
  assert.deepEqual(tickBuff(['bigDoll', 'potion'], 'smallDoll', true), ['potion', 'smallDoll']);
  assert.deepEqual(tickBuff(['smallHorn'], 'bigHorn', true), ['bigHorn']);
  assert.deepEqual(tickBuff(['bigHorn', 'bigDoll'], 'bigHorn', false), ['bigDoll']);
  assert.deepEqual(tickBuff(['fireDragon'], 'iceDragon', true), ['fireDragon', 'iceDragon']);
});

test('what the code already has of the same kind is not added again, and the larger one counts', () => {
  assert.deepEqual(totals(['potion'], { 435: 2 }), [2, 2, 2]);
  assert.deepEqual(totals([], { 435: 2, 395: 3 }), [5, 5, 5], 'counts without a tick');
  assert.deepEqual(totals(['bigHorn'], { 395: 3 }), [5, 5, 5]);
  for (const id of [605, 1040, 1160]) assert.deepEqual(totals(['smallHorn'], { [id]: 5 }), [5, 5, 5], String(id));
  assert.deepEqual(totals(['bigHorn'], { 9999: 4 }), [9, 9, 9], 'another condition adds up');
});

const HARP = 45145;
const data = tables({
  skill_rank: [rank(53101, 15, { var3: 300000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 300000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }), rank(53106, 15, { var3: 300000, var5: 10, var6: 9 })],
  arcana: [{ class_id: 2, local_name: '聖詠者' }],
  character_condition: [{ condition_id: 435, description: '音樂增益技能效果增加2.' }, { condition_id: 395, description: '耐久力減少速度緩和.\\n音樂增益技能效果 3 增加' }],
});
const bard = (more = {}, id = 2) => ({ ...character(id, [held(10, HARP)], { ranks: { 53101: 15, 53103: 15, 53106: 15 } }), ...more });
const page = (gear, ui = {}) => { const u = { ...freshUi(), isOpen: () => true, ...ui }; const model = buildModel(gear, data, u); return { model, s: renderSections(model, u) }; };
/** The first number of each song: an ordinary performance. */
const plain = ({ model }) => ['battleMax', 'vivaceMagic', 'marchMove'].map((key) => model.party[0].groups.flatMap((g) => g.rows).find((r) => r.key === key).values[0]);

test('the ticks add to the effect of the music skills, and the page starts with the default ones', () => {
  assert.deepEqual(plain(page(bard(), { buffs: [] })), [20, 20, 10]);
  assert.deepEqual(plain(page(bard())), [21.8, 21.8, 10.7]); // x 1.09, 1.09 and 1.07
  const conditions = [{ id: 435, params: '' }, { id: 395, params: '' }];
  assert.deepEqual(plain(page(bard({ conditions }), { buffs: [] })), [21, 21, 10.5]);
  assert.deepEqual(plain(page(bard({ conditions }))), [22.4, 22.4, 11]); // 9 + 3 of the horn, the potion once
});

test('the tiles, the table, the ranking and what the numbers are made of follow the same ticks', () => {
  const extraSets = { active: -1, sets: [{ index: 0, items: [{ slot: 5, item: { id: HARP, metadata: '' } }] }] };
  for (const buffs of [[], DEFAULT_BUFFS]) {
    const { model, s } = page(bard({ extraSets }), { buffs });
    const [music] = model.party;
    const rows = music.groups.flatMap((g) => g.rows);
    for (const [item, row] of [['battle', 'battleMax'], ['vivace', 'vivaceMagic'], ['march', 'marchMove']]) {
      const best = rows.find((r) => r.key === row).values[2];
      assert.equal(model.comparison.items.find((i) => i.key === item).entries[0].score, best);
      assert.ok(s.overview.includes(`+${best}%`) && s.rates.includes(`+${best}%`), row);
    }
    for (const kind of ['精靈龍', '娃娃包', '音樂強化藥水']) assert.equal(s.rates.includes(`${kind} `), buffs.length > 0, kind);
    assert.equal(s.rates.includes('沒有自訂增益時的數值'), buffs.length > 0);
    assert.ok(!s.rates.includes('精靈龍與娃娃背包的音樂加成'));
  }
});

test('the choice is on the page of 聖詠者 only, as boxes that say what the code already has', () => {
  const { s } = page(bard({ conditions: [{ id: 395, params: '' }] }));
  const boxes = [...s.buffs.matchAll(/<input type="checkbox" data-buff="(\w+)"( checked)?>/g)].map((m) => [m[1], Boolean(m[2])]);
  assert.deepEqual(boxes, BUFFS.map((b) => [b.id, DEFAULT_BUFFS.includes(b.id)]));
  assert.equal(s.buffs.split('代碼已有').length, 2);
  assert.ok(/data-buff="smallHorn"(?:(?!<label).)*代碼已有/s.test(s.buffs));
  assert.ok(!s.overview.includes('自訂增益') && !s.overview.includes('data-buff'));
  for (const id of [1, 4, 7]) {
    const [none, some] = [[], DEFAULT_BUFFS].map((buffs) => page(bard({}, id), { buffs }).s);
    assert.deepEqual(some, none, String(id));
    assert.equal(some.buffs, undefined);
  }
});

test('the choice is a card of its own right after the overview, and no card without the songs', () => {
  const cards = (gear) => { const ui = freshUi(); return [...renderPage(buildModel(gear, data, ui), ui).matchAll(/class="g-head" data-fold="(\w+)"/g)].map((m) => m[1]); };
  const extraSets = { active: -1, sets: [{ index: 0, items: [{ slot: 5, item: { id: HARP, metadata: '' } }] }] };
  assert.deepEqual(cards(bard()).slice(0, 4), ['overview', 'buffs', 'gains', 'basic']);
  assert.deepEqual(cards(bard({ extraSets })).slice(0, 4), ['overview', 'buffs', 'gains', 'basic']);
  assert.ok(!cards(bard({ items: [] })).includes('buffs') && !cards(bard({}, 4)).includes('buffs'));
});

test('without a tick the sample has the numbers from before the choice', async () => {
  const { gear } = await decodeGear(readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8').trim());
  const other = (buffs) => page(gear, { buffs }).model.party[1];
  assert.deepEqual(other([]), other(DEFAULT_BUFFS), 'the healing has nothing to do with it');
  const times = (buffs) => page(gear, { buffs }).model.party[0].groups.flatMap((g) => g.durations.map((d) => d.seconds));
  assert.deepEqual(times([]), times(DEFAULT_BUFFS));
});
