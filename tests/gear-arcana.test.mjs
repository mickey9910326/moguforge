import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { allArcana, arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { renderSupport, supportOf } from '../public/_shared/gear/support.js';
import { STATS } from '../public/_shared/gear/info.js';

const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

test('headline follows the arcana', () => {
  assert.deepEqual(ids.map((id) => arcanaOf(id).headline[0]), ['attackMax', 'magicAttack', 'magicAttack', 'attackMax', 'attackMax', 'attackMax', 'attackMax', 'alchemyFire', 'attackMax', 'attackMax']);
  assert.equal(arcanaOf(8).headline.length, 4);
  for (const id of ids) for (const key of arcanaOf(id).headline) assert.ok(STATS.some((s) => s.key === key), key);
});

test('an arcana without a definition, or a hostile id, has the panel and nothing else', () => {
  for (const id of [undefined, null, 11, 99, 'constructor', '__proto__']) {
    assert.deepEqual(arcanaOf(id), { name: null, support: 'panel', korean: false, unsure: [], differs: [], headline: ['attackMax', 'attackMin'], others: [], rates: null, party: null, ranking: null, circles: null, sync: null, derived: [], command: null, highlights: ['balance'], color: null, emblem: null });
  }
});

test('the title names every arcana once, by how far it is supported', () => {
  const [ready, trial, panel] = supportOf().map((s) => s.names);
  assert.deepEqual(ready, ['聖詠者（無指令）'], 'as the player decided');
  assert.deepEqual(trial, ['元素騎士', '縛魂者', '秘術遊俠', '爆裂槍兵', '幻變槍手', '禁忌鍊金士（無指令）', '旋律人偶師（無指令）', '狂怒鬥士']);
  assert.deepEqual(panel, ['聖盾守衛']);
  assert.deepEqual(allArcana.map((a) => a.id), ids);
  for (const a of allArcana) assert.equal(a.support === 'panel', !a.rates && !a.party, a.name); // the level goes with what the arcana has
  const html = renderSupport();
  for (const { name } of allArcana) assert.ok(html.includes(`<span>${name}`), name);
  const page = readFileSync(new URL('../public/gear/index.html', import.meta.url), 'utf8').replace(/<button[^>]*data-example[^>]*>[^<]*</g, ''); // a sample says nothing of the support
  assert.ok(page.includes('id="gear-support"') && !allArcana.some((a) => a.support !== 'ready' && page.includes(a.name)));
});

test('every arcana skill with a talent skill names rows of its own arcana', () => {
  for (const id of ids.filter((i) => arcanaOf(i).rates)) {
    const { rates } = arcanaOf(id);
    const arcanaSkills = rates.filter((r) => r.borrows);
    assert.ok(arcanaSkills.length && ![7, 9].includes(id) || rates.filter((r) => r.skill >= 59000).every((r) => r.borrows));
    for (const { borrows } of arcanaSkills) for (const key of borrows.from) assert.ok(rates.some((r) => r.key === key && r.skill < 59000), key);
  }
});

test('every definition is in the index, and nothing outside this folder names a single arcana', () => {
  const dir = new URL('../public/_shared/gear/', import.meta.url);
  const files = readdirSync(new URL('arcana/', dir)).filter((f) => f !== 'index.js');
  assert.equal(files.length, ids.length);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /[cC]lassId\s*[!=]==?\s*\d/, f);
  }
});
