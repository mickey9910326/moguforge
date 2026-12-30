// The sample characters are public on purpose, under a made-up name; anything else in a code must not come along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { makeExamples, pack, problemsOf, unpack } from '../tools/gear-examples.mjs';

const dir = new URL('../public/_shared/gear/examples/', import.meta.url);
const html = readFileSync(new URL('../public/gear/index.html', import.meta.url), 'utf8');
const EXPECTED = { bishop: [2, '聖詠者'] };

test('the page offers exactly the samples that exist, by the name of the arcana', () => {
  assert.deepEqual(readdirSync(dir).sort(), Object.keys(EXPECTED).map((n) => `${n}.txt`).sort());
  assert.deepEqual([...html.matchAll(/data-example="(\w+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]), Object.entries(EXPECTED).map(([key, [, name]]) => [key, name]));
});

for (const [key, [classId, name]] of Object.entries(EXPECTED)) {
  test(`${key}: reads, has the made-up name, and holds nothing the format does not list`, async () => {
    const code = readFileSync(new URL(`${key}.txt`, dir), 'utf8').trim();
    const { ok, gear } = await decodeGear(code);
    assert.ok(ok);
    assert.equal(gear.profile.multiClass.currentClassId, classId);
    assert.equal(gear.name, `${name}Demo`);
    assert.deepEqual(problemsOf(unpack(code)), []);
  });
}

const raw = (name, classId, more = {}) => ({ v: 1, name, profile: { multiClass: { currentClassId: classId, classes: [] } }, skillRanks: {}, items: [], farm: [], conditions: [], ...more });
const arcana = [{ class_id: 7, local_name: '幻變槍手' }, { class_id: 4, local_name: '秘術遊俠' }];

test('the tool renames each character after its arcana and changes nothing else', () => {
  const out = makeExamples({ a: pack(raw('甲某', 7, { capturedAt: '2026-01-01' })), b: pack(raw('乙某', 4)) }, arcana);
  assert.deepEqual(problemsOf(raw('x', 7)), []);
  assert.deepEqual(Object.values(out).map((c) => unpack(c).name), ['幻變槍手Demo', '秘術遊俠Demo']);
  assert.deepEqual(unpack(out.a), raw('幻變槍手Demo', 7, { capturedAt: '2026-01-01' }));
});

test('the tool takes codes of both versions and keeps the version', () => {
  const second = raw('甲某', 7, { v: 2, source: { app: 'mogugi', version: '0.9.0' } });
  const { a, b } = makeExamples({ a: pack(second), b: pack(raw('乙某', 4, { mogugi: '0.8.0' })) }, arcana);
  assert.match(a, /^mogugi-gear:2:/);
  assert.deepEqual(unpack(a), { ...second, name: '幻變槍手Demo' });
  assert.match(b, /^mogugi-gear:1:/);
  assert.equal(unpack(b).mogugi, '0.8.0');
  assert.deepEqual(problemsOf({ ...second, mogugi: '0.9.0' }), ['有清單外的欄位'], 'only the first version has it');
  assert.deepEqual(problemsOf({ ...second, source: { app: 'mogugi', version: '0.9.0', user: 'x' } }), ['有清單外的欄位']);
});

test('the tool refuses a real name in any other place, unlisted fields and an unknown arcana', () => {
  const both = (more) => () => makeExamples({ a: pack(raw('甲某', 7, more)), b: pack(raw('乙某', 4)) }, arcana);
  assert.throws(both({ mogugi: '乙某的版本' }), /名稱/);
  assert.throws(both({ guild: 'x' }), /欄位/);
  assert.throws(both({ items: [{ pocket: 5, item: { id: 1, metadata: 'MKNM:s:x;' } }] }), /metadata/);
  assert.throws(() => makeExamples({ a: pack(raw('甲某', 99)) }, arcana), /秘法/);
});

test('the tool takes the texts of conditions and of the farm in the form they go into a code, and refuses others', () => {
  const problems = (params) => problemsOf(raw('x', 7, { v: 2, metaRule: 3, conditions: [{ id: 511, params, temp: true }] }));
  for (const params of ['', 'SSAD:4:12;', 'SSAD:4:12;WHO:s:;']) assert.deepEqual(problems(params), [], params);
  for (const params of ['SSAD:4:12;WHO:s:x;', 'SSAD:4:12;SBT:8:63900000000000;']) assert.deepEqual(problems(params), ['狀態有清單外的參數'], params);
  const farm = (text) => problemsOf(raw('x', 7, { v: 2, metaRule: 3, farm: [{ facility: 1, text }] }));
  assert.deepEqual(farm('COMPLT:b:true;ECD_AD:1:-18;PHSLOT1:s:,490122,220;'), []);
  assert.deepEqual(farm('PHSLOT1:s:1000000009c4b1,490122,220;'), ['農場有清單外的 metadata']);
});
