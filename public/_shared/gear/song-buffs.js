// What raises the songs and is ticked by the player, as a code does not tell it. The numbers are the player's (2026-12-24); some calculators have others for the dragons.
// Kinds: of the dragons each song takes the highest, of the others only one can be ticked.
const ALL = ['battle', 'vivace', 'march'];
const every = (value) => Object.fromEntries(ALL.map((song) => [song, value]));

/** short: beside the others of its kind, the best of which comes first. conditions: ids of character_condition that are the same thing, so what the code has of them does not count twice. */
export const BUFFS = [
  { id: 'fireDragon', kind: '精靈龍', name: '紅炎的精靈龍', short: '紅炎', text: '序曲 +5、其他 +3', gives: { ...every(3), battle: 5 } },
  { id: 'iceDragon', kind: '精靈龍', name: '蒼冰的精靈龍', short: '蒼冰', text: '活潑板 +5、其他 +3', gives: { ...every(3), vivace: 5 } },
  { id: 'firstDragon', kind: '精靈龍', name: '原初精靈龍', short: '原初', text: '全部 +3', gives: every(3) },
  { id: 'bigDoll', kind: '娃娃包', name: '很貴的娃娃包', short: '很貴 +2%', text: '全部 +2', gives: every(2) },
  { id: 'smallDoll', kind: '娃娃包', name: '沒那麼貴的娃娃包', short: '沒那麼貴 +1%', text: '全部 +1', gives: every(1) },
  { id: 'potion', kind: '音樂強化藥水', name: '音樂強化藥水', text: '全部 +2', gives: every(2), conditions: [435] },
  { id: 'bigHorn', kind: '喇叭', name: '大喇叭', text: '全部 +5', full: '充滿大祝福的柯勒斐雷喇叭／甜蜜玫瑰柯勒斐雷的喇叭', gives: every(5), conditions: [605, 1040, 1160] },
  { id: 'smallHorn', kind: '喇叭', name: '小喇叭', text: '全部 +3', full: '柯勒斐雷的喇叭', gives: every(3), conditions: [395] },
];
export const KINDS = [...new Set(BUFFS.map((b) => b.kind))];
const TOGETHER = '精靈龍';
export const DEFAULT_BUFFS = ['fireDragon', 'iceDragon', 'firstDragon', 'bigDoll', 'potion'];

/** The ids ticked after a change of one; another of its kind goes off when only one can be on. */
export function tickBuff(ticked, id, on) {
  const { kind } = BUFFS.find((b) => b.id === id);
  const rest = ticked.filter((t) => t !== id && !(on && kind !== TOGETHER && BUFFS.find((b) => b.id === t)?.kind === kind));
  return on ? [...rest, id] : rest;
}

const ofKind = (kind) => BUFFS.filter((b) => b.kind === kind);
/** The ids ticked with only these of a kind. */
export const setKind = (ticked, kind, ids) => [...ticked.filter((t) => BUFFS.find((b) => b.id === t)?.kind !== kind), ...ids];
/** The ids of a kind that give the most: all when they can be on together. */
export const bestOf = (kind) => (kind === TOGETHER ? ofKind(kind) : ofKind(kind).slice(0, 1)).map((b) => b.id);
const givenBy = (ids, song) => Math.max(0, ...BUFFS.filter((b) => ids.includes(b.id)).map((b) => b.gives[song]));
/** Whether the ticked ones of a kind give each song as much as all of it would. */
export const isBest = (ticked, kind) => ALL.every((song) => givenBy(ticked.filter((t) => ofKind(kind).some((b) => b.id === t)), song) >= givenBy(bestOf(kind), song));

const hasIt = (gear, buff) => (gear.conditions ?? []).some((c) => buff.conditions?.includes(c?.id));
/** What the page lists: [{ kind, buffs: [{ …of BUFFS, on, inCode }] }]. */
export const buffList = (gear, ticked) => KINDS.map((kind) => ({ kind, buffs: BUFFS.filter((b) => b.kind === kind).map((b) => ({ ...b, on: ticked.includes(b.id), inCode: hasIt(gear, b) })) }));

/**
 * What is ticked beside what the code has. inCode: { [condition id]: % } of its conditions.
 * → { all: [[kind, %]] for every song, songs: { [song]: [[kind, %]] }, inCode: % that still counts, without what a larger ticked one takes the place of }.
 */
export function buffParts(ticked, inCode) {
  const on = BUFFS.filter((b) => ticked.includes(b.id));
  const all = [];
  let left = Object.values(inCode).reduce((n, v) => n + v, 0);
  for (const kind of KINDS.filter((k) => k !== TOGETHER)) {
    const own = Math.max(0, ...on.filter((b) => b.kind === kind).map((b) => b.gives.battle));
    const had = BUFFS.filter((b) => b.kind === kind).flatMap((b) => b.conditions ?? []).reduce((n, id) => n + (inCode[id] ?? 0), 0);
    if (own > had) { all.push([kind, own]); left -= had; }
  }
  const dragons = on.filter((b) => b.kind === TOGETHER);
  return { all, songs: Object.fromEntries(ALL.map((song) => [song, [[TOGETHER, Math.max(0, ...dragons.map((b) => b.gives[song]))]]])), inCode: left };
}
