// 提升效益: what a bit more of a stat is worth. The numbers have to be what the same gear gives with that much more on it, so most tests put
// a real line on an item and compare. Codes and tables are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAINS, START_GAINS, START_TRIAL, amountOf, mostOf, pickStep, stepAmount, stepBy, tryOut, undoTrial } from '../public/_shared/gear/gains.js';
import { asWeapon, WEAPONS } from '../public/_shared/gear/weapon-presets.js';
import { LIMIT_KINDS, brokenMost, fixedRows, joinLimits, limitRows } from '../public/_shared/gear/limits.js';
import { BUFFS, setKind } from '../public/_shared/gear/song-buffs.js';
import { SONG_SET_ITEMS, chancesOf, songSetValue } from '../public/_shared/gear/songs.js';
import { buildModel, freshUi as closedUi, renderPage, renderSections } from '../public/_shared/gear/view.js';
import { character, held, rank, reforge, rune, tables } from './fixtures/gear/fake.mjs';
import { GAIN_FOLDS, createFolds } from '../public/_shared/gear/folds.js';

/** With every group of the card open, as the page starts. */
const freshUi = () => ({ ...closedUi(), isOpen: () => true });

const WAND = 1650001;
const HARP = 45145;
const [INT, MAGIC, HEALING, MUSIC] = [12, 53, 247, 113]; // param codes of lines
const RAW = {
  arcana: [{ class_id: 2, local_name: '聖詠者' }],
  arcana_level: [{ class_id: 2, arcana_level: 10, var1: 10, var5: 7, description: '' }],
  skill_rank: [
    rank(30006, 15, { var1: 78, var2: 5, var3: 91 }), rank(30008, 15, { var1: 205, var9: 227 }), rank(59000, 15, { var1: 800, var2: 7 }), rank(59001, 15, { var1: 500, var2: 3 }),
    rank(59009, 15, { var6: 180000, var11: 0.005, var12: 0.001, var15: 500 }), rank(10006, 15, { var5: 10, var6: 30 }),
    rank(53101, 15, { var3: 300000, var5: 20, var6: 20, var7: 11 }), rank(53103, 15, { var3: 300000, var5: 11, var6: 11, var7: 11, var8: 20, var9: 20 }), rank(53106, 15, { var3: 300000, var5: 10, var6: 9 })],
  metalware_ability: [reforge(1, 'SkillVar1:30006', 1), reforge(2, 'SkillVar1:30008', 2.5), reforge(3, 'SkillVar6:10006', 1), reforge(4, 'SkillVar3:10006', 1), reforge(5, 'SkillVar5:10006', 1), reforge(6, 'SkillVar2:10006', 1)],
};
const data = tables(RAW);
const RANKS = Object.fromEntries([30006, 30008, 59000, 59001, 59009, 10006, 53101, 53103, 53106].map((id) => [id, 15]));
/** A healing wand in weapon set I and an instrument in II. bless and reforges: more on the gloves; instrument: more on the instrument. */
const bishop = ({ int = 1000, limit = 950, bless = [], reforges = [], instrument = {}, items, ...more } = {}) => {
  const gear = character(2, items ?? [held(10, WAND, '', { blessEffects: [{ code: HEALING, value: 100 }] }), held(11, HARP, '', instrument),
    { pocket: 6, item: { id: 9, metadata: '', blessEffects: [{ code: INT, value: int }, { code: MAGIC, value: 500 }, ...bless], metalware: [[1, 20], [2, 20], ...reforges].map(([id, level]) => ({ id, level })) } }],
  { ranks: RANKS, arcanaLevel: 10, ...more });
  Object.assign(gear.panel, { parts: { int: [0, 0, 0, 0, 0, 0], base: { mana: 0 } }, limits: limit === null ? {} : { int: limit } });
  return gear;
};
/** Something to add, where the page starts with nothing. */
const SOME = { healing: '1', heal: '5', party: '5', magic: '100', int: '100', music: '1', play: '1', instrument: '1' };
const modelOf = (gear, ui = {}) => buildModel(gear, data, { ...freshUi(), gains: SOME, buffs: [], dolls: [], ...ui });
const part = (model, key) => model.gains?.find((p) => p.key === key);
const row = (model, id) => model.gains.flatMap((p) => p.rows).find((r) => r.id === id);
const values = (list) => list.map((v) => Math.round(v * 1e4) / 1e4);
const grown = (more, less, key) => values(part(more, key).now.map((v, i) => v - part(less, key).now[i]));
const typed = (id, text) => ({ gains: { ...SOME, [id]: text } });

test('the numbers now are those of the overview, before they are rounded', () => {
  const model = modelOf(bishop());
  const { now, columns } = part(model, 'debuff');
  assert.deepEqual(columns.map((c) => c.key), ['hand', 'echo', 'protection'], 'without 淨化的鼓動 there is nothing more to turn on');
  const rows = Object.fromEntries(model.party[1].rows ?? model.party[1].groups[0].rows.map((r) => [r.key, r]));
  assert.deepEqual([now[0], now[1]], ['hand', 'echo'].map((k) => rows[`${k}:none:warm`].values[0][1]));
  assert.equal(Math.ceil(now[2]), rows['discord:none'].values[1]);
  assert.ok(now[2] % 1, 'before it is rounded up');
  const songs = part(model, 'music');
  const tiles = model.party[0].groups.flatMap((g) => g.tiles);
  assert.deepEqual(songs.now.map((v) => Math.round(v * 100) / 100), tiles.map((t) => t.value));
});

test('a gain is what the same gear with that much more of it has', () => {
  const base = modelOf(bishop());
  const same = (id, text, more, key) => assert.deepEqual(values(row(modelOf(bishop(), typed(id, text)), id).values), grown(modelOf(bishop(more)), base, key), `${id} ${text}`);
  for (const n of [1, 10]) same('healing', String(n), { bless: [{ code: HEALING, value: n }] }, 'debuff');
  same('heal', '5', { reforges: [[1, 5]] }, 'debuff');
  same('party', '5', { reforges: [[2, 2]] }, 'debuff'); // 2.5 each level
  same('magic', '100', { bless: [{ code: MAGIC, value: 100 }] }, 'debuff');
  same('int', '100', { bless: [{ code: INT, value: 100 }] }, 'debuff');
  same('music', '3', { bless: [{ code: MUSIC, value: 3 }] }, 'music');
  same('play', '4', { reforges: [[3, 4]] }, 'music');
});

/** 治癒之手 and 救贖的迴聲 have 7 and 3 times the healing below them, 35% more at 5 layers, and no fractions. */
const about = (list, healing, party) => [healing * 7 * 1.35, party * 3 * 1.35].forEach((v, i) => assert.ok(Math.abs(list[i] - v) < 1, `${list[i]} is about ${v}`));

test('worked out by hand', () => {
  const at = (id, text) => values(row(modelOf(bishop(), typed(id, text)), id).values);
  // 91 + 20 + 1.5% of the magic attack (500 + 198 of the intellect), + 5 of the wand: 126; 227 + 50 + 2%: 290. Per 1% these hundredths.
  about(at('healing', '1'), 1.26, 2.9);
  // 2.1 x 5; the healing of the party has none of it, and neither has 救贖的迴聲
  about(at('heal', '5'), 10.5, 0);
  assert.equal(at('heal', '5')[1], 0);
  assert.equal(at('magic', '100')[2], 0);
  // 100 of the intellect: 10 more in the discord, x 0.001 x 5 layers
  assert.equal(at('int', '100')[2], 0.05);
  // 20 x 1.3; only the damage and the magic attack have the instrument in them
  assert.deepEqual(at('music', '1'), [0.26, 0.26, 0.143, 0.13]);
  assert.deepEqual(at('instrument', '1'), [0.26, 0.26, 0, 0]);
});

test('the discord has a column with all of its buffs on, whatever is ticked', () => {
  const all = tables({ ...RAW, skill_rank: [...RAW.skill_rank, rank(59004, 15, { var6: 200, var10: 15000, var11: 0.2 }), rank(35130, 1, { var4: 75000, var5: 10 })],
    ego_ability: [{ ego_ability_id: 200304, local_name: '實體化增益效果強化', description: '治癒額外獎勵 [*3%] 增加', max_level: 5 }] });
  const of = (egoWeapons, on = []) => {
    const gear = bishop({ ranks: { ...RANKS, 59004: 15, 35130: 1 } });
    Object.assign(gear, { egoWeapons });
    const ui = { ...freshUi(), gains: SOME, buffs: [], dolls: [], trial: { ...START_TRIAL, on } };
    const model = buildModel(gear, all, ui);
    return { p: part(model, 'debuff'), rows: Object.fromEntries(model.party[1].groups[0].rows.map((r) => [r.key, r.values])), html: renderSections(model, ui).gains };
  };
  const ego = [{ pocket: 10, type: 20, options: '304:4' }];
  const { p, rows, html } = of(ego);
  assert.deepEqual(p.columns.map((c) => [c.name, c.stat ?? '']).slice(2), [['音波破保', '5 層'], ['音波破保', '5 層＋全開']]);
  assert.deepEqual([Math.ceil(p.now[2]), Math.ceil(p.now[3])], [rows['discord:none'][1], rows['discord:both'][1]]);
  assert.ok(html.includes('勾選後，現況與下面的數字都以這個狀態計算') && !html.includes('預設已勾'), 'not as with the songs');
  const ticked = of(ego, ['pulse', 'ego']).p;
  assert.deepEqual([ticked.after[2], ticked.after[3]], [p.now[3], p.now[3]], 'both ticked, the plain one is the same');
  assert.deepEqual(p.steps.map((s) => s.stat), ['5 層', '5 層＋全開']);
  // The two are a scene: no change and no number of their own, but all others are told with them.
  assert.deepEqual([ticked.now, ticked.changes, ticked.scenes.map((s) => [s.id, s.on])], [ticked.after, 0, [['pulse', true], ['ego', true]]]);
  const [blessed, both] = [['healing'], ['pulse', 'ego', 'healing']].map((on) => of(ego, on).p);
  const gain = (x) => x.rows.find((r) => r.id === 'healing').values[0];
  assert.ok(gain(both) > gain(blessed));
  assert.deepEqual([values(both.gained), both.changes], [values(both.rows.find((r) => r.id === 'healing').values), 1]);
  assert.ok(!p.sources.some((r) => ['pulse', 'ego'].includes(r.id)));
  const listed = html.indexOf('情境</span>');
  assert.ok(listed > 0 && listed < html.indexOf('data-try="pulse"') && html.indexOf('data-try="ego"') < html.indexOf('可提升</span>'), 'above all others');
  assert.ok(!/<b[ >]/.test(html.split('data-try="pulse"')[1].split('</tr>')[0]));
  const inScene = of(ego, ['pulse']).p.compared.flatMap((g) => g.rows);
  assert.ok(inScene.every((r) => r.now === r.after), 'they have it before too');
  assert.ok(!inScene.some((r) => r.note?.includes('平常')) && inScene.some((r) => r.note?.includes('#59004')));
  for (const name of ['A - 可提升／已達上限', 'B - 全部依種類', 'C - 依提升量']) assert.ok(html.includes(`>${name}</option>`), name);
  const more = of(ego, ['top:ego:boost']).p;
  assert.ok(more.gained[3] > 0 && more.gained.slice(0, 3).every((v) => v === 0), 'what makes the ego weapon better counts there only');
  const plain = of([]);
  assert.equal(plain.p.columns[3].stat, '5 層＋只有#59004');
  assert.ok(!plain.html.includes('「全開」'));
  assert.equal(Math.ceil(plain.p.now[3]), plain.rows['discord:pulse'][1]);
});

test('more of what a heal gives back is typed as it is, and the icon tells how many levels that is', () => {
  // Levels 1, 2, 3 of the reforge of the healing give 25, 26, 27 in the game.
  const steps = tables({ skill_rank: [rank(30006, 15, { var1: 78, var2: 5, var3: 91 }), rank(30008, 15, { var1: 205, var9: 227 }), rank(59000, 15, { var1: 800, var2: 7 })], arcana: [{ class_id: 2, local_name: '聖詠者' }], arcana_level: [{ class_id: 2, arcana_level: 10, var1: 10, var5: 7, description: '' }],
    metalware_ability: [{ ...reforge(1, 'SkillVar1:30006', 1), initial_value: 25 }, reforge(2, 'SkillVar1:30008', 2.5)], ogham_ability: [rune(1, 'SkillVar3:30006', 9, 'x[*1]', 9), rune(2, 'SkillVar9:30008', 10, 'x[*1]', 10)] });
  const at = (metalware, text = '5', ogham = []) => { const gear = Object.assign(bishop(), { ogham }); gear.items.at(-1).item.metalware = metalware; const ui = { ...freshUi(), ...typed('heal', text) }; const m = buildModel(gear, steps, ui); return { row: row(m, 'heal'), now: part(m, 'debuff').now[0], html: renderSections(m, ui).gains }; };
  const three = [{ id: 1, level: 3 }];
  assert.equal(at(three).row.values[0], Math.round((at([{ id: 1, level: 8 }]).now - at(three).now) * 1e6) / 1e6, 'five levels more');
  const runes = [{ kind: 1, level: 9, slot: 1, options: [1] }];
  assert.equal(at(three, '9').row.values[0], Math.round((at(three, '5', runes).now - at(three).now) * 1e6) / 1e6, 'or a rune of nine');
  assert.equal(at([], '25').row.values[0], Math.round((at([{ id: 1, level: 1 }]).now - at([]).now) * 1e6) / 1e6, 'or the first level');
  const { html } = at(three, '5', runes);
  for (const text of ['治癒生命值回復</label>', '目前 +36', '<dt>細工</dt><dd>3 級 +27</dd>', '<dt>歐甘</dt><dd>+9</dd>', '細工每級 +1（第 1 級 +25）；歐甘每級 +1；細工 1 級＝歐甘 1 級', '組隊治癒生命值回復</label>', '細工每級 +2.5；歐甘每級 +1；細工 1 級＝歐甘 2.5 級']) assert.ok(html.includes(text), text);
  assert.ok(at(three, '2.5').row.values[0] > 0, 'any amount');
  assert.ok(!renderSections(modelOf(bishop()), freshUi()).gains.includes('歐甘每級'), 'without the table of the runes nothing is told of them');
});

test('each row says what the gear has now', () => {
  const model = modelOf(bishop());
  const has = (id) => row(model, id).has;
  assert.deepEqual([has('magic'), has('int')].map(([h]) => h.value), [698, 1000]);
  assert.deepEqual([row(model, 'heal').reforged, row(model, 'party').reforged], [{ level: 20, value: 20, echo: false, behind: 0, rune: 0 }, { level: 20, value: 50, echo: false, behind: 0, rune: 0 }]);
  assert.deepEqual([has('play'), has('instrument')], [[{ name: null, value: 30 }], [{ name: null, value: 0 }]]);
  // It is the sum the page tells below its tables.
  const sums = Object.fromEntries(model.party.flatMap((p) => p.groups).flatMap((g) => g.makeup).map((m) => [m.name, m.parts.reduce((n, [, v]) => n + v, 0)]));
  assert.deepEqual(has('healing'), [{ name: null, value: sums['治癒效果'] }]);
  assert.equal(row(modelOf(bishop({ bless: [{ code: HEALING, value: 7 }] })), 'healing').has[0].value, sums['治癒效果'] + 7);
  const html = ['debuff', 'music'].map((gainTab) => renderSections(model, { ...freshUi(), gainTab }).gains).join('');
  for (const text of ['目前 698', '目前 1000', '目前 +50', '目前 30%']) assert.ok(html.includes(text), text);
  // What is only for one of the two is told apart.
  const own = modelOf(bishop({ items: [held(10, WAND, '', { blessEffects: [{ code: HEALING, value: 100 }, { code: 281, value: 30 }] })] }));
  assert.deepEqual(row(own, 'healing').has.map((h) => h.value - row(own, 'healing').has[1].value), [30, 0]);
  assert.equal(row(own, 'healing').has.length, 2);
});

