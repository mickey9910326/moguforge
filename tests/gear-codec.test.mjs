import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeGear, decodeGear, ERROR_TEXT } from '../public/_shared/gear/codec.js';

const errorOf = async (text) => (await decodeGear(text)).error;

test('round trip keeps what the page knows and drops the rest', async () => {
  const r = await decodeGear(await encodeGear({ v: 1, items: [], later: { a: 1 } }));
  assert.deepEqual(r, { ok: true, gear: { v: 1, items: [] } });
});

test('non-ASCII names survive', async () => {
  const r = await decodeGear(await encodeGear({ v: 1, name: '蘑菇雞' }));
  assert.equal(r.gear.name, '蘑菇雞');
});

test('accepts line breaks inside the code and chatter around it', async () => {
  const code = await encodeGear({ v: 1, items: [] });
  assert.equal((await decodeGear(`我的裝備：\n${code.slice(0, 24)}\n${code.slice(24)}\n 幫我看`)).ok, true);
});

test('latin chatter after a space is not read as part of the code', async () => {
  const code = await encodeGear({ v: 1, items: [] });
  assert.equal((await decodeGear(`${code} thanks`)).ok, true);
});

test('a mention of the prefix before the real code does not hide it', async () => {
  const code = await encodeGear({ v: 1, items: [] });
  assert.equal((await decodeGear(`從 mogugi-gear: 開始\n${code}`)).ok, true);
  assert.equal((await decodeGear(`${code}\n從 mogugi-gear: 開始複製`)).ok, true);
});

test('the four errors', async () => {
  const code = await encodeGear({ v: 1, items: [], pad: 'abcdefghijklmnopqrstuvwxyz0123456789' });
  assert.equal(await errorOf(''), 'notGear');
  assert.equal(await errorOf('hello'), 'notGear');
  assert.equal(await errorOf('mogugi-overlay:1:abcd'), 'notGear');
  assert.equal(await errorOf(code.slice(0, -9)), 'broken');
  assert.equal(await errorOf('mogugi-gear:1:'), 'broken');
  assert.equal(await errorOf(code.replace(':1:', ':2:')), 'newer');
  assert.equal(await errorOf(await encodeGear({ v: 2 })), 'newer');
  assert.equal(await errorOf('x'.repeat(1_048_577)), 'tooBig');
  assert.equal(await errorOf(await encodeGear({ v: 1, pad: 'x'.repeat(2_097_153) })), 'tooBig');
});

test('valid compressed data that is not a gear object is broken', async () => {
  for (const v of [[1], null, 'x', {}]) assert.equal(await errorOf(await encodeGear(v)), 'broken', JSON.stringify(v));
});

test('every error has its message', () => {
  assert.deepEqual(Object.keys(ERROR_TEXT).sort(), ['broken', 'newer', 'notGear', 'tooBig']);
});
