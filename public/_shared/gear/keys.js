// What goes into a code, which mogugi decides with this file, and which metadata keys the page reads.
// Items and totems: numbers go in unless ITEM_LEFT_OUT has them, text and 64-bit values only when TEXT_KEYS has them, because names of
// players and entity ids are found in those two. Conditions and the farm: everything but what the form of the value gives away, see trimByForm().
// parseMeta() drops keys that are not in the *_KEYS lists, so a key cannot be used without being listed. Older codes lack the unlisted ones, see META_RULE.

/** Rolled points of a set element are in SI_<value>; by element name. iruneko itemrecord-metadata.md. */
export const SET_ROLLS = {
  dodge_enhance: 'DGE', magnumshot_enhance: 'MSE', supportshot_enhance: 'SSE', healing_enhance: 'HE', mana_saving: 'MS', fast_attack: 'FA',
  stamina_saving: 'SS', all_alchemy_damage: 'AAD', attackdelay: 'AD', bombexpert: 'BE', pierce_regist_2: 'PR2', pierce_regist_5: 'PR5', stompdefence: 'SD',
  // Matched by their ranges: 3-5, 1-3 and 2-4 points on the gaius destruction pieces.
  continuityattack_probability: 'CAP', fleetness_duration: 'FD', weaknesspierce_duration: 'WPD',
};

/** metadata of items. MIESBG is only shown; the rest is used in calculations.
 * MBB and MBD are what the upgrades of an instrument add to the songs, in % and in seconds.
 * LP is the piercing level of the item itself, without its enchants.
 * EHLV and EHTY are the special upgrade in codes without special: { type, level } on the item (256 N, 512 S, 1024 R, from the
 * Info of the record; left out at level 0). Some items have EHLV without EHTY, so special is the one to trust.
 * WU is 14 hex digits; the last two are the magic attack of the item itself with its upgrades (iruneko itemrecord-metadata.md). The first five are blanked.
 * FL_BonusDamage0 is when the artisan bonus of a weapon ends: ms since the year 1, Taiwan time. */
export const ITEM_KEYS = new RegExp(`^(?:${[
  'MDEF', 'MPROT', 'IMRBT', 'IMRBV', 'IMROM', 'GBAMAX', 'GBAMIN', 'IMEET', 'IMEEL', 'IMEWSI', 'IMDEET', 'IMDEEL', 'MIESUI', 'LP',
  'IMSIUV\\d+', ...Object.values(SET_ROLLS).map((roll) => `SI_${roll}`),
  'EHLV', 'EHTY', 'MIESBG', 'FL_BonusDamage0', 'WU', 'MBB', 'MBD',
].join('|')})$`);

/**
 * Effect lists of an item, not metadata: { code, value } and cond when the line has one. A list is left out when empty.
 * artisanEffects: artisan upgrades, record kind 6; codes seen 1, 5, 10, 11, 14, 15, 16, 22, 113.
 * upgradeEffects: kind 3; one code may come several times and adds up. Seen 1, 3, 5, 94 to 97, 113, 179, 181, 184, 185, 224 to 226, 242, 243, 281, 282.
 * fireEffects: holy fire, kind 5; seen 10, 12, 13, 16.
 * Codes are those of PARAM in sources.js; one without a stat column is listed as not counted.
 */
export const EFFECT_LISTS = ['prefixEffects', 'suffixEffects', 'blessEffects', 'relicEffects', 'artisanEffects', 'upgradeEffects', 'fireEffects'];

/** metadata of totems. Only activated totems are in a code. IMITHE and IMITMBB, IMITMBD, IMITMBF (healing and music) have no column. */
export const TOTEM_KEYS = /^(?:MDEF|ISB(?:LIFE|MANA|STAM|STR|DEX|INT|WILL|LUCK|MAGICDMG|CRIDMG|DEFENSE)|IMITAAD|IMITBD|IMITCD|IMITAKD|IMITHE|IMITMB[BDF]|EHTOPT[1-8]|MIETBI|MIETBV)$/;

/** What the page reads of the text of farm models: pet house slots, enhancements (EST, ETL…); ones without a stat column are only counted. What goes into a code is up to trimFarmText(). */
export const FARM_KEYS = /^(?:PHSLOT\d+|E[A-Z]{2})$/;

