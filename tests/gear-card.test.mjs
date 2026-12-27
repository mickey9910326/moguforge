import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGearData } from '../public/_shared/gear/data.js';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { packAdjust, readAdjust } from '../public/_shared/gear/adjust.js';
import { buildModel, freshUi } from '../public/_shared/gear/view.js';
import { cardOf, drawCard, isAsDrawn, picturesOf } from '../public/_shared/gear/card.js';
import { sendCard } from '../public/_shared/gear/share-client.js';

const rank = (skill_id, vars, effect_description) => ({ skill_id, skill_level: 15, race: 'base', ...vars, effect_description });
const data = buildGearData({
  gear_item_name: [{ item_id: 1, local_name: '魂雙槍' }],
  arcana: [{ class_id: 7, local_name: '幻變槍手' }],
  title: [{ title_id: 5, local_name: '第一個' }, { title_id: 6, local_name: '第二個' }],
  skill_rank: [rank(54303, { var2: 1300 }, '1300%'), rank(59121, { var3: 6 }, '基本傷害的600% + 十字槍擊傷害'), rank(54305, { var1: 4, var2: 300 }, '1200%'), rank(59123, { var3: 7 }, '基本傷害的700%')],
});
const gear = (classId = 7, more = {}) => ({
  v: 1, name: '某人', panel: { charType: 10002, level: 200, parts: { attackMax: [100.7, 0, 0, 0], attackMin: [50, 0, 0, 0], str: [100, 0, 0, 0, 7, 0] }, limits: {} },
  profile: { titles: { titleId: 5, optionTitleId: 6 }, multiClass: { currentClassId: classId, classes: [] } },
  skillRanks: { 54303: 15, 59121: 15, 54305: 15, 59123: 15 },
  items: [{ pocket: 10, item: { id: 1, attackMin: 26, attackMax: 158, metadata: 'EHTY:2:1024;EHLV:4:7;IMEET:1:1;IMEEL:2:50;' } }],
  ...more,
});
const START = readAdjust({ v: 1 });
const example = async () => (await decodeGear(readFileSync(new URL('../public/_shared/gear/examples/bishop.txt', import.meta.url), 'utf8').trim())).gear;

