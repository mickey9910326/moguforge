// What of the metadata goes into a code: numbers unless they are left out by name, text and 64-bit values only by name. All values are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { createFolds } from '../public/_shared/gear/folds.js';
import { META_RULE, carriesAllNumbers, trimItemMeta, unreadKeys } from '../public/_shared/gear/keys.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { buildModel, freshUi, renderPage } from '../public/_shared/gear/view.js';

const kept = (text) => assert.equal(trimItemMeta(text), text);
const dropped = (...tokens) => { for (const t of tokens) assert.equal(trimItemMeta(t), '', t); };

test('a number goes in without being listed', () => {
  kept('MDEF:f:10;QUAL:4:85;IM_MGC:f:0.090000004;SI_ASE:4:7;NEW_EGO:b:true;IMEE:b:false;0_skill:2:30534;IMSIUV7:4:-3;X:f:-1.5e-05;');
});

test('names, texts and entity ids never go in', () => {
  for (const key of ['LSOW', 'OWNER', 'MKNAME', 'IMDN', 'AUTHOR', 'IMBMN', 'IMBF', 'ASTACI', 'WB0N', 'WB1N', 'WB2N', 'AR_P', 'TITLE', 'MGCSEL', 'SSBI', 'SCORE', 'SVR', 'TARGET', 'ASTACDI', 'NEVER_SEEN']) {
    dropped(`${key}:s:某人;`, `${key}:s:someone;`, `${key}:s:123;`, `${key}:s:;`);
  }
  for (const key of ['IMNEFSO', 'IMBM', 'IMCMMO', 'GRI_GT', 'EVALUE', 'NEVER_SEEN']) dropped(`${key}:8:4500000000000001;`, `${key}:8:5;`);
  dropped('MEB:B:eJxFzbEL;', 'OWNER:甲:1;', 'QUAL:16:1;', 'QUAL::1;');
});

test('a number that could be an id or a time is dropped, and so is one of a listed key with another type', () => {
  dropped('QUAL:4:4500000000000001;', 'QUAL:4:1767920000;', 'QUAL:f:1,2;', 'QUAL:4:12a;', 'QUAL:4:;', 'QUAL:4:some:one;', 'QUAL:4:true;', 'MDEF:s:10;', 'MDEF:8:10;', 'QUAL:4:1e400;');
});

test('keys must look like keys', () => {
  dropped('甲:4:1;', 'A B:4:1;', '<b>:4:1;', '12345:4:1;', `${'K'.repeat(25)}:4:1;`, ':4:1;');
  kept(`${'K'.repeat(24)}:4:1;`);
});

test('numbers without use stay out', () => {
  for (const key of ['FORMID', 'IMDTI', 'SID', 'S_PST_ID', 'COUPID', 'COUP', 'AFRR', 'AFRX', 'AFRY', 'WB0R', 'WB0X', 'WB2Z', 'MTWR', 'NMTWR', 'NMAC', 'BAG_TAG', 'EXCLUSIVE_BAG', 'IBOR', 'ABRST', 'ABTRST', 'DERT', 'OIC1', 'OIF', 'WSCI', 'WSC_7', 'WSF', 'c1']) dropped(`${key}:4:5;`);
});

test('the texts that go in have one form only', () => {
  kept('UPR1:s:52453,1329,5,-2000;UPR6:s:52366,1274,0.08,0.08,0.08,2;MIESUI:s:1,1,129,;IMOWCTS:s:1;LKUP:8:262244;WU:s:0000003200001c;FL_BonusDamage0:8:63933692400000;');
  dropped('UPR1:s:someone;', 'UPR1:s:5;', 'UPR1:s:4500000000000001,5;', 'UPR1:s:1,某人;', 'UPR7:s:1,2;', 'UPR1:4:5;', 'MIESUI:s:60,a;', 'MIESUI:s:4500000000000001,;', 'IMOWCTS:s:123;', 'IMOWCTS:s:x;', 'LKUP:8:4500000000000001;', 'LKUP:s:5;');
  assert.equal(trimItemMeta('WU:s:abcde03200001C;'), 'WU:s:0000003200001C;');
});

test('a flood of keys is cut, but never the listed ones', () => {
  const flood = Array.from({ length: 5000 }, (_, i) => `K${i}:4:${i};`).join('');
  const out = trimItemMeta(`${flood}MDEF:f:10;`);
  assert.ok(out.length < 1300 && out.endsWith('MDEF:f:10;'), String(out.length));
  assert.deepEqual([trimItemMeta(undefined), trimItemMeta(5), trimItemMeta('')], ['', '', '']);
});

test('the page tells what an old code left out from what is not there', () => {
  assert.equal(carriesAllNumbers(normalizeGear({ v: 1, metaRule: META_RULE })), true);
  for (const metaRule of [undefined, 1, '2', null, -1]) assert.equal(carriesAllNumbers(normalizeGear({ v: 1, metaRule })), false, String(metaRule));
});

const data = buildGearData({});
const entry = (pocket, metadata) => ({ pocket, item: { id: 1, metadata } });
const page = (gear) => { const ui = { ...freshUi(), isOpen: () => true }; return renderPage(buildModel(normalizeGear(gear), data, ui), ui); };

test('keys no calculation reads are listed, also those of the extra sets and totems', () => {
  const gear = { items: [entry(5, 'MDEF:f:1;QUAL:4:85;OWNER:s:someone;'), entry(6, 'QUAL:4:90;')], totems: [entry(1, 'NEWT:2:3;ISBSTR:2:5;')],
    extraSets: { sets: [{ index: 0, items: [{ slot: 0, item: { id: 1, metadata: 'QUAL:4:85;SI_ASE:4:7;' } }] }] } };
  assert.deepEqual(unreadKeys(gear), [{ key: 'NEWT', items: 1, values: ['3'] }, { key: 'QUAL', items: 3, values: ['85', '90'] }, { key: 'SI_ASE', items: 1, values: ['7'] }]);
  assert.deepEqual(unreadKeys({}), []);
});

test('they stand behind the debug switch, change nothing else, and an old code has neither', () => {
  const plain = { v: 1, items: [entry(5, 'MDEF:f:7;')] };
  const more = { v: 1, metaRule: META_RULE, items: [entry(5, 'MDEF:f:7;QUAL:4:85;')] };
  const cut = (html) => html.replace(/<div class="g-debug">[\s\S]*$/, '');
  assert.equal(cut(page(more)).trimEnd(), page(plain).trimEnd());
  assert.ok(page(more).includes('QUAL') && !page(plain).includes('還沒支援的欄位'));
  const ui = freshUi();
  const folds = createFolds(null);
  const first = renderPage(buildModel(normalizeGear(more), data, ui), ui, (id) => folds.isOpen(id, true));
  assert.match(first, /<div id="gear-debug-body" hidden><section class="card g-unread"[\s\S]*QUAL/, 'out of sight at first');
});