/** The params of a condition the page counts, by condition id. What goes into a code is up to trimStateParams(). */
export const CONDITION_KEYS = { 511: /^SSAD$/, 516: /^SOP_DMG_MINMAX$/, 680: /^MCMBAM(?:IN|AX)$/, 914: /^MCMAB$/, 1175: /^\d+$/, 1225: /^MCDSPA$/ };

/**
 * magicCircles: { setsAt, sets: [[cell x 3] x 4] }, the magic circle sets of the client settings (mcsetlist) in the order of the game.
 * A cell is { ability, level }, the MCAID and MCELV of the circle, or null when empty; { ability: 0, level: 0 } when its item was not
 * found. Nothing else of the item goes in: no entity id, maker, designer or owner. Left out when the settings were not read, which
 * leaves the numbers to the player; four empty sets mean there is no circle. Anything but 4 x 3 of these drops the whole field.
 * setsAt: when the settings came in, at login: local time as YYYY-MM-DDThh:mm:ss, with +hh:mm or Z when known. Optional; in any other form
 * it is dropped alone.
 */

/**
 * stardust: { grade, levels, enabled, supportDamage }, each left out when it was not read; codes from before 2026-12-23 have none of it.
 * grade: 0 to 15, 0 for no stardust. levels: those of the support effects 1 to 15 in order, 0 to 10, only the ones that are open.
 * supportDamage: the % its shapes add to the support damage, 0 to 100, the largest of the shapes the character can use, whichever is
 * in use. enabled: which of the effects 1, 2 and 5 are open and switched on, [] for none; the others have no switch. mogugi makes it from
 * IMOWCTS of the stardust item, which lists the ones that are off.
 */

/**
 * extraSets: { active, ownTitles, sets: [{ index, swap, items: [{ slot, item }], egoWeapons: [{ slot, type, options, level }], titles, echoSwap, echoStones: [{ slot, item }] }] },
 * the extra equipment sets (額外裝備欄), from mogugi v0.8.1.
 * All numbers are those of the game. active: the set in use, 0 to 19, or -1 when they are off; left out when it was not read. index: 0 to 19. slot: 0 to 8 for
 * clothes, gloves, shoes, hat, robe, main hand, off hand, left and right accessory.
 * The set in use holds what it took off, not what it is made of: that is worn, in items. Without it the own gear cannot be told, so it is always in the code,
 * even when it is empty and when the player leaves it out. The others are left out when they have no items, stones and titles,
 * whatever is ticked (echoSwap too): a set never touched may have every tick. So a set that is not in the code may still take echo stones off.
 * swap: the ticks of the slots, bit n for slot n, 0 to 511. Ticked with an item: put on; ticked and empty: the worn one is taken off; not ticked: nothing changes,
 * whatever the slot holds. An item in a slot of the set in use that is not ticked is one the set does not use, not the own one.
 * echoSwap: the same for the echo stones, bit n for slot n, 0 to 7. echoStones: slot 0 to 2 for the pockets 62 to 64; [] when they were read and there are none.
 * In the set in use these are the stones taken off. One wrong entry drops the list.
 * titles: { titleId, optionTitleId }, always both, 0 for none; {} when the set has none of its own and keeps the own ones. In the set in use: those worn now.
 * ownTitles: the titles without any set, in the same form but never {}. When neither it nor the titles of the set in use are there, they could not be told apart.
 * swap, titles, echoSwap, echoStones and ownTitles are each left out when not read, and a value that cannot be counts as not read.
 * item, of stones too: as in items, without the EXTRA_ITEM_UNUSED fields. egoWeapons: of the items of the set, left out when there are none.
 * These items never go into the top items list, where older pages would count them.
 */
/**
 * source: { app, version }, the program that made the code, from version 2 of the format on. app: 1 to 32 letters, digits and "-". version: its own version
 * as text, 1 to 32 characters without control characters. A program that changes its version does not change v. A wrong source counts as none. It is
 * whatever the maker wrote, so it is only shown, never trusted. Codes of version 1 have the version of mogugi in mogugi instead, which is read as a source.
 */
