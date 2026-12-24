// The character with another extra equipment set (額外裝備欄) put on, for the calculations to take as any other.
// How the game swaps comes from recordings of 2,329 switches: fungarium moguforge/features/gear.md.
import { weaponSources } from './attack.js';
import { metalwareList } from './bonuses.js';
import { reforgeTotals } from './rates.js';
import { weaponHand } from './weapon-hand.js';
import { weaponKind } from './weapon-kind.js';

export const MAIN = 5, OFF = 6;
export const setName = (index) => (index === -1 ? '原裝備' : `第 ${index + 1} 組`);
/** The pockets a slot of a set goes to. An off hand takes the place of the one worn, in whichever of its two pockets that is. */
export const POCKETS = [[5], [6], [7], [8], [9], [10], [12, 14], [16], [17]];

// Off hands of pocket 14: arrows, bolts, scores and puppets. Shields, orbs, guard cylinders and second weapons go to 12 (gamedata tw v176).
const IN_14 = '40210 40832 40925 40933 40939 41476 45001-45034 45040-45041 45103-45105 45111-45117 45127-45128 45166-45167 45208 46017 46036-46045 46047-46050'
  + ' 46088-46099 46128 61000-61018 63389-63393 64668-64669 67220 5040227';
const in14 = new Set(IN_14.split(' ').flatMap((range) => {
  const [from, to = from] = range.split('-').map(Number);
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}));
const offPocket = (id) => (in14.has(id) || [142, 145, 164].includes(Math.floor(id / 10000)) ? 14 : 12);

/** 'both' or 'one' for the hands a weapon takes, null when the id does not tell. Bows leave a hand for the arrows. */
function handsOf(id) {
  const hand = weaponHand(id);
  if (['two', 'staff'].includes(hand) || ['lance', 'knuckle', 'chainBlade', 'dualGun', 'shuriken'].includes(weaponKind(id))) return 'both';
  return hand || weaponKind(id) !== 'melee' ? 'one' : null;
}
const sameKind = (a, b) => handsOf(a) === 'one' && handsOf(b) === 'one' && weaponKind(a) === weaponKind(b) && weaponHand(a) === weaponHand(b);

/** The numbers of the sets worth putting on, in the order of the game with -1 for the own gear first; null when there are none or the one in use was not read. */
export function setsToCompare(extraSets) {
  if (!extraSets || extraSets.active === undefined) return null;
  const filled = extraSets.sets.filter((s) => s.index === extraSets.active || s.items.length || s.unread?.length).map((s) => s.index).sort((a, b) => a - b);
  return filled.length ? [-1, ...filled] : null;
}

/** What a set holds in a slot, as [{ pocket, item, ego }]. */
function cellOf(set, slot) {
  const item = set.items.find((e) => e.slot === slot)?.item;
  if (!item) return [];
  const { slot: _, ...ego } = set.egoWeapons?.find((e) => e.slot === slot) ?? {};
  return [{ pocket: slot === OFF ? offPocket(item.id) : POCKETS[slot][0], item, ego: ego.type === undefined ? null : ego }];
}

/** What the character wears with every set off: { held: [slot][], why: { [slot]: reason } }. */
function originals(gear, { active, sets }) {
  const current = sets.find((s) => s.index === active);
  const why = {};
  const held = POCKETS.map((pockets, slot) => {
    const worn = (gear.items ?? []).filter((e) => pockets.includes(e.pocket)).map(({ pocket, item }) => {
      const { pocket: _, ...ego } = gear.egoWeapons?.find((e) => e.pocket === pocket) ?? {};
      return { pocket, item, ego: ego.type === undefined ? null : ego };
    });
    if (active === -1) return worn;
    const taken = current ? cellOf(current, slot) : [];
    if (taken.length) return taken;
    if (current?.unread?.includes(slot)) { why[slot] = 'unread'; return []; }
    // 7,754 of 7,799 were the own item; the others were put on while the set was in use.
    if (!worn.length) return worn;
    if (!current) { why[slot] = 'original'; return worn; }
    // The off hand left with the set in all 126 switches seen; a weapon for both hands had none next to it.
    const ownMain = slot === OFF ? cellOf(current, MAIN)[0]?.item.id : undefined;
    if (slot !== OFF) { why[slot] = 'original'; return worn; }
    if (ownMain === undefined || handsOf(ownMain) !== 'both') why[slot] = 'offGone';
    return [];
  });
  return { held, why };
}

/** Puts the set over the originals. */
function putOn({ held, why }, set) {
  const [main, off] = [MAIN, OFF].map((slot) => held[slot]);
  const has = (slot) => cellOf(set, slot).length > 0;
  const unread = (slot) => set.unread?.includes(slot) ?? false;
  POCKETS.forEach((_, slot) => {
    if (has(slot)) { held[slot] = cellOf(set, slot); delete why[slot]; }
    if (unread(slot)) why[slot] = 'unread';
  });
  if (has(OFF) && off.length > 1) why[OFF] = 'offPair'; // which of the two it replaces was not seen
  if (!has(OFF) && !unread(OFF) && (has(MAIN) || unread(MAIN))) {
    const id = held[MAIN][0]?.item.id;
    if (has(MAIN) && handsOf(id) === 'both') { held[OFF] = []; delete why[OFF]; }
    else if (off.length && !(has(MAIN) && main.length && sameKind(main[0].item.id, id))) why[OFF] ??= 'offHand';
  } else if (has(OFF) && !has(MAIN) && !unread(MAIN)) {
    if (main.length && handsOf(main[0].item.id) !== 'one') why[MAIN] ??= 'offHand';
  } else if (![MAIN, OFF].some((slot) => has(slot) || unread(slot))) {
    // One character kept the weapons, another ended with bare hands.
    for (const slot of [MAIN, OFF]) if (held[slot].length) why[slot] ??= 'noWeapon';
  }
}

