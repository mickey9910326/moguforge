// The bags of dolls (娃娃背包): what the ones that are out give together, and which are the best for an arcana.
// The rules are of AutoBotDesc.xml (iruneko and mogugi notes, 2026-12-25): each doll gives its own buffer, and once all of a set are out its group buffer comes
// on top, which may be less than 0. A bag of a set calls all of its dolls; a doll is told by the id of its autobot, which several items may share.
import { STATS } from './info.js';

export const DOLLS = '娃娃包';
const ALCHEMY = ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'];
const labelOf = (key) => STATS.find((s) => s.key === key).label;
const stat = (key) => ({ key, label: labelOf(key), unit: STATS.find((s) => s.key === key).unit });
/** All a doll can give, in the order it is told. */
export const EFFECTS = [
  { key: 'music', label: '音樂效果', unit: '' }, { key: 'musicTime', label: '音樂持續時間', unit: ' 秒' },
  ...['critDamage', 'attackMax', 'attackMin', 'magicAttack', ...ALCHEMY, 'critRate'].map(stat),
  { key: 'moveSpeed', label: '移動速度', unit: '%' }, { key: 'attackSpeed', label: '攻擊速度', unit: '%' },
  ...['str', 'int', 'dex', 'will', 'luck', 'life', 'mana', 'stamina', 'defense', 'protection', 'magicDefense', 'magicProtection'].map(stat),
  { key: 'gatherSpeed', label: '採集速度', unit: '%' }, { key: 'exp', label: '戰鬥經驗', unit: '%' }, { key: 'petExp', label: '寵物經驗', unit: '%' },
];
const COLUMNS = {
  life_max: 'life', mana_max: 'mana', stamina_max: 'stamina', strength: 'str', dexterity: 'dex', intelligence: 'int', will: 'will', luck: 'luck', attack_min: 'attackMin', attack_max: 'attackMax', critical: 'critRate',
  protect: 'protection', defence: 'defense', magic_protect: 'magicProtection', magic_defense: 'magicDefense', magic_attack: 'magicAttack',
  alchemy_water_attack: 'alchemyWater', alchemy_fire_attack: 'alchemyFire', alchemy_wind_attack: 'alchemyWind', alchemy_earth_attack: 'alchemyEarth',
};
/** Of `conditions`, all seen there; each was compared with the text of the items. */
const CONDITIONS = {
  ASPD: ['moveSpeed'], CDR: ['critDamage'], FATK: ['attackSpeed'], MBSE: ['music'], MBFD: ['musicTime'], CEXP: ['exp'], PEXP: ['petExp'], FCS: ['gatherSpeed'],
  WACD: ['alchemyWater'], FACD: ['alchemyFire'], TACD: ['alchemyWind'], SACD: ['alchemyEarth'], AACD: ALCHEMY,
};

/** In no table of the client, but a bag calls it: what the text of the bag (2336) has beyond the other doll and the set. */
const UNLISTED = { bots: [{ autobot_id: 86, string_id: '/pirran_toy_kor/', buffer_id: 'pirran_kor' }], buffers: [{ buffer_id: 'pirran_kor', strength: 3, intelligence: 3, protect: 2, defence: 2 }] };
const SONG_DOLL = 310;
/** The one the songs start with, for game data without the dolls; only its effect on the songs. */
const WITHOUT_TABLES = {
  gear_doll_item: [{ item_id: 5530172, autobot_id: SONG_DOLL, local_name: '秘法火焰組合娃娃背包' }],
  autobot: [{ autobot_id: SONG_DOLL, summon_weight: 1, buffer_id: 1 }], autobot_buffer: [{ buffer_id: 1, conditions: 'MBSE:2,MBFD:11' }],
};

const round = (v) => Math.round(v * 100) / 100;
/** { [effect]: sum }, without what comes to 0. */
function added(list) {
  const sum = {};
  for (const effects of list) for (const [key, value] of Object.entries(effects)) sum[key] = (sum[key] ?? 0) + value;
  return Object.fromEntries(Object.entries(sum).map(([key, value]) => [key, round(value)]).filter(([, value]) => value));
}
function effectsOf(buffer) {
  const own = Object.entries(COLUMNS).map(([column, key]) => ({ [key]: Number(buffer[column]) || 0 }));
  const more = String(buffer.conditions ?? '').split(',').flatMap((part) => { const [key, value] = part.trim().split(':'); return (CONDITIONS[key] ?? []).map((effect) => ({ [effect]: Number(value) || 0 })); });
  return added([...own, ...more]);
}
const numbersIn = (path) => String(path ?? '').split('/').filter(Boolean).map(Number);
/** The better bag of a set gives the same; the shorter name is the plain one. */
const plainName = (names) => names.filter((n) => !/優質|超值/.test(n))[0] ?? names[0];

