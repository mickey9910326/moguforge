// Which extra equipment set is the best for the main skills of the arcana. Each set is worn whole in the first weapon set, with everything else of
// the character as it is; sets are never mixed. The index only compares sets of one character: the target, and what depends on it, is left out.
// How its parts combine: iruneko puppet-damage.md. fungarium moguforge/features/gear.md has the whole formula.
import { arcanaOf } from './arcana/index.js';
import { echoList, setList } from './bonuses.js';
import { candidatesOf, fitsWeapon, numbersOf, optionsOf } from './candidates.js';
import { critOf, critParts } from './crit.js';
import { derivedRows } from './derived.js';
import { STONE, mainWeapon } from './detail.js';
import { SLOTS } from './doubts.js';
import { POCKETS, hasExtras, setsToCompare, ticks } from './extra-sets.js';
import { finalTotal } from './final-damage.js';
import { displayed } from './info.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { partValue } from './party.js';
import { ALCHEMY, weaponPockets, wornItems } from './sources.js';

const HANDS = 'I';
const DAMAGE_RARITY = 6; // IMRBT

export { fitsWeapon };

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

const partScore = (def, part) => ({ ...partValue(def, part), missing: [...(part?.missing ?? []), ...(part?.assumed ?? []).map((name) => `${name}的段位（假設最高）`)] });

const scoreOf = (def, worn) => {
  if (def.part) return partScore(def, worn.party[def.part]);
  if (def.attack) return damageIndex(def, worn);
  const { value, lacks } = rateOf(worn.rates, def.rows);
  return { score: value, missing: lacks };
};

/** What the sections read, for a set that is worn. */
function readSet(candidate, options) {
  const { gear } = candidate;
  const { data, arcana } = options;
  const numbers = numbersOf(candidate, options);
  const { totals, finalDamage } = numbers.sources();
  return {
    gear, totals, finalDamage, crit: critParts(gear, data, { totals, weaponSet: HANDS }), derived: derivedRows(arcana, { gear, data, totals, weaponSet: HANDS }),
    rates: numbers.rates(), party: Object.fromEntries(Object.keys(arcana.party ?? {}).map((key) => [key, numbers.part(key)])),
  };
}

/** One row a slot. own: the set changes it; off: it takes the own item off and puts none on. before: the character without any set. */
function equipment(gear, data, set, before) {
  const at = (from, pockets) => (from.items ?? []).filter((e) => pockets.includes(e.pocket));
  return POCKETS.map((pockets, slot) => {
    const own = ticks(set, slot) ?? Boolean(set?.items.some((e) => e.slot === slot));
    const names = at(gear, pockets).map(({ item }) => data.names[item.id] ?? `#${item.id}`);
    return { slot, label: SLOTS[slot], own, off: own && !names.length && at(before, pockets).length > 0, names };
  });
}

/** { titles, stones } of a set, both null in a code from before them. */
function extrasOf(gear, data, set, { before, active }) {
  const name = (id) => (id ? data.titles[id]?.local_name ?? `#${id}` : '無');
  const { titles } = gear.profile ?? {};
  const kept = Boolean(set) && set.titles?.titleId === undefined && (Boolean(set.titles) || set.index !== active);
  const stones = (from) => (from.items ?? []).filter((e) => e.pocket >= 62 && e.pocket <= 64);
  const [now, was] = [stones(gear), stones(before)];
  const read = echoList(gear, data);
  return {
    titles: titles ? { names: [name(titles.titleId), name(titles.optionTitleId)], kept } : null,
    stones: [62, 63, 64].map((pocket) => {
      const stone = read.find((e) => e.pocket === pocket);
      const item = now.find((e) => e.pocket === pocket)?.item;
      const old = was.find((e) => e.pocket === pocket)?.item;
      return { name: stone ? [STONE[stone.colour] ?? '—', stone.level && `${stone.level} 級`].filter(Boolean).join(' ') : '', kept: Boolean(set && item && was.some((e) => e.item === item)),
        off: Boolean(!item && old && !now.some((e) => e.item === old)) };
    }),
  };
}

function rankItem(def, sets) {
  const [entries, unfit, unknown] = [[], [], []];
  for (const s of sets) {
    const { index, name, active, weapon, uncertain, lacks, worn } = s;
    const e = { index, name, active, weapon, uncertain };
    if (!fitsWeapon(s.mainId, def.holds)) { unfit.push(e); continue; }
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

function compare(gear, data, options) {
  const { arcana } = options;
  const { active, sets: listed } = gear.extraSets;
  if (active === undefined) return { reason: '代碼沒有讀到使用中的是哪一組，無法還原各組的裝備。', sets: [], items: [] };
  if (!setsToCompare(gear.extraSets)) return { reason: '額外裝備欄裡沒有裝備。', sets: [], items: [] };
  const candidates = candidatesOf(gear, data).filter((c) => c.listed && c.weaponSet === HANDS);
  const before = candidates.find((c) => c.index === -1).gear;
  const sets = candidates.map((c) => {
    const { index, from, gear: worn } = c;
    const { name: weapon, upgrades } = mainWeapon(worn, data, HANDS) ?? { name: null, upgrades: '' };
    return {
      index, mainId: c.mainId, name: from.name, active: from.active, weapon, upgrades, uncertain: from.uncertain, lacks: from.lacks,
      equipment: equipment(worn, data, listed.find((s) => s.index === index), before),
      ...(hasExtras(gear.extraSets) ? extrasOf(worn, data, listed.find((s) => s.index === index), { before, active }) : { titles: null, stones: null }), effects: setList(wornItems(worn, HANDS).map((e) => e.item), data).filter((s) => s.active).map((s) => s.name ?? `#${s.id}`), worn: readSet(c, options),
    };
  });
  return { reason: '', items: arcana.ranking.map((def) => rankItem(def, sets)), sets: sets.map(({ worn, mainId, ...s }) => ({ ...s, stats: worn.totals })) };
}

const last = new WeakMap();

/**
 * null when the code has no extra sets or the arcana no ranking. Otherwise { reason: why there is nothing to compare, or '', sets, items }.
 * sets: [{ index: -1 for the own gear, name, active, weapon, upgrades, uncertain: of wearSet(), lacks, equipment, titles: { names, kept }, stones: [{ name, kept, off }],
 * effects, stats }] in the order of the game.
 * items: one for each of `ranking` of the arcana: { key, name, skill, unit, trial: whether it is the index, what, entries, unfit: other weapon, unknown: no number }.
 * entries: best first, [{ index, name, active, weapon, uncertain, score, place, gap: % to the best, parts: of the index, note, missing }].
 * The options are those of buildModel(). It is worked out again only when one that counts changes, as the page asks at every key typed.
 */
export function compareSets(gear, data, ui = {}) {
  if (!gear.extraSets || !arcanaOf(gear.profile?.multiClass?.currentClassId).ranking) return null;
  const options = optionsOf(gear, data, ui);
  const known = last.get(gear);
  if (known?.key === options.key && known.data === data) return known.value;
  const value = compare(gear, data, options);
  last.set(gear, { key: options.key, data, value });
  return value;
}
