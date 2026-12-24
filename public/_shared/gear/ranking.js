// Which extra equipment set is the best for the main skills of the arcana. Each set is worn whole in the first weapon set, with everything else of
// the character as it is; sets are never mixed. The index only compares sets of one character: the target, and what depends on it, is left out.
// How its parts combine: iruneko puppet-damage.md. fungarium moguforge/features/gear.md has the whole formula.
import { arcanaOf } from './arcana/index.js';
import { setList } from './bonuses.js';
import { pickCircles } from './circles.js';
import { critOf, critParts } from './crit.js';
import { derivedRows } from './derived.js';
import { mainWeapon } from './detail.js';
import { POCKETS, setsToCompare, wearSet } from './extra-sets.js';
import { finalTotal } from './final-damage.js';
import { displayed } from './info.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { partOf } from './party.js';
import { rateRows } from './rates.js';
import { ALCHEMY, weaponPockets, wornItems } from './sources.js';
import { sourceTable } from './total.js';
import { weaponHand } from './weapon-hand.js';
import { bowKind, weaponKind } from './weapon-kind.js';
import { weaponUse } from './weapon-use.js';

const HANDS = 'I';
const DAMAGE_RARITY = 6; // IMRBT
export const SLOTS = ['衣服', '手', '腳', '頭', '長袍', '主手', '副手', '左飾品', '右飾品'];
const WHY = {
  original: '原裝備可能在使用額外裝備欄時換過', unread: '讀不到這件裝備', offHand: '不確定換主手時副手會不會留著', noWeapon: '這組沒有武器，不確定會不會沿用原本的',
};

export const setName = (index) => (index === -1 ? '原裝備' : `第 ${index + 1} 組`);
/** `uncertain` of wearSet() with the words for the page. */
export const unsureOf = (uncertain) => uncertain.map(({ slot, why }) => ({ slot, label: SLOTS[slot], text: WHY[why] }));

/** Whether a weapon is one of the kinds of `holds` of a ranking. */
export const fitsWeapon = (id, holds) => id !== undefined && [weaponHand(id), weaponKind(id), bowKind(id), weaponUse(id)].some((kind) => holds.includes(kind));

const numberOf = ({ value, sourcesOnly }) => value ?? (sourcesOnly ? 0 : null);

/** The attack a rate is of, with the balance: { value, critDamage, missing }. Magic and alchemy have no least and most, so their largest rate counts. */
const ATTACKS = {
  physical: ({ totals }) => ranged(numberOf(totals.attackMin), numberOf(totals.attackMax), totals, ['attackMin', 'attackMax']),
  magic: ({ totals }) => ({ value: numberOf(totals.magicAttack), lacks: partial(totals, ['magicAttack']) }),
  alchemy: ({ totals }) => {
    const all = ALCHEMY.map((key) => numberOf(totals[key]));
    return { value: all.includes(null) ? null : all.reduce((n, v) => n + v, 0) / all.length, lacks: partial(totals, ALCHEMY) };
  },
  puppet: ({ totals, derived }) => {
    const [max, min, crit] = ['puppet-attackMax-54081', 'puppet-attackMin-54081', 'puppet-crit'].map((key) => derived.find((r) => r.key === key));
    const out = ranged(min.value, max.value, totals, []);
    return { ...out, critDamage: crit.value, lacks: [...out.lacks, ...[max, min, crit].flatMap((r) => r.missing)] };
  },
};
const partial = (totals, keys) => keys.map((key) => totals[key].partial).filter(Boolean);
function ranged(min, max, totals, keys) {
  const balance = numberOf(totals.balance);
  const value = [min, max, balance].includes(null) ? null : Math.min(min, max) + (max - Math.min(min, max)) * displayed('balance', balance) / 100;
  return { value, lacks: partial(totals, [...keys, 'balance']) };
}

const handItems = (gear) => wornItems(gear, HANDS).filter((e) => weaponPockets(HANDS).includes(e.pocket)).map((e) => e.item);
/** 武器等級額外傷害 of both hands added up. */
function weaponExtra(gear) {
  return handItems(gear).map((item) => parseMeta(item.metadata, ITEM_KEYS)).reduce((n, m) => n + (Number(m.IMRBT) === DAMAGE_RARITY ? Number(m.IMRBV) || 0 : 0), 0);
}

