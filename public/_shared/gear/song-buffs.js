// What raises the songs and is ticked by the player, as a code does not tell it. The numbers are the player's (2026-12-24).
// Kinds: of the dragons each song takes the highest, the cards add up, of the others only one can be ticked.
// own: what a dragon adds to its song beside that, in % of the number of the skill. The performance does not raise it, as in 普洛貓 (told by the player, 2026-12-26).
const ALL = ['battle', 'vivace', 'march'];
export const [DRAGONS, CARDS] = ['精靈龍', '卡片神諭'];
const every = (value) => Object.fromEntries(ALL.map((song) => [song, value]));

/** The dolls are those of the client with the effect of the music (MBSE and MBFD of AutoBotDesc.xml, tw171, and the text of the item): those of a set together with what the set adds. The 優質 one of each has the same.
 * The cards are those of CardOracle.xml (Buff 15, 3 and 2, tw171).
 * seconds: longer songs, or { [song]: seconds } when not all are. items: what they are called in the game, when the name is not that. short: beside the others of its kind, the best of which comes first. conditions: ids of character_condition that are the same thing, so what the code has of them does not count twice. */
export const BUFFS = [
  { id: 'potion', kind: '音樂強化藥水', name: '音樂強化藥水', text: '全部 +2', gives: every(2), conditions: [435] },
  { id: 'bigHorn', kind: '喇叭', name: '大喇叭', short: '大喇叭(+5)', text: '全部 +5', items: ['充滿大祝福的柯勒斐雷喇叭', '甜蜜玫瑰柯勒斐雷的喇叭', '祝福的工藝品: 柯勒斐雷的喇叭'], gives: every(5), conditions: [605, 1040, 1160] },
  { id: 'smallHorn', kind: '喇叭', name: '小喇叭', short: '小喇叭(+3)', text: '全部 +3', items: ['柯勒斐雷的喇叭'], gives: every(3), conditions: [395] },
  { id: 'fireDragon', kind: '精靈龍', name: '紅炎的精靈龍', short: '紅炎', text: '全部 +3，戰場另加 2%（不乘演奏效果）', gives: every(3), own: { battle: 2 } },
  { id: 'iceDragon', kind: '精靈龍', name: '蒼冰的精靈龍', short: '蒼冰', text: '全部 +3，活潑板另加 2%（不乘演奏效果）', gives: every(3), own: { vivace: 2 } },
  { id: 'firstDragon', kind: '精靈龍', name: '原初精靈龍', short: '原初', text: '全部 +3', gives: every(3) },
  { id: 'cardLovers', kind: CARDS, name: '戀人', text: '音樂增益效果 +2', gives: every(2) },
  { id: 'cardChariot', kind: CARDS, name: '戰車', text: '戰場的序曲持續 +300 秒', gives: every(0), seconds: { battle: 300 } },
  { id: 'cardSun', kind: CARDS, name: '太陽', text: '活潑板持續 +300 秒', gives: every(0), seconds: { vivace: 300 } },
  { id: 'flameDoll', kind: '娃娃包', name: '秘法火焰組合娃娃背包', short: '秘法火焰 +2%', text: '全部 +2、持續 +11 秒', gives: every(2), seconds: 11 },
  { id: 'dunbartonDoll', kind: '娃娃包', name: '杜巴頓名流組合娃娃背包', short: '杜巴頓名流 +1%', text: '全部 +1、持續 +8 秒', gives: every(1), seconds: 8 },
  { id: 'taraDoll', kind: '娃娃包', name: '塔拉王城舞會組合娃娃背包', short: '塔拉舞會 +1%', text: '全部 +1、持續 +6 秒', gives: every(1), seconds: 6 },
  { id: 'rowanDoll', kind: '娃娃包', name: '蘿晚&羅西尼組合娃娃背包', short: '蘿晚&羅西尼 +1%', text: '全部 +1', gives: every(1), seconds: 0 },
];
export const KINDS = [...new Set(BUFFS.map((b) => b.kind))];
const TOGETHER = [DRAGONS, CARDS];
export const DEFAULT_BUFFS = ['fireDragon', 'iceDragon', 'firstDragon', 'flameDoll', 'potion', 'bigHorn'];

/** The ids ticked after a change of one; another of its kind goes off when only one can be on. */
export function tickBuff(ticked, id, on) {
  const { kind } = BUFFS.find((b) => b.id === id);
  const rest = ticked.filter((t) => t !== id && !(on && !TOGETHER.includes(kind) && BUFFS.find((b) => b.id === t)?.kind === kind));
  return on ? [...rest, id] : rest;
}

const ofKind = (kind) => BUFFS.filter((b) => b.kind === kind);
/** The ids ticked with only these of a kind. */
export const setKind = (ticked, kind, ids) => [...ticked.filter((t) => BUFFS.find((b) => b.id === t)?.kind !== kind), ...ids];
/** The ids of a kind that give the most: all when they can be on together. */
export const bestOf = (kind) => (TOGETHER.includes(kind) ? ofKind(kind) : ofKind(kind).slice(0, 1)).map((b) => b.id);

const hasIt = (gear, buff) => (gear.conditions ?? []).some((c) => buff.conditions?.includes(c?.id));
/** What the page lists: [{ kind, buffs: [{ …of BUFFS, on, inCode }] }]. */
export const buffList = (gear, ticked) => KINDS.map((kind) => ({ kind, buffs: BUFFS.filter((b) => b.kind === kind).map((b) => ({ ...b, on: ticked.includes(b.id), inCode: hasIt(gear, b) })) }));

/** What the ticked ones of a kind give every song, in %. */
export const givenBy = (kind, buffs) => (kind === CARDS ? buffs.reduce((n, b) => n + b.gives.battle, 0) : Math.max(0, ...buffs.map((b) => b.gives.battle)));

/**
 * What is ticked beside what the code has. inCode: { [condition id]: % } of its conditions.
 * → { all: [[kind, %]] for every song, songs: { [song]: [[kind, %]] }, own: { [song]: % of the number of the skill }, inCode: % that still counts, without what a larger ticked one takes the place of }.
 */
export function buffParts(ticked, inCode) {
  const on = BUFFS.filter((b) => ticked.includes(b.id));
  const all = [];
  let left = Object.values(inCode).reduce((n, v) => n + v, 0);
  for (const kind of KINDS.filter((k) => k !== DRAGONS)) {
    const own = givenBy(kind, on.filter((b) => b.kind === kind));
    const had = BUFFS.filter((b) => b.kind === kind).flatMap((b) => b.conditions ?? []).reduce((n, id) => n + (inCode[id] ?? 0), 0);
    if (own > had) { all.push([kind, own]); left -= had; }
  }
  const dragons = on.filter((b) => b.kind === DRAGONS);
  return { all, songs: Object.fromEntries(ALL.map((song) => [song, [[DRAGONS, Math.max(0, ...dragons.map((b) => b.gives[song]))]]])), own: Object.fromEntries(ALL.map((song) => [song, Math.max(0, ...dragons.map((b) => b.own?.[song] ?? 0))])), inCode: left };
}

/** How much longer a song is with what is ticked: [[kind, seconds]]. */
export const buffSeconds = (ticked, song) => BUFFS.filter((b) => b.seconds && ticked.includes(b.id)).map((b) => [b.kind, b.seconds[song] ?? (Number(b.seconds) || 0)]);