/** The panel without the sums of the server for the old gear. The bases, eweca (the fifth part of the attributes) and the limits are not of the gear. */
function panelOf(panel) {
  const { critRate, magicDefense, magicProtection, magicAttackMod, lifeMax, manaMax, staminaMax, dualWield, ...out } = panel;
  const parts = {};
  for (const [key, value] of Object.entries(panel.parts ?? {})) {
    if (['critRate', 'magicDefense', 'magicProtection'].includes(key)) continue;
    const own = (i) => i === 0 || (i === 4 && ['str', 'int', 'dex', 'will', 'luck'].includes(key));
    parts[key] = Array.isArray(value) && key !== 'armorPierce' ? Array.from({ length: Math.max(2, value.length) }, (_, i) => (own(i) ? value[i] ?? null : null)) : value;
  }
  return { ...out, ...(panel.parts && { parts }) };
}

// The value of the server is that of the skill here too, but no character with such a reforge was seen: they are taken to work like the others.
const UNPROVEN = { shuriken: 26000, chainBlade: 27001, knuckle: 23063 };
const codesOf = (kind) => (UNPROVEN[kind] ? [1, 2].map((n) => `SkillVar${n}:${UNPROVEN[kind]}`) : weaponSources(kind).codes);

/** The weapon damage of the server holds the reforges of the old gear, so the difference goes on top: { attack, missing, assumed }. */
function weaponAttack(from, to, data) {
  const old = from.panel?.parts?.weaponAttack;
  if (!old) return { missing: ['武器傷害加成'], assumed: [] };
  const [before, after] = [from, to].map((gear) => reforgeTotals(gear, data, 'I'));
  const attack = { ...old };
  const changed = new Set();
  for (const kind of ['melee', 'range', 'dualGun', ...Object.keys(UNPROVEN)]) {
    if (!Array.isArray(old[kind])) continue;
    const more = codesOf(kind).map((code) => (after[code]?.value ?? 0) - (before[code]?.value ?? 0));
    if (more.some(Boolean)) changed.add(kind);
    attack[kind] = old[kind].map((v, i) => (v === null ? null : Math.round((v + (more[i] ?? 0)) * 100) / 100));
  }
  const [was, now] = [from, to].map((gear) => weaponKind(gear.items?.find((e) => e.pocket === 10)?.item.id));
  const missing = [];
  // Reforges the tables lack, unless the same ones were there before.
  const unread = (gear) => (gear.items ?? []).filter((e) => POCKETS.flat().includes(e.pocket)).flatMap(({ item }) => metalwareList(item, data))
    .filter((r) => r.value === null).map((r) => ({ id: r.id, key: `${r.id}:${r.level}` }));
  const [had, has] = [from, to].map(unread);
  const differ = [...had.filter((a) => !has.some((b) => b.key === a.key)), ...has.filter((a) => !had.some((b) => b.key === a.key))];
  for (const id of new Set(differ.map((r) => r.id))) missing.push(`武器傷害加成：細工 #${id}`);
  // Sent as 0 while no knuckle is held.
  if (now === 'knuckle' && was !== 'knuckle') missing.push('武器傷害加成：精通拳套');
  return { attack, missing, assumed: UNPROVEN[now] && changed.has(now) ? ['武器傷害加成的細工'] : [] };
}

/**
 * The character of a code with the set of this number on; -1 for none. null when the code does not tell: no sets, no such set, or which one is in use was not read.
 * → { gear, uncertain: [{ slot, why }], missing: [text], assumed: [text] }. gear has no extraSets.
 * uncertain: slots whose item may be another one, in words in doubts.js. original: worn over an empty slot of the set in use, or that set is not in the code, so it
 * stays. offGone: the same for the off hand, which leaves with that set. unread: its item could not be read. offHand: whether the other hand keeps its item. offPair: which of two off hands a new one replaces. noWeapon: whether a set without weapons leaves the own ones.
 * missing: what the numbers lack. assumed: rules no character confirmed.
 */
export function wearSet(gear, data, index) {
  const { extraSets, ...own } = gear;
  if (!extraSets || extraSets.active === undefined) return null;
  if (index === extraSets.active) return { gear: own, uncertain: [], missing: [], assumed: [] };
  const target = index === -1 ? null : extraSets.sets.find((s) => s.index === index);
  if (target === undefined) return null;
  const state = originals(gear, extraSets);
  if (target) putOn(state, target);

  const swapped = POCKETS.flat();
  const worn = state.held.flat();
  const next = { ...own, items: [...(gear.items ?? []).filter((e) => !swapped.includes(e.pocket)), ...worn.map(({ pocket, item }) => ({ pocket, item }))] };
  if (gear.egoWeapons) next.egoWeapons = [...gear.egoWeapons.filter((e) => !swapped.includes(e.pocket)), ...worn.filter((e) => e.ego).map(({ pocket, ego }) => ({ pocket, ...ego }))];
  const { attack, missing, assumed } = weaponAttack(gear, next, data);
  if (gear.panel) next.panel = panelOf(gear.panel);
  if (attack) next.panel.parts.weaponAttack = attack;
  return { gear: next, uncertain: Object.entries(state.why).map(([slot, why]) => ({ slot: Number(slot), why })), missing, assumed };
}