/** The rate of one use: the hits added up, each with the talent skill in it. */
function rateOf(rates, keys) {
  const rows = keys.map((key) => rates.find((r) => r.key === key));
  const values = rows.map((r) => (r.borrowed ? r.combined : r.total));
  return { value: values.includes(null) ? null : values.reduce((n, v) => n + v, 0), lacks: rows.flatMap((r) => [...r.missing, ...(r.borrowed?.missing ?? [])]) };
}

/** The rate that counts. No source at all is 0, as for the other stats that only have sources. */
const critRate = ({ totals, crit }) => critOf({ ...crit, rate: numberOf(totals.critRate) }).value;

const talentSkill = (skill) => skill < 59000;

function damageIndex(def, worn) {
  const { gear, totals, finalDamage, rates, crit } = worn;
  const attack = ATTACKS[def.attack](worn);
  const rate = rateOf(rates, def.rows);
  const parts = {
    attack: attack.value, rate: rate.value, critRate: critRate(worn), critDamage: attack.critDamage === undefined ? numberOf(totals.critDamage) : attack.critDamage,
    extraDamage: numberOf(totals.extraDamage), arcanaDamage: talentSkill(def.skill) ? 0 : numberOf(totals.arcanaDamage), weaponExtra: weaponExtra(gear), final: finalTotal(finalDamage),
  };
  const stats = ['critRate', 'critDamage', 'extraDamage', ...(talentSkill(def.skill) ? [] : ['arcanaDamage'])];
  const missing = [...attack.lacks, ...rate.lacks, ...partial(totals, stats), ...(crit.cap.value === null ? ['暴擊率上限'] : crit.cap.missing.map((m) => `暴擊率上限的${m}`))];
  const score = Object.values(parts).includes(null) ? null : parts.attack * parts.rate / 100 * (1 + Math.min(parts.critRate, 100) / 100 * parts.critDamage / 100)
    * (1 + (parts.extraDamage + parts.arcanaDamage) / 100) * (1 + parts.weaponExtra / 100) * parts.final;
  return { score, parts, missing };
}

/** The first of the rows with a number, or of a song the number of 天籟. */
function partValue(def, { party }) {
  const part = party[def.part];
  const rows = def.keys.map((key) => part?.rows.find((r) => r.key === key)).filter(Boolean);
  const row = rows.find((r) => Number.isFinite(r.values[def.at])) ?? rows[0];
  return { score: row?.values[def.at] ?? null, note: def.keys.length > 1 ? row?.name ?? '' : '', missing: [...(part?.missing ?? []), ...(part?.assumed ?? []).map((name) => `${name}的段位（假設最高）`)] };
}

const scoreOf = (def, worn) => {
  if (def.part) return partValue(def, worn);
  if (def.attack) return damageIndex(def, worn);
  const { value, lacks } = rateOf(worn.rates, def.rows);
  return { score: value, missing: lacks };
};

/** What the sections read, for a set that is worn. */
function numbersOf(gear, data, arcana, { ranks, manual, manualFarm, blessing, unmet, circles }) {
  const { totals, finalDamage } = sourceTable(gear, data, { weaponSet: HANDS, manualFarm, blessing, unmet });
  return {
    gear, totals, finalDamage, crit: critParts(gear, data, { totals, weaponSet: HANDS }), derived: derivedRows(arcana, { gear, data, totals, weaponSet: HANDS }),
    rates: rateRows(gear, data, { weaponSet: HANDS, ranks, manual, circles, totals }),
    party: Object.fromEntries(Object.keys(arcana.party ?? {}).map((key) => [key, partOf(key, gear, data, { weaponSet: HANDS, circles, totals })])),
  };
}

const itemAt = (gear, pocket) => (gear.items ?? []).find((e) => e.pocket === pocket)?.item;
/** The conditions switched off belong to the items that are worn, by pocket, so another item in the pocket starts anew. */
const unmetFor = (unmet, from, to) => new Set([...unmet].filter((key) => { const pocket = Number(key.split(':')[0]); return !Number.isFinite(pocket) || itemAt(from, pocket) === itemAt(to, pocket); }));

function equipment(gear, data, set) {
  return POCKETS.map((pockets, slot) => ({ slot, label: SLOTS[slot], own: Boolean(set?.items.some((e) => e.slot === slot)),
    names: (gear.items ?? []).filter((e) => pockets.includes(e.pocket)).map(({ item }) => data.names[item.id] ?? `#${item.id}`) }));
}

