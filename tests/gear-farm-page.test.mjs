import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMeta } from '../public/_shared/gear/meta.js';
import { farmList, farmTotal } from '../public/_shared/gear/farm.js';

const data = {
  farm: {
    facilities: { 1217: 5030525, 20: 5030001, 21: 5030002, 30: 5030465 },
    items: { 5030525: [{ stat: 'stamina', value: 15 }], 5030001: [{ stat: 'attackMax', value: 20 }], 5030002: [{ stat: 'attackMax', value: 5 }] },
  },
  names: { 5030525: '羅西尼特別模型' },
};
const gear = (...farm) => ({ v: 1, items: [], farm });
const rossini = (text) => ({ facility: 1217, text });

test('metadata text: KEY:type:value, values may hold colons, junk is skipped', () => {
  assert.deepEqual(parseMeta('EST:1:5;MEMO:s:a:b;;bad;X:1'), { EST: '5', MEMO: 'a:b' });
  assert.deepEqual(parseMeta(undefined), {});
  assert.equal(parseMeta('__proto__:1:5').EST, undefined);
});

test('two Rossini models: best value per stat, different stats both count', () => {
  const list = farmList(gear(rossini('EDX:1:6;EDXL:1:6;EAT:1:4;EATL:1:4;ETL:1:10;EST_AD:1:0;'), rossini('EST:1:5;ECD:1:5;EAT:1:1;ETL:1:10;')), data, []);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, '羅西尼特別模型');
  assert.deepEqual(farmTotal(list), { stamina: 15, dex: 6, attackMax: 4, str: 5, critDamage: 5 });
});

// Two characters agree on this: with sums, one of them has 30 life, mana and stamina too much.
test('of ordinary models only the highest value of a stat counts; special models add to it', () => {
  const d = { farm: { facilities: { 1: 11, 2: 12, 3: 13, 1217: 5030525 }, items: { ...data.farm.items, 11: [{ stat: 'stamina', value: 30 }, { stat: 'will', value: 10 }], 12: [{ stat: 'stamina', value: 100 }], 13: [{ stat: 'stamina', value: 20 }] } }, names: data.names };
  const list = farmList(gear({ facility: 1, text: '' }, { facility: 2, text: '' }, { facility: 3, text: '' }, rossini('')), d, []);
  assert.deepEqual(farmTotal(list), { will: 10, stamina: 115 });
  assert.deepEqual(list.map((r) => r.covered), [false, false, true, false]);
});

test('models without stats are not listed', () => {
  const list = farmList(gear({ facility: 20, text: '' }, { facility: 21, text: '' }, { facility: 30, text: '' }), data, []);
  assert.deepEqual(list.map((r) => r.itemId), [5030001, 5030002]);
  assert.deepEqual(farmTotal(list), { attackMax: 20 });
});

test('unknown enhancement keys are kept aside, not counted', () => {
  const [row] = farmList(gear(rossini('EMS:1:1;EMSL:1:1;EMA:1:2;EMAL:1:2;ETL:1:3;EXX_AD:1:3')), data, []);
  assert.deepEqual(row.unmapped, ['EMS:1']);
  assert.deepEqual(farmTotal([row]), { stamina: 15, magicAttack: 2 });
});

test('an enhanced model the data does not know is still listed', () => {
  const list = farmList(gear({ facility: 999, text: 'EST:1:5' }), data, []);
  assert.equal(list[0].name, null);
  assert.deepEqual(farmTotal(list), { str: 5 });
});

test('manual rows count; missing or malformed farm data does not throw', () => {
  const manual = [{ name: '', effects: [{ stat: 'extraDamage', value: 4 }] }];
  assert.deepEqual(farmTotal(farmList({ v: 1, items: [] }, data, manual)), { extraDamage: 4 });
  assert.deepEqual(farmList({ v: 1, farm: [null, {}, { facility: 30, text: 5 }] }, data, []), []);
  assert.deepEqual(farmList({ v: 1, farm: 'x' }, data), []);
});

test('raw effects of a model are listed as unmapped, not summed', () => {
  const d = { farm: { facilities: { 1: 7 }, items: { 7: [{ raw: '移動速度 +1%' }, { stat: 'str', value: 3 }] } }, names: { 7: '模型' } };
  const list = farmList({ farm: [{ facility: 1, text: '' }, { facility: 1, text: '' }] }, d);
  assert.deepEqual(list[0].effects, [{ stat: 'str', value: 3 }]);
  assert.deepEqual(list[0].unmapped, ['移動速度 +1%']);
  assert.deepEqual(farmTotal(list), { str: 3 });
});
