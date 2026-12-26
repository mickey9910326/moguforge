import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { KINDS } from '../public/_shared/gamedata.js';
import { exportBuild, writeBuild, TABLES, GEAR_TABLES, ASTROLOGIST_TABLES, TRAIT_TABLES, IMAGE_SOURCES } from '../tools/gamedata/export.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
const PNG_A = Buffer.from('89504e47-a', 'utf8');
const PNG_B = Buffer.from('89504e47-b', 'utf8');

function tmp() { return mkdtempSync(join(tmpdir(), 'gd-export-')); }

// Builds a minimal mabitsequal-shaped sqlite. Options tweak one thing at a time.
function fixture({ schema = 15, region = 'tw', version = '173', titleIcon = true, arcanaIcon = false, drop, badIcon = false, extraBlob = false } = {}) {
  const dir = tmp();
  const path = join(dir, 'db.sqlite');
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA user_version = ${schema}`);
  db.exec('CREATE TABLE icon (icon_id INTEGER PRIMARY KEY, image_png BLOB, sha256 TEXT)');
  db.prepare('INSERT INTO icon VALUES (?, ?, ?)').run(1, PNG_A, 'x');
  db.prepare('INSERT INTO icon VALUES (?, ?, ?)').run(2, PNG_A, 'x');
  db.prepare('INSERT INTO icon VALUES (?, ?, ?)').run(3, PNG_B, 'x');
  for (const t of [...TABLES, ...(schema >= 16 ? GEAR_TABLES : []), ...(schema >= 18 ? [...ASTROLOGIST_TABLES, ...TRAIT_TABLES] : [])]) {
    if (t === drop) continue;
    if (t === 'meta') {
      db.exec('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
      const ins = db.prepare('INSERT INTO meta VALUES (?, ?)');
      ins.run('region', region); ins.run('game_version', version); ins.run('built_at_iso', '2026-12-10T04:53:30+08:00');
    } else if (t === 'item') {
      db.exec(`CREATE TABLE item (item_id INTEGER PRIMARY KEY, local_name TEXT, local_name_key TEXT, xml TEXT,
        attack_min INTEGER, note TEXT, category TEXT, description TEXT, icon_id INTEGER${extraBlob ? ', raw BLOB' : ''})`);
      const ins = db.prepare('INSERT INTO item (item_id, local_name, local_name_key, xml, attack_min, note, icon_id) VALUES (?,?,?,?,?,?,?)');
      ins.run(2000, '乙', 'item.2', '<x/>', 5, '', 2);
      ins.run(1000, '甲', 'item.1', '<x/>', null, 'n', 1);
      ins.run(3000, '丙', 'item.3', '<x/>', 7, null, badIcon ? 99 : null);
      if (extraBlob) db.prepare('UPDATE item SET raw = ? WHERE item_id = 1000').run(Buffer.from([1, 2]));
    } else if (t === 'title') {
      db.exec(`CREATE TABLE title (title_id INTEGER PRIMARY KEY, local_name TEXT${titleIcon ? ', icon_id INTEGER' : ''})`);
      if (titleIcon) db.prepare('INSERT INTO title VALUES (?, ?, ?)').run(5000, '稱號', 3);
      else db.prepare('INSERT INTO title VALUES (?, ?)').run(5000, '稱號');
    } else if (t === 'skill') {
      db.exec('CREATE TABLE skill (skill_id INTEGER PRIMARY KEY, local_name TEXT, icon_id INTEGER)');
      db.prepare('INSERT INTO skill VALUES (?, ?, ?)').run(10001, '技能', 3);
    } else if (t === 'character_condition') {
      db.exec('CREATE TABLE character_condition (condition_id INTEGER PRIMARY KEY, local_name TEXT, icon_id INTEGER)');
      db.prepare('INSERT INTO character_condition VALUES (?, ?, ?)').run(1, '狀態', null);
    } else if (t === 'race_skill') {
      db.exec('CREATE TABLE race_skill (race_id INTEGER, skill_id INTEGER, lv INTEGER, PRIMARY KEY (race_id, skill_id))');
      const ins = db.prepare('INSERT INTO race_skill VALUES (?, ?, ?)');
      ins.run(2, 1, 1); ins.run(1, 2, 1); ins.run(1, 1, 1);
    } else if (t === 'ogham_script') {
      db.exec('CREATE TABLE ogham_script (ogham_script_id INTEGER PRIMARY KEY, initial TEXT, icon_id INTEGER)');
      db.prepare('INSERT INTO ogham_script VALUES (?, ?, ?)').run(4, 'S', 3);
    } else if (t === 'arcana') {
      db.exec(`CREATE TABLE arcana (class_id INTEGER PRIMARY KEY, local_name TEXT${arcanaIcon ? ', icon_id INTEGER' : ''})`);
      if (arcanaIcon) { const ins = db.prepare('INSERT INTO arcana VALUES (?, ?, ?)'); ins.run(7, '秘法', 3); ins.run(8, '沒有圖', null); }
      else db.prepare('INSERT INTO arcana VALUES (?, ?)').run(7, '秘法');
    } else if (['astrologist_effect', 'astrologist_card', 'astrologist_card_type'].includes(t)) {
      const id = { astrologist_effect: 'effect_id', astrologist_card: 'card_id', astrologist_card_type: 'card_type' }[t];
      db.exec(`CREATE TABLE ${t} (${id} INTEGER PRIMARY KEY, local_name TEXT, local_name_key TEXT, icon_id INTEGER)`);
      db.prepare(`INSERT INTO ${t} VALUES (?, ?, ?, ?)`).run(3, '星', 'astrologistdesc.1', 3);
    } else if (t === 'astrologist_card_grade') {
      db.exec('CREATE TABLE astrologist_card_grade (card_id INTEGER, grade INTEGER, var1 REAL, PRIMARY KEY (card_id, grade)) WITHOUT ROWID');
      db.prepare('INSERT INTO astrologist_card_grade VALUES (?, ?, ?)').run(3, 0, 2.5);
    } else if (t === 'specialization') {
      db.exec('CREATE TABLE specialization (specialization_id INTEGER PRIMARY KEY, skill_id INTEGER, local_name TEXT, local_name_key TEXT, category INTEGER, icon_id INTEGER)');
      db.prepare('INSERT INTO specialization VALUES (?, ?, ?, ?, ?, ?)').run(10002, 58002, '衝擊相消', 'specializationcommon.55', 2, 3);
    } else if (t === 'race') {
      db.exec('CREATE TABLE race (race_id INTEGER PRIMARY KEY, local_name TEXT, string_id TEXT)');
    } else if (t === 'farm_facility') {
      db.exec('CREATE TABLE farm_facility (facility_id INTEGER PRIMARY KEY, kit_item_id INTEGER, additional_bonus_id INTEGER, xml TEXT)');
      const ins = db.prepare('INSERT INTO farm_facility VALUES (?, ?, ?, ?)');
      ins.run(20, 3000, 7, '<x/>'); ins.run(21, 1000, null, '<x/>');
    } else {
      db.exec(`CREATE TABLE ${t} (id INTEGER PRIMARY KEY, v TEXT)`);
      db.prepare(`INSERT INTO ${t} VALUES (1, 'a')`).run();
    }
  }
  db.close();
  return path;
}

test('exportBuild transforms rows and collects per-id images', () => {
  const b = exportBuild(fixture(), 'tw-v173.2');
  assert.equal(b.dir, 'v173.2-s15');
  assert.equal(b.region, 'tw');
  assert.equal(b.schema, 15);
  const items = JSON.parse(b.tables.get('item'));
  assert.deepEqual(items.map((r) => r.item_id), [1000, 2000, 3000]);
  assert.deepEqual(items[0], { item_id: 1000, local_name: '甲', note: 'n', icon: sha(PNG_A) });
  assert.deepEqual(items[1], { item_id: 2000, local_name: '乙', attack_min: 5, icon: sha(PNG_A) });
  assert.deepEqual(items[2], { item_id: 3000, local_name: '丙', attack_min: 7 });
  assert.equal(b.images.inv.get('1000').sha256, sha(PNG_A));
  assert.equal(b.images.inv.get('2000').sha256, sha(PNG_A));
  assert.equal(b.images.inv.has('3000'), false);
  assert.equal(b.images.title.get('5000').sha256, sha(PNG_B));
  assert.equal(b.images.charactercondition.size, 0);
  assert.equal(b.imagesIndex.titleimage['5000'], sha(PNG_B));
  assert.equal(b.imagesIndex.skillimage['10001'], sha(PNG_B));
  const rs = JSON.parse(b.tables.get('race_skill'));
  assert.deepEqual(rs.map((r) => [r.race_id, r.skill_id]), [[1, 1], [1, 2], [2, 1]]);
  assert.equal(b.latest.tag, 'tw-v173.2');
  assert.equal(b.latest.dir, 'gamedata/tw/v173.2-s15/');
  assert.equal(b.latest.schema, 15);
  assert.equal(b.latest.game_version, '173');
  assert.equal(b.manifest.built_at, '2026-12-10T04:53:30+08:00');
});

test('schema 16 adds the gear tables and ogham icons', () => {
  const b = exportBuild(fixture({ schema: 16 }), 'tw-v173.2');
  assert.equal(b.dir, 'v173.2-s16');
  for (const t of GEAR_TABLES) assert.ok(b.tables.has(t), t);
  assert.deepEqual(JSON.parse(b.tables.get('ogham_script')), [{ ogham_script_id: 4, initial: 'S', icon: sha(PNG_B) }]);
  assert.equal(b.images.ogham.get('4').sha256, sha(PNG_B));
  assert.equal(b.imagesIndex.oghamimage['4'], sha(PNG_B));
  assert.throws(() => exportBuild(fixture({ schema: 16, drop: 'talent_title' }), 'tw-v173'), /talent_title/);
});

test('schema 17 adds the badges of the arcana; schema 16 has none', () => {
  const b = exportBuild(fixture({ schema: 17, arcanaIcon: true }), 'tw-v173');
  assert.equal(b.dir, 'v173-s17');
  assert.deepEqual(JSON.parse(b.tables.get('arcana')), [{ class_id: 7, local_name: '秘法', icon: sha(PNG_B) }, { class_id: 8, local_name: '沒有圖' }]);
  assert.deepEqual(b.imagesIndex.arcanaimage, { 7: sha(PNG_B) });
  assert.deepEqual(exportBuild(fixture({ schema: 16 }), 'tw-v173').imagesIndex.arcanaimage, {});
});

test('schema 18 adds the star chart and card tables with their icons', () => {
  const b = exportBuild(fixture({ schema: 18, arcanaIcon: true }), 'tw-v173');
  assert.equal(b.dir, 'v173-s18');
  for (const t of [...TABLES, ...GEAR_TABLES, ...ASTROLOGIST_TABLES]) assert.ok(b.tables.has(t), t);
  assert.deepEqual(JSON.parse(b.tables.get('astrologist_effect')), [{ effect_id: 3, local_name: '星', icon: sha(PNG_B) }]);
  assert.deepEqual(JSON.parse(b.tables.get('astrologist_card_grade')), [{ card_id: 3, grade: 0, var1: 2.5 }]);
  for (const kind of ['astrologisteffect', 'astrologistcard', 'astrologistcardtype']) assert.deepEqual(b.imagesIndex[`${kind}image`], { 3: sha(PNG_B) }, kind);
  for (const t of ASTROLOGIST_TABLES) assert.throws(() => exportBuild(fixture({ schema: 18, drop: t }), 'tw-v173'), new RegExp(`missing table ${t}$`));
});

test('schema 18 adds the combat traits with their cards, by the id of the trait', () => {
  const b = exportBuild(fixture({ schema: 18, arcanaIcon: true }), 'tw-v173');
  assert.deepEqual(JSON.parse(b.tables.get('specialization')), [{ specialization_id: 10002, skill_id: 58002, local_name: '衝擊相消', category: 2, icon: sha(PNG_B) }]);
  assert.deepEqual(b.imagesIndex.specializationimage, { 10002: sha(PNG_B) });
  assert.throws(() => exportBuild(fixture({ schema: 18, drop: 'specialization' }), 'tw-v173'), /missing table specialization$/);
});

test('schema 18 lists the names of the pets by themselves: the race table is too big for a phone', () => {
  const path = fixture({ schema: 18 });
  const db = new DatabaseSync(path);
  const ins = db.prepare('INSERT INTO race VALUES (?, ?, ?)');
  ins.run(524, '夏瑪拉', '/pet/cheetah/vehicle/');
  ins.run(169, '撒拉布蘭道馬', '/pet/horse/');
  ins.run(170, '', '/pet/horse/');
  ins.run(2057, '魯艾利', '/boss/no_pet_finish/');
  db.close();
  assert.deepEqual(JSON.parse(exportBuild(path, 'tw-v173').tables.get('gear_pet_name')), [{ race_id: 169, local_name: '撒拉布蘭道馬' }, { race_id: 524, local_name: '夏瑪拉' }]);
  assert.ok(!exportBuild(fixture({ schema: 17 }), 'tw-v173').tables.has('gear_pet_name'));
});

test('schema 18 lists the bags of dolls with the doll each calls: that is only in the xml of the item', () => {
  const path = fixture({ schema: 18 });
  const db = new DatabaseSync(path);
  const ins = db.prepare('INSERT INTO item (item_id, local_name, xml) VALUES (?, ?, ?)');
  ins.run(5530175, '優質組合', '<Mabi_Item autobot="311" id="1"/>');
  ins.run(2083, '初音', '<Mabi_Item a="1" autobot="1"/>');
  ins.run(2084, '沒有', '<Mabi_Item notautobot="7"/>');
  db.close();
  assert.deepEqual(JSON.parse(exportBuild(path, 'tw-v173').tables.get('gear_doll_item')), [{ item_id: 2083, autobot_id: 1, local_name: '初音' }, { item_id: 5530175, autobot_id: 311, local_name: '優質組合' }]);
  assert.ok(!exportBuild(fixture({ schema: 17 }), 'tw-v173').tables.has('gear_doll_item'));
});

test('schema 17 neither needs the tables of schema 18 nor mentions them', () => {
  const b = exportBuild(fixture({ schema: 17, arcanaIcon: true }), 'tw-v173');
  assert.deepEqual([...b.tables.keys()].filter((t) => /^(astrologist|specialization)/.test(t)), []);
  assert.deepEqual(Object.keys(b.imagesIndex).filter((k) => /^(astrologist|specialization)/.test(k)), []);
});

test('the page and the notes know every kind of image', () => {
  assert.deepEqual([...KINDS].sort(), Object.keys(IMAGE_SOURCES).sort());
  const notes = readFileSync(new URL('../tools/gamedata/index.html', import.meta.url), 'utf8');
  for (const kind of KINDS) assert.ok(notes.includes(`/${kind}image/tw/{id}/{id}.png`), kind);
});

test('gear_item_name lists equipment, totems and farm kits; kits with a bonus keep their description', () => {
  const path = fixture({ schema: 16 });
  const db = new DatabaseSync(path);
  const ins = db.prepare('INSERT INTO item (item_id, local_name, category) VALUES (?, ?, ?)');
  ins.run(4000, '劍', '/equip/righthand/');
  ins.run(4001, '圖騰', '/usable/totem/');
  ins.run(4002, '藥水', '/usable/potion/');
  ins.run(4003, null, '/equip/head/');
  db.exec("UPDATE item SET description = '[*力量:+' || item_id || ']'");
  db.close();
  const b = exportBuild(path, 'tw-v173');
  assert.deepEqual(JSON.parse(b.tables.get('gear_item_name')), [
    { item_id: 1000, local_name: '甲' }, { item_id: 3000, local_name: '丙', description: '[*力量:+3000]' }, { item_id: 4000, local_name: '劍' }, { item_id: 4001, local_name: '圖騰' }]);
});

test('older schemas export no gear tables', () => {
  const b = exportBuild(fixture(), 'tw-v173');
  assert.deepEqual([...b.tables.keys()].sort(), [...TABLES].sort());
});

test('writeBuild lays out the bucket keys with gzipped tables and a matching manifest', () => {
  const b = exportBuild(fixture(), 'tw-v173.2');
  const out = join(tmp(), 'out');
  writeBuild(b, out);
  assert.deepEqual(readFileSync(join(out, 'invimage/tw/1000/1000.png')), PNG_A);
  assert.deepEqual(readFileSync(join(out, 'invimage/tw/2000/2000.png')), PNG_A);
  assert.deepEqual(readFileSync(join(out, 'titleimage/tw/5000/5000.png')), PNG_B);
  assert.equal(JSON.parse(readFileSync(join(out, 'gamedata/tw/images.json'))).invimage['1000'], sha(PNG_A));
  assert.equal(JSON.parse(readFileSync(join(out, 'gamedata/tw/latest.json'))).tag, 'tw-v173.2');
  const manifest = JSON.parse(readFileSync(join(out, 'gamedata/tw/v173.2-s15/manifest.json')));
  assert.deepEqual(Object.keys(manifest.tables).sort(), [...TABLES].sort());
  for (const [name, info] of Object.entries(manifest.tables)) {
    const gz = readFileSync(join(out, 'gamedata/tw/v173.2-s15', info.file));
    const json = gunzipSync(gz);
    assert.equal(info.file, `${name}.json`);
    assert.equal(info.gz_bytes, gz.length);
    assert.equal(info.bytes, json.length);
    assert.equal(info.sha256, sha(json));
    assert.equal(info.rows, JSON.parse(json).length);
  }
  assert.equal(manifest.tables.item.rows, 3);
});

test('writeBuild refuses a non-empty output directory', () => {
  const b = exportBuild(fixture(), 'tw-v173.2');
  const out = tmp();
  writeBuild(b, join(out, 'a'));
  assert.throws(() => writeBuild(b, join(out, 'a')));
});

test('schema 14 without title icons still exports', () => {
  const b = exportBuild(fixture({ schema: 14, titleIcon: false }), 'tw-v173');
  assert.equal(b.dir, 'v173-s14');
  assert.equal(b.images.title.size, 0);
  assert.deepEqual(b.imagesIndex.titleimage, {});
});

test('export fails on mismatches and unexpected data', () => {
  assert.throws(() => exportBuild(fixture({ region: 'cn' }), 'tw-v173'), /region/);
  assert.throws(() => exportBuild(fixture({ version: '172' }), 'tw-v173'), /version/);
  assert.throws(() => exportBuild(fixture({ schema: 13 }), 'tw-v173'), /schema/);
  assert.throws(() => exportBuild(fixture({ schema: 19 }), 'tw-v173'), /unsupported schema 19/);
  assert.throws(() => exportBuild(fixture({ drop: 'optionset' }), 'tw-v173'), /optionset/);
  assert.throws(() => exportBuild(fixture({ badIcon: true }), 'tw-v173'), /icon/);
  assert.throws(() => exportBuild(fixture({ extraBlob: true }), 'tw-v173'), /BLOB/);
  assert.throws(() => exportBuild(fixture(), 'junk'), /tag/);
});

test('CLI writes nothing when export fails', async () => {
  const { execFileSync } = await import('node:child_process');
  const out = join(tmp(), 'out');
  assert.throws(() => execFileSync(process.execPath, ['tools/gamedata-export.mjs', '--tag', 'tw-v172', fixture(), out], { stdio: 'pipe' }));
  assert.equal(existsSync(out) && readdirSync(out).length > 0, false);
  execFileSync(process.execPath, ['tools/gamedata-export.mjs', '--tag', 'tw-v173', fixture(), out], { stdio: 'pipe' });
  assert.ok(existsSync(join(out, 'gamedata/tw/v173-s15/manifest.json')));
  rmSync(out, { recursive: true });
});
