import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createUsage } from '../public/_shared/gear/usage.js';

const gear = (currentClassId) => ({ name: '角色名', profile: { multiClass: { currentClassId } } });
function counter() {
  const calls = [];
  return { calls, count: createUsage(() => ({ track: (...a) => { calls.push(a); } })) };
}

test('own codes, samples and shares are three events, with nothing but the name of the arcana', () => {
  const { calls, count } = counter();
  for (const from of ['own', 'example', 'shared']) count(gear(2), from);
  assert.deepEqual(calls, ['gear-own', 'gear-example', 'gear-shared'].map((name) => [name, { arcana: '聖詠者' }]));
});

test('an arcana counts once per page load, another one counts too', () => {
  const { calls, count } = counter();
  for (const id of [2, 7, 2, 7]) count(gear(id), 'own');
  assert.deepEqual(calls.map(([, d]) => d.arcana), ['聖詠者', '幻變槍手']);
});

test('what the code says instead of a known arcana is not sent', () => {
  const { calls, count } = counter();
  for (const g of [gear('<b>角色名</b>'), gear(999), gear(0), {}]) count(g, 'own');
  assert.deepEqual(calls.map(([, d]) => d.arcana), ['其他', '無']);
});

test('a blocked or failing tracker does not break the page', async () => {
  createUsage(() => undefined)(gear(2), 'own');
  createUsage(() => ({ track() { throw new Error('x'); } }))(gear(2), 'own');
  createUsage(() => ({ track: () => Promise.reject(new Error('x')) }))(gear(2), 'own');
  await new Promise((r) => setImmediate(r));
});

test('the page counts only gear that is on show', () => {
  const source = readFileSync(new URL('../public/_shared/gear/page.js', import.meta.url), 'utf8');
  const load = source.slice(source.indexOf('async function load('), source.indexOf("oneColumn.addEventListener('change'"));
  assert.equal(source.split('countUsage(').length, 2);
  assert.ok(load.indexOf("countUsage(gear, example ? 'example' : isSharePath(location.pathname) ? 'shared' : 'own')") > load.lastIndexOf('return;'));
});
