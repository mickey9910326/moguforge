import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGearData } from '../public/_shared/gear/data.js';
import { sourceTable } from '../public/_shared/gear/total.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { ITEM_KEYS, trimMeta } from '../public/_shared/gear/keys.js';
import { autoFields as gunFields } from '../public/_shared/gear/procat.js';
import { autoFields as bowFields } from '../public/_shared/gear/procat-archer.js';

const data = buildGearData({ gear_item_name: [{ item_id: 1, local_name: '雙槍' }] });
// 2026-12-24 07:00 and 2026-11-12 07:00 in Taiwan.
const LATER = 'FL_BonusDamage0:8:63933692400000;', OVER = 'FL_BonusDamage0:8:63930063600000;';
const gear = (metadata, more = [], extra = {}) => ({ v: 1, capturedAt: '2026-12-22T19:22:24+08:00', panel: {}, items: [{ pocket: 10, item: { id: 1, metadata } }, ...more], ...extra });
const AURA = { pocket: 51, item: { id: 85629 } };
const SERVICE = { conditions: [{ id: 747, params: '' }] };
const table = (g, opt = {}) => sourceTable(g, data, opt);
const page = (g, selected) => { const ui = { ...freshUi(), ...(selected && { selected }) }; for (const id of ['weapon', 'aura']) ui.open.add(id); return renderSections(buildModel(g, data, ui), ui); };

test('the key of the artisan bonus passes with its time only', () => {
  assert.equal(trimMeta(`${LATER}FL_BonusDamage0_t:s:2026 12/24;`, ITEM_KEYS), LATER);
  assert.equal(trimMeta('FL_BonusDamage0:8:4500000000000001;FL_BonusDamage0:s:63933692400000;FL_BonusDamage0:8:1;MDEF:8:63933692400000;', ITEM_KEYS), '');
});

test('the artisan bonus of the main hand multiplies until its time', () => {
  assert.deepEqual(table(gear(LATER)).finalDamage, [{ name: '工匠額外傷害', percent: 3 }]);
  assert.equal(table(gear(LATER)).totals.extraDamage.value, null);
  assert.deepEqual(table(gear(OVER)).finalDamage, []);
  assert.deepEqual(table(gear(LATER, [], { capturedAt: '2026-12-24T07:00:00+08:00' })).finalDamage, []);
  assert.equal(table(gear(LATER, [], { capturedAt: '2026-12-24T06:59:59+08:00' })).finalDamage.length, 1);
  assert.deepEqual(table(gear(LATER, [], { capturedAt: undefined })).finalDamage, []);
  assert.deepEqual(table(gear(LATER), { weaponSet: 'II' }).finalDamage, []);
});

test('the power of Dagda is known by its id, also without a name in the tables', () => {
  assert.deepEqual(table(gear('', [AURA])).finalDamage, [{ name: '達可達的強力威光', percent: 5 }]);
  assert.deepEqual(table(gear('', [{ pocket: 51, item: { id: 1 } }])).finalDamage, []);
  assert.deepEqual([gunFields(gear('', [AURA]), data).auraDakoda.value, gunFields(gear(''), data).auraDakoda.value], [1, 0]);
});

test('each multiplier has a line and more than one their product', () => {
  const all = page(gear(LATER, [AURA], SERVICE));
  for (const text of ['工匠額外傷害', '達可達的強力威光', '優質戰鬥服務', '×1.0923']) {
    assert.ok(all.stats.includes(text), text);
    assert.ok(!all.overview.includes(text), `${text} is not in the overview for now`);
  }
  assert.ok(all.total.includes('最終傷害 ×1.03') && all.total.includes('最終傷害 ×1.05'));
  assert.ok(!page(gear(LATER)).stats.includes('最終傷害合計'));
});

test('the item says how long the bonus lasts, or that it is over', () => {
  assert.match(page(gear(LATER), 'p:10').detail, /最終傷害 ×1\.03[\s\S]*2026-12-24 07:00/);
  assert.match(page(gear(OVER), 'p:10').detail, /工匠額外傷害[\s\S]*已過期（2026-11-12）/);
  assert.match(page(gear('', [AURA]), 'p:51').detail, /達可達的強力威光[\s\S]*最終傷害 ×1\.05/);
});

test('the archer command takes the propeller from the weapon: 0 when it is over or was never used', () => {
  const field = (g) => bowFields({ gear: g, data, weaponSet: 'I', manualFarm: [], table: table(g), circles: null }).propeller?.value;
  assert.deepEqual([field(gear(LATER)), field(gear(OVER)), field(gear(''))], [1, 0, 0]);
});
