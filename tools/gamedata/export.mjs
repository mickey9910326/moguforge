// Cuts a mabitsequal release sqlite into per-table JSON plus one PNG per id.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { parseTag, dirName } from './tags.mjs';

export const SUPPORTED_SCHEMAS = [14, 15, 16, 17, 18];
export const TABLES = [
  'item', 'skill', 'race', 'race_skill', 'title', 'character_condition', 'optionset',
  'metalware_ability', 'item_upgrade', 'manual_form', 'magic_circle_ability',
  'autobot', 'autobot_buffer', 'autobot_collect_category', 'meta',
];
// Added by schema 16 for the gear page.
export const GEAR_TABLES = [
  'skill_rank',
  'talent', 'talent_level_bonus', 'talent_grandmaster_bonus', 'talent_title',
  'arcana', 'arcana_skill', 'arcana_class_level', 'arcana_class_level_bonus', 'arcana_level',
  'arcana_skill_level', 'arcana_awakening_level', 'arcana_awakening_bonus',
  'set_element', 'item_set_element',
  'erg_weapon_ability', 'erg_level', 'erg_weapon_set',
  'echostone_ability', 'echostone_ability_stone',
  'ogham_script', 'ogham_ability', 'ogham_combination',
  'ego_ability', 'ego_weapon_type',
  'farm_facility', 'farm_bonus', 'farm_set_bonus',
  'metalware_realview', // steps of old reforges and echo stone awakenings
];
// Star charts and cards of the astrologist, added by schema 18.
export const ASTROLOGIST_TABLES = [
  'astrologist_effect', 'astrologist_effect_skill', 'astrologist_skill_type',
  'astrologist_card', 'astrologist_card_grade', 'astrologist_card_type', 'astrologist_card_synergy',
];
// Combat traits with their cards, also added by schema 18.
export const TRAIT_TABLES = ['specialization'];
const SCHEMA_18_TABLES = [...ASTROLOGIST_TABLES, ...TRAIT_TABLES];
// The item table is about 60 MB of JSON, too much for a phone; the gear page only needs these names,
// plus the description of farm models, which states their stats.
const GEAR_ITEM_NAME_SQL = `SELECT item_id, local_name,
    CASE WHEN item_id IN (SELECT kit_item_id FROM farm_facility WHERE additional_bonus_id IS NOT NULL)
      THEN description END AS description
  FROM item
  WHERE local_name <> '' AND (category LIKE '/equip%' OR category LIKE '%totem%' OR category LIKE '%privatefarmkit%'
    OR item_id IN (SELECT kit_item_id FROM farm_facility))
  ORDER BY item_id`;
// The race table is about 750 kB of JSON; a list of pets needs only their names.
const GEAR_PET_NAME_SQL = `SELECT race_id, local_name FROM race WHERE local_name <> '' AND string_id LIKE '%/pet/%' ORDER BY race_id`;
// Which doll a bag calls is only an attribute of its xml.
const GEAR_DOLL_ITEM_SQL = `SELECT item_id, xml, local_name FROM item WHERE xml LIKE '% autobot="%' ORDER BY item_id`;
// kind -> source table. URL path is `${kind}image/{region}/{id}/{id}.png`.
export const IMAGE_SOURCES = {
  inv: 'item',
  skill: 'skill',
  charactercondition: 'character_condition',
  title: 'title',
  ogham: 'ogham_script', // schema 16
  arcana: 'arcana', // badges, schema 17
  astrologisteffect: 'astrologist_effect', // schema 18, like the three below
  astrologistcard: 'astrologist_card',
  astrologistcardtype: 'astrologist_card_type',
  specialization: 'specialization', // cards of 80x150
};

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const dropColumn = (name) => name === 'xml' || name === 'image_png' || name.endsWith('_key');

function toJsonValue(v, table, col) {
  if (typeof v === 'bigint') {
    if (v > BigInt(Number.MAX_SAFE_INTEGER) || v < BigInt(Number.MIN_SAFE_INTEGER)) {
      throw new Error(`${table}.${col}: integer ${v} is outside the safe JSON range`);
    }
    return Number(v);
  }
  if (v instanceof Uint8Array) throw new Error(`${table}.${col}: unexpected BLOB column`);
  return v;
}