export const SOURCE_APP = /^[A-Za-z\d-]{1,32}$/;
export const SOURCE_VERSION = /^(?=.*\S)\P{C}{1,32}$/u;

/**
 * astrology: { active, charts, deck, cardLevels }, the star charts (命運星盤) and cards of the astrologist. Only numbers of the game: no names, no entity ids.
 * active: the chart in use, 0 to 3. charts: the four charts, null for one with nothing in it, else the effect ids by skill and slot as in ASTROLOGY_SLOTS,
 * 0 for an empty slot. deck: five card ids in order, 0 for an empty place; a card may come twice. cardLevels: the levels of the cards 1 to 22; whether 0 means
 * that the card is not owned is not known.
 * Each is left out when it was not read, and one of the wrong form counts as not read. Read and none is four times null, and five zeros.
 */
/** [skill, slots] of a star chart, in the order of the game. 27208 is the star chart itself. */
export const ASTROLOGY_SLOTS = [[27200, 4], [27201, 7], [27202, 6], [27203, 7], [27204, 7], [27205, 7], [27206, 7], [27208, 3], [27210, 5]];
export const ASTROLOGY_CHARTS = 4;
export const DECK_SIZE = 5;
export const CARD_COUNT = 22;

/**
 * pets: [{ race, level, cumulatedLevel }], the pets of the whole account, not of the one character, in any order; one race may come several times. race: the race id.
 * level: the present one, up to 65535. cumulatedLevel: as the game sends it, WITHOUT the present level, up to PET_CUMULATED_MAX; 0 is a value. Both are
 * optional. No names of pets and no entity ids. The game sends the list at login only: left out when it was not read, [] when there are none. One entry
 * without a race, or more than PETS_MAX entries, and the whole list counts as not read; a wrong level of either kind is left out alone.
 */
export const PETS_MAX = 500;
export const PET_CUMULATED_MAX = 2 ** 32 - 1;

/**
 * dolls: { owned, active }, the bags of dolls (娃娃背包), from 2026-12-27. Only item ids: no entity ids and no names. owned: all bags the character carries, not those in
 * the bank, in any order; an id comes as often as there are bags of it. active: the bags whose dolls are out, [] when none is, null when some are out and it is not
 * known which: the game tells that only when they are called. Up to DOLLS_MAX in each. Left out when it was not read; one wrong id in owned drops the whole field, in
 * active only active. While dolls are out, all numbers of the panel have what they give in them.
 */
export const DOLLS_MAX = 500;

/**
 * comboCard: [{ skill, bonus }], the combo card (連續技能卡片) in use, one entry for each of its 4 to 6 steps in order. bonus: what the step itself adds, in %, as the
 * game stores it; what a hit gets is the sum up to its step. It differs from card to card. No item id, no time and none of the other cards. [] when the cards were
 * read and none is in use; left out when they were not read. One wrong step drops the field.
 */
export const COMBO_STEPS = [4, 5, 6];

/**
 * level of an ego weapon, in egoWeapons and in the sets of extraSets: 1 to EGO_LEVEL_MAX. Left out when not read; a wrong one counts as not read.
 * panel.weaponSet: the weapon set in use, 0 for I (pockets 10 and 14) and 1 for II (11 and 13), left out when not read. All three are from 2026-12-31.
 */
export const EGO_LEVEL_MAX = 100;

/** Fields no calculation reads, left out of the items of the extra sets to keep a code short. */
export const EXTRA_ITEM_UNUSED = ['qty', 'durability', 'durabilityMax', 'injuryMin', 'injuryMax'];

const NUMBER = /^-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?$/;

/** Put into a code as metaRule. 2: all numbers of the items. 3: the params of all conditions and the whole texts of the farm too. Without it, a key that is not in the lists of 2026-12-22 may just have been left out. */
export const META_RULE = 3;
/** Whether an unlisted key that is not in a code was not on the item either. */
export const carriesAllNumbers = (gear) => (gear.metaRule ?? 0) >= 2;

// Type codes of the game: 1, 2, 4 whole numbers by bytes, f a float, b true or false, 8 is 64 bits wide and s any text. B is a packed block.
const TYPES = /^[1248fsb]$/;
const PLAIN_TYPES = /^[124fb]$/;

