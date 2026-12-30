// What of the params of a condition goes into a code: all of it but times, entity ids and packed text, told by the form of the value, so that a number that
// raises a stat cannot be left out because nobody listed its name. All values are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { META_RULE, carriesAllNumbers, carriesStates, trimStateParams } from '../public/_shared/gear/keys.js';

const kept = (text) => assert.equal(trimStateParams(text), text);

test('numbers, switches and lists of numbers go in, whatever their key', () => {
  kept('MCMBAMAX:f:98.2229;SSAD:4:12;MCMBGA:b:false;SPDPC:f:0.10000000149011612;SRDMD:f:902835.5625;ACCVV1:f:-1.5e-05;6:f:36;CONDITION_FAST_MOVE_NO_LOCK:b:true;');
  kept('NEVER_SEEN:4:5;NEW_LIST:s:1,2.5,-3;NEW_LONG:8:42;NEW_TEXT:s:true;MCFCTL:s:;');
});

test('known times, entity ids and the shape of a magic circle leave nothing behind', () => {
  for (const key of ['SBT', 'MCAGT', 'MCCT', 'MCFCLUT', 'LAST_USE_TIME']) assert.equal(trimStateParams(`${key}:8:63922323583596;`), '', key);
  for (const key of ['MCNDSRC', 'MCAORMI', 'MCID', 'UIX', 'OWNER', 'BuffItemOID']) assert.equal(trimStateParams(`${key}:8:4500000000000001;`), '', key);
  assert.equal(trimStateParams('MCLV:4:10;MCEB:s:eJxjYGVgYDjz/8wqIM0ABQ==;MCEID:4:1;'), 'MCLV:4:10;MCEID:4:1;');
});

test('a short number under one of these names is still a number', () => {
  kept('OWNER:4:5;SSA:f:0.3;SBT:8:0;');
});

test('what is kept out under a new name leaves the name, so the page can tell that something is missing', () => {
  assert.equal(trimStateParams('NEW_ID:8:4500000000000001;NEW_TIME:4:1767920000;NEW_TEXT:s:someone;NEW_NAME:s:某人;NEW_PACK:s:AwA=;'), 'NEW_ID:8:;NEW_TIME:4:;NEW_TEXT:s:;NEW_NAME:s:;NEW_PACK:s:;');
  assert.equal(trimStateParams('NEW_LIST:s:1,4500000000000001;NEW:f:1:2;'), 'NEW_LIST:s:;NEW:f:;');
});

test('the same again changes nothing, and no text without the form gets in', () => {
  const once = trimStateParams('A:4:1;SBT:8:63922323583596;NEW_ID:8:4500000000000001;NEW_TEXT:s:someone;');
  assert.equal(trimStateParams(once), once);
  for (const wrong of ['甲:4:1;', 'A B:4:1;', '<b>:4:1;', '4500000000000001:4:1;', `${'K'.repeat(41)}:4:1;`, 'A:甲:1;', 'A:16:1;', 'A:4;', 'A;', undefined, 5, '']) assert.equal(trimStateParams(wrong), '', String(wrong));
});

test('a flood is cut', () => {
  assert.ok(trimStateParams(Array.from({ length: 5000 }, (_, i) => `K${i}:4:${i};`).join('')).length < 1300);
});

test('the code says whether the params of all conditions are in it', () => {
  const rule = (metaRule) => { const g = normalizeGear({ v: 2, metaRule }); return [carriesAllNumbers(g), carriesStates(g)]; };
  assert.deepEqual([rule(META_RULE), rule(2), rule(undefined)], [[true, true], [true, false], [false, false]]);
});
