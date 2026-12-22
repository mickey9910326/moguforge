// The extra damage of arcana skills: a column of its own, filled into the commands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeGear } from '../public/_shared/gear/codec.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { SET_ROLLS } from '../public/_shared/gear/keys.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { overviewOf } from '../public/_shared/gear/overview.js';
import { autoFields } from '../public/_shared/gear/procat.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';

const code = readFileSync(new URL('../public/_shared/gear/examples/gunslinger.txt', import.meta.url), 'utf8').trim();
const { gear } = await decodeGear(code);
// The gunslinger of the example has awakening 21.
const data = buildGearData({ arcana_awakening_level: Array.from({ length: 21 }, (_, i) => ({ awakening_level: i + 1, exp: i < 20 ? 1 : 0 })),
  arcana_awakening_bonus: [{ class_id: 7, awakening_level: 21, attack_min: 11, attack_max: 11, arcana_skill_bonus_damage: 21 }] });
const withCoin = (metadata) => ({ ...gear, totems: [{ pocket: 115, item: { id: 5160409, attackMax: 10, metadata } }] });
const NEW = withCoin('IMITCD:f:7;IMITAKD:f:1.8;');
const OLD = withCoin('IMITCD:f:7;');
const model = (g) => buildModel(g, data, { ...freshUi(), img: () => null, isOpen: () => true });

test('it is listed beside the extra damage and not added to it', () => {
  const m = model(NEW);
  assert.equal(m.table.totals.arcanaDamage.value, 3.9); // 1.8 of the coin, 2.1 of the awakening
  assert.equal(m.table.totals.extraDamage.value, 1); // of an event buff of this character
  assert.deepEqual(overviewOf(m).cells.filter((f) => /額外傷害/.test(f.label)).map((f) => [f.label, f.value]), [['額外傷害', '1%'], ['秘法額外傷害', '3.9%']]);
  assert.match(renderSections(m, { ...freshUi(), img: () => null, isOpen: () => true }).rates, /未計入：額外傷害、秘法額外傷害/);
});

test('an older code asks for a new one instead of showing a smaller number', () => {
  assert.match(model(OLD).table.totals.arcanaDamage.partial, /重新複製/);
  assert.equal(model(NEW).table.totals.arcanaDamage.partial, undefined);
});

test('the commands take it, and still ask when the code is too old', () => {
  const [now, before] = [NEW, OLD].map((g) => autoFields(g, data));
  assert.deepEqual([now.arcanaBonus.value, now.totemArcana.value], [3.9, 1.8]);
  assert.match(now.arcanaBonus.note ?? now.arcanaBonus.text ?? JSON.stringify(now.arcanaBonus), /圖騰 1\.8＋附魔 0＋覺醒 2\.1/);
  assert.deepEqual([before.arcanaBonus, before.totemArcana], [undefined, undefined]);
});

test('the command of the gunslinger takes the whole total, the totem field only the totem', () => {
  const RELIC = { pocket: 32, item: { id: 1, attackMax: 0, metadata: '' } };
  for (const g of [NEW, { ...NEW, totems: [] }, { ...NEW, items: [...(NEW.items ?? []), RELIC] }]) {
    const auto = autoFields(g, data);
    assert.equal(auto.arcanaBonus.value, model(g).table.totals.arcanaDamage.value);
    assert.equal(auto.totemArcana.value, g.totems.length ? 1.8 : 0);
  }
});

test('the training talent, age, rebirths and highest level of the profile are whole numbers; talent 0 is one', () => {
  const of = (profile) => normalizeGear({ v: 1, profile }).profile;
  const good = { trainingTalent: 0, age: 11, rebirths: 123, maxLevel: 200 };
  assert.deepEqual(of(good), good);
  assert.deepEqual(of({ trainingTalent: 256, age: -1, rebirths: 1.5, maxLevel: '200' }), {});
});

test('the rolled points of the second piercing resistance are read', () => assert.equal(SET_ROLLS.pierce_regist_2, 'PR2'));