/**
 * The keys of type s and 8 that may go into a code, with the only form their value may have; there is no other way in for these types. In 5,681 pieces of
 * metadata s had 42 keys and 8 had 38. Left out for good, names: OWNER, MKNAME, IMDN, LSOW, AUTHOR, IMBMN, IMBF, ASTACI, AR_P, TITLE, WB0N to WB2N,
 * MGCSEL, SSBI, SCORE, SVR; entity ids: IMNEFSO, IMBM, IMCMMO; times other than FL_BonusDamage0 say when someone played and raise no stat.
 * UPR1 to UPR6: an upgrade slot, `upgrade id,effect id,numbers`. LKUP: 100 + slots, packed. IMOWCTS: the support effects of a stardust that are off.
 */
const TEXT_KEYS = {
  __proto__: null,
  MIESUI: ['s', /^(?:\d{1,3},)*\d{0,3}$/],
  IMOWCTS: ['s', /^\d{1,2}(?:,\d{1,2})*,?$/],
  WU: ['s', /^[\da-f]{14}$/i],
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`UPR${n}`, ['s', /^\d{1,6}(?:,-?\d{1,6}(?:\.\d{1,6})?){1,12}$/]])),
  FL_BonusDamage0: ['8', /^\d{14}$/], // an entity id has 16 digits
  LKUP: ['8', /^\d{1,7}$/],
};

/**
 * Numbers of items and totems that stay out, by key.
 * Ids: FORMID, IMDTI, SID, S_PST_ID, COUPID, COUP (patterns, quests, scripts, coupons). Places on a map: AFR*, WB* and the like.
 * Trades left: MTWR, NMTWR, NMAC. Bags: BAG_TAG, EXCLUSIVE_BAG, IBOR. Time left in ms: ABRST, ABTRST, DERT. Colours: OIC*, OIF, WSC*, c1 to c3. All of these raise no stat.
 */
export const ITEM_LEFT_OUT = /^(?:FORMID|IMDTI|SID|S_PST_ID|COUP(?:ID)?|AFR[RXY]|WB\d[RXZ]|N?MTWR|NMAC|BAG_TAG|EXCLUSIVE_BAG|IBOR|ABT?RST|DERT|OIC\d+|OIF|WSCI|WSC_\d+|WSF|c\d+)$/;
const KEY_FORM = /^(?=\w*[A-Za-z])\w{1,24}$/;
/** Eight digits: whole entity ids have 16 and times 10 or more. */
const SHORT_NUMBER = /^-?\d{1,8}(?:\.\d{1,12})?(?:[eE][-+]?\d{1,2})?$/;
const BOOL = /^(?:true|false)$/;
/** Of the keys that are in no list, for one item. The most seen was 45 keys in 449 characters, on worn items 14 in 163. */
const MOST_UNLISTED = { keys: 60, characters: 1200 };

/** The value a code may hold for a listed key, or null. */
function allowed(key, type, value) {
  const form = TEXT_KEYS[key];
  if (form) return type !== form[0] || !form[1].test(value) ? null : key === 'WU' ? `00000${value.slice(5)}` : value;
  return PLAIN_TYPES.test(type) && NUMBER.test(value) ? value : null;
}

/** `KEY:type:value;…` as [key, type, value] each. */
const tokensOf = (text) => (typeof text !== 'string' ? [] : text.split(';').map((token) => { const [key, type, ...rest] = token.split(':'); return [key, type, rest.length ? rest.join(':') : null]; }));

const listed = (key) => ITEM_KEYS.test(key) || TOTEM_KEYS.test(key) || key in TEXT_KEYS;
const plain = (key, type, value) => KEY_FORM.test(key) && !ITEM_LEFT_OUT.test(key) && PLAIN_TYPES.test(type) && (SHORT_NUMBER.test(value) || (type === 'b' && BOOL.test(value)));

/** The metadata of an item or a totem as it goes into a code. Beyond MOST_UNLISTED only listed keys go in. */
export function trimItemMeta(text) {
  const left = { ...MOST_UNLISTED };
  return tokensOf(text).map(([key, type, raw]) => {
    if (raw === null) return '';
    if (listed(key)) {
      const value = allowed(key, type, raw);
      return value === null ? '' : `${key}:${type}:${value};`;
    }
    const out = `${key}:${type}:${raw};`;
    if (!plain(key, type, raw) || left.keys < 1 || left.characters < out.length) return '';
    left.keys -= 1;
    left.characters -= out.length;
    return out;
  }).join('');
}