export function exportBuild(dbPath, tag) {
  const t = parseTag(tag);
  if (!t) throw new Error(`bad tag: ${tag}`);
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const schema = Number(db.prepare('PRAGMA user_version').get().user_version);
    if (!SUPPORTED_SCHEMAS.includes(schema)) throw new Error(`unsupported schema ${schema}`);
    const have = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name));
    const names = [...TABLES, ...(schema >= 16 ? GEAR_TABLES : []), ...(schema >= 18 ? SCHEMA_18_TABLES : [])];
    for (const name of names) if (!have.has(name)) throw new Error(`missing table ${name}`);

    const meta = Object.fromEntries(db.prepare('SELECT key, value FROM meta').all().map((r) => [r.key, r.value]));
    if (meta.region !== t.region) throw new Error(`tag region ${t.region} != meta region ${meta.region}`);
    if (String(meta.game_version) !== String(t.version)) {
      throw new Error(`tag version ${t.version} != meta game_version ${meta.game_version}`);
    }

    const iconSha = new Map();
    const iconPng = new Map();
    for (const r of db.prepare('SELECT icon_id, image_png FROM icon').iterate()) {
      const png = Buffer.from(r.image_png);
      iconSha.set(Number(r.icon_id), sha256(png));
      iconPng.set(Number(r.icon_id), png);
    }

    const tables = new Map();
    // The index of an older schema keeps the kinds it always had.
    const sources = Object.entries(IMAGE_SOURCES).filter(([, tbl]) => schema >= 18 || !SCHEMA_18_TABLES.includes(tbl));
    const images = Object.fromEntries(sources.map(([k]) => [k, new Map()]));
    const kindOf = Object.fromEntries(sources.map(([k, tbl]) => [tbl, k]));

    for (const name of names) {
      const cols = db.prepare(`PRAGMA table_info(${name})`).all();
      const pk = cols.filter((c) => c.pk).sort((a, b) => a.pk - b.pk).map((c) => c.name);
      const order = pk.length ? pk.map((c) => `"${c}"`).join(', ') : 'rowid';
      const kind = kindOf[name];
      const stmt = db.prepare(`SELECT * FROM "${name}" ORDER BY ${order}`);
      stmt.setReadBigInts(true);
      const rows = [];
      for (const raw of stmt.iterate()) {
        const row = {};
        let iconId = null;
        for (const [col, v] of Object.entries(raw)) {
          if (dropColumn(col)) continue;
          if (col === 'icon_id') { if (v !== null) iconId = Number(v); continue; }
          if (v === null || v === '') continue;
          row[col] = toJsonValue(v, name, col);
        }
        if (iconId !== null) {
          const s = iconSha.get(iconId);
          if (!s) throw new Error(`${name}: icon_id ${iconId} has no row in icon`);
          row.icon = s;
          if (kind) images[kind].set(String(raw[pk[0]]), { sha256: s, png: iconPng.get(iconId) });
        }
        rows.push(row);
      }
      tables.set(name, Buffer.from(JSON.stringify(rows)));
    }
    if (schema >= 16) {
      tables.set('gear_item_name', Buffer.from(JSON.stringify(db.prepare(GEAR_ITEM_NAME_SQL).all()
        .map(({ description, ...row }) => (description ? { ...row, description } : row)))));
    }

    if (schema >= 18) {
      tables.set('gear_pet_name', Buffer.from(JSON.stringify(db.prepare(GEAR_PET_NAME_SQL).all())));
      tables.set('gear_doll_item', Buffer.from(JSON.stringify(db.prepare(GEAR_DOLL_ITEM_SQL).all()
        .map(({ item_id, xml, local_name }) => ({ item_id, autobot_id: Number(/ autobot="(\d+)"/.exec(xml)[1]), local_name })))));
    }

    const dir = dirName(tag, schema);
    const imagesIndex = Object.fromEntries(Object.entries(images).map(([kind, m]) => [
      `${kind}image`, Object.fromEntries([...m].map(([id, v]) => [id, v.sha256])),
    ]));
    const base = { region: t.region, game_version: String(meta.game_version), schema, tag };
    const manifest = { ...base, built_at: meta.built_at_iso ?? null, tables: {} };
    for (const [name, json] of tables) {
      manifest.tables[name] = { file: `${name}.json`, rows: JSON.parse(json).length, bytes: json.length, sha256: sha256(json) };
    }
    const latest = { ...base, dir: `gamedata/${t.region}/${dir}/`, published_at: null };
    return { region: t.region, dir, schema, latest, manifest, tables, images, imagesIndex };
  } finally {
    db.close();
  }
}

function put(outDir, key, body) {
  const p = join(outDir, key);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, body);
}

export function writeBuild(build, outDir) {
  if (existsSync(outDir) && readdirSync(outDir).length) throw new Error(`output directory not empty: ${outDir}`);
  const { region, dir } = build;
  const manifest = structuredClone(build.manifest);
  for (const [name, json] of build.tables) {
    const gz = gzipSync(json, { level: 9 });
    manifest.tables[name].gz_bytes = gz.length;
    put(outDir, `gamedata/${region}/${dir}/${name}.json`, gz);
  }
  put(outDir, `gamedata/${region}/${dir}/manifest.json`, JSON.stringify(manifest, null, 1));
  put(outDir, `gamedata/${region}/latest.json`, JSON.stringify(build.latest, null, 1));
  put(outDir, `gamedata/${region}/images.json`, JSON.stringify(build.imagesIndex));
  for (const [kind, m] of Object.entries(build.images)) {
    for (const [id, { png }] of m) put(outDir, `${kind}image/${region}/${id}/${id}.png`, png);
  }
}
