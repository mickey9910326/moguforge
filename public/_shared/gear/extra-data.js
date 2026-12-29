// Game data beside the stats of the gear: the dolls, and star chart, cards, pets and combat traits, which are only shown behind 除錯. Not in TABLES of data.js: mogugi copies that file and loads every table of the list,
// and data from before schema 18 has none of these.
import { buildDolls } from './dolls.js';

const SCHEMA = 18;
export const DOLL_TABLES = ['gear_doll_item', 'autobot', 'autobot_buffer'];
const ASTROLOGIST = ['astrologist_effect', 'astrologist_effect_skill', 'astrologist_card', 'astrologist_card_grade', 'astrologist_card_type', 'astrologist_card_synergy'];

/** The combat traits (戰鬥特性) among the skills, both ends included. Whether one is switched on is not in a code. */
const COMBAT_TRAITS = [[58000, 58018], [58200, 58202]];
export const isCombatTrait = (id) => COMBAT_TRAITS.some(([from, to]) => id >= from && id <= to);

// No prototype: ids come from the code.
const lookup = (entries) => Object.assign(Object.create(null), Object.fromEntries(entries));

/** tables: { [name]: rows }; what is missing makes its lookups find nothing. */
export function buildExtraData(tables) {
  const by = (name, ...keys) => lookup((tables[name] ?? []).map((r) => [keys.map((k) => r[k]).join('|'), r]));
  const effects = by('astrologist_effect', 'effect_id');
  const forSkill = by('astrologist_effect_skill', 'effect_id', 'skill_id');
  const grades = by('astrologist_card_grade', 'card_id', 'grade');
  return {
    /** An effect in a slot of a skill, or null: { name, text, icon }. Without a text for the skill it is a general one. */
    effect: (id, skill) => (effects[id] ? { name: effects[id].local_name, text: forSkill[`${id}|${skill}`]?.description ?? effects[id].description, icon: Boolean(effects[id].icon) } : null),
    cards: by('astrologist_card', 'card_id'),
    grade: (card, level) => grades[`${card}|${level}`] ?? null,
    cardTypes: by('astrologist_card_type', 'card_type'),
    synergies: tables.astrologist_card_synergy ?? [],
    /** By skill id: { specialization_id, category (1 red, 2 green, 3 blue), icon }. */
    traitCards: by('specialization', 'skill_id'),
    dolls: buildDolls(tables),
    pets: lookup((tables.gear_pet_name ?? []).map((r) => [r.race_id, r.local_name])),
  };
}

export const NO_EXTRA = buildExtraData({});

/** source: latest() and table() of gamedata.js. → { tables, failed: names }, or null when the game data is older than these tables. Throws when it is not known which data there is. */
async function tablesOf(names, { latest, table }) {
  if (!((await latest()).schema >= SCHEMA)) return null;
  const results = await Promise.allSettled(names.map((name) => table(name)));
  return { tables: Object.fromEntries(names.map((name, i) => [name, results[i].value ?? []])), failed: names.filter((_, i) => results[i].status === 'rejected') };
}

/** What every page needs: the dolls. → { extra, failed }: failed lists the tables that should be there. */
export async function loadExtraData(source) {
  const loaded = await tablesOf(DOLL_TABLES, source).catch(() => null); // without latest() every table of the page is missing, and it says so
  return loaded ? { extra: buildExtraData(loaded.tables), failed: loaded.failed } : { extra: NO_EXTRA, failed: [] };
}

/** What only the cards behind 除錯 need, to go over the data of the page. → { extra: without the dolls, complete: false when something could not be loaded }. A failure is not told on the page. */
export async function loadDebugData(gear, source) {
  const names = [...(gear.astrology ? ASTROLOGIST : []), ...(gear.pets?.length ? ['gear_pet_name'] : []),
    ...(Object.keys(gear.skillRanks ?? {}).some((id) => isCombatTrait(Number(id))) ? ['specialization'] : [])];
  let complete = true;
  const loaded = await tablesOf(names, source).catch(() => { complete = false; return null; });
  const { dolls, ...extra } = loaded ? buildExtraData(loaded.tables) : NO_EXTRA;
  return { extra, complete: complete && !loaded?.failed.length };
}
