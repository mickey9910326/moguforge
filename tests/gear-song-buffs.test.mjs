// The buffs of the songs the player ticks: what counts, what replaces what, and that all numbers of the page follow the same ticks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { BUFFS, DEFAULT_BUFFS, buffParts, buffSeconds, tickBuff } from '../public/_shared/gear/song-buffs.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, tables } from './fixtures/gear/fake.mjs';

const totals = (ticked, inCode = {}) => {
  const { all, songs, inCode: left } = buffParts(ticked, inCode);
  const sum = (parts) => parts.reduce((n, [, v]) => n + v, 0);
  return ['battle', 'vivace', 'march'].map((song) => sum(all) + sum(songs[song]) + left);
};

test('of the dragons each song takes the highest, and the rest adds up', () => {
  assert.deepEqual(totals(DEFAULT_BUFFS), [12, 12, 12]);
  assert.deepEqual(totals(['fireDragon', 'iceDragon', 'firstDragon']), [3, 3, 3]);
  assert.deepEqual([totals(['fireDragon']), totals(['iceDragon']), totals(['firstDragon'])], [3, 3, 3].map((v) => [v, v, v]));
  const own = (ticked) => Object.values(buffParts(ticked, {}).own);
  assert.deepEqual([own(DEFAULT_BUFFS), own(['fireDragon']), own(['iceDragon']), own(['firstDragon']), own([])], [[2, 2, 0], [2, 0, 0], [0, 2, 0], [0, 0, 0], [0, 0, 0]]);
  assert.deepEqual([totals(['flameDoll']), totals(['rowanDoll']), totals(['potion']), totals(['bigHorn']), totals(['smallHorn']), totals([])], [2, 1, 2, 5, 3, 0].map((v) => [v, v, v]));
});

test('one doll bag and one horn at most, or none; the dragons stay', () => {
  assert.deepEqual(tickBuff(['flameDoll', 'potion'], 'rowanDoll', true), ['potion', 'rowanDoll']);
  assert.deepEqual(tickBuff(['smallHorn'], 'bigHorn', true), ['bigHorn']);
  assert.deepEqual(tickBuff(['bigHorn', 'flameDoll'], 'bigHorn', false), ['flameDoll']);
  assert.deepEqual(tickBuff(['fireDragon'], 'iceDragon', true), ['fireDragon', 'iceDragon']);
});