/** The numbers of the font on the card are 0.62 as wide as high, all else counts as a square. */
const wide = (text, size) => [...text].reduce((n, c) => n + (/[\d.]/.test(c) ? 0.65 : 1) * size, 0);
/** A canvas that writes down what is drawn. */
function paper() {
  const said = [];
  const images = [];
  const ctx = {
    font: '', measureText: (t) => ({ width: wide(t, Number(/(\d+)px/.exec(ctx.font)[1])) }),
    fillText: (text, x, y) => said.push({ text, x, y, size: Number(/(\d+)px/.exec(ctx.font)[1]) }), drawImage: (...a) => images.push(a),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  for (const f of ['save', 'restore', 'beginPath', 'roundRect', 'rect', 'fill', 'stroke', 'fillRect', 'clip', 'setTransform']) ctx[f] = (...args) => { for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${f} ${args}`); };
  return { ctx, said, images };
}
function draw(g, { adjust = START, pictures = new Map(), d = data } = {}) {
  const card = cardOf(g, adjust, d);
  const p = paper();
  drawCard(p.ctx, card, pictures);
  return { card, ...p, texts: p.said.map((s) => s.text) };
}

test('the numbers of the card are those of the overview', async () => {
  for (const g of [await example(), ...[2, 3, 4, 6, 7, 8].map((id) => gear(id))]) {
    const o = overviewOf(buildModel(g, data, freshUi()));
    const { texts } = draw(g);
    const wanted = [...o.main, ...o.cells, ...(o.rates ?? [])].map((x) => x.value);
    assert.ok(wanted.length);
    for (const value of wanted) assert.ok(texts.includes(value), `${o.arcana}: ${value}`);
  }
});

test('the card is of what was shared, not of what else was typed on the page', () => {
  const ui = { ...freshUi(), weaponSet: 'II', manual: { attackMax: 9999 } };
  const packed = JSON.parse(JSON.stringify(packAdjust(ui, buildModel(gear(), data, ui))));
  assert.deepEqual(draw(gear(), { adjust: readAdjust(packed) }).texts, draw(gear(), { adjust: readAdjust({ v: 1, weaponSet: 'II' }) }).texts);
  assert.notDeepEqual(draw(gear(), { adjust: readAdjust(packed) }).texts, draw(gear()).texts);
});

test('there is no card of a share that cannot be restored in full', () => {
  assert.equal(cardOf(gear(), readAdjust({ v: 1, trial: [{ id: 'nothing', name: 'x' }] }), data), null);
});

test('without a name the arcana stands in its place', () => {
  const { texts } = draw(gear(7, { name: undefined }));
  assert.equal(texts[0], '幻變槍手');
  assert.ok(!texts.some((t) => t.includes('某人')));
});

test('a long name ends in an ellipsis, and nothing leaves the card', async () => {
  const { texts } = draw(gear(7, { name: '長'.repeat(200) }));
  assert.match(texts[0], /^長{5,30}…$/);
  for (const g of [await example(), ...[0, 2, 7, 8, 999].map((id) => gear(id, { name: '😀'.repeat(99) }))]) {
    for (const s of draw(g).said) {
      assert.ok(s.x >= 0 && s.x + wide(s.text, s.size) <= 1200 && s.y - s.size >= 0 && s.y <= 630, JSON.stringify(s));
      assert.doesNotMatch(s.text, /\p{Surrogate}/u);
    }
  }
});

test('relics and ogham are told apart by a title each, which goes with them', () => {
  const [relics, combo] = [[1, 2, 3].map((skillId) => ({ skillId, name: '某個', level: 10 })), { skill: 6, name: '淨化的鼓動：共鳴', points: 12 }];
  const said = (more, count = 2) => { const p = paper(); drawCard(p.ctx, { ...cardOf(gear(), START, data), main: Array(count).fill({ label: '鍊金術傷害（火）', value: '1234' }), relics: [], ogham: { runes: [] }, ...more }, new Map()); return p.said; };
  const titles = (more) => said(more).sort((a, b) => a.x - b.x).map((s) => s.text).filter((t) => t === '遺物' || t === '歐甘');
  assert.deepEqual(titles({ relics, ogham: { runes: [], combo } }), ['遺物', '歐甘']);
  assert.deepEqual(titles({ relics }), ['遺物']);
  assert.deepEqual(titles({ ogham: { runes: [], combo } }), ['歐甘']);
  assert.deepEqual(titles({}), []);
  for (const count of [1, 2, 4]) {
    const all = said({ relics, ogham: { runes: [], combo } }, count);
    for (const text of ['淨化的鼓動', '共鳴', '12', ...(count > 2 ? ['鍊金術傷害', '火'] : ['鍊金術傷害（火）']), '1234']) assert.ok(all.some((s) => s.text === text), `${count}: ${text}`);
    for (const a of all) for (const b of all) if (a !== b && a.y === b.y && a.x <= b.x) assert.ok(a.x + wide(a.text, a.size) <= b.x + 0.1, `${count}: ${a.text} | ${b.text}`);
  }
});

test('a name of a skill gets smaller before it is cut', () => {
  const card = { ...cardOf(gear(), START, data), tiles: Array.from({ length: 13 }, (_, i) => ({ skill: 0, name: i ? '長'.repeat(20) : '十個字的技能名稱好嗎', value: '1', marks: [] })) };
  const { ctx, said } = paper();
  drawCard(ctx, card, new Map());
  assert.deepEqual(said.filter((s) => s.text.startsWith('十個字')).map((s) => [s.text, s.size]), [['十個字的技能名稱好嗎', 14]]);
  assert.ok(said.some((s) => /^長+…$/.test(s.text) && s.size === 14));
});

test('signs that would hide or turn the text are left out', () => {
  assert.equal(draw(gear(7, { name: '甲\u0000\u202e\u200b乙' })).texts[0], '甲乙');
  assert.equal(draw(gear(7, { name: '\u202e\u200b' })).texts[0], '幻變槍手', 'nothing is left of it');
});

test('a browser that gives other colours than were drawn is found out', () => {
  const giving = (...rgba) => ({ getImageData: (x, y, w, h) => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => rgba[i % 4]) }) });
  assert.equal(isAsDrawn(giving(3, 8, 5, 255)), true);
  assert.equal(isAsDrawn(giving(4, 7, 5, 255)), true, 'one step is no harm');
  assert.equal(isAsDrawn(giving(255, 255, 255, 255)), false);
  assert.equal(isAsDrawn({ getImageData: () => ({ data: Uint8ClampedArray.from({ length: 256 }, (_, i) => (i * 97) % 256) }) }), false);
});

test('a gear with nothing to show has a card too', () => {
  for (const g of [gear(0), gear(999), gear(7, { items: [] }), gear(2, { items: [] })]) assert.ok(draw(g).texts.length);
  assert.doesNotThrow(() => draw(gear(), { d: buildGearData({}) }));
});

test('a picture that is missing gives way to the name', async () => {
  const card = { ...cardOf(await example(), START, data), relics: [{ skillId: 5, name: '某個', level: 3 }], ogham: { runes: [], combo: { skill: 6, name: '甲：乙', points: 9 } } };
  const wanted = picturesOf(card);
  assert.deepEqual(wanted.filter((p) => [5, 6].includes(p.id)), [{ kind: 'skill', id: 5 }, { kind: 'skill', id: 6 }]);
  const [all, none] = [new Map(wanted.map(({ kind, id }) => [`${kind}/${id}`, { width: 64, height: 64 }])), new Map([['skill/5', null]])].map((pictures) => { const p = paper(); drawCard(p.ctx, card, pictures); return { images: p.images.length, texts: p.said.map((t) => t.text) }; });
  assert.ok(all.images >= 3 && !all.texts.includes('某個') && all.texts.includes('甲'));
  assert.ok(none.images === 0 && none.texts.includes('某個') && none.texts.includes('甲'));
});

test('a picture is sent as it is, and a failure is only told', async () => {
  const asked = [];
  const blob = new Blob(['x'], { type: 'image/jpeg' });
  assert.equal(await sendCard('abcdefghij', blob, { fetch: async (...a) => { asked.push(a); return new Response('{}', { status: 201 }); } }), true);
  assert.deepEqual(asked, [['/api/gear/shares/abcdefghij/card', { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: blob }]]);
  assert.equal(await sendCard('abcdefghij', blob, { fetch: async () => new Response('{}', { status: 409 }) }), false);
  assert.equal(await sendCard('abcdefghij', blob, { fetch: async () => { throw new TypeError('offline'); } }), false);
});