test('the intellect stops at its limit, and takes the magic attack it gives with it', () => {
  const gain = (more) => row(modelOf(bishop(more)), 'int');
  assert.deepEqual([gain({}).int, gain({}).magic], [100, 20]);
  const near = gain({ int: 2420 });
  assert.deepEqual([near.int, near.magic, near.capped], [30, 6, true]);
  const full = gain({ int: 3000 });
  assert.deepEqual([full.int, full.capped, full.values], [0, true, [0, 0, 0]]);
  assert.ok(!gain({}).capped);
  const text = (more, ui) => renderSections(modelOf(bishop(more), ui), { ...freshUi(), ...ui }).gains;
  assert.ok(text({}).includes('連帶魔法攻擊力 +20'));
  assert.ok(text({ int: 3000 }).includes('智力已到上限'));
  assert.ok(text({ int: 2420 }).includes('只能再加 30'));
  assert.ok(text({ limit: null, int: 1450 }).includes('智力的上限'), 'a limit the code does not have is said');
});

test('the least of 治癒效果 that raises a number after it is rounded up', () => {
  const { steps } = part(modelOf(bishop()), 'debuff');
  assert.deepEqual(steps.map((s) => s.key), ['protection']);
  steps.forEach(({ add, from, to }, i) => {
    const after = (value) => Math.ceil(part(modelOf(bishop({ bless: [{ code: HEALING, value }] })), 'debuff').now[2 + i]);
    assert.deepEqual([after(0), after(add), after(Math.round((add - 0.1) * 10) / 10)], [from, to, from]);
    assert.equal(to, from + 1);
    assert.equal(Math.round(add * 10) / 10, add);
  });
});

test('only numbers above 0 and up to the most count, and the row says so', () => {
  for (const text of ['', ' ', '0', '-1', 'abc', '1001', '1e9', 'Infinity', 'NaN', undefined, null]) assert.equal(amountOf('healing', text), null, String(text));
  assert.deepEqual([amountOf('healing', '1'), amountOf('healing', '0.5'), amountOf('healing', '1000'), amountOf('int', '10000'), amountOf('int', '10001')], [1, 0.5, 1000, 10000, null]);
  const ui = { ...freshUi(), ...typed('healing', '-1') };
  const model = modelOf(bishop(), ui);
  assert.equal(row(model, 'healing').values, null);
  assert.ok(row(model, 'heal').values, 'the others still have theirs');
  const html = renderSections(model, ui).gains;
  assert.match(html, /<input[^>]*data-gain="healing"[^>]*value="-1"[^>]*aria-invalid="true"/);
  assert.ok(html.includes('請填 0 到'));
  assert.ok(!renderSections(modelOf(bishop()), freshUi()).gains.includes('請填 0 到'));
  const evil = { ...freshUi(), ...typed('healing', '"><img src=x>') };
  assert.ok(!renderSections(modelOf(bishop(), evil), evil).gains.includes('<img src=x>'));
});

test('while an amount is typed, all that changes is in what the page puts in anew', () => {
  let trial = START_TRIAL;
  // page.js replaces the content of [data-live] only, so the rest has to be the same but for the input itself.
  const rest = (ui) => ['debuff', 'music'].map((gainTab) => { const u = { ...freshUi(), isOpen: () => true, ...ui, trial, gainTab }; return renderSections(modelOf(bishop({ int: 2420 }), u), u).gains; }).join('')
    .replace(/(<(span|div)[^>]* data-live>).*?<\/\2>(?=<\/t[dh]>|<\/section>)/gs, '$1').replace(/ value="[^"]*"| aria-invalid="true"/g, '');
  for (const on of [[], Object.keys(START_GAINS)]) {
    trial = { ...START_TRIAL, on };
    for (const id of Object.keys(START_GAINS)) for (const text of ['', '7', '999']) assert.equal(rest(typed(id, text)), rest({ gains: SOME }), `${id} ${text}`);
  }
});

test('the page starts with nothing added, and tells what one click gives', () => {
  assert.ok(Object.values(START_GAINS).every((text) => text === '0'));
  const none = modelOf(bishop(), { gains: START_GAINS, trial: { ...START_TRIAL, on: Object.keys(START_GAINS) } });
  const some = modelOf(bishop(), { gains: Object.fromEntries(GAINS.map((g) => [g.id, String(g.step)])) });
  for (const p of none.gains) {
    assert.deepEqual([p.changes, p.after], [0, p.now], 'a 0 is no change, ticked or not');
    for (const r of p.rows) assert.deepEqual([r.on, r.values.every((v) => v === 0), r.click], [false, true, row(some, r.id).values], r.id);
  }
  const html = renderSections(none, freshUi()).gains;
  assert.ok(!html.includes('aria-invalid') && !html.includes('請填'));
  assert.match(html, /data-try="healing" disabled/);
  // From what is typed on to the next, beside itself.
  const on = modelOf(bishop(), { trial: tryOut(START_TRIAL, 'healing', true), ...typed('healing', '3') });
  const next = modelOf(bishop(), { trial: tryOut(START_TRIAL, 'healing', true), ...typed('healing', '4') });
  assert.deepEqual(values(row(on, 'healing').click), values(part(next, 'debuff').after.map((v, i) => v - part(on, 'debuff').after[i])));
  assert.ok(row(modelOf(bishop(), typed('healing', '1000')), 'healing').click.every((v) => v === null), 'nothing after the most');
  assert.deepEqual(GAINS.map((g) => g.id), Object.keys(START_GAINS));
});

test('songs have the ticked buffs in them, and count as what every performance is', () => {
  const none = modelOf(bishop());
  const some = modelOf(bishop(), { buffs: ['potion'] });
  assert.ok(part(some, 'music').now[0] > part(none, 'music').now[0]);
  // 演奏效果 multiplies by the effect of the music, 1.02 with the potion
  assert.deepEqual(values(row(some, 'play').values).slice(0, 2), [0.204, 0.204]);
  const all = (p) => JSON.stringify(p); // without orderOf()
  assert.equal(all(part(some, 'debuff')), all(part(none, 'debuff')));
  assert.equal(part(none, 'music').plays.join(), '天籟');
  const rows = { arcana: [{ class_id: 2, local_name: '聖詠者' }], arcana_level: [{ class_id: 2, arcana_level: 10, var20: 10 }], skill_rank: [rank(10006, 15, { var5: 10, var6: 30 }), rank(53101, 15, { var3: 1000, var5: 20, var6: 20, var7: 11 })],
    metalware_ability: [reforge(6, 'SkillVar2:10006', 35)] };
  const excellent = buildModel(bishop({ reforges: [[6, 1]] }), tables(rows), { ...freshUi(), buffs: [], dolls: [] });
  assert.equal(part(excellent, 'music').plays.join(), '優秀');
  assert.equal(part(excellent, 'music').now[0], 22);
});

test('the gear stays the one of the overview, however much is added', () => {
  // Set 1 has the better song at first; with more on the instrument the own gear would win.
  const extraSets = { active: -1, sets: [{ index: 0, items: [{ slot: 5, item: { id: HARP, metadata: '', blessEffects: [{ code: MUSIC, value: 9 }] } }] }] };
  const gear = bishop({ extraSets, instrument: { blessEffects: [{ code: MUSIC, value: 1 }] } });
  const model = modelOf(gear, typed('music', '50'));
  const [taken] = model.party[0].groups;
  assert.equal(taken.from.index, 0);
  assert.ok(Math.abs(part(model, 'music').now[0] - 20 * 1.09 * 1.3) < 1e-9);
  assert.deepEqual(values(row(model, 'music').values).slice(0, 1), [13]);
});

test('each part has a table only with its weapon, and the card is there only for the songs or the healing', () => {
  const keys = (gear) => modelOf(gear).gains?.map((p) => p.key) ?? null;
  assert.deepEqual(keys(bishop()), ['debuff', 'music']);
  assert.deepEqual([keys(bishop({ items: [held(10, WAND)] })), keys(bishop({ items: [held(10, HARP)] })), keys(bishop({ items: [] }))], [['debuff'], ['music'], null]);
  assert.equal(modelOf(character(7, [held(10, WAND)])).gains, null);
  // Without tables no number can be worked out.
  assert.equal(buildModel(bishop(), tables({}), freshUi()).gains, null);
});