/** tables: { gear_doll_item, autobot, autobot_buffer }. → { known: whether they were there, list: [{ bot, name, items, weight }], bots, buffers, items: Map of item id → bot }. */
export function buildDolls(tables) {
  const known = ['gear_doll_item', 'autobot', 'autobot_buffer'].every((name) => tables[name]?.length);
  const from = known ? tables : WITHOUT_TABLES;
  const bots = new Map([...UNLISTED.bots, ...from.autobot].map((b) => [b.autobot_id, b]));
  const buffers = new Map([...UNLISTED.buffers, ...from.autobot_buffer].map((b) => [b.buffer_id, { effects: effectsOf(b), instead: b.overlapped === 0 }]));
  const rows = new Map();
  for (const { item_id: item, autobot_id: bot, local_name: name } of from.gear_doll_item) {
    if (!bots.has(bot)) continue;
    const row = rows.get(bot) ?? { bot, names: [], items: [], weight: bots.get(bot).summon_weight ?? 0 };
    row.names.push(String(name ?? `#${item}`).replaceAll('&&', '&'));
    row.items.push(item);
    rows.set(bot, row);
  }
  const list = [...rows.values()].map(({ names, ...row }) => ({ bot: row.bot, name: plainName(names), items: row.items, weight: row.weight }));
  return { known, list, bots, buffers, items: new Map(list.flatMap((d) => d.items.map((item) => [item, d.bot]))) };
}

const membersOf = ({ bots }, bot) => { const group = numbersIn(bots.get(bot)?.summon_group); return group.length ? group : [bot]; };
const names = (bot) => String(bot.string_id ?? '').toLowerCase();
/** 'A&B|C' is A with B or C; a part is found in the path of a doll whatever its case. */
const isComplete = (text, out) => String(text ?? '').toLowerCase().split('&').every((one) => one.split('|').some((path) => path.trim() && out.some((b) => names(b).includes(path.trim()))));

/** What bags give when all are out, a bag as often as it is in the list. That each of two of the same gives all it has is taken for granted, not seen. → { effects, partial: whether a doll of a bag is in no table }. */
export function totalOf(dolls, chosen) {
  const called = chosen.flatMap((bot) => membersOf(dolls, bot));
  const out = called.map((id) => dolls.bots.get(id)).filter(Boolean);
  const complete = out.filter((b) => b.group_buffer_id && b.group_string_id && isComplete(b.group_string_id, out));
  const groups = [...new Set(complete.map((b) => b.group_buffer_id))].map((id) => [id, dolls.buffers.get(id)]).filter(([, buffer]) => buffer);
  // overlapped 0: the text of the one bag that has it tells the group buffer alone.
  const instead = new Set(groups.filter(([, buffer]) => buffer.instead).map(([id]) => id));
  const replaced = new Set(out.filter((b) => instead.has(b.group_buffer_id))); // one of each: a second one is not of the set
  const own = out.filter((b) => !replaced.delete(b)).map((b) => dolls.buffers.get(b.buffer_id)?.effects ?? {});
  return { effects: added([...own, ...groups.map(([, buffer]) => buffer.effects)]), partial: out.length < called.length };
}

const MOST_WEIGHT = 1;
export const weightOf = (dolls, chosen) => round(chosen.reduce((n, bot) => n + (dolls.bots.get(bot)?.summon_weight ?? 0), 0));
const refuses = (a, b) => String(a?.denied_summon_with ?? '').toLowerCase().split('|').some((path) => path && names(b).includes(path));
const together = ({ bots }, a, b) => !refuses(bots.get(a), bots.get(b)) && !refuses(bots.get(b), bots.get(a));

const countOf = (bots, bot) => bots.filter((b) => b === bot).length;
/** Whether one more has room without another going. */
const fits = (dolls, chosen, bot) => chosen.every((b) => together(dolls, b, bot)) && weightOf(dolls, [...chosen, bot]) <= MOST_WEIGHT;
/** How many of a bag can be out by themselves. */
const mostAlone = (dolls, bot) => { const { summon_weight: weight } = dolls.bots.get(bot); return weight && together(dolls, bot, bot) ? Math.max(1, Math.floor(round(MOST_WEIGHT / weight))) : 1; };
/** Each of the bags as often as it can be out. */
export const asManyAsFit = (dolls, bots) => bots.flatMap((bot) => Array(mostAlone(dolls, bot)).fill(bot));

/** One more or one less of a bag; most: how many the player can have. The others stay, so it may change nothing. */
export function stepDoll(dolls, chosen, bot, by, most) {
  const at = chosen.lastIndexOf(bot);
  if (by < 0) return chosen.filter((_, i) => i !== at);
  if (countOf(chosen, bot) >= most || !fits(dolls, chosen, bot)) return chosen;
  return at < 0 ? [...chosen, bot] : chosen.toSpliced(at, 0, bot);
}

