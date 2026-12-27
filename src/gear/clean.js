// What the server keeps of a gear somebody shares. normalizeGear() only checks types and leaves the texts as they are,
// so a code made by hand could carry the name of an owner in one of them.
import { CONDITION_KEYS, FARM_KEYS, trimItemMeta, trimMeta } from '../../public/_shared/gear/keys.js';

const MAX_NAME = 32;
const EGO_OPTIONS = /^(?:\d+:\d+(?:,\d+:\d+)*)?$/;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?(?:Z|[+-]\d\d:\d\d)?$/;

const cleanItem = (item) => (item.metadata === undefined ? item : { ...item, metadata: trimItemMeta(item.metadata) });
const withItem = (entry) => ({ ...entry, item: cleanItem(entry.item) });
const cleanEgo = (ego) => ({ ...ego, options: EGO_OPTIONS.test(ego.options) ? ego.options : '' });
const cleanSet = (set) => ({
  ...set, items: set.items.map(withItem),
  ...(set.echoStones && { echoStones: set.echoStones.map(withItem) }),
  ...(set.egoWeapons && { egoWeapons: set.egoWeapons.map(cleanEgo) }),
});

const FIELDS = {
  items: (list) => list.map(withItem),
  totems: (list) => list.map(withItem),
  farm: (list) => list.map((f) => ({ ...f, text: trimMeta(f.text, FARM_KEYS) })),
  conditions: (list) => list.map((c) => ({ ...c, params: Object.hasOwn(CONDITION_KEYS, c.id) ? trimMeta(c.params, CONDITION_KEYS[c.id]) : '' })),
  egoWeapons: (list) => list.map(cleanEgo),
  extraSets: (extra) => ({ ...extra, sets: extra.sets.map(cleanSet) }),
};

/** One line without control or direction characters; '' when nothing is left. */
const cleanName = (name) => [...name.replace(/\p{C}/gu, '').trim()].slice(0, MAX_NAME).join('');
const isTime = (text) => TIME.test(text) && !Number.isNaN(Date.parse(text));

/** class_id of the arcana that is worn, or null. */
export function arcanaIdOf(gear) {
  const id = gear.profile?.multiClass?.currentClassId;
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** gear: as decodeGear() gives it; it is not changed. */
export function cleanGear(gear, { anonymous }) {
  const { pets, source, name, capturedAt, ...rest } = gear;
  const out = { ...rest };
  for (const [key, clean] of Object.entries(FIELDS)) if (out[key] !== undefined) out[key] = clean(out[key]);
  if (capturedAt !== undefined && isTime(capturedAt)) out.capturedAt = capturedAt;
  const shown = anonymous || name === undefined ? '' : cleanName(name);
  if (shown) out.name = shown;
  return out;
}