test('the card is after the overview', () => {
  const cards = (gear) => [...renderPage(modelOf(gear), freshUi()).matchAll(/class="g-head" data-fold="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(cards(bishop()).slice(0, 3), ['overview', 'gains', 'basic']);
  assert.deepEqual(cards(bishop({ items: [held(10, WAND)] })).slice(0, 3), ['overview', 'gains', 'basic']);
  assert.ok(!cards(bishop({ items: [] })).includes('gains'));
});

const inView = (view) => ({ debuff: view, music: view });
/** Each song has its own rows about its gear. */
const SONGS = ['battle', 'vivace', 'march'];
const ofSongs = (id) => (/^top:(music|song|play|instrument)/.test(id) && !/圖騰|一代宗師|weapon|top:music:(reforge|樂器)|特殊改造|樂器品質|翅膀|遺物|title/.test(id) ? SONGS.map((song) => `${song}~${id}`) : [id]);
/** The same tried for all songs. */
const forAll = ({ on, picks }) => ({ on: on.flatMap(ofSongs), picks: Object.fromEntries(Object.entries(picks).flatMap(([id, place]) => ofSongs(id).map((own) => [own, place]))) });
/** A thing the gear has is taken off by its row, on the first step. */
const turn = (t, id, on) => (id.includes(':') && !on && !/^top:/.test(id) ? { ...t, on: [...t.on, `top:${id}`], picks: { ...t.picks, [`top:${id}`]: 0 } } : tryOut(t, id, on));
const trying = (gear, ids, ui = {}) => { // ids: [id, ticked]
  const u = { ...freshUi(), gains: SOME, buffs: [], dolls: [], isOpen: () => true, ...ui };
  u.trial = forAll(ids.reduce((t, [id, on]) => turn(t, id, on), START_TRIAL));
  const model = buildModel(gear, data, u);
  return { model, u, html: (gainTab) => renderSections(model, { ...u, gainTab }).gains };
};
const every = (p) => [...p.sources, ...p.rows];
/** song: whose row it is, when each has its own. */
const thing = (p, id, song = SONGS[0]) => every(p).find((r) => r.id === id || r.id === `${song}~${id}`);
/** What a row says for every column, each from the row of its song. */
const told = (p, id, key) => p.columns.map((c, i) => thing(p, id, c.song)[key][i]);

test('with nothing tried the numbers are those of the player', () => {
  for (const p of modelOf(bishop()).gains) assert.deepEqual([p.after, p.gained.every((v) => v === 0), p.changes], [p.now, true, 0]);
});

test('what is taken off leaves what the same gear without it has', () => {
  const blessed = { bless: [{ code: MUSIC, value: 6 }, { code: HEALING, value: 9 }] };
  for (const [key, id, gear, without] of [
    ['debuff', 'healing:聖水', bishop({ items: [held(10, WAND), { pocket: 6, item: { id: 9, metadata: '', blessEffects: [{ code: HEALING, value: 9 }] } }] }), bishop({ items: [held(10, WAND), { pocket: 6, item: { id: 9, metadata: '' } }] })],
    ['music', 'music:聖水', bishop(blessed), bishop({ bless: [{ code: HEALING, value: 9 }] })],
    ['music', 'play:reforge', bishop({ reforges: [[3, 4]] }), bishop()],
  ]) {
    const { model } = trying(gear, [[id, false]]);
    const p = part(model, key);
    assert.deepEqual(values(p.after), values(part(modelOf(without), key).now), id);
    assert.deepEqual([p.changes, thing(p, `top:${id}`).on, thing(p, `top:${id}`).steps[0].label], [key === 'music' ? 3 : 1, true, '沒有']);
    assert.deepEqual(values(p.gained), values(key === 'music' ? told(p, `top:${id}`, 'values') : thing(p, `top:${id}`).values));
  }
});

test('a reforge taken off leaves nothing, and what is typed goes on that', () => {
  const p = part(trying(bishop(), [['heal:reforge', false]]).model, 'debuff');
  about(p.gained, -42, 0); // 20 x 2.1
  const more = part(trying(bishop(), [['heal:reforge', false], ['heal', true]]).model, 'debuff');
  about(thing(more, 'heal').values, 10.5, 0);
});

test('buffs are what the player has: no change to undo, and each kind says what it is worth', () => {
  const mine = ['fireDragon', 'firstDragon'];
  const p = part(modelOf(bishop(), { buffs: mine, dolls: [310] }), 'music');
  assert.deepEqual([p.changes, p.after], [0, p.now]);
  assert.deepEqual(p.sources.filter((r) => r.group === 'buffs').map((r) => [r.id, r.on, r.changed]), [['buff:potion', false, false], ['buffs:喇叭', false, false], ['buffs:精靈龍', true, false], ['buffs:卡片神諭', false, false], ['buffs:娃娃包', true, false]]);
  // What is on: with it and without. What is not: what the best of the kind would give more.
  const now = (buffs, dolls = [310]) => part(modelOf(bishop(), { buffs, dolls }), 'music').now;
  const apart = (a, b) => values(now(a).map((v, i) => v - now(b)[i]));
  for (const [id, more, less] of [['buffs:精靈龍', mine, []], ['buff:potion', [...mine, 'potion'], mine], ['buffs:喇叭', [...mine, 'bigHorn'], mine], ['buffs:卡片神諭', [...mine, 'cardLovers', 'cardChariot', 'cardSun'], mine]]) assert.deepEqual(values(thing(p, id).values), apart(more, less), id);
  assert.deepEqual(values(thing(p, 'buffs:娃娃包').values), values(now(mine).map((v, i) => v - now(mine, [])[i])));
  assert.deepEqual(values(thing(part(modelOf(bishop(), { buffs: mine }), 'music'), 'buffs:娃娃包').values), values(now(mine).map((v, i) => v - now(mine, [])[i])), 'without one: what the best would give');
});

test('one of a kind is picked in place of the other, and none by an empty choice', () => {
  const doll = { id: 'dolls', kind: '娃娃包' };
  assert.deepEqual(setKind(['potion', 'smallHorn'], '喇叭', ['bigHorn']), ['potion', 'bigHorn']);
  assert.deepEqual([setKind(['potion', doll], '娃娃包', []), setKind(['potion', doll], '喇叭', [])], [['potion'], ['potion', doll]]);
});

test('a ticked amount counts in the numbers below what the player has, an invalid one does not', () => {
  const after = (text, ids) => part(trying(bishop(), ids, typed('healing', text)).model, 'debuff');
  about(after('10', [['healing', true]]).gained, 12.6, 29);
  assert.deepEqual(after('10', []).gained.filter(Boolean), []);
  assert.deepEqual(after('-1', [['healing', true]]).gained.filter(Boolean), []);
  const both = after('10', [['healing', true], ['heal', true]]);
  about(both.gained, 23.6, 29); // 131 x 2.2 - 126 x 2.1
  about(thing(both, 'heal').values, 11, 0); // beside all else that is ticked
  assert.equal(both.changes, 2);
});

test('the least that raises a number counts from what is ticked', () => {
  const p = part(trying(bishop(), [['healing', true]], typed('healing', '10')).model, 'debuff');
  const plain = part(modelOf(bishop()), 'debuff');
  const all = (q) => q.steps[0].add + (q === p ? 10 : 0);
  if (p.steps[0].from === plain.steps[0].from) assert.ok(Math.abs(all(p) - all(plain)) < 1e-9);
  else assert.ok(all(p) > all(plain));
});

test('undoing one part leaves the other', () => {
  const trial = { picks: { 'top:erg': 1 }, on: ['music', 'play', 'pulse', 'healing', 'party', 'top:erg'] };
  assert.deepEqual(undoTrial(trial, 'music'), { picks: { 'top:erg': 1 }, on: ['pulse', 'healing', 'party', 'top:erg'] });
  assert.deepEqual(undoTrial(trial, 'debuff'), { picks: {}, on: ['music', 'play', 'pulse'] }, 'the scene stays');
});

test('all that counts is in one list by kind: no row of its own for what the gear has', () => {
  const { model, u } = trying(bishop({ bless: [{ code: MUSIC, value: 6 }] }), [], { buffs: ['bigHorn'] });
  for (const p of model.gains) {
    const ids = p.sources.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(p.sources.every((r) => LIMIT_KINDS.includes(r.kind)));
    for (const gainView of ['zones', 'kinds', 'amount']) {
      const html = renderSections(model, { ...u, gainTab: p.key, gainView: inView(gainView) }).gains;
      assert.deepEqual([...html.matchAll(/data-try="((?:\w+~)?top:[^"]*)"/g)].map((m) => m[1]).sort(), ids.filter((id) => id.includes('top:') && (p.key !== 'music' || gainView !== 'amount' || !/^(vivace|march)~/.test(id))).sort(), `${p.key} ${gainView}`);
      assert.deepEqual(BUFFS.filter((b) => [`data-try="buff:${b.id}"`, `<option value="${b.id}"`].some((x) => html.split(x).length === 2)).length, p.key === 'music' ? BUFFS.length : 0);
      assert.ok(!html.includes('已經有的') && !html.includes('還沒有的'));
    }
  }
  const html = renderSections(model, { ...u, gainTab: 'music', gainView: inView('zones') }).gains;
  assert.ok(Math.max(...['data-try="buff:potion"', 'data-try="buff:bigHorn"'].map((x) => html.indexOf(x))) < html.indexOf('>可提升'), 'the buffs stay in one place, on or not');
});

test('what is known only by what the gear has can be taken off, and nothing more', () => {
  const [row] = fixedRows([{ id: 'music:樂器', name: '樂器', text: '+14%', values: [14, 0] }]);
  assert.deepEqual([row.kind, row.at, row.atMost, row.steps.map((s) => s.label)], ['武器', 1, true, ['沒有', '+14%']]);
  const own = bishop({ instrument: { fireEffects: [{ code: MUSIC, value: 14 }] } });
  const p = part(modelOf(own), 'music');
  assert.equal(thing(p, 'top:music:聖火').steps[1].label, '+14%');
  const off = part(trying(own, [['music:聖火', false]]).model, 'music');
  assert.deepEqual(values(off.after), values(part(modelOf(bishop()), 'music').now));
  assert.deepEqual(values(told(p, 'top:music:聖火', 'click')), values(off.gained));
});

test('the card tells what is tried, and shows one part at a time', () => {
  const { html } = trying(bishop({ bless: [{ code: MUSIC, value: 6 }] }), [['music:聖水', false]], { buffs: ['potion'] });
  assert.ok(html('music').includes('<output>沒有</output>'));
  assert.match(html('music'), /<tr role="row"><th[^>]*><div class="g-named"><label class="g-thing"><input type="checkbox" data-try="buff:potion" checked/);
  const undo = (key) => /data-act="gain-undo"( disabled)?/.exec(html(key))[1];
  assert.deepEqual([undo('music'), undo('debuff')], [undefined, ' disabled']);
  assert.ok(!html('music').includes('gain-save') && !html('debuff').includes('data-try="music'));
  assert.ok(!modelOf(bishop({ items: [held(10, WAND)] })).gains.some((p) => p.key === 'music'));
});

/** Tables with what healing-limits.js asks for, and a gear short of everything. */
const limitTables = tables({
  arcana: [{ class_id: 2, local_name: '聖詠者' }], arcana_level: [{ class_id: 2, arcana_level: 10, var1: 10, var5: 7, description: '' }],
  arcana_awakening_level: [{ awakening_level: 1, exp: 100 }, { awakening_level: 2, exp: 0 }], arcana_awakening_bonus: [1, 2, 3].map((n) => ({ class_id: 2, awakening_level: n, healing: n * 40 })),
  skill_rank: [rank(30006, 15, { var1: 78, var2: 5, var3: 91 }), rank(30008, 15, { var1: 205, var9: 227 }), rank(59000, 15, { var1: 800, var2: 7 }), rank(59001, 15, { var1: 500, var2: 3 }), rank(59009, 15, { var6: 180000, var11: 0.005, var12: 0.001, var15: 500 })],
  metalware_ability: [{ ...reforge(1, 'SkillVar1:30006', 1), initial_value: 25 }, reforge(2, 'SkillVar1:30008', 2.5)].map((r) => ({ ...r, limit_break: 1, base_max_level: 20, base_max_level_acc: 3 })),
  erg_weapon_ability: [{ weapon_set_id: 20, is_dark: 0, erg_type_id: 1, erg_level: 50, base_var1: 20, add_var3: 20 }, { weapon_set_id: 20, is_dark: 0, erg_type_id: 1, erg_level: 40, base_var1: 15, add_var3: 12 }, { weapon_set_id: 20, is_dark: 1, erg_type_id: 1, erg_level: 50, base_var1: 25 }],
  optionset: [{ optionset_id: 21600, local_name: '慈悲的' }, { optionset_id: 7, local_name: '別的' }, { optionset_id: 73004, description: '救贖的迴聲恢復量增加{0}%(上限10%)', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.01, 59001, 14, 100);' }],
});
const TOTEM = 5160467;
const COIN = 5160412;
const short = ({ holy = 59, totems = [[TOTEM, 10]], erg = 40, body = {}, levels = [19, 3, 3], relic = 3 } = {}) => {
  const gear = character(2, [held(10, WAND, erg ? `IMEET:1:1;IMEEL:2:${erg};IMEWSI:2:20;` : ''),
    { pocket: 5, item: { id: 8, metadata: '', upgradeEffects: [{ code: MAGIC, value: 100 }], blessEffects: [{ code: HEALING, value: holy }], ...(levels[0] && { metalware: [{ id: 1, level: levels[0] }] }), ...body } },
    ...levels.slice(1).map((level, i) => ({ pocket: 16 + i, item: { id: 9, metadata: '', ...(level && { metalware: [{ id: 1, level }] }) } })),
    ...(relic ? [{ pocket: 32, item: { id: 3600007, metadata: 'IMROM:4:73004;', relicEffects: [{ code: 1, value: relic }] } }] : [])], { ranks: RANKS, arcanaLevel: 10 });
  gear.profile.multiClass.classes[0].awakeningExp = 0;
  gear.totems = totems && totems.map(([id, value]) => ({ item: { id, metadata: `IMITHE:f:${value};` } }));
  Object.assign(gear.panel, { parts: { int: [0, 0, 0, 0, 0, 0], base: { mana: 0 } }, limits: { int: 950 } });
  return gear;
};
const limited = (gear, ids = [], ui = {}) => {
  const u = { ...freshUi(), gains: SOME, buffs: [], dolls: [], isOpen: () => true, trial: ids.reduce((t, [id, on]) => turn(t, id, on), START_TRIAL), ...ui };
  const model = buildModel(gear, limitTables, u);
  const p = part(model, 'debuff');
  assert.ok(!p.now.includes(null), `every number is there: ${p.missing}`);
  return { p, u, tops: p.sources.filter((r) => r.group === 'top' && !r.atMost), full: p.sources.filter((r) => r.atMost).map((r) => r.name), html: renderSections(model, u).gains };
};

test('what is not at its most: ticked, the numbers are those of the same gear with the most of it', () => {
  for (const [id, more] of [
    ['top:healing:聖水', { holy: 80 }], ['top:healing:布里萊赫的硬幣', { totems: [[TOTEM, 10], [COIN, 20]] }], ['top:heal:reforge', { levels: [20, 3, 3] }],
    ['top:erg', { erg: 50 }], ['top:relic:echo', { relic: 10 }],
  ]) assert.deepEqual(values(limited(short(), [[id, true]]).p.after), values(limited(short(more)).p.now), id);
  assert.deepEqual(values(limited(short({ levels: [19, 0, 0] }), [['top:heal:reforge', true]]).p.after), values(limited(short({ levels: [20, 3, 3] })).p.now), 'a new line starts with what its first level gives');
});

test('the totem of the healing and the coin are told apart, each with its own most', () => {
  const { p, tops, full } = limited(short({ totems: [[TOTEM, 10], [COIN, 3]] }));
  assert.equal(thing(p, 'top:healing:治癒圖騰').text, '+10%');
  assert.equal(tops.find((r) => r.id === 'top:healing:布里萊赫的硬幣').text, '+3%，最高 +20%');
  assert.ok(full.includes('治癒圖騰') && !tops.some((r) => r.id === 'top:healing:治癒圖騰'));
  // A code from before the totems were read tells nothing about them, so the player picks.
  const old = short(); delete old.totems;
  const untold = limited(old).p.sources.filter((r) => r.kind === '圖騰與護身符');
  assert.deepEqual(untold.map((r) => [r.from, r.steps[r.at].label, r.details[0].lines]), Array(3).fill(['沒讀到', '沒讀到', [['', '沒讀到']]]));
});

test('the levels of the reforge go to 20, and past that with a broken limit', () => {
  const row20 = thing(limited(short(), [['top:heal:reforge', true]]).p, 'top:heal:reforge');
  assert.deepEqual([row20.steps[row20.place].label, row20.unit], ['26 級', '級']);
  assert.ok(row20.text.includes('25 級 +97 → 26 級 +98') && row20.note.includes('突破'));
  const id = 'top:heal:reforge';
  const last = (levels) => { const r = thing(limited(short({ levels })).p, id); return [r.steps[r.cap].label, r.steps.at(-1).label, r.atMost]; };
  assert.deepEqual([last([19, 3, 3]), last([20, 3, 3]), last([22, 3, 3]), last([25, 4, 4])], [['26 級', '33 級', false], ['26 級', '33 級', true], ['28 級', '33 級', true], ['33 級', '33 級', true]]);
  // One level at a time to the end, each like a gear with those levels: the large item goes first past its cap too.
  let trial = START_TRIAL;
  for (const levels of [[20, 3, 3], [21, 3, 3], [22, 3, 3], [23, 3, 3], [24, 3, 3], [25, 3, 3], [25, 4, 3], [25, 4, 4]]) {
    trial = stepBy(trial, thing(limited(short(), [], { trial }).p, id), 1);
    assert.deepEqual(values(limited(short(), [], { trial }).p.after), values(limited(short({ levels })).p.now), String(levels));
  }
  assert.equal(stepBy(trial, thing(limited(short(), [], { trial }).p, id), 1), trial, 'and no further');
  const arrow = (levels, t = START_TRIAL) => new RegExp(`data-step="${id}\\|1"[^>]*class="g-over"`).test(limited(short({ levels }), [], { trial: t }).html);
  assert.deepEqual([arrow([19, 3, 3]), arrow([20, 3, 3]), arrow([22, 3, 3]), arrow([19, 3, 3], trial)], [false, true, true, false], 'the arrow is red when what comes next needs a broken limit');
  const past = limited(short({ levels: [25, 4, 4] }));
  assert.ok(!past.tops.some((r) => r.id === 'top:heal:reforge') && past.full.some((n) => n.includes('細工')));
});

test('the awakening goes as far as there are levels, not as far as the bonus table', () => {
  assert.equal(limited(short()).tops.find((r) => r.id === 'top:healing:秘法覺醒').steps.at(-1).raises[0]['healing:秘法覺醒'], 8 - 4);
});

test('the prefix of the body armour is told with what it takes the place of', () => {
  const of = (body) => limited(short({ body }));
  assert.ok(!of({}).tops.find((r) => r.id === 'top:healing:慈悲的').note.includes('換掉'));
  assert.ok(of({ enchantPrefix: 7 }).tops.find((r) => r.id === 'top:healing:慈悲的').note.includes('會換掉「別的」'));
  const worn = { enchantPrefix: 21600, prefixEffects: [{ code: HEALING, value: 10 }] };
  assert.ok(of(worn).full.some((n) => n.includes('慈悲的')));
  const mine = thing(of(worn).p, 'top:healing:魔力賦予');
  assert.deepEqual(values(limited(short({ body: worn }), [], { trial: stepBy(START_TRIAL, mine, -1) }).p.after), values(of({}).p.now), 'and can be taken off');
});

test('the list is by the number the player picks, and does not move while things are ticked or typed', () => {
  const order = (html) => [...html.matchAll(/data-try="(top:[^"]+)"/g)].map((m) => m[1]);
  const plain = limited(short());
  const amount = { gainView: inView('amount') };
  const by = (column) => order(limited(short(), [], { ...amount, gainColumn: { debuff: column } }).html).filter((id) => !thing(plain.p, id).atMost);
  for (const column of [0, 3]) {
    const worth = by(column).map((id) => limited(short(), [[id, true]]).p.gained[column]);
    assert.deepEqual(worth, [...worth].sort((a, b) => b - a));
  }
  assert.equal(by(3)[0] === 'top:heal:rune', false);
  assert.notDeepEqual(by(0), by(3));
  const rising = (html) => order(html).filter((id) => !thing(plain.p, id).atMost);
  assert.deepEqual(rising(limited(short(), [['top:heal:rune', true], ['healing:聖水', false], ['heal', true]], { ...amount, ...typed('heal', '50') }).html), by(0));
  const listed = limited(short(), [], amount).html;
  assert.ok(listed.includes('依哪個數字排') && listed.includes('已達上限</span>'));
  assert.match(listed, /特殊改造.*?推定/s);
  const back = { ...START_TRIAL, on: ['top:healing:聖水', 'top:heal:rune'], picks: { 'top:healing:聖水': 0, 'top:heal:rune': 0 } };
  assert.deepEqual(rising(limited(short(), [], { ...amount, trial: back }).html), by(0), 'nor while a lower step is picked');
});

test('a row can stop at any step on the way, and gives what the same gear with that much has', () => {
  const at = (gear, id, back, ticked = true) => {
    const row = limited(gear).tops.find((r) => r.id === id);
    let trial = ticked ? tryOut(START_TRIAL, id, true) : START_TRIAL;
    for (let i = 0, r = { ...row, place: ticked ? row.cap : row.at }; i < Math.abs(back); i++) { trial = stepBy(trial, r, Math.sign(-back)); r = { ...r, place: trial.on.includes(id) ? trial.picks[id] : r.at }; }
    return limited(gear, [], { trial });
  };
  const now = (more) => values(limited(short(more)).p.now);
  for (const [id, back, more] of [
    ['top:healing:聖水', 10, { holy: 70 }], ['top:healing:聖水', 20, { holy: 60 }], ['top:healing:聖水', 30, { holy: 50 }], ['top:healing:聖水', 99, { holy: 0 }], ['top:healing:布里萊赫的硬幣', 5, { totems: [[TOTEM, 10], [COIN, 15]] }], ['top:relic:echo', 4, { relic: 6 }],
  ]) assert.deepEqual(values(at(short(), id, back).p.after), now(more), `${id} ${back}`);
  // Reforges: the armour first, then one accessory after the other, whose new line starts high.
  const bare = short({ levels: [18, 0, 0] });
  for (const [back, levels] of [[0, [20, 3, 3]], [3, [20, 3, 0]], [5, [20, 1, 0]], [6, [20, 0, 0]], [7, [19, 0, 0]], [9, [17, 0, 0]], [25, [1, 0, 0]], [99, [0, 0, 0]]]) assert.deepEqual(values(at(bare, 'top:heal:reforge', back).p.after), now({ levels }), levels.join());
  // A step ticks the row, so the numbers above follow at once.
  const { p, html } = at(short(), 'top:healing:聖水', -11, false);
  assert.deepEqual([p.changes, thing(p, 'top:healing:聖水').text], [1, '+59% → +70%']);
  assert.match(html, /data-step="top:healing:聖水\|-1"[^>]*>.*?<\/button><output>\+70%<\/output><button[^>]*data-step="top:healing:聖水\|1"/);
  const lowest = at(short(), 'top:healing:聖水', 99, false).html;
  assert.match(lowest, /data-step="top:healing:聖水\|-1"[^>]*aria-disabled="true"/);
});

test('what is at its most can be taken down too, and up again', () => {
  const gear = short({ totems: [[TOTEM, 10]] });
  const first = thing(limited(gear).p, 'top:healing:治癒圖騰');
  assert.deepEqual([first.atMost, first.place, first.values.every((v) => v === 0)], [true, 10, true]);
  let trial = START_TRIAL;
  const press = (by) => { trial = stepBy(trial, thing(limited(gear, [], { trial }).p, 'top:healing:治癒圖騰'), by); return limited(gear, [], { trial }); };
  press(-1); press(-1);
  const down = press(-1);
  assert.deepEqual([down.p.changes, thing(down.p, 'top:healing:治癒圖騰').text], [1, '+10% → +7%']);
  assert.deepEqual(values(down.p.after), values(limited(short({ totems: [[TOTEM, 7]] })).p.now));
  assert.ok(thing(down.p, 'top:healing:治癒圖騰').values[0] < 0);
  assert.ok(thing(down.p, 'top:healing:治癒圖騰').click[0] > 0, 'and a click goes up again');
  press(1); press(1);
  const back = press(1);
  assert.deepEqual([back.p.changes, back.p.after, trial.on], [0, back.p.now, []], 'where the gear is nothing is tried');
  // The erg is two things, and several of its levels give the same.
  trial = START_TRIAL;
  const erg = short({ erg: 50 });
  const row50 = thing(limited(erg).p, 'top:erg');
  assert.deepEqual([row50.atMost, row50.steps[row50.at].label], [true, '50 級']);
  assert.deepEqual(values(limited(erg, [], { trial: stepBy(trial, row50, -1) }).p.after), values(limited(short({ erg: 40 })).p.now));
});

test('a stone goes down until the reforges behind it count, and up until they are more than it', () => {
  const steps = (level, worn) => {
    const gear = short();
    gear.items[1].item.metalware = [{ id: 1, level: 19 }];
    gear.items[0].item.metalware = worn ? [{ id: 2, level: worn }] : [];
    gear.items.push({ pocket: 62, item: { id: 3610000, metadata: '', awakening: [{ code: 155, level, skill: 30008, var: 1 }] } });
    return thing(limited(gear).p, 'top:party:reforge');
  };
  const found = steps(19, 4);
  assert.equal(found.text, '回音石 19 級 +47.5，最高 細工 26 級 +65');
  assert.deepEqual([found.steps[0].label, found.steps[1].label, found.steps[found.at].label], ['沒有', '4 級', '19 級']);
  assert.ok(found.steps.every((s, i, all) => !i || (s.raises[0]['party:reforge'] ?? 0) > (all[i - 1].raises[0]['party:reforge'] ?? 0)), 'each step gives more');
});

/** The headings and the rows of the sources of the card, in order. */
const listOf = (html) => [...html.matchAll(/class="g-gaingroup"><th[^>]*><button[^>]*><svg.*?<\/svg><span>([^<]+)|class="g-gainkind"><th[^>]*>([^<]+)|data-try="((?:\w+~)?top:[^"]+)"/g)].map(([, zone, kind, id]) => (zone ? `# ${zone}` : kind ? `## ${kind}` : id));

test('the sources are in two zones, each by kind, or all by kind with those at their most shown or not', () => {
  const gear = short();
  const { p, html } = limited(gear);
  const zones = listOf(html);
  const [up, full] = [zones.indexOf('# 可提升'), zones.indexOf('# 已達上限')];
  assert.ok(up >= 0 && up < full);
  const top = (id) => id.startsWith('top:');
  assert.ok(zones.slice(up, full).filter(top).every((id) => !thing(p, id).atMost) && zones.slice(full).filter(top).every((id) => thing(p, id).atMost));
  const all = p.sources.filter((r) => r.group === 'top');
  assert.equal(zones.filter(top).length, all.length);
  const inKinds = (list) => { let kind; for (const x of list) if (x.startsWith('## ')) kind = x.slice(3); else if (top(x)) assert.equal(thing(p, x).kind, kind, x); };
  inKinds(zones);
  const kinds = (ui) => limited(gear, [], { gainView: inView('kinds'), ...ui }).html;
  const every = listOf(kinds());
  inKinds(every);
  const headings = every.filter((x) => x.startsWith('## ')).map((x) => x.slice(3));
  assert.deepEqual(headings, LIMIT_KINDS.filter((k) => headings.includes(k)), 'each kind once, in the same order');
  assert.equal(every.filter(top).length, all.length);
  assert.match(kinds(), /data-gainmost checked/);
  const some = kinds({ gainMost: false });
  assert.ok(!/data-gainmost checked/.test(some));
  assert.deepEqual(listOf(some).filter(top), every.filter(top).filter((id) => !thing(p, id).atMost));
  const lowered = stepBy(START_TRIAL, thing(p, 'top:healing:治癒圖騰'), -1);
  assert.ok(kinds({ gainMost: false, trial: lowered }).includes('data-try="top:healing:治癒圖騰"'), 'what is counted is never hidden');
  assert.ok(!html.includes('data-gainmost') && !html.includes('g-gainsort'));
});

/** The songs of a gear short of everything, with a second gear for some of the songs when `other` is given. */
const songGear = ({ music = 40, holy = 5, level = 4, play = 10, totem } = {}) => {
  const gear = bishop({ bless: [{ code: MUSIC, value: holy }], reforges: [[3, play]], instrument: { metadata: `IMSPUL:2:${level};` } });
  gear.items[2].item.prefixEffects = [{ code: MUSIC, value: music }];
  if (totem !== undefined) gear.totems = totem ? [{ item: { id: 5160468, metadata: `IMITMBB:f:${totem};` } }] : [];
  return gear;
};
const songsOf = (gear, trial = START_TRIAL) => part(modelOf(gear, { trial }), 'music');

test('the songs: ticked, the numbers are those of the same gear with the most of it, or with any step on the way', () => {
  const gear = songGear({ totem: 0 });
  const p = songsOf(gear);
  assert.ok(!p.now.includes(null));
  const at = (id, label) => {
    const row = thing(p, id);
    assert.ok(row, id);
    const place = label === undefined ? row.steps.length - 1 : row.steps.findIndex((s) => s.label === label);
    assert.ok(place >= 0, `${id} ${label}`);
    return songsOf(gear, forAll({ on: [id], picks: { [id]: place } }));
  };
  for (const [id, label, more] of [
    ['top:music:聖水', undefined, { holy: 7 }], ['top:music:聖水', '+3%', { holy: 3 }], ['top:music:魔力賦予', undefined, { music: 46 }], ['top:music:魔力賦予', '+20%', { music: 20 }],
    ['top:music:圖騰', undefined, { totem: 5 }], ['top:music:圖騰', '+2%', { totem: 2 }],
  ]) {
    const made = at(id, label);
    assert.deepEqual(values(made.after), values(songsOf(songGear({ totem: 0, ...more })).now), `${id} ${label}`);
    assert.notDeepEqual(values(made.after), values(p.now), `${id} does something`);
    assert.equal(made.changes, id.endsWith('圖騰') ? 1 : 3);
  }
  const untold = songsOf(songGear()).sources.filter((r) => r.kind === '圖騰與護身符');
  assert.deepEqual(untold.map((r) => [r.from, r.steps[r.at].label, r.details[0].lines]), Array(3).fill(['沒讀到', '沒讀到', [['', '沒讀到']]]), 'an old code tells nothing about the totems');
});

test('the reforges of the speeds are of the shoes and the accessories, and count before all else', () => {
  const row_ = (id, code, name) => ({ ...reforge(id, code, 1), name, base_max_level: 3, base_max_level_acc: 3, limit_break: 1 });
  const all = tables({ ...RAW, metalware_ability: [...RAW.metalware_ability, row_(7, 'SkillVar5:53106', '進行曲徒步移動速度'), row_(8, 'SkillVar5:53103', '活潑板魔法施展速度')] });
  const of = (reforges, trial = START_TRIAL) => part(buildModel(bishop({ reforges }), all, { ...freshUi(), buffs: [], dolls: [], trial }), 'music');
  const p = of([[7, 2]]);
  for (const [id, key, now] of [['top:song:reforge:marchMove', 'marchMove', '2 級'], ['top:song:reforge:vivaceCast', 'vivaceCast', '沒有']]) {
    const r = thing(p, id, key.slice(0, -4));
    assert.deepEqual([r.kind, r.steps[r.at].label, r.steps[mostOf(r)].label, r.steps.at(-1).label], [key === 'marchMove' ? '進行曲裝備' : '活潑板裝備', now, '9 級', '12 級']);
    assert.deepEqual(p.columns.filter((c, i) => r.click[i]).map((c) => c.key), [key]);
  }
  const pick = (level) => of([[7, 2]], pickStep(START_TRIAL, thing(p, 'top:song:reforge:marchMove', 'march'), level)).after;
  for (const level of [0, 3, 9]) assert.deepEqual(values(pick(level)), values(of(level ? [[7, level]] : []).now), String(level));
});

test('how often a performance comes is as 普洛貓 has it, and sure from 120 or 350', () => {
  assert.deepEqual(chancesOf(60, 0), [68.36, 8.45, 23.19]); // an answer of the bot, 2026-12-26
  assert.deepEqual([chancesOf(120, 350), chancesOf(0, 350)], [[100, 0, 0], [0, 100, 0]]);
  for (const sums of [[0, 0], [119, 0], [30, 200]]) assert.ok(Math.abs(chancesOf(...sums).reduce((n, v) => n + v, 0) - 100) < 1e-9);
});

test('how often 天籟 comes and how long a song lasts follow what is tried on the gear of the song', () => {
  const row_ = (id, code, name, most, more = {}) => ({ ...reforge(id, code, 1), name, base_max_level: most, base_max_level_acc: 3, limit_break: 1, ...more });
  const all = tables({ ...RAW, metalware_ability: [...RAW.metalware_ability, row_(7, 'SkillVar3:10006', '天籟之音演奏比例', 6), row_(8, 'SkillVar3:53101', '戰場的序曲持續時間', 5, { initial_value: 5000, value_per_level: 5000, standard: 0.001 })] });
  const of = (reforges, trial = START_TRIAL) => part(buildModel(bishop({ reforges }), all, { ...freshUi(), buffs: [], dolls: [], trial }), 'music');
  const told = (p, metric, key = 'after') => p.perform.find((r) => r.metric === metric)[key];
  const p = of([[7, 2], [8, 1]]);
  const ratio = thing(p, 'top:song:reforge:battleRatio');
  assert.deepEqual([ratio.steps[mostOf(ratio)].label, ratio.steps.at(-1).label], ['12 級', '16 級'], 'the instrument goes from 6 to 8, the accessories from 3 to 4');
  assert.deepEqual(p.perform.map((r) => r.after.length), p.perform.map(() => p.columns.length));
  assert.ok([p.now, p.after, p.gained, ...p.sources.flatMap((r) => [r.values, r.click])].filter(Boolean).every((list) => list.length === p.columns.length));
  for (const [id, metric, reforges] of [['top:song:reforge:battleRatio', 'wonder', (n) => [[7, n], [8, 1]]], ['top:song:reforge:battleHold', 'seconds', (n) => [[7, 2], [8, n]]]]) {
    const row = thing(p, id);
    assert.deepEqual([row.kind, row.steps[row.at].label], ['戰場裝備', metric === 'wonder' ? '2 級' : '1 級']);
    const made = of([[7, 2], [8, 1]], pickStep(START_TRIAL, row, 4));
    const same = of(reforges(4));
    assert.ok(Math.abs(told(made, metric)[0] - told(same, metric)[0]) < 1e-9, id);
    assert.deepEqual(told(made, metric).slice(1), told(p, metric).slice(1), 'the other songs stay');
    assert.ok(told(made, metric, 'gained')[0] > 0 && row.click[0] > 0);
    assert.deepEqual(row.click.slice(1), row.click.slice(1).map(() => null));
    assert.deepEqual(values(made.after), values(p.after), 'no effect is changed');
  }
});

test('the sets of the songs count for their own songs', () => {
  const p = songsOf(songGear());
  const of = (id) => songsOf(songGear(), forAll({ on: [id], picks: {} })).gained;
  const raised = (id) => p.columns.filter((c, i) => of(id)[i] > 0).map((c) => c.key);
  assert.deepEqual(raised('top:song:set:battle'), ['battleMax']);
  assert.deepEqual(raised('top:song:set:march'), ['marchMove']);
  for (const r of p.sources.filter((x) => x.group === 'top' && !x.choice)) assert.deepEqual(r.click.map((v) => v !== null), p.columns.map((c) => !r.song || c.song === r.song), `${r.id} has a number for its songs`);
  assert.deepEqual(thing(p, 'top:song:set:battle').steps.map((s) => s.label), ['沒有', '+3%', '+5%']);
});

test('the songs have the same ways to list and their own undo', () => {
  const trial = ['top:music:圖騰', 'vivace~top:music:聖水', 'top:healing:聖水'].reduce((t, id) => stepBy(t, { id, at: 3, place: 3, steps: Array(9) }, -1), START_TRIAL);
  assert.deepEqual(undoTrial(trial, 'music'), { on: ['top:healing:聖水'], picks: { 'top:healing:聖水': 2 } });
  assert.deepEqual(Object.keys(undoTrial(trial, 'debuff').picks), ['top:music:圖騰', 'vivace~top:music:聖水']);
  const model = modelOf(songGear({ totem: 0 }), { trial });
  assert.deepEqual([part(model, 'music').changes, part(model, 'debuff').changes], [2, 1], 'each part counts its own');
  const html = (ui) => renderSections(model, { ...freshUi(), gainTab: 'music', isOpen: () => true, ...ui }).gains;
  assert.ok(listOf(html({ gainView: inView('zones') })).includes('# 可提升') && listOf(html()).includes('# 全部來源') && /data-step="vivace~top:music:聖水\|1"/.test(html()));
});

test('rows of two gears become one that takes both to the same amount', () => {
  const rows = (has) => { const { rows: made, oneByOne } = limitRows({ a: has }); oneByOne('a', '甲', 4); return made; };
  const [two] = joinLimits([rows(4), rows(2)]);
  assert.deepEqual([two.from, two.at, two.atMost, two.steps.at(-1).raises], ['+4%、+2%', 4, false, [{}, { a: 2 }]]);
  assert.deepEqual(two.steps.map((s) => s.label), ['沒有', '+1%', '+2%', '+3%', '現況', '+4%'], 'where they are is below the first that lowers none');
  assert.deepEqual(two.steps[1].raises, [{ a: -3 }, { a: -1 }]);
  const [odd] = joinLimits([rows(1.5), rows(2)]);
  assert.deepEqual(odd.steps.map((s) => s.label), ['沒有', '+1%', '現況', '+2%', '+3%', '+4%'], 'what only one has is no step for both');
  assert.deepEqual([joinLimits([rows(4), rows(4)])[0].atMost, joinLimits([rows(2), rows(2)])[0].at], [true, 2]);
  assert.deepEqual(joinLimits([rows(2), []])[0].steps.at(-1).raises, [{ a: 2 }, {}]);
});

test('a row starts where the gear is: the arrows go from there, the box takes it to the most and back', () => {
  const id = 'top:healing:聖水';
  const of = (trial) => thing(limited(short(), [], { trial }).p, id);
  const first = of(START_TRIAL);
  assert.deepEqual([first.steps[first.place].label, first.place, first.on, first.values.every((v) => v === 0), first.text], ['+59%', first.at, false, true, '+59%，最高 +80%']);
  const up = stepBy(START_TRIAL, first, 1);
  assert.deepEqual([of(up).text, of(up).on], ['+59% → +60%', true]);
  assert.deepEqual(stepBy(up, of(up), -1), START_TRIAL, 'back where the gear is, nothing is left of it');
  const most = tryOut(up, id, true);
  assert.equal(of(most).text, '+59% → +80%');
  assert.deepEqual(tryOut(most, id, false), START_TRIAL);
  assert.equal(stepBy(most, of(most), 1), most, 'the same at an end');
  const { html } = limited(short());
  assert.match(html, /data-try="top:healing:治癒圖騰" disabled/);
  assert.ok(!/data-try="top:healing:聖水" disabled/.test(html));
});

test('each row tells what one more click gives, whatever it is a step of', () => {
  const gear = short();
  const checkAll = (p, trial, options) => {
    for (const r of p.sources.filter((x) => x.group === 'top' && !x.choice)) {
      const last = r.place === r.steps.length - 1;
      const next = limited(gear, [], { trial: stepBy(trial, r, last ? -1 : 1), ...options }).p.after;
      assert.deepEqual(values(r.click), values(next.map((v, i) => v - p.after[i])), r.id);
    }
  };
  const { p, html } = limited(gear);
  checkAll(p, START_TRIAL);
  // Beside something else that is ticked, and from a step on the way.
  const trial = stepBy(tryOut(START_TRIAL, 'top:healing:布里萊赫的硬幣', true), thing(p, 'top:healing:聖水'), -1);
  checkAll(limited(gear, [], { trial }).p, trial);
  assert.ok(thing(p, 'top:healing:聖水').click[0] > 0);
  assert.ok(thing(p, 'top:healing:治癒圖騰').click[0] < 0, 'at the most there is only the way down');
  assert.match(html, /<td role="cell" class="g-c0 g-picked"><span data-live><b class="g-zero">0<\/b><small>\+/);
});

test('each song has a gear of its own to change, also when they are the same', () => {
  const title = (title_id, local_name, song) => ({ title_id, type: 3, local_name, effect_description: `${song}技能效果增加 8`, effect: '' });
  const all = tables({ ...RAW, title: [title(1, '戰場的序曲大師', '戰場的序曲'), title(2, '進行曲大師', '進行曲')] });
  const two = bishop({ extraSets: { active: -1, ownTitles: { titleId: 2, optionTitleId: 0 }, sets: [{ index: 0, items: [], titles: { titleId: 1, optionTitleId: 0 } }] } });
  two.profile.titles = { titleId: 2, optionTitleId: 0 };
  for (const [gear, from] of [[two, ['第 1 組', '原裝備', '原裝備']], [bishop(), Array(3).fill('目前穿著')]]) {
    const of = (trial, ui = {}) => { const u = { ...freshUi(), buffs: [], dolls: [], trial, gainTab: 'music', isOpen: () => true, ...ui }; const model = buildModel(gear, all, u); return { p: part(model, 'music'), html: renderSections(model, u).gains }; };
    const { p, html } = of(START_TRIAL);
    assert.deepEqual(p.gears, { 戰場裝備: from[0], 活潑板裝備: from[1], 進行曲裝備: from[2] });
    assert.deepEqual([...new Set(p.columns.map((c) => c.song))], SONGS);
    assert.equal(html.includes('進行曲裝備<small>原裝備</small>'), gear === two);
    assert.ok(!html.includes('<small>目前穿著</small>'), 'nothing to tell apart');
    if (gear === two) assert.deepEqual([thing(p, 'top:song:title:first').from, thing(p, 'top:song:title:first').atMost, thing(p, 'top:song:title:first', 'march').atMost], ['+8%', true, true], 'the title of the song is as good as that of all');
    let trial = START_TRIAL;
    SONGS.forEach((song, n) => {
      trial = stepBy(trial, thing(of(trial).p, 'top:music:聖水', song), 1);
      const { p: q } = of(trial);
      assert.equal(q.changes, n + 1);
      q.columns.forEach((c, i) => assert.equal(q.gained[i] > 0, SONGS.indexOf(c.song) <= n, `${song}: ${c.key}`));
    });
    assert.deepEqual([undoTrial(trial, 'music').on, undoTrial(trial, 'debuff').on], [[], trial.on]);
    assert.deepEqual(p.sources.filter((r) => r.group === 'top' && !r.song && r.values.includes(null)), [], 'what all gears share is told for all songs');
    assert.ok(!p.sources.some((r) => r.id.startsWith('march~top:instrument:')), 'the instrument does nothing for the march');
    // By how much: only what is for the song of the number.
    const ids = listOf(of(START_TRIAL, { gainView: inView('amount'), gainColumn: { music: p.columns.findIndex((c) => c.song === 'march') } }).html).filter((x) => /^[a-z]+(~|:)/.test(x));
    assert.ok(ids.some((x) => x.startsWith('march~')) && !ids.some((x) => /^(battle|vivace)~/.test(x)));
  }
});

test('the kinds are in order, the weapon before the rest of the gear', () => {
  assert.ok(LIMIT_KINDS.indexOf('武器') < Math.min(...['裝備', '戰場裝備', '稱號與才能'].map((k) => LIMIT_KINDS.indexOf(k))));
  const { html } = trying(songGear({ totem: 0 }), [], { gainView: inView('kinds') });
  const list = listOf(html('music'));
  const at = ['武器', '戰場裝備', '活潑板裝備', '進行曲裝備', '圖騰與護身符'].map((k) => list.indexOf(`## ${k}`));
  assert.ok(at.every((n, i) => n >= 0 && (!i || n > at[i - 1])), String(at));
  assert.ok(at[0] < list.indexOf('top:song:weapon') && list.indexOf('top:song:weapon') < at[1]);
});

test('the titles are picked from a list, and count with all they give, like on the same gear', () => {
  const title = (title_id, type, local_name, effect_description, effect = '') => ({ title_id, type, local_name, effect_description, effect });
  const all = tables({ ...RAW, title: [title(1, 1, '別的', '力量 10 增加'), title(2, 3, '組隊治癒大師', '治癒效果增加 20%'), title(3, 3, '戰場的序曲大師', '戰場的序曲技能效果增加 8'), title(4, 3, '音樂家', '戰場的序曲技能效果增加 8\\n活潑板技能效果增加8\\n進行曲技能效果增加 8'),
    title(5, 7, '歐哈德', '音樂增益技能效果增加11\\n聖詠者獎勵效果\\n音樂增益技能效果增加2\\n治癒效果增加20%'), title(6, 7, '馬努斯', '治癒效果增加20%'), title(7, 7, '菲莉絲', '治癒效果 10% 增加', ': : SetParamOnEquip(int, 15);'), title(8, 7, '菲莉絲', '治癒效果 10% 增加', ': : SetParamOnEquip(int, 15);')] });
  const of = (titleId, optionTitleId, trial = START_TRIAL, ui = {}) => {
    const gear = bishop(); gear.profile.titles = { titleId, optionTitleId };
    const u = { ...freshUi(), buffs: [], dolls: [], trial, isOpen: () => true, ...ui };
    const model = buildModel(gear, all, u);
    return { model, healing: part(model, 'debuff'), music: part(model, 'music'), html: renderSections(model, u).gains };
  };
  const { healing, music, html } = of(1, 7);
  const labels = (p, id) => thing(p, id).steps.map((s) => s.label);
  assert.deepEqual(labels(healing, 'top:title:first'), ['無', '別的', '組隊治癒大師（+20%）']);
  assert.deepEqual(labels(healing, 'top:title:second'), ['無', '菲莉絲（+10%）', '馬努斯（+20%）', '歐哈德（+20%）'], 'the same title once');
  assert.deepEqual(labels(music, 'top:song:title:first'), ['沒有', '+8%'], 'which title it is does not matter');
  assert.deepEqual(labels(music, 'top:song:title:second'), ['無', '菲莉絲', '歐哈德（+13%）']);
  assert.match(html, /<select class="g-choice" data-pick="top:title:second"[^>]*>.*?<option value="1" selected>菲莉絲（\+10%）・目前<\/option><option value="0">無<\/option><\/select><span aria-hidden="true" data-live>菲莉絲（\+10%）・目前<\/span>/);
  const cells = html.match(/data-pick="top:title:second".*?<\/tr>/s)[0];
  assert.ok(cells.includes('g-picked') && !cells.includes('&nbsp;'), 'no empty line below the numbers of a list');
  assert.ok(!html.includes('data-steps="top:title') && !healing.sources.some((r) => r.id === 'top:healing:稱號'));
  const pick = (p, id, place, trial) => pickStep(trial ?? START_TRIAL, thing(p, id), place);
  const pickAll = (p, id, place) => SONGS.reduce((t, song) => pickStep(t, thing(p, id, song), place), START_TRIAL);
  // 菲莉絲 has some intellect as well, which goes with it.
  for (const [place, id] of [[0, 0], [2, 6], [3, 5]]) assert.deepEqual(values(of(1, 7, pick(healing, 'top:title:second', place)).healing.after), values(of(1, id).healing.now), String(id));
  assert.deepEqual(values(of(1, 7, pickAll(music, 'top:song:title:first', 1)).music.after), values(of(4, 7).music.now));
  const one = of(3, 7).music;
  for (const [song, at, full] of [['battle', 1, true], ['vivace', 0, false], ['march', 0, false]]) { const r = thing(one, 'top:song:title:first', song); assert.deepEqual([r.steps.map((s) => s.label), r.at, r.atMost], [['沒有', '+8%'], at, full], song); }
  for (const [place, id] of [[0, 0], [1, 4]]) assert.deepEqual(values(of(3, 7, pickAll(one, 'top:song:title:first', place)).music.after), values(of(id, 7).music.now), String(id));
  const both = pick(healing, 'top:title:second', 3, pick(healing, 'top:title:first', 2));
  const made = of(1, 7, both);
  assert.deepEqual(values(made.healing.after), values(of(2, 5).healing.now));
  assert.deepEqual([made.healing.changes, made.music.changes, made.music.after], [2, 0, music.now], 'each part has its own');
  assert.deepEqual(pick(healing, 'top:title:second', 1, both).on, ['top:title:first'], 'that of the gear is nothing to try');
  assert.ok(made.html.includes('原本 菲莉絲'));
  assert.deepEqual([thing(of(2, 6).healing, 'top:title:second').atMost, thing(of(2, 6).healing, 'top:title:second').at], [true, 3], 'as good as the best one');
  assert.equal(thing(of(99, 0).healing, 'top:title:first').from, '#99');
});

test('不完美的空想王冠光環 takes 10% more off with the life barrier, worn or tried', () => {
  const all = tables({ ...RAW, arcana_level: [{ ...RAW.arcana_level[0], description: '生命的帳幕傷害減少率' }] });
  const model = (id, trial = START_TRIAL, from = all) => { const g = bishop(); g.items.push({ pocket: 16, item: { id, metadata: '' } }); return buildModel(g, from, { ...freshUi(), buffs: [], dolls: [], trial }); };
  const of = (...args) => part(model(...args), 'debuff');
  const halo = (p) => p.sources.find((r) => r.id === 'top:barrier:halo');
  const near = (a, b) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-6), `${a} ${b}`);
  const bare = of(1);
  for (const id of [3160099, 3160151]) {
    const worn = of(id);
    near(worn.now, [...bare.now.slice(0, -1), bare.now.at(-1) + 10]);
    assert.deepEqual([halo(worn).from, halo(worn).place, halo(worn).details[0].lines[0][1]], ['+10%', 1, '目前穿著']);
    near(of(id, pickStep(START_TRIAL, halo(worn), 0)).after, bare.now);
  }
  assert.deepEqual([halo(bare).from, halo(bare).steps.map((s) => s.label)], ['沒有', ['沒有', '+10%']]);
  near(of(1, tryOut(START_TRIAL, 'top:barrier:halo', true)).after, of(3160099).now);
  const group = (id) => model(id).party[1].groups[0];
  assert.ok(group(3160099).makeup.find((m) => m.name === '生命的帳幕傷害減少率').parts.some(([name, v]) => name === '不完美的空想王冠光環' && v === 10));
  assert.ok(!group(1).makeup.find((m) => m.name === '生命的帳幕傷害減少率').parts.some(([name]) => name === '不完美的空想王冠光環'));
  assert.equal(halo(of(3160099, START_TRIAL, data)), undefined, 'not without the life barrier');
});

test('the life barrier has a column of its own once the arcana has it', () => {
  const all = tables({ ...RAW, arcana_level: [{ ...RAW.arcana_level[0], description: '生命的帳幕傷害減少率' }] });
  const of = (more, ui = {}) => { const model = buildModel(bishop(more), all, { ...freshUi(), buffs: [], dolls: [], ...ui }); return { model, p: part(model, 'debuff') }; };
  const { model, p } = of({});
  const last = p.columns.at(-1);
  assert.deepEqual([last.name, last.full, last.unit], ['減傷率', '生命的帳幕傷害減少率', '%']);
  assert.equal(Math.round(p.now.at(-1) * 100) / 100, model.party[1].groups[0].rows.find((r) => r.key === 'barrier:none').values[0]);
  const more = of({ bless: [{ code: HEALING, value: 10 }] }).p.now.at(-1);
  assert.ok(more > p.now.at(-1));
  assert.deepEqual(values([thing(of({}, typed('healing', '10')).p, 'healing').values.at(-1)]), values([more - p.now.at(-1)]));
  const html = renderSections(model, freshUi()).gains;
  assert.match(html, /<th[^>]*>減傷率<button type="button" class="g-info" aria-label="生命的帳幕傷害減少率" data-tip="生命的帳幕傷害減少率">/);
  assert.match(html, /<td role="cell">[\d.]+%<\/td><\/tr>/);
});

test('what the gear has and the most there is have columns of their own', () => {
  const html = limited(short()).html.split('修改前後')[0];
  const cells = (id) => [...html.split(`data-try="${id}"`)[1].split('</tr>')[0].matchAll(/class="g-lim">(.*?)<\/td>/g)].map((m) => m[1]);
  assert.match(html, /class="g-lim">現在<\/th><th[^>]*>最高<\/th>/);
  assert.deepEqual(cells('top:healing:聖水'), ['+59%', '+80%']);
  assert.deepEqual(cells('top:healing:治癒圖騰'), ['+10%', '+10%']);
  assert.deepEqual(cells('top:heal:reforge'), ['25 級<small>+97</small>', '26 級<small>+98</small>']);
  assert.deepEqual(cells('top:healing:慈悲的'), ['沒有', '+10%']);
  assert.deepEqual(cells('top:erg'), ['40 級<small>+12%、回復量 +15</small>', '50 級<small>+20%、回復量 +20</small>']);
  const moved = limited(short(), [['top:healing:聖水', true]]).html;
  assert.match(moved.split('data-try="top:healing:聖水"')[1], /class="g-lim">\+59%<\/td><td[^>]*>\+80%/, 'they stay while the row is moved');
  const widths = [...html.matchAll(/<tr role="row"[^>]*>(.*?)<\/tr>/gs)].map((m) => [...m[1].matchAll(/<t[hd]\b([^>]*)>/g)].reduce((n, [, a]) => n + Number(/colspan="(\d+)"/.exec(a)?.[1] ?? 1), 0));
  assert.equal(new Set(widths).size, 1, 'each row has a cell for each column');
  assert.ok(html.indexOf('data-step="top:healing:聖水|-1"') > html.indexOf('class="g-lim">+80%'), 'the buttons come after both');
  assert.match(html, /<small class="g-told">\+59%，最高 \+80%<\/small>/, 'told by the name on a narrow card only');
  const typedRow = html.split('data-try="heal"')[1].split('</tr>')[0];
  assert.match(typedRow, /class="g-lim">\+97<\/td><td role="cell" class="g-lim">—</);
});

test('each source tells where it comes from, place by place, those without it too', () => {
  const { p, html } = limited(short({ totems: [[TOTEM, 10]] }));
  const lines = (id) => thing(p, id).details.map((d) => d.lines);
  assert.deepEqual(lines('top:healing:聖水'), [[['頭', '沒有裝備'], ['衣服', '+59%'], ['手', '沒有裝備'], ['腳', '沒有裝備'], ['魔杖', '沒有'], ['副手', '沒有裝備'], ['左飾品', '沒有'], ['右飾品', '沒有']]]);
  assert.deepEqual(lines('top:heal:reforge'), [[['衣服', '19 級 +43'], ['左飾品', '3 級 +27'], ['右飾品', '3 級 +27'], ['回音石', '沒有']]]);
  assert.deepEqual([lines('top:relic:echo')[0][0][1], lines('top:healing:布里萊赫的硬幣')[0]], ['+3%', [['', '沒有']]]);
  assert.match(html, /aria-describedby="gear-tip-top:healing:聖水">.*?<dt>衣服<\/dt><dd>\+59%<\/dd>/s);
  for (const r of p.sources.filter((x) => x.group === 'top')) assert.ok(r.details.length, `${r.id} tells it`);
  // The set of a song: the items that have it.
  const song = songsOf(songGear({ totem: 0 }));
  const setLines = (set) => thing(song, `top:song:set:${set}`, set).details[0].lines;
  assert.deepEqual(setLines('battle').map(([name, much]) => [name, much.slice(0, 3)]), [['熾天使歌唱手部裝飾', '+5%'], ['特別吟遊詩人浪漫長版服裝', '+3%'], ['特別吟遊詩人浪漫短版服裝', '+3%']]);
  assert.deepEqual([setLines('vivace')[0][0], setLines('march').length], ['吟遊詩人浪漫假髮與帽子', 2]);
  for (const [set, items] of Object.entries(SONG_SET_ITEMS)) for (const [name, ids] of items) for (const id of ids) assert.ok(songSetValue(set, id), `${name} ${id}`);
  // Songs of one gear are told once, by all of its places.
  const music = thing(songsOf(songGear({ totem: 0 })), 'top:music:聖水').details;
  assert.deepEqual([music.length, music[0].name, music[0].lines.find(([where]) => where === '手')], [1, '', ['手', '+5%']]);
});

test('the songs say so when the code tells nothing about the farm', () => {
  const told = (gear) => modelOf(gear).party.find((p) => p.key === 'music').groups.map((g) => g.missing.some((m) => m.includes('農場')));
  assert.deepEqual([told(bishop()), told(bishop({ farm: [] }))], [[true], [false]], 'an empty farm was read');
});

test('how far a reforge goes with a broken limit', () => {
  // LimitBreakMaxLevel of the client's ItemNewMetalWare.xml, for a most of 1 to 20.
  const client = [2, 3, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15, 17, 18, 19, 20, 22, 23, 24, 25];
  assert.deepEqual(client.map((_, i) => brokenMost({ limit_break: 1 }, i + 1)), client);
  assert.equal(brokenMost({ limit_break: 1 }, 0), 0, 'a place that takes none');
  assert.equal(brokenMost({}, 20), 20, 'not one that cannot be broken');
});

test('above the list: the numbers now, those after the changes and the difference, each in a row', () => {
  const rows = (ids) => { const { p, html } = limited(short(), ids); return { p, rows: [...html.split('</thead>')[0].matchAll(/rowheader">([^<]+)<\/th>(.*?)<\/tr>/gs)].map(([, name, cells]) => [name, cells.match(/<b[^>]*>([^<]*)/)?.[1]]) }; };
  assert.deepEqual(rows([]).rows.map(([name]) => name), ['現況', '修改後', '增減']);
  assert.equal(rows([]).rows[2][1], '0');
  assert.match(rows([['top:healing:聖水', true]]).rows[2][1], /^\+\d/);
});

test('an amount goes one step at a time', () => {
  for (const [id, text, by, to] of [['heal', '5', 1, '6'], ['heal', '1', -1, '0'], ['heal', '0', -1, '0'], ['heal', '0', 1, '1'], ['int', '0', 1, '100'], ['heal', '', 1, '1'], ['heal', '1000', 1, '1000'], ['party', '2.5', 1, '3'], ['healing', '1.5', 1, '2'], ['healing', '1.5', -1, '1'], ['magic', '100', 1, '200'], ['magic', '150', -1, '100'], ['int', 'x', -1, '100'], ['instrument', '0', 1, '0.1'], ['instrument', '0.2', 1, '0.3'], ['instrument', '0.3', -1, '0.2'], ['instrument', '1.25', 1, '1.3'], ['instrument', '0.1', -1, '0']])
    assert.equal(stepAmount(id, text, by), to, `${id} ${text} ${by}`);
  assert.match(renderSections(modelOf(bishop()), { ...freshUi(), gainTab: 'music' }).gains, /戰場、活潑板攻擊加成<\/label>.*?同樂器特殊改造、樂器品質/s);
  assert.match(limited(short()).html, /data-gainstep="heal\|-1".*?<input type="number"[^>]*data-gain="heal"[^>]*><\/span><button[^>]*data-gainstep="heal\|1"/s);
});

test('several values of what the gear has are one below the other, and the icon tells which is which', () => {
  const own = bishop({ items: [held(10, WAND, '', { blessEffects: [{ code: HEALING, value: 100 }, { code: 281, value: 30 }] })] });
  const u = { ...freshUi(), isOpen: () => true };
  const line = renderSections(modelOf(own, u), u).gains.split('data-try="healing"')[1].split('</tr>')[0];
  const [, first, second] = /class="g-lim">([\d.]+%)<small>([\d.]+%)<\/small><\/td>/.exec(line);
  assert.equal(parseFloat(first) - parseFloat(second), 30);
  assert.ok(line.includes(`<dd>${first}</dd>`) && line.includes(`<dd>${second}</dd>`));
});

test('the special upgrade goes as far as the weapon can, and is no row for one that has none', () => {
  const most = (id, pocket) => { const m = modelOf(bishop({ items: [held(10, pocket === 10 ? id : WAND), held(11, pocket === 11 ? id : HARP)] })); return part(m, pocket === 10 ? 'debuff' : 'music').sources.find((r) => r.name === '特殊改造')?.steps.at(-1).label ?? null; };
  assert.deepEqual([1650001, 1650005, 1650002, 1650003, 1650006, 40090, 1650004].map((id) => most(id, 10)), ['8 階', '8 階', '7 階', '7 階', '7 階', null, null]);
  assert.deepEqual([1080048, 1080065, 45145, 40779, 41364, 41072].map((id) => most(id, 11)), ['8 階', '8 階', '7 階', null, null, null]);
});

/** A gear with these in its hands, and the page after steps of its card were picked: [[id, label]]. */
const armed = (wand, instrument = held(11, HARP), more = {}) => { const gear = bishop({ items: [wand, instrument, { pocket: 6, item: { id: 9, metadata: '', blessEffects: [{ code: INT, value: 1000 }, { code: MAGIC, value: 500 }] } }] }); return Object.assign(gear, more); };
const chosen = (gear, key, picks, ui = {}) => {
  let trial = START_TRIAL;
  const made = () => modelOf(gear, { trial, isOpen: () => true, ...ui });
  for (const [id, label] of picks) for (const song of ofSongs(id).length > 1 ? SONGS : [SONGS[0]]) { const r = thing(part(made(), key), id, song); trial = pickStep(trial, r, r.steps.findIndex((s) => s.label === label)); }
  const model = made();
  return { p: part(model, key), trial, html: renderSections(model, { ...freshUi(), trial, isOpen: () => true, gainTab: key, ...ui }).gains };
};
const [HEAL_UP, PARTY_UP] = [(value) => ({ code: 281, value }), (value) => ({ code: 282, value })];
const WU = (magic) => `WU:s:000000320000${magic};`;
const LIBERATOR = held(10, WAND, `${WU('1c')}IMRBT:1:7;IMRBV:f:112;EHLV:4:8;EHTY:2:512;`, { special: { type: 512, level: 8 }, blessEffects: [{ code: HEALING, value: 9 }], metalware: [{ id: 2, level: 7 }], upgradeEffects: [HEAL_UP(20), PARTY_UP(10)] });

test('another wand: the numbers are those of the same gear with it, what it cannot have left out', () => {
  const kept = { blessEffects: LIBERATOR.item.blessEffects, metalware: LIBERATOR.item.metalware };
  const savior = held(10, 1650002, `${WU('1c')}IMRBT:1:7;IMRBV:f:84;`, { ...kept, special: { type: 512, level: 7 }, upgradeEffects: [HEAL_UP(5), PARTY_UP(5)] });
  const plain = held(10, 40090, '', kept);
  for (const [name, wand] of [['暗夜使者救贖者', savior], ['一般治癒魔杖', plain]]) {
    const { p } = chosen(armed(LIBERATOR), 'debuff', [['top:weapon', name]]);
    const real = part(modelOf(armed(wand)), 'debuff').now;
    assert.deepEqual([values(p.after), p.changes], [values(real), 1], name);
    assert.deepEqual(values(thing(p, 'top:weapon').values), values(real.map((v, i) => v - p.now[i])), 'the row is worth the whole of it');
    assert.ok(p.gained[0] < 0);
    assert.ok(!p.sources.some((r) => name === '一般治癒魔杖' && /聚能|特殊改造|武器品質/.test(r.name)), 'nothing to raise that it cannot have');
  }
  // And up from a plain one: the most of what comes with the new wand, nothing of what the old one never had.
  const up = held(10, WAND, `${WU('1e')}IMRBT:1:7;IMRBV:f:112;`, { ...kept, upgradeEffects: [HEAL_UP(30)] });
  assert.deepEqual(values(chosen(armed(plain), 'debuff', [['top:weapon', '靈魂解放者']]).p.after), values(part(modelOf(armed(up)), 'debuff').now));
});

test('the upgrades of a wand are picked by themselves, those of the gear first', () => {
  const other = (...upgradeEffects) => part(modelOf(armed(held(10, WAND, LIBERATOR.item.metadata, { ...LIBERATOR.item, metadata: LIBERATOR.item.metadata, upgradeEffects }))), 'debuff').now;
  const { p, html } = chosen(armed(LIBERATOR), 'debuff', [['top:weapon:upgrade', '組隊 +30']]);
  const r = thing(p, 'top:weapon:upgrade');
  assert.deepEqual(r.steps.map((s) => s.label), ['組隊 +30', '治癒 +10、組隊 +20', '治癒 +30', '治癒 +20、組隊 +10'], 'that of the gear once');
  assert.deepEqual([values(p.after), values(r.values)], [values(other(PARTY_UP(30))), values(p.gained)]);
  assert.ok(p.gained[0] < 0 && p.gained[1] > 0);
  assert.match(html, /data-pick="top:weapon:upgrade"[^>]*><option value="3">治癒 \+20、組隊 \+10・目前<\/option>/);
  assert.match(html, /data-pick="top:weapon"[^>]*><option value="2" selected>靈魂解放者・目前<\/option>/);
  // Of another wand the first one is no upgrade of the gear.
  const swapped = chosen(armed(held(10, 1650002)), 'debuff', [['top:weapon', '靈魂解放者'], ['top:weapon:upgrade@liberator', '組隊 +30']]);
  assert.match(swapped.html, /data-pick="top:weapon:upgrade@liberator"[^>]*><option value="3">治癒 \+30<\/option>/);
  assert.equal(swapped.p.changes, 2);
  assert.ok(!thing(chosen(armed(LIBERATOR), 'debuff', [['top:weapon', '暗夜使者救贖者']]).p, 'top:weapon:upgrade@savior'), 'only one kind of upgrades');
  for (const id of ['healing:武器本身', 'healing:武器改造']) assert.ok(!thing(p, `top:${id}`), 'told by the two rows');
});

test('what is tried on a weapon stays with it, and the weapon of the gear is always as it is', () => {
  const gear = armed(LIBERATOR);
  const tuned = chosen(gear, 'debuff', [['top:healing:特殊改造', '3 階'], ['top:weapon', '暗夜使者救贖者']]);
  assert.equal(thing(tuned.p, 'top:healing:特殊改造'), undefined);
  assert.deepEqual([thing(tuned.p, 'top:healing:特殊改造@savior').on, tuned.p.changes], [false, 1]);
  assert.deepEqual(values(tuned.p.after), values(chosen(gear, 'debuff', [['top:weapon', '暗夜使者救贖者']]).p.after));
  const further = chosen(gear, 'debuff', [['top:weapon', '暗夜使者救贖者'], ['top:healing:特殊改造@savior', '沒有']]);
  assert.ok(further.p.after[0] < tuned.p.after[0]);
  assert.deepEqual(thing(further.p, 'top:weapon').values, thing(tuned.p, 'top:weapon').values, 'the weapon is worth the same whatever is tried on it');
  const back = chosen(gear, 'debuff', [['top:weapon', '暗夜使者救贖者'], ['top:healing:特殊改造@savior', '沒有'], ['top:weapon', '靈魂解放者']]);
  assert.deepEqual([back.p.after, back.p.changes], [back.p.now, 0]);
  assert.deepEqual(undoTrial(further.trial, 'debuff'), START_TRIAL);
});

test('conditions the player switched off stay off on the new weapon', () => {
  const enchanted = structuredClone(LIBERATOR);
  Object.assign(enchanted.item, { enchantPrefix: 7, prefixEffects: [{ code: MAGIC, value: 200, cond: { func: 16, a: 5, b: 0 } }] }); // while in a state, which this code does not tell
  const gear = armed(enchanted);
  const pick = [['top:weapon', '暗夜使者救贖者']];
  const [on, off] = [undefined, new Set(['10:p:0'])].map((unmet) => chosen(gear, 'debuff', pick, unmet && { unmet }).p);
  assert.ok(off.now[0] < on.now[0] && off.after[0] < on.after[0]);
});

test('another instrument: the upgrades take the place of all the old ones, the artisan too', () => {
  const lyre = held(11, 1080048, 'MBB:4:14;MBD:4:5;IMRBT:1:5;IMRBV:f:7;', { special: { type: 512, level: 8 }, upgradeEffects: [1, 2, 2].map((value) => ({ code: MUSIC, value })), artisanEffects: [{ code: MUSIC, value: 6 }], blessEffects: [{ code: MUSIC, value: 1 }] });
  const songs = (picks, instrument = lyre) => chosen(armed(held(10, WAND), instrument), 'music', picks);
  const real = (id, metadata, more) => part(modelOf(armed(held(10, WAND), held(11, id, metadata, { blessEffects: lyre.item.blessEffects, ...more }))), 'music').now;
  const now = songs([]).p;
  assert.deepEqual([thing(now, 'top:song:weapon').now, thing(now, 'top:song:weapon:upgrade').steps.map((s) => s.label)], ['+25%', ['+22%（不用工匠）', '+25%']]);
  assert.ok(!thing(now, 'top:music:工匠改造') && !thing(now, 'top:music:樂器'));
  assert.deepEqual(values(songs([['top:song:weapon:upgrade', '+22%（不用工匠）']]).p.after), values(real(1080048, 'MBB:4:22;IMRBT:1:5;IMRBV:f:7;', { special: { type: 512, level: 8 } })));
  assert.deepEqual(values(songs([['top:song:weapon', '黑色星期天']]).p.after), values(real(45145, 'MBB:4:16;', { special: { type: 512, level: 7 } })));
  assert.deepEqual(values(songs([['top:song:weapon', '一般里拉、提琴']]).p.after), values(real(41072, 'MBB:4:10;')));
  const lute = songs([], held(11, 40004)).p;
  assert.deepEqual([thing(lute, 'top:song:weapon').steps.map((s) => s.label), thing(lute, 'top:song:weapon').at], [['#40004', '一般里拉、提琴', '黑色星期天', '靈魂解放者里拉'], 0], 'any other one is there too');
  const best = part(modelOf(armed(held(10, WAND), held(11, 40004)), { trial: forAll(tryOut(START_TRIAL, 'top:song:weapon', true)) }), 'music');
  assert.deepEqual(values(best.after), values(real(1080048, 'MBB:4:25;IMRBT:1:5;IMRBV:f:7;', { blessEffects: [] })), 'the box takes the best one');
});

test('the quality goes to the same place in its tier', () => {
  const quality = (from, value, to) => Number(/IMRBV:f:([\d.]+)/.exec(asWeapon('debuff', { id: from, metadata: `IMRBT:1:7;IMRBV:f:${value};` }, WEAPONS.debuff.find((w) => w.key === to)).metadata)?.[1]);
  assert.deepEqual([[1650001, 112, 'savior'], [1650001, 16, 'savior'], [1650001, 90.4, 'savior'], [1650001, 53.2, 'savior'], [1650002, 84, 'liberator'], [40090, 0, 'savior']].map((x) => quality(...x)), [84, 12, 67.8, 39.9, 112, 84]);
});

test('every group of the card can be folded, and then says what is in it', () => {
  const folds = createFolds(null);
  for (const narrow of [true, false]) assert.ok(GAIN_FOLDS.every((id) => folds.isOpen(id, narrow)), 'open at first');
  const saved = {};
  const store = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
  createFolds(store).set('gains-full', false);
  saved['mw-gear-folds'] = JSON.stringify({ ...JSON.parse(saved['mw-gear-folds'] ?? '{}'), 'gains-up': false });
  assert.ok(createFolds(store).isOpen('gains-full', false) && createFolds(store).isOpen('gains-up', false), 'nothing of it is kept for the next visit');
  folds.set('gains-full', false);
  assert.ok(!folds.isOpen('gains-full', false) && folds.isOpen('gains-up', false));
  const gear = short();
  const id = 'top:healing:聖水';
  const trial = stepBy(START_TRIAL, thing(limited(gear).p, id), 1);
  const page = (gainView, closed = []) => limited(gear, [], { trial, gainView: inView(gainView), isOpen: (x) => !closed.includes(x) }).html;
  const names = (html) => listOf(html).filter((x) => x.startsWith('# ')).map((x) => x.slice(2));
  for (const [view, groups] of [['zones', ['可提升', '已達上限', '自訂']], ['amount', ['可提升', '已達上限', '自訂']], ['kinds', ['全部來源', '自訂']]]) {
    assert.deepEqual(names(page(view)).filter((n) => n !== '情境'), groups, view);
    assert.deepEqual(names(page(view, GAIN_FOLDS)), names(page(view)), 'the headings stay');
    assert.ok(!/data-try=|data-gain="/.test(page(view, GAIN_FOLDS)));
  }
  const shut = page('zones', ['gains-up']);
  assert.match(shut, /data-fold="gains-up" aria-expanded="false">.*?可提升<\/span><\/button><small>\d+ 項，改了 1 項<\/small>/);
  assert.ok(!shut.includes(`data-try="${id}"`));
  // What is at its most looks the same in both ways to list.
  const full = (html) => html.slice(html.indexOf('data-fold="gains-full"'), html.indexOf('data-fold="gains-typed"'));
  assert.equal(full(page('amount')), full(page('zones')));
});

test('the instrument is changed for all songs at once when it is the same one, and else for each', () => {
  const instrument = (quality) => ({ id: 41072, metadata: `MBB:4:10;IMRBT:1:5;IMRBV:f:${quality};` });
  const gear = (quality) => bishop({ items: [held(10, WAND), { pocket: 11, item: instrument(4) }],
    extraSets: { active: -1, ownTitles: { titleId: 0, optionTitleId: 0 }, sets: [{ index: 0, titles: { titleId: 1, optionTitleId: 0 }, items: [{ slot: 5, item: instrument(quality) }] }] } });
  const all = tables({ ...RAW, title: [{ title_id: 1, type: 3, local_name: '戰場的序曲大師', effect_description: '戰場的序曲技能效果增加 8', effect: '' }] });
  const of = (quality, trial = START_TRIAL) => part(buildModel(gear(quality), all, { ...freshUi(), buffs: [], dolls: [], trial }), 'music');
  const [same, other] = [of(4), of(5)];
  for (const p of [same, other]) assert.equal(new Set(Object.values(p.gears)).size, 2, 'two gears');
  const weapons = (p) => p.sources.filter((r) => r.id.endsWith('top:song:weapon')).map((r) => [r.id, r.kind]);
  assert.deepEqual(weapons(same), [['top:song:weapon', '武器']]);
  assert.deepEqual(weapons(other), [['battle~top:song:weapon', '戰場裝備'], ['vivace~top:song:weapon', '活潑板裝備'], ['march~top:song:weapon', '進行曲裝備']]);
  const best = (id) => tryOut(START_TRIAL, id, true);
  assert.ok(of(4, best('top:song:weapon')).gained.every((v) => v > 0));
  const one = of(5, best('vivace~top:song:weapon'));
  one.columns.forEach((c, i) => assert.equal(one.gained[i] > 0, c.song === 'vivace', c.key));
  // The rows of the songs are of the instrument that is picked for all.
  const holy = 'march~top:music:聖水';
  const picked = best('top:song:weapon');
  const [swapped, both] = [of(4, picked), of(4, tryOut(picked, holy, true))];
  assert.deepEqual(values(thing(swapped, holy).orderOf()), values(both.after.map((v, i) => v - swapped.after[i])));
});

test('the songs start with the list by kind and the healing with the zones, and each keeps its own', () => {
  const model = modelOf(bishop());
  const groups = (gainTab, gainView) => listOf(renderSections(model, { ...freshUi(), gainTab, gainView }).gains).filter((x) => /全部來源|可提升/.test(x));
  assert.deepEqual([groups('music'), groups('debuff')], [['# 全部來源'], ['# 可提升']]);
  assert.deepEqual([groups('music', { debuff: 'kinds' }), groups('debuff', { debuff: 'kinds' }), groups('music', { music: 'zones' })], [['# 全部來源'], ['# 全部來源'], ['# 可提升']]);
});

test('titles and wings are changed for all songs at once while they are the same, and else for each', () => {
  const title = (title_id, local_name, songs, type = 3) => ({ title_id, type, local_name, effect_description: songs.map((s) => `${s}技能效果增加 8`).join('\\n'), effect: '' });
  const all = tables({ ...RAW, title: [title(1, '戰場的序曲大師', ['戰場的序曲']), title(2, '音樂家', ['戰場的序曲', '活潑板', '進行曲']), title(3, '進行曲大師', ['進行曲'])] });
  const wings = (value) => ({ id: 19839, metadata: '', prefixEffects: [{ code: MUSIC, value }] });
  // The set has better gloves for the battle and the same wings, or others.
  const gear = (own, other, ownTitle = 3, setTitle = 1) => {
    const g = bishop({ extraSets: { active: -1, ownTitles: { titleId: ownTitle, optionTitleId: 0 }, sets: [{ index: 0, items: [{ slot: 4, item: wings(other) }, { slot: 1, item: { id: 8, metadata: '', blessEffects: [{ code: MUSIC, value: 2 }] } }], titles: { titleId: setTitle, optionTitleId: 0 } }] } });
    g.items.push({ pocket: 9, item: wings(own) });
    g.profile.titles = { titleId: ownTitle, optionTitleId: 0 };
    return g;
  };
  const of = (g, trial = START_TRIAL) => part(buildModel(g, all, { ...freshUi(), buffs: [], dolls: [], trial }), 'music');
  const ids = (p, name) => p.sources.filter((r) => r.name === name).map((r) => r.id);
  // The battle and the march have titles that give each of them the same; 活潑板 has none.
  const p = of(gear(3, 3));
  assert.deepEqual([ids(p, '翅膀賦予'), thing(p, 'top:music:翅膀賦予').from, thing(p, 'top:music:翅膀賦予').steps.at(-1).label], [['top:music:翅膀賦予'], '+3%', '+5%']);
  assert.equal(ids(p, '第一稱號').length, 3);
  assert.deepEqual(ids(of(gear(3, 4)), '翅膀賦予').length, 3);
  const more = tryOut(START_TRIAL, 'top:music:翅膀賦予', true);
  assert.deepEqual(values(of(gear(3, 3), more).after), values(of(gear(5, 5)).now));
  assert.deepEqual(values(thing(of(gear(3, 3), more), 'top:music:翅膀賦予').values), values(of(gear(3, 3), more).gained));
  // Another title with the same for the songs is the same, and the icon tells which is whose.
  const same = of(gear(3, 3, 2, 1));
  assert.equal(new Set(Object.values(same.gears)).size, 2);
  assert.deepEqual([ids(same, '第一稱號'), thing(same, 'top:song:title:first').details.length], [['top:song:title:first'], 2]);
  const off = of(gear(3, 3, 2, 2), { on: ['top:song:title:first'], picks: { 'top:song:title:first': 0 } });
  assert.deepEqual(values(off.after), values(of(gear(3, 3, 0, 0)).now));
});

test('特別的優雅絲緞翅膀 can be put on for all songs, with their time and the ratio of 天籟', () => {
  const ids = [236, 237, 238];
  const all = tables({ ...RAW, set_element: ids.map((set_element_id) => ({ set_element_id, name: '', local_name: '', threshold_points: 10, condition_id: 880 + set_element_id })), item_set_element: ids.map((set_element_id) => ({ item_id: 3500879, set_element_id, element_name: '', points_min: 10, points_max: 10 })) });
  const of = (id, trial = START_TRIAL) => { const g = bishop(); g.items.push({ pocket: 9, item: { id, metadata: '' } }); return part(buildModel(g, all, { ...freshUi(), buffs: [], dolls: [], trial }), 'music'); };
  const told = (p) => [values(p.after), p.perform.map((r) => values(r.after))];
  const id = 'top:music:絲緞翅膀';
  const [plain, silk] = [of(19839), of(3500879)];
  assert.deepEqual([thing(plain, id).from, thing(silk, id).from, thing(silk, id).atMost], ['沒有', '+1%', true]);
  assert.equal(plain.sources.filter((r) => r.name === '特別的優雅絲緞翅膀').length, 1, 'one row for all songs');
  assert.deepEqual(told(of(19839, tryOut(START_TRIAL, id, true))), told(silk));
  assert.deepEqual(told(of(3500879, pickStep(START_TRIAL, thing(silk, id), 0))), told(plain));
  const more = (metric) => silk.perform.find((r) => r.metric === metric).after[0] - plain.perform.find((r) => r.metric === metric).after[0];
  assert.equal(more('seconds'), 30);
  assert.ok(more('wonder') > 0 && silk.after[0] > plain.after[0]);
});

test('芙露亞的草葉頭冠 counts for all songs, and instead of the hat of 活潑板 when it gives as much', () => {
  const HAT = 2120636;
  const all = tables({ ...RAW, set_element: [{ set_element_id: 114, name: '', local_name: '', threshold_points: 10, condition_id: 660 }], item_set_element: [{ item_id: HAT, set_element_id: 114, element_name: '', points_min: 10, points_max: 10 }] });
  const model = (item, trial = START_TRIAL) => { const g = bishop(); g.items.push({ pocket: 8, item: { metadata: '', ...item } }); return buildModel(g, all, { ...freshUi(), buffs: [], dolls: [], trial }); };
  const of = (item, trial) => part(model(item, trial), 'music');
  const crown = (music, seconds) => ({ id: 2110274, metadata: `MBB:4:${music};MBD:4:${seconds};` });
  const told = (p) => [values(p.after), p.perform.map((r) => values(r.after))];
  const at = (p, song, id = 'top:music:草葉頭冠') => thing(p, id, song);
  const to = (p, song, label) => { const row = at(p, song); return pickStep(START_TRIAL, row, row.steps.findIndex((s) => s.label === label)); };
  const place = (p, song) => p.columns.findIndex((c) => c.song === song);
  const [bare, hat] = [of({ id: 1 }), of({ id: HAT })];
  assert.deepEqual(at(bare, 'battle').steps.map((s) => s.label), ['沒有', '+2%', '+3%', '+4%']);
  assert.equal(at(of(crown(3, 7)), 'march').from, '+3%');
  for (const song of ['battle', 'vivace', 'march']) {
    const i = place(bare, song);
    for (const from of [bare, hat]) {
      const made = of({ id: from === hat ? HAT : 1 }, to(from, song, '+4%'));
      assert.ok(Math.abs(made.after[i] - of(crown(4, 10)).after[i]) < 1e-9, song);
      assert.equal(made.perform.at(-1).after[i], of(crown(4, 10)).perform.at(-1).after[i]);
    }
  }
  // Less than the hat, so the hat stays with the time it has.
  const lesser = of({ id: HAT }, to(hat, 'vivace', '+2%'));
  assert.deepEqual(told(lesser), told(hat));
  const v = place(bare, 'vivace');
  const better = pickStep(START_TRIAL, at(bare, 'vivace', 'top:song:set:vivace'), 1);
  assert.ok(Math.abs(of(crown(2, 5), better).after[v] - hat.after[v]) < 1e-9);
  assert.equal(of(crown(2, 5), better).perform.at(-1).after[v], hat.perform.at(-1).after[v]);
  assert.ok(of({ id: 2110274 }).missing.some((m) => m.includes('草葉頭冠')));
});

test('the enchants of the relics count for each relic, for the songs and the healing', () => {
  const all = tables({ ...RAW, optionset: [{ optionset_id: 21696, local_name: '純粹的' }, { optionset_id: 31792, local_name: '禮物' }, { optionset_id: 73004, description: '救贖的迴聲恢復量增加{0}%(上限10%)', option_list: ': : SetSkillVarOnEquip(relic_of_murias, 0.01, 59001, 14, 100);' }] });
  const relic = (pocket, prefix, suffix) => ({ pocket, item: { id: 3600007, metadata: 'IMROM:4:73004;', relicEffects: [{ code: 1, value: 3 }], ...(prefix && { enchantPrefix: 21696, prefixEffects: [{ code: MUSIC, value: 1 }] }), ...(suffix && { enchantSuffix: 31792, suffixEffects: [{ code: 286, value: 3 }, { code: HEALING, value: 5 }] }) } });
  const of = (n, m, trial = START_TRIAL) => { const g = bishop(); for (let i = 0; i < 4; i++) g.items.push(relic(32 + i, i < n, i < m)); return buildModel(g, all, { ...freshUi(), buffs: [], dolls: [], trial }); };
  const bare = of(0, 0);
  for (const [key, id, made] of [['music', 'top:music:遺物', (n) => of(n, 0)], ['music', 'top:instrument:遺物', (n) => of(0, n)], ['debuff', 'top:healing:遺物', (n) => of(0, n)]]) {
    const r = thing(part(bare, key), id);
    assert.deepEqual([r.id, r.kind, r.steps.map((s) => s.label)], [id, '遺物賦予', ['沒有', '1 件', '2 件', '3 件', '4 件']]);
    for (const n of [1, 4]) {
      assert.deepEqual(values(part(of(0, 0, pickStep(START_TRIAL, r, n)), key).after), values(part(made(n), key).now), `${id} ${n}`);
      assert.equal(thing(part(made(n), key), id).at, n);
    }
    assert.deepEqual(values(part(of(4, 4, pickStep(START_TRIAL, thing(part(of(4, 4), key), id), 0)), key).after), values(part(id === 'top:music:遺物' ? of(0, 4) : of(4, 0), key).now), `${id} off`);
  }
  assert.ok(!part(modelOf(bishop()), 'music').sources.some((r) => r.kind === '遺物賦予'), 'not without the table');
});

/** The rows of 修改前後 in words: [group, only in its first row; name, before, after, difference]. */
const comparedIn = (html) => [...html.split('修改前後')[1].matchAll(/<tr role="row" class="g-one">.*?<\/tr>/gs)].map(([tr]) => {
  const cells = [...tr.matchAll(/<(th|td)([^>]*)>(.*?)<\/\1>/gs)].map(([, , attributes, inner]) => [attributes, inner.replace(/<[^>]+>/g, '').trim()]);
  return [cells[0][0].includes('rowgroup') ? cells.shift()[1] : null, ...cells.map(([, text]) => text)];
});
const rowsIn = (p) => p.compared.flatMap((g) => g.rows.map((r) => ({ ...r, group: g.name })));
const rowIn = (p, group, name) => rowsIn(p).find((r) => r.group === group && r.name === name);

test('all numbers the page has are below the table, as they were and as they are after the changes', () => {
  const gear = bishop();
  const same = modelOf(gear);
  for (const key of ['debuff', 'music']) {
    const p = part(same, key);
    const html = renderSections(same, { ...freshUi(), gainTab: key }).gains;
    assert.ok(html.indexOf('修改前後') > html.indexOf('</table>'));
    const rows = comparedIn(html);
    assert.deepEqual([rows.length, rows.filter(([group]) => group !== null).length], [rowsIn(p).length, p.compared.length], 'a group is told once');
    assert.ok(rows.every(([, , was, is, more]) => was === is && more === '0'), JSON.stringify(rows));
    assert.ok(!html.includes('class="g-note"') && !html.includes('和現況'), 'no text below it');
    // Each number of the overview is among them.
    for (const t of same.party.find((x) => x.key === key).groups.flatMap((g) => g.tiles)) assert.ok(t.value === null || rowsIn(p).some((r) => r.now === t.value), t.name);
  }
  const { model, html } = trying(gear, [['music', true], ['healing', true]]);
  const more = modelOf(bishop({ bless: [{ code: MUSIC, value: 1 }, { code: HEALING, value: 1 }] }));
  for (const key of ['debuff', 'music']) {
    const [p, real] = [part(model, key), part(more, key)];
    assert.deepEqual(rowsIn(p).map((r) => [r.group, r.name, r.after]), rowsIn(real).map((r) => [r.group, r.name, r.now]), 'as with the thing on the gear');
    assert.deepEqual(rowsIn(p).map((r) => r.now), rowsIn(part(same, key)).map((r) => r.now));
    const raised = comparedIn(html(key)).filter(([, , was, is]) => was !== is);
    assert.ok(raised.length > 2 && raised.length === rowsIn(p).filter((r) => r.after !== r.now).length);
    assert.ok(raised.every((r) => /^▲ [\d.]+%?$/.test(r[4])), JSON.stringify(raised));
  }
});

test('the numbers of the songs: every effect, the time once, and the performance apart', () => {
  const p = part(modelOf(bishop()), 'music');
  assert.deepEqual(p.compared.map((g) => [g.skill, g.rows.map((r) => r.name)]), [
    [53101, ['最大傷害', '最小傷害', '暴擊率', '持續時間']], [53103, ['魔法攻擊力', '鍊金術傷害', '魔法施展速度', '鍊金術施展速度', '攻擊速度', '持續時間']], [53106, ['移動速度', '寵物移動速度', '持續時間']], [null, ['天籟', '優秀', '普通']]]);
  // Tried on one song only, each has its own.
  const all = tables({ ...RAW, metalware_ability: [...RAW.metalware_ability, { ...reforge(7, 'SkillVar3:10006', 1), name: '天籟之音演奏比例', base_max_level: 6, base_max_level_acc: 3, limit_break: 1 }] });
  const id = 'battle~top:song:reforge:battleRatio';
  const q = part(buildModel(bishop({ reforges: [[7, 2]] }), all, { ...freshUi(), buffs: [], dolls: [], trial: { on: [id], picks: { [id]: 4 } } }), 'music');
  assert.deepEqual(q.compared.map((g) => g.rows.slice(-3).map((r) => r.name)), Array(3).fill(['天籟比例', '優秀比例', '普通比例']));
  assert.ok(q.compared[0].rows.at(-3).after > q.compared[0].rows.at(-3).now && q.compared[1].rows.at(-3).after === q.compared[1].rows.at(-3).now);
});

test('修改前後 says once which performance the effects are of, and with each song when it is not the same for all', () => {
  const heads = (html) => [...html.split('修改前後')[1].matchAll(/<thead.*?<\/thead>/gs)].map(([h]) => h.match(/<th [^>]*>(.*?)<\/th>/s)[1].replace(/<[^>]+>/g, ''));
  const all = tables({ ...RAW, arcana_level: [{ class_id: 2, arcana_level: 10, var20: 10 }], metalware_ability: [...RAW.metalware_ability.slice(0, 3), reforge(6, 'SkillVar2:10006', 35), { ...reforge(7, 'SkillVar3:10006', 1), name: '天籟之音演奏比例', base_max_level: 6, base_max_level_acc: 3, limit_break: 1 }] });
  const of = (reforges, picks = {}, key = 'music') => {
    const model = buildModel(bishop({ reforges }), all, { ...freshUi(), buffs: [], dolls: [], trial: { on: Object.keys(picks), picks } });
    return [part(model, key), renderSections(model, { ...freshUi(), gainTab: key }).gains];
  };
  const notes = (p) => p.compared.flatMap((g) => g.rows.map((r) => r.note).filter(Boolean));
  const only = (reforges, picks, head) => {
    const [p, html] = of(reforges, picks);
    assert.deepEqual([heads(html), notes(p)], [[head, head], []]);
  };
  only([], {}, '效果（天籟）');
  only([[6, 1]], {}, '效果（優秀）');
  const picks = (marks) => Object.fromEntries(marks.map((m) => [`${m}~top:song:reforge:${m}Ratio`, 14]));
  only([[6, 1]], picks(['battle', 'vivace', 'march']), '效果（優秀 → 天籟）');
  const [p, html] = of([[6, 1]], picks(['battle']));
  assert.deepEqual(heads(html), ['效果', '效果']);
  assert.deepEqual(p.compared.map((g) => [g.rows[0].note, g.rows[0].noteAfter]), [['優秀', '天籟'], ['優秀', '優秀'], ['優秀', '優秀']]);
  assert.deepEqual(heads(of([], {}, 'debuff')[1]), ['效果', '效果']);
});

test('the buffs of the songs are ticked at first, which they say', () => {
  const html = (gainTab) => renderSections(modelOf(bishop()), { ...freshUi(), gainTab }).gains;
  assert.ok(html('music').includes('預設已勾，沒有的請取消') && !html('music').includes('勾選就算進現況'));
});

test('the two tables of 修改前後 have no class of the overview', () => {
  const { gains, overview } = renderSections(modelOf(bishop()), { ...freshUi(), gainTab: 'music' });
  assert.ok(overview.includes('class="g-halves"') && !gains.includes('g-halves'));
});

test('the numbers of the healing: those of the stats before it, least and most where they were seen in the game, and nothing without a value', () => {
  const p = part(trying(bishop(), [['magic', true]], { gains: { ...SOME, magic: '100' } }).model, 'debuff');
  assert.deepEqual(p.compared[0].rows.map((r) => r.name), ['治癒效果', '魔法攻擊力', '智力']);
  const magic = rowIn(p, '素質', '魔法攻擊力');
  assert.equal(magic.after - magic.now, 100);
  assert.deepEqual(p.compared.slice(1).map((g) => [g.skill, g.rows.map((r) => [r.name, r.note].filter(Boolean).join(' '))]).slice(0, 4), [
    [59000, ['最小 溫度 5 層', '最大 溫度 5 層', '暴擊最小 溫度 5 層', '暴擊最大 溫度 5 層']], [59001, ['最大 溫度 5 層', '暴擊最大 溫度 5 層']], [30006, ['最大']], [30008, ['最大']]]);
  assert.ok(rowIn(p, '#59000', '最大').after > rowIn(p, '#59000', '最大').now);
  assert.ok(rowsIn(p).every((r) => r.now !== null || r.after !== null));
  assert.equal(new Set(rowsIn(p).map((r) => `${r.group} ${r.name} ${r.note}`)).size, rowsIn(p).length);
});

test('the farm is a list to pick from for each kind of model, which add up', () => {
  const model = (id, name, value, more = {}) => ({ facility_id: id, kit_item_id: 1000 + id, additional_bonus_raw: String(id), local_name: name, description: `[*音樂技能效果: +${value}]`, ...more });
  const facilities = [model(1, '浪漫農場甲', 3), model(2, '乙', 5), model(3, '丙', 3), model(4, '丁', 2, { additional_bonus_raw: 'ex4' }), model(5, '戊', 0, { additional_bonus_raw: 'ex5' }),
    { facility_id: 6, kit_item_id: 1006, local_name: '坐墊', description: '* 休息中效果\\n- 力量 +2, 音樂增益技能效果 +1' }];
  const all = tables({ ...RAW, farm_facility: facilities, gear_item_name: facilities.map((f) => ({ item_id: f.kit_item_id, local_name: f.local_name, description: f.description })) });
  const of = (farm, trial = START_TRIAL) => buildModel(bishop({ farm }), all, { ...freshUi(), gains: SOME, buffs: [], dolls: [], trial }).gains.find((p) => p.key === 'music');
  const mine = [{ facility: 1, text: '' }, { facility: 5, text: 'EMU:1:4;ETL:1:4;' }];
  const p = of(mine);
  const rows = p.sources.filter((r) => r.kind === '農場');
  assert.deepEqual(rows.map((r) => [r.name, r.now, r.steps.map((s) => s.label), r.steps[r.at].label, r.atMost]), [
    ['一般模型', '+3%', ['沒有', '+3% 丙', '+3% 甲', '+5% 乙'], '+3% 甲', false],
    ['特別模型', '+4%', ['沒有', '+1% 強化過的特別模型', '+2% 丁', '+2% 強化過的特別模型', '+3% 強化過的特別模型', '+4% 強化過的特別模型', '+4% 戊'], '+4% 戊', true],
    ['寵物小屋', '沒有', ['沒有', '+1% 坐墊'], '沒有', false]]);
  assert.ok(!p.sources.some((r) => r.name === '農場物品'), 'nothing is told twice');
  const pick = (picks) => of(mine, { on: Object.keys(picks).map((k) => `top:music:農場:${k}`), picks: Object.fromEntries(Object.entries(picks).map(([k, v]) => [`top:music:農場:${k}`, v])) }).after;
  assert.deepEqual(values(pick({ ordinary: 3, special: 0, pet: 1 })), values(of([{ facility: 2, text: '' }, { facility: 6, text: 'PHSLOT2:s:1;' }]).now), 'as with those on the farm');
  assert.deepEqual(values(pick({ ordinary: 1 })), values(p.now), 'another one that gives the same');
  assert.deepEqual(values(pick({ ordinary: 0, special: 0 })), values(of([]).now));
  // A code without the farm: the same list, from what was not read.
  const untold = of(undefined);
  const lists = untold.sources.filter((r) => r.kind === '農場');
  assert.deepEqual(lists.map((r) => [r.from, r.steps[r.at].label]), Array(3).fill(['沒讀到', '沒讀到']));
  assert.deepEqual(lists.map((r) => r.steps.length), of([]).sources.filter((r) => r.kind === '農場').map((r) => r.steps.length));
  const most = lists.reduce((t, r) => pickStep(t, r, r.steps.length - 1), START_TRIAL);
  const same = of([]).sources.filter((r) => r.kind === '農場').reduce((t, r) => pickStep(t, r, r.steps.length - 1), START_TRIAL);
  assert.deepEqual(values(of(undefined, most).after), values(of([], same).after));
  assert.ok(of(undefined, most).after[0] > untold.now[0]);
});

test('the coin makes all songs longer, and how much can be tried without a change of its other effects', () => {
  const coin = (seconds) => bishop({ totems: [{ item: { id: 5160412, metadata: `IMITMBD:f:0.5;IMITMBF:2:${seconds};` } }] });
  const id = 'top:time:圖騰';
  const of = (gear, place) => buildModel(gear, data, { ...freshUi(), gains: SOME, buffs: [], dolls: [], trial: place === undefined ? START_TRIAL : { on: [id], picks: { [id]: place } } }).gains.find((p) => p.key === 'music');
  const times = (p) => p.perform.find((r) => r.metric === 'seconds');
  const p = of(coin(12));
  const row = p.sources.filter((r) => r.id === id);
  assert.deepEqual(row.map((r) => [r.from, r.at, r.steps.length, r.steps.at(-1).label]), [['+12 秒', 12, 21, '+20 秒']], 'one row for all songs');
  assert.deepEqual(times(of(coin(12), 20)), { ...times(of(coin(20))), gained: p.columns.map(() => 8) });
  assert.deepEqual(times(of(coin(12), 0)).gained, p.columns.map(() => -12));
  assert.deepEqual(of(coin(12), 20).gained, p.columns.map(() => 0));
  assert.deepEqual(undoTrial({ on: [id], picks: { [id]: 3 } }, 'music'), { on: [], picks: {} });
});

test('how long a song lasts, before and after, and less is told from more by its sign', () => {
  const gear = bishop({ totems: [{ item: { id: 5160412, metadata: 'IMITMBF:2:12;' } }] });
  const of = (place) => { const u = { ...freshUi(), gains: SOME, buffs: [], dolls: [], gainTab: 'music', trial: { on: ['top:time:圖騰'], picks: { 'top:time:圖騰': place } } }; return renderSections(buildModel(gear, data, u), u).gains; };
  const [longer, shorter] = [of(20), of(4)].map((html) => comparedIn(html).filter((r) => r[2] !== r[3]));
  assert.deepEqual([longer, shorter].map((rows) => rows.map((r) => [r[1], r[4]])), ['▲ 8 秒', '▼ 8 秒'].map((by) => Array(3).fill(['持續時間', by])));
  assert.match(longer[0].slice(2, 4).join('|'), /^\d+ 分[^|]*\|\d+ 分/);
  const live = (html) => html.split('data-live').length;
  assert.equal(live(of(20)), live(of(12)), 'page.js puts them in by their order');
});