/** The bags after a tick; what was ticked before goes, the first one first, until the new one has room. */
export function pickDoll(dolls, chosen, bot, on) {
  let rest = chosen.filter((b) => b !== bot);
  if (!on) return rest;
  rest = rest.filter((b) => together(dolls, b, bot));
  while (rest.length && weightOf(dolls, [...rest, bot]) > MOST_WEIGHT) rest = rest.slice(1);
  return [...rest, bot];
}

/** The points the player ranks by (2026-12-26). Of the songs the effect goes first and the time only breaks a tie. */
const POINTS = {
  music: (e) => 1000 * (e.music ?? 0) + (e.musicTime ?? 0),
  physical: (e) => 5 * (e.critDamage ?? 0) + (e.attackMax ?? 0),
  magic: (e) => 5 * (e.critDamage ?? 0) + (e.magicAttack ?? 0),
  alchemy: (e) => 5 * (e.critDamage ?? 0) + ALCHEMY.reduce((n, key) => n + (e[key] ?? 0), 0) / ALCHEMY.length,
};
export const RANKED_BY = { music: '音樂效果，再比持續時間', physical: '暴擊傷害 ×5＋最大傷害', magic: '暴擊傷害 ×5＋魔法攻擊力', alchemy: '暴擊傷害 ×5＋四種鍊金術傷害平均' };
export const pointsOf = (kind, effects) => POINTS[kind](effects);
const MAIN = { music: ['music', 'musicTime'], physical: ['critDamage', 'attackMax', 'critRate'], magic: ['critDamage', 'magicAttack', 'critRate'], alchemy: ['critDamage', ...ALCHEMY] };
export const mainEffects = (kind) => MAIN[kind];

/** What an arcana ranks the dolls by. 秘術遊俠 is a physical one: all of its skills are shots of the bow. */
export const kindOf = ({ party, headline }) => (party?.music ? 'music' : headline.includes('magicAttack') ? 'magic' : headline.includes('alchemyFire') ? 'alchemy' : 'physical');

/** The bags among `from` that make the most points, with the least weight when several do; each as often as it is there, and none when nothing gives a point. */
export function bestDolls(dolls, from, kind) {
  const points = (bots) => pointsOf(kind, totalOf(dolls, bots).effects);
  const unit = (bots) => ({ bots, points: points(bots), weight: weightOf(dolls, bots) });
  // at most: what a set does together can take points off, but only once, so a second one would have more.
  const apart = (bots) => bots.flatMap((bot) => membersOf(dolls, bot)).reduce((n, id) => n + pointsOf(kind, dolls.buffers.get(dolls.bots.get(id)?.buffer_id)?.effects ?? {}), 0);
  const bounded = (u) => ({ ...u, atMost: Math.max(u.points, apart(u.bots)) });
  const kinds = [...new Set(from)];
  const have = new Map(kinds.map((bot) => [bot, countOf(from, bot)]));
  const single = kinds.map((bot) => unit([bot]));
  // Dolls that make a set are worth more together, so each way to complete one is a thing to take as a whole.
  const sets = new Map();
  for (const bot of kinds) {
    const text = dolls.bots.get(bot)?.group_string_id;
    if (!text) continue;
    const ways = String(text).split('&').reduce((made, one) => {
      const fit = kinds.filter((b) => isComplete(one, [dolls.bots.get(b)]));
      return made.flatMap((w) => fit.map((b) => (w.includes(b) ? w : [...w, b])));
    }, [[bot]]);
    for (const way of ways) if (way.length > 1 && weightOf(dolls, way) <= MOST_WEIGHT) sets.set([...way].sort((a, b) => a - b).join(), unit(way));
  }
  const units = [...single, ...sets.values()].map(bounded).filter((u) => u.atMost > 0).sort((a, b) => b.atMost / b.weight - a.atMost / a.weight || a.weight - b.weight);
  let best = { bots: [], points: 0, weight: 0 };
  const search = (at, taken, sum, weight) => {
    const now = unit(taken);
    if (now.points > best.points || (now.points === best.points && now.weight < best.weight)) best = now;
    for (let i = at; i < units.length; i++) {
      const u = units[i];
      const room = round(MOST_WEIGHT - weight);
      // They go by points for their weight, so no other is worth more than this one for the room that is left.
      if (u.weight && sum + (u.atMost / u.weight) * room < best.points) return;
      if (u.weight > room || u.bots.some((b) => countOf(taken, b) >= have.get(b) || taken.some((t) => !together(dolls, t, b)))) continue;
      search(i, [...taken, ...u.bots], sum + u.atMost, round(weight + u.weight));
    }
  };
  search(0, [], 0, 0);
  return best.bots.sort((a, b) => a - b);
}