function rankItem(def, sets) {
  const [entries, unfit, unknown] = [[], [], []];
  for (const s of sets) {
    const { index, name, active, weapon, uncertain, lacks, worn } = s;
    const e = { index, name, active, weapon, uncertain };
    if (!fitsWeapon(itemAt(worn.gear, weaponPockets(HANDS)[0])?.id, def.holds)) { unfit.push(e); continue; }
    const { missing, ...found } = scoreOf(def, worn);
    Object.assign(e, found, { missing: [...new Set([...missing, ...lacks])] });
    (e.score === null ? unknown : entries).push(e);
  }
  entries.sort((a, b) => b.score - a.score);
  const best = entries[0]?.score;
  entries.forEach((e, i) => {
    e.place = i && entries[i - 1].score === e.score ? entries[i - 1].place : i + 1;
    e.gap = best ? (e.score / best - 1) * 100 : 0;
  });
  return { key: def.key ?? def.rows[0], name: def.name, skill: def.skill, unit: def.unit ?? (def.attack ? '' : '%'), trial: Boolean(def.attack), what: def.what ?? '', entries, unfit, unknown };
}

function compare(gear, data, arcana, options) {
  const { active, sets: listed } = gear.extraSets;
  if (active === undefined) return { reason: '代碼沒有讀到使用中的是哪一組，無法還原各組的裝備。', sets: [], items: [] };
  const indexes = setsToCompare(gear.extraSets);
  if (!indexes) return { reason: '額外裝備欄裡沒有裝備。', sets: [], items: [] };
  const sets = indexes.flatMap((index) => {
    const put = wearSet(gear, data, index);
    if (!put) return [];
    const numbers = numbersOf(put.gear, data, arcana, { ...options, unmet: unmetFor(options.unmet, gear, put.gear) });
    const { name: weapon, upgrades } = mainWeapon(put.gear, data, HANDS) ?? { name: null, upgrades: '' };
    return [{
      index, name: setName(index), active: index === active, weapon, upgrades,
      uncertain: unsureOf(put.uncertain), lacks: [...put.missing, ...put.assumed.map((text) => `${text}（假設）`)],
      equipment: equipment(put.gear, data, listed.find((s) => s.index === index)), effects: setList(wornItems(put.gear, HANDS).map((e) => e.item), data).filter((s) => s.active).map((s) => s.name ?? `#${s.id}`), worn: numbers,
    }];
  });
  return { reason: '', items: arcana.ranking.map((def) => rankItem(def, sets)), sets: sets.map(({ worn, ...s }) => ({ ...s, stats: worn.totals, party: worn.party })) };
}

const last = new WeakMap();

/**
 * null when the code has no extra sets or the arcana no ranking. Otherwise { reason: why there is nothing to compare, or '', sets, items }.
 * sets: [{ index: -1 for the own gear, name, active, weapon, upgrades, uncertain: [{ slot, label, text }], lacks, equipment, effects, stats, party: { [name]: of partOf() } }] in the order of the game.
 * items: one for each of `ranking` of the arcana: { key, name, skill, unit, trial: whether it is the index, what, entries, unfit: other weapon, unknown: no number }.
 * entries: best first, [{ index, name, active, weapon, uncertain, score, place, gap: % to the best, parts: of the index, note, missing }].
 * The options are those of buildModel(). It is worked out again only when one that counts changes, as the page asks at every key typed.
 */
export function compareSets(gear, data, { ranks = {}, manual = {}, manualFarm = [], blessing = 0, unmet = new Set(), circles = 'auto' } = {}) {
  const arcana = arcanaOf(gear.profile?.multiClass?.currentClassId);
  if (!gear.extraSets || !arcana.ranking) return null;
  const typed = Object.fromEntries(Object.entries(manual).filter(([field]) => Object.hasOwn(arcana.circles ?? {}, field)));
  const key = JSON.stringify([ranks, typed, manualFarm, blessing, [...unmet].sort(), circles]);
  const known = last.get(gear);
  if (known?.key === key && known.data === data) return known.value;
  const value = compare(gear, data, arcana, { ranks, manual: typed, manualFarm, blessing, unmet, circles: pickCircles(gear, data, arcana, circles) });
  last.set(gear, { key, data, value });
  return value;
}