const FORM_KEY = /^(?!\d{9})\w{1,40}$/;
const FORM_NUMBER = /^-?\d{1,8}(?:\.\d+)?(?:[eE][-+]?\d{1,2})?$/;
const FORM_LIST = /^-?\d{1,8}(?:\.\d+)?(?:,-?\d{1,8}(?:\.\d+)?)*,?$/;
/** What is known to hold a time, an entity id or, MCEB, the shape a magic circle is drawn with; MCMSB repeats MCMST. In 442 logs with 291 keys nothing else was kept out. */
const STATE_SILENT = /^(?:SBT|MCAGT|MCRSTKSTT|MCFCLUT|SOOS_PT|MCCT|MOHST|LAST_USE_TIME|TARGET|MCID|ITEMID|NSGID|UIX|MCNDSRC|MCAORMI|OWNER|SSA|ACOG|BuffItemOID|MCDCTROID|MCEB|MCMSB)$/;

/** The same for the farm: when a model was built and picked, and the entity id of the pet that rested before. In 396 texts of 6 farms nothing else was kept out but the ids in the slots. */
const FARM_SILENT = /^(?:JBD|_LAST_COLLECT_TIME|PHSLOT\d+_PREV)$/;
/** A slot of a pet house: `entity id,race,number,…` with three colours and a time behind. The race and the number stay, or only that it is taken. */
function petSlot(key, raw) {
  if (!/^PHSLOT\d+$/.test(key) || raw === '') return null;
  const [, race, number] = raw.split(',');
  return /^\d{1,8},\d{1,8}$/.test(`${race},${number}`) ? `,${race},${number}` : '1';
}

/**
 * `KEY:type:value;…` as it goes into a code. The form of a value decides, not its key, so that a new buff or model brings its numbers along: long numbers are times and entity ids, of
 * other players too, and text may be a name. A key that is not known (silent) to hold these stays without its value, which tells that something is missing.
 * shape: what to make of a value whose parts are known, null for the others.
 */
function trimByForm(text, silent, shape = () => null) {
  const left = { ...MOST_UNLISTED };
  return tokensOf(text).map(([key, type, raw]) => {
    if (raw === null || !FORM_KEY.test(key) || !TYPES.test(type)) return '';
    const plainly = raw === '' || FORM_NUMBER.test(raw) || BOOL.test(raw) || FORM_LIST.test(raw);
    const value = shape(key, raw) ?? (plainly ? raw : '');
    if (!value && !plainly && silent.test(key)) return '';
    const out = `${key}:${type}:${value};`;
    if (left.keys < 1 || left.characters < out.length) return '';
    left.keys -= 1;
    left.characters -= out.length;
    return out;
  }).join('');
}

/** The params of a condition as they go into a code. */
export const trimStateParams = (text) => trimByForm(text, STATE_SILENT);
/** The text of a farm model as it goes into a code. */
export const trimFarmText = (text) => trimByForm(text, FARM_SILENT, petSlot);

/** Keys of a code no part of the page reads: [{ key, items: how many have it, values: up to three different ones }], by name. */
export function unreadKeys(gear) {
  const found = new Map();
  const look = (item, keys) => {
    for (const [key, , value] of tokensOf(trimItemMeta(item?.metadata))) {
      if (!key || keys.test(key)) continue;
      const seen = found.get(key) ?? { items: 0, values: new Set() };
      seen.items += 1;
      seen.values.add(value);
      found.set(key, seen);
    }
  };
  for (const e of [...(gear.items ?? []), ...(gear.extraSets?.sets ?? []).flatMap((s) => [...s.items, ...(s.echoStones ?? [])])]) look(e.item, ITEM_KEYS);
  for (const e of gear.totems ?? []) look(e.item, TOTEM_KEYS);
  return [...found].map(([key, { items, values }]) => ({ key, items, values: [...values].slice(0, 3) })).sort((a, b) => (a.key < b.key ? -1 : 1));
}