const found = new WeakMap(); // by the tables: a page asks for the same best over and over
function bestOnce(dolls, from, kind) {
  const known = found.get(dolls) ?? new Map();
  found.set(dolls, known);
  const key = `${kind}:${from.join()}`;
  if (!known.has(key)) known.set(key, bestDolls(dolls, from, kind));
  return known.get(key);
}

export const timesText = (n) => (n > 1 ? ` ×${n}` : '');
const isSame = (a, b) => [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();
const NO_TABLES = buildDolls({});
/**
 * What the page shows and counts. ui.dolls: the bags the player chose, null before that: then the best of those in the code, or without any in the code the one the songs always had. ui.dollsAll: which list, null: of the code when it has one.
 * → { dolls, kind, read: whether the code has them, all, list, chosen: null when nothing is known to be out, effects, weight, name, partial, best(), presets(): [{ id, name, bots }] to choose from at once, preset(presets): the id of the one that is chosen, null for another choice, most(): how many of a bag can be chosen, room(): whether one more has room, unknown: bags of the code in no table, out: those that are out by the code, null when it cannot tell which }.
 */
export function dollState(gear, data, ui, kind) {
  const dolls = data.extra?.dolls ?? NO_TABLES;
  const read = Boolean(gear.dolls) && dolls.known;
  const bagsOf = (items) => items.map((item) => dolls.items.get(item)).filter((bot) => bot !== undefined);
  const mine = bagsOf(read ? gear.dolls.owned : []);
  const all = !read || ui.dollsAll === true;
  const list = all ? dolls.list : dolls.list.filter((d) => mine.includes(d.bot));
  const first = read ? bestOnce(dolls, mine, kind) : kind === 'music' ? [SONG_DOLL].filter((bot) => dolls.bots.has(bot)) : null;
  const chosen = ui.dolls?.filter((bot) => dolls.bots.has(bot)) ?? first;
  const nameOf = (bots) => [...new Set(bots)].map((bot) => `${dolls.list.find((d) => d.bot === bot)?.name ?? `#${bot}`}${timesText(countOf(bots, bot))}`).join('＋');
  const most = (bot) => Math.min(mostAlone(dolls, bot), all ? Infinity : countOf(mine, bot));
  const told = (bots) => ({ bots, name: nameOf(bots), weight: weightOf(dolls, bots), ...totalOf(dolls, bots) });
  const out = gear.dolls?.active === null ? null : bagsOf(gear.dolls?.active ?? []);
  const bestOfAll = () => bestOnce(dolls, asManyAsFit(dolls, dolls.list.map((d) => d.bot)), kind);
  /** The choices for one press, each combination once. */
  const presets = () => [{ id: 'none', name: '沒有', bots: [] }, ...(read ? [{ id: 'now', name: '現況', bots: out ?? [] }, { id: 'own', name: '身上最佳', bots: bestOnce(dolls, mine, kind) }] : []), { id: 'all', name: read ? '全部最佳' : '最佳', bots: bestOfAll() }]
    .filter((c, i, list) => list.findIndex((other) => isSame(other.bots, c.bots)) === i);
  return {
    dolls, kind, read, all, list, chosen, presets, preset: (list) => list.find((c) => isSame(c.bots, chosen ?? []))?.id ?? null, ...told(chosen ?? []), best: () => told(all ? bestOfAll() : bestOnce(dolls, mine, kind)),
    most, room: (bot) => countOf(chosen ?? [], bot) < most(bot) && fits(dolls, chosen ?? [], bot),
    unknown: read ? new Set(gear.dolls.owned.filter((item) => !dolls.items.has(item))).size : 0,
    out,
  };
}

/** The stats of the source table among the effects. */
export const statsOfDolls = (effects) => Object.fromEntries(Object.entries(effects).filter(([key]) => STATS.some((s) => s.key === key)));

/** For song-buffs.js: the bags as one more thing that is ticked. */
export const songBuff = ({ bots, name, effects }) => ({ id: 'dolls', kind: DOLLS, name, text: `全部 +${effects.music ?? 0}`, gives: Object.fromEntries(['battle', 'vivace', 'march'].map((song) => [song, effects.music ?? 0])), seconds: effects.musicTime ?? 0, bots });

export const effectText = (effects, keys = EFFECTS.map((e) => e.key)) => EFFECTS.filter(({ key }) => effects[key] && keys.includes(key))
  .map(({ key, label, unit }) => `${label} ${effects[key] < 0 ? '−' : '+'}${Math.abs(effects[key])}${unit}`).join('、');
