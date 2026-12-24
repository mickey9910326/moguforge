// The magic attack a weapon or a glove has by itself, key WU: 14 hex digits, the last two are it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEM_KEYS, trimMeta } from '../public/_shared/gear/keys.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { ownMagicAttack } from '../public/_shared/gear/sources.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { detailOf } from '../public/_shared/gear/detail.js';

const data = buildGearData({ gear_item_name: [{ item_id: 1, local_name: '魔杖' }] });
const magic = (items, weaponSet = 'I') => sourceTable({ items }, data, { weaponSet }).totals.magicAttack.value ?? 0;
const at = (pocket, metadata, more) => ({ pocket, item: { id: 1, metadata, ...more } });

test('a code may hold WU, without the five digits nobody knows the meaning of', () => {
  assert.equal(trimMeta('WU:s:0000003200001c;', ITEM_KEYS), 'WU:s:0000003200001c;');
  assert.equal(trimMeta('WU:s:abcde03200001C;', ITEM_KEYS), 'WU:s:0000003200001C;');
  for (const wrong of ['WU:s:1c;', 'WU:s:0000003200001cff;', 'WU:s:0000003200001g;', 'WU:4:00000032000019;', 'WU:s:;']) assert.equal(trimMeta(wrong, ITEM_KEYS), '', wrong);
});

test('the last two digits are magic attack, of the held weapon set and the armour', () => {
  assert.equal(magic([at(10, 'WU:s:0000003200001c;'), at(6, 'WU:s:00000000000064;'), at(11, 'WU:s:0000000000002d;')]), 128);
  assert.equal(magic([at(10, 'WU:s:0000003200001c;'), at(11, 'WU:s:0000000000002d;')], 'II'), 45);
});

test('upgrade effects are another number, so both count', () => {
  assert.equal(magic([at(10, 'WU:s:0000000000001c;', { upgradeEffects: [{ code: 53, value: 5 }] })]), 33);
});

test('a number that could be negative is not guessed', () => {
  assert.equal(ownMagicAttack('WU:s:000000000000fb;'), null);
  assert.equal(ownMagicAttack('WU:s:0000000000007f;'), 127);
  assert.equal(ownMagicAttack('MDEF:f:2;'), 0);
  assert.equal(ownMagicAttack('WU:s:xyz;'), 0);
  const { groups } = sourceTable({ items: [at(10, 'WU:s:000000000000fb;')] }, data);
  const row = groups.find((g) => g.id === 'weapon').rows[0];
  assert.deepEqual([row.stats, row.unmapped], [{}, 1]);
});

test('the details of the item show it', () => {
  const gear = { items: [at(10, 'WU:s:0000003200001c;')] };
  const { sections } = detailOf('p:10', gear, data, { weaponSet: 'I', groups: [] });
  assert.equal(sections.find((s) => s.title === '道具屬性').rows.find((r) => r.label === '魔法攻擊力').value, 28);
});