test('the cards of 卡片神諭 can be ticked on their own: one is for the effect, the two others make one song longer', () => {
  assert.deepEqual(tickBuff(['cardLovers'], 'cardSun', true), ['cardLovers', 'cardSun']);
  assert.ok(!DEFAULT_BUFFS.some((id) => id.startsWith('card')));
  assert.deepEqual([totals(['cardLovers']), totals(['cardChariot', 'cardSun']), totals(['cardLovers', 'potion', 'fireDragon'])], [2, 0, 7].map((v) => [v, v, v]));
  const seconds = (...ticked) => ['battle', 'vivace', 'march'].map((song) => buffSeconds(ticked, song).reduce((n, [, v]) => n + v, 0));
  assert.deepEqual([seconds('cardChariot'), seconds('cardSun'), seconds('cardLovers'), seconds('cardChariot', 'cardSun', 'flameDoll')], [[300, 0, 0], [0, 300, 0], [0, 0, 0], [311, 311, 11]]);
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
  assert.deepEqual(plain(page(bard())), [22.8, 22.8, 11.2]); // x 1.12, and 2% for the songs with a dragon of their own
  const conditions = [{ id: 435, params: '' }, { id: 395, params: '' }];
  assert.deepEqual(plain(page(bard({ conditions }), { buffs: [] })), [21, 21, 10.5]);
  assert.deepEqual(plain(page(bard({ conditions }))), [22.8, 22.8, 11.2]); // the large horn takes the place of the small one, the potion once, and the 2%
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

test('the choice is in the card of 提升效益 of 聖詠者 only, as boxes that say what the code already has', () => {
  const { s } = page(bard({ conditions: [{ id: 395, params: '' }] }));
  const boxes = Object.fromEntries([...s.gains.matchAll(/<input type="checkbox" data-try="buff:(\w+)"( checked)?/g)].map((m) => [m[1], Boolean(m[2])]));
  assert.deepEqual(boxes, Object.fromEntries(BUFFS.filter((b) => b.kind !== '娃娃包').map((b) => [b.id, DEFAULT_BUFFS.includes(b.id)])));
  assert.equal(s.gains.match(/<select class="g-choice" data-buff="娃娃包".*?<option value="(\w+)" selected>/s)[1], 'flameDoll');
  assert.equal(s.gains.split('代碼已有').length, 2);
  for (const text of ['大喇叭(+5)</label>', '小喇叭(+3)</label>', '<dt>充滿大祝福的柯勒斐雷喇叭</dt>', '<dt>甜蜜玫瑰柯勒斐雷的喇叭</dt>', '<dt>祝福的工藝品: 柯勒斐雷的喇叭</dt>', '<dt>柯勒斐雷的喇叭</dt>']) assert.ok(s.gains.includes(text), text);
  assert.match(s.gains, /小喇叭[^<]*(<[^>]*>[^<]*){0,3}代碼已有/);
  assert.ok(!/data-try="buff:\w+"[^>]* disabled/.test(page(bard(), { gainTab: 'music', trial: { buffs: [], on: [], picks: {} } }).s.gains), 'what was taken off can be ticked again');
  assert.ok(!s.overview.includes('自訂增益') && !s.overview.includes('data-try'));
  for (const id of [1, 4, 7]) {
    const [none, some] = [[], DEFAULT_BUFFS].map((buffs) => page(bard({}, id), { buffs }).s);
    assert.deepEqual(some, none, String(id));
    assert.equal(some.gains, undefined);
  }
});

test('the cards count in the tiles, the length of the songs and the card of 提升效益; 好奇心的和聲 is only picked', () => {
  const songs = ({ model }) => model.party[0].groups.flatMap((g) => g.durations).map((d) => d.seconds);
  const [none, some] = [[], ['cardLovers', 'cardChariot', 'cardSun']].map((buffs) => page(bard(), { buffs }));
  assert.deepEqual(plain(some), [20.4, 20.4, 10.2]);
  assert.deepEqual(songs(some), songs(none).map((v, i) => v + [300, 300, 0][i]));
  assert.notEqual(some.s.overview, none.s.overview);
  const perform = some.model.gains.find((p) => p.key === 'music').perform.find((r) => r.metric === 'seconds');
  assert.equal(new Set(perform.after).size, 2);
  assert.match(some.s.gains, /<select class="g-choice" data-curiosity aria-label="好奇心的和聲">(<option value="\d"[^>]*>[^<]*<\/option>){8}<\/select>/);
  assert.ok(some.s.gains.includes('只帶入普洛貓指令，本頁不計算'));
  const picked = page(bard(), { buffs: [], curiosity: 7 });
  assert.deepEqual([picked.s.overview, picked.s.rates], [none.s.overview, none.s.rates]);
  assert.match(picked.s.gains, /<option value="7" selected>/);
});

test('without a tick the sample has the numbers from before the choice', async () => {
  const { gear } = await decodeGear(readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8').trim());
  const other = (buffs) => page(gear, { buffs }).model.party[1];
  assert.deepEqual(other([]), other(DEFAULT_BUFFS), 'the healing has nothing to do with it');
  const times = (buffs) => page(gear, { buffs }).model.party[0].groups.flatMap((g) => g.durations.map((d) => d.seconds));
  assert.deepEqual(times([]).map((v) => v + 11), times(DEFAULT_BUFFS), 'only the doll bag makes them longer');
  assert.deepEqual(times(DEFAULT_BUFFS.filter((id) => id !== 'flameDoll')), times([]));
});

test('the doll bags of the client: what each gives, and how much longer the songs are', () => {
  assert.deepEqual(BUFFS.filter((b) => b.kind === '娃娃包').map((b) => [b.name, b.gives.march, b.seconds]), [['秘法火焰組合娃娃背包', 2, 11], ['杜巴頓名流組合娃娃背包', 1, 8], ['塔拉王城舞會組合娃娃背包', 1, 6], ['蘿晚&羅西尼組合娃娃背包', 1, 0]]);
  assert.deepEqual([...new Set(BUFFS.map((b) => b.kind))], ['音樂強化藥水', '喇叭', '精靈龍', '卡片神諭', '娃娃包']);
  const at = (buffs) => page(bard(), { buffs });
  const seconds = ({ model }) => model.party[0].groups.flatMap((g) => g.durations).map((d) => d.seconds);
  const [none, some] = [at([]), at(['taraDoll'])];
  assert.deepEqual(seconds(some), seconds(none).map((v) => v + 6));
  assert.deepEqual([at(['taraDoll']), at(['rowanDoll']), none].map(({ model }) => [Number(model.values.dollTime), Number(model.values.moreTime)]), [[6, 0], [0, 0], [0, 0]]);
});
