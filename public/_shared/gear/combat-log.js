// Reads a combat log of mogugi (ndjson, one event a line) in the browser: the hits of the player with what was on the player, the puppet and the target at that moment.
// Nothing is sent or stored. A log can be over 1 GB, so lines are dropped as they are read.
import { COMBO, COMBO_SECONDS } from './damage.js';
import { raiseOf } from './damage-states.js';

/** Skill ids of the player and of the puppet => the skill. */
const SKILL = {
  __proto__: null, 54101: 'act2', 54151: 'act2', 54102: 'act1', 54152: 'act1', 54103: 'act4', 54153: 'act4', 54105: 'act7', 54155: 'act7',
  59161: 'strong', 59167: 'strong', 59162: 'gait', 59168: 'gait', 59163: 'finale', 59169: 'finale', 59164: 'weave', 59165: 'interlude',
  59120: 'rapid', 59121: 'artillery', 59122: 'cannon', 59123: 'scope', 54307: 'rain', 54303: 'cross', 54306: 'charge', 54305: 'retreat',
};
const PLAYERS = new Set([8001, 8002, 9001, 9002, 10001, 10002]); // races
/** What 活躍 DPS leaves out, the same as in mogugi so that both show one number: states of a target that takes nothing, seconds of the start, and the shortest time that counts. */
const INVINCIBLE = new Set([91000, 494, 277]);
const OPENING = 5;
const SHORTEST = 2;
const FINALE_LAST = 2; // seconds from the first hit of 壯麗終曲 to its last one
const NEEDED = new Set([1, 3, 4, 5, 14, 17, 20, 24, 26, 27, 28, 45]);
/** The skills of the talent, which the card of 連續技能 counts, and what the game says when one is the next on it. */
const ON_CARD = new Set(['act1', 'act2', 'act4', 'act7', 'rain', 'cross', 'charge', 'retreat']);
const CARD_BONUS = /連續技獎勵 \+(\d+)%/;
const eventId = (line) => Number(/^\{"EventId":(\d+)/.exec(line)?.[1]);

/** Takes lines one by one; done() gives the log. */
export function logReader() {
  const [owner, race, names, states, life, most] = [new Map(), new Map(), new Map(), new Map(), new Map(), new Map()];
  const none = Object.freeze({});
  const of = (id) => states.get(id) ?? none;
  const [hits, panels] = [[], []];
  const [dealt, said, bonus] = [new Map(), new Map(), new Map()]; // target => damage; who => % the game just said; who used it and skill => % of that use
  const [times, shields, deaths] = [new Map(), new Map(), new Map()]; // target => who => [first, last hit]; id => [{ at, id, on }]; id => [{ at, on }]
  const note = (map, id, entry) => map.set(id, [...(map.get(id) ?? []), entry]);
  let me = null;
  let bad = 0;
  let cards = false;
  return {
    line(text) {
      const id = eventId(text);
      if (!NEEDED.has(id)) { if (text && !text.startsWith('{')) bad += 1; return; }
      if (id === 45 && !CARD_BONUS.test(text)) return;
      let e;
      try { e = JSON.parse(text); } catch { bad += 1; return; }
      if (id === 1) { owner.set(e.Id, e.OwnerId || null); race.set(e.Id, e.RaceId); names.set(e.Id, e.Name); }
      else if (id === 4 || id === 5) {
        if (INVINCIBLE.has(e.CCId)) note(shields, e.Id, { at: e.At, id: e.CCId, on: id === 4 });
        const { [e.CCId]: _, ...rest } = of(e.Id);
        states.set(e.Id, id === 4 ? { ...of(e.Id), [e.CCId]: e.Params ?? none } : rest);
      } else if (id === 27) note(deaths, e.Id, { at: e.At, on: e.Dead });
      else if (id === 28) note(shields, e.Id, { at: e.At, id: 91000, on: e.On });
      else if (id === 14) me = e.Id;
      else if (id === 20) most.set(e.Id, e.MaxLife);
      else if (id === 26) life.set(e.Id, e.Life);
      else if (id === 24) panels.push({ who: e.Id, at: e.At, panel: e.Panel, states: of(e.Id) });
      else if (id === 45) { cards = true; said.set(e.Id, Number(CARD_BONUS.exec(e.Message)?.[1]) || 0); }
      else if (id === 17) {
        // The game says the bonus right before the skill is used. A puppet is out for one skill only, so its first use is the one that counts.
        const [who, key] = [owner.get(e.Id) ?? e.Id, `${e.Id}|${SKILL[e.SkillId]}`];
        if (ON_CARD.has(SKILL[e.SkillId]) && (who === e.Id || !bonus.has(key))) { bonus.set(key, said.get(who) ?? 0); said.delete(who); }
      } else {
        const who = owner.get(e.Id) ?? e.Id;
        const total = most.get(e.TargetId);
        // Of some targets, like the wooden dummies, the log has no life left, only how much there was.
        const hp = !total ? null : life.has(e.TargetId) ? life.get(e.TargetId) / total : Math.max(0, 1 - (dealt.get(e.TargetId) ?? 0) / total);
        dealt.set(e.TargetId, (dealt.get(e.TargetId) ?? 0) + (e.Damage > 0 ? e.Damage : 0));
        if (!times.has(e.TargetId)) times.set(e.TargetId, new Map());
        const own = times.get(e.TargetId);
        own.set(who, [own.get(who)?.[0] ?? e.At, e.At]);
        if (e.Damage > 0) hits.push({ who, by: e.Id, target: e.TargetId, at: e.At, skill: SKILL[e.SkillId] ?? null, skillId: Number(e.SkillId), damage: e.Damage, crit: Boolean(e.IsCritical), self: of(who), puppet: of(e.Id), on: of(e.TargetId), hp, combo: bonus.get(`${e.Id}|${SKILL[e.SkillId]}`) ?? 0 });
      }
    },
    done: () => ({ me, bad, cards, most, hits: hits.filter((h) => h.who === me), panels: panels.filter((p) => p.who === me), race, names, times, shields, deaths }),
  };
}

/** file: a File, plain or gzip. */
export async function readLogFile(file) {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const zipped = head[0] === 0x1f && head[1] === 0x8b;
  const bytes = zipped ? file.stream().pipeThrough(new DecompressionStream('gzip')) : file.stream();
  const reader = bytes.pipeThrough(new TextDecoderStream()).getReader();
  const log = logReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (rest + value).split('\n');
    rest = lines.pop();
    for (const l of lines) log.line(l.trimEnd());
  }
  if (rest) log.line(rest.trimEnd());
  return log.done();
}

/** What was hit, the most damage first: [{ id, race, name, life, damage, hits }]. life: how much it had at the start, or null. */
export function targetsOf(log) {
  const by = new Map();
  for (const h of log.hits) {
    const t = by.get(h.target) ?? { id: h.target, race: log.race.get(h.target) ?? null, name: log.names.get(h.target) || null, life: log.most.get(h.target) ?? null, damage: 0, hits: 0 };
    by.set(h.target, Object.assign(t, { damage: t.damage + h.damage, hits: t.hits + 1 }));
  }
  return [...by.values()].sort((a, b) => b.damage - a.damage);
}

function merged(spans) {
  const out = [];
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    if (out.length && from <= out.at(-1)[1]) out.at(-1)[1] = Math.max(out.at(-1)[1], to); else out.push([from, to]);
  }
  return out;
}

/** The times something was on: [[from, to]]. id tells several things apart; one still on lasts to `end`. */
function spansOf(changes, end) {
  const [since, out] = [new Map(), []];
  for (const { at, id = 0, on } of changes ?? []) {
    if (on && !since.has(id)) since.set(id, at);
    else if (!on && since.has(id)) { out.push([since.get(id), at]); since.delete(id); }
  }
  return [...out, ...[...since.values()].map((from) => [from, end])];
}

/**
 * How long the player fought a target, as mogugi counts it: { seconds: first to last hit, active: without the start of the fight, the times the target was
 * invincible and those the player was dead, rests: (at) => whether that moment is one of these }.
 */
export function fightTime(log, target) {
  const by = log.times.get(target);
  const [first, last] = by.get(log.me);
  const party = [...by].filter(([who]) => who === log.me || PLAYERS.has(log.race.get(who))).map(([, t]) => t);
  const [start, end] = [Math.min(...party.map((t) => t[0])), Math.max(...party.map((t) => t[1]))];
  const shield = merged(spansOf(log.shields.get(target), end)).filter(([from, to]) => to - from >= SHORTEST);
  const out = merged([[start, start + OPENING], ...shield, ...spansOf(log.deaths.get(log.me), end)]);
  return {
    seconds: last - first, active: out.reduce((n, [from, to]) => n - Math.max(0, Math.min(last, to) - Math.max(first, from)), last - first),
    rests: (at) => out.some(([from, to]) => at >= from && at < to),
  };
}

/**
 * [% of the card] for each hit. The game says it for each skill that counts, so it is only worked out for a log without that: there only a skill that is next on the card goes on; others neither count nor stop it, and too long without one starts it anew.
 * 第二幕 used less than about half a second after 第四幕 does not count either, which the seconds of the log cannot show. card: names of skills ('act4', …), empty for none.
 */
export function comboSteps({ cards, hits }, card) {
  if (cards) return hits.map((h) => h.combo);
  let next = 0;
  let last = null;
  const seen = new Map(); // a puppet is out for one skill only, so all its hits are of one step
  return hits.map((h) => {
    if (!card?.length || !['act1', 'act2', 'act4', 'act7'].includes(h.skill)) return 0;
    if (!seen.has(h.by)) {
      if (last !== null && h.at - last > COMBO_SECONDS) next = 0;
      const fits = h.skill === card[next];
      seen.set(h.by, fits ? COMBO[Math.min(next, COMBO.length - 1)] : 0);
      if (fits) { next = (next + 1) % card.length; last = h.at; }
    }
    return seen.get(h.by);
  });
}

/** Which row of SKILLS each hit is: the three hits of 第二幕, the later ones of 第七幕 and the last one of 壯麗終曲 are not told apart in the log. */
export function skillKeys(hits) {
  const [parts, shows] = [new Map(), new Map()];
  return hits.map((h) => {
    if (h.skill === 'act2' || h.skill === 'act7') {
      const id = `${h.by}|${h.target}`; // a puppet is out for one skill only
      const n = parts.get(id) ?? 0;
      parts.set(id, n + 1);
      if (h.skill === 'act7') return n ? 'act7Rest' : 'act7';
      return ['act2a', 'act2b', 'act2c'][Math.min(n, 2)];
    }
    if (h.skill === 'finale') {
      let show = shows.get(h.target);
      if (!show || h.at - show.at > 5) shows.set(h.target, show = { at: h.at, n: 0 }); else show.n += 1;
      return show.n >= 2 || h.at - show.at >= FINALE_LAST ? 'finaleLast' : 'finaleHit';
    }
    return h.skill;
  });
}

const number = (states, id, name) => Number(states[id]?.[name]) || 0;

/** Protection and damage taken of the target, out of its states: { percent, points, pierceResist, taken }. The numbers of those without one in the log are from the tool of eldisa and fit. */
export function targetStates(on) {
  const has = (id) => id in on;
  return {
    percent: number(on, 1164, 'MCDDPPV') + (has(1093) ? 5 : 0),
    points: number(on, 1164, 'MCDDPV') + number(on, 1176, 'SBPD') + number(on, 392, 'MCODPR') + number(on, 598, 'KWBP') + number(on, 464, 'MCSTPR') + number(on, 504, 'PP')
      + (has(803) ? 40 : 0) + (has(912) ? 15 : 0) + (has(913) ? 15 : 0) + (has(10001) ? 10 : 0),
    pierceResist: number(on, 1107, 'MCMPRL'),
    taken: (1 + number(on, 1166, 'MCDDMBPV') / 100) * (1 + number(on, 1138, 'MCCSSCR') / 100) * (1 + number(on, 1026, 'ACCVV2') / 100),
  };
}

/** The states that change the attack of the player, as one text: a panel stands for the hits with the same. */
const attackKey = (s) => [number(s, 680, 'MCMBAMAX').toFixed(1), 63 in s, s[511]?.SSAD, 1225 in s, s[914]?.MCMAB, 900206 in s, s[516]?.SOP_DMG_MINMAX, 1180 in s, 1035 in s, 1037 in s].join('|');
/** How the attack comes of the stats: the sum of `of` over min and max. */
export const BY_STRENGTH = { of: ['str'], min: 3, max: 2.5 };
/** The part of the attack the server sends: [min, max], or null for a log before 2026-12-24. */
export function serverAttack(parts, by = BY_STRENGTH) {
  if (!by.of.every((k) => parts?.[k]) || !parts.attackMax || !parts.attackMin) return null;
  const sum = (list) => (list[1] ?? 0) + (list[2] ?? 0) + (list[3] ?? 0);
  const stat = by.of.reduce((n, k) => n + parts[k][0] + parts[k][1] - 10, 0);
  return [sum(parts.attackMin) + stat / by.min, sum(parts.attackMax) + stat / by.max];
}

/**
 * (hit) => [min, max] of the player at that moment, or null when the log cannot tell. The panel is written every 10 seconds or so and at a change, so the nearest one with the same states
 * is taken. gearPanel and attack: of the code, all that was on when it was made too; what the client adds by itself is the difference, and the same all the time. rule: `by` of serverAttack().
 */
export function attackReader(log, gearPanel, attack, rule) {
  const own = serverAttack(gearPanel?.parts, rule);
  // The panel of the other weapon set has another balance.
  const panels = log.panels.map((p) => ({ at: p.at, key: attackKey(p.states), value: p.panel?.balance === gearPanel?.balance ? serverAttack(p.panel?.parts, rule) : null })).filter((p) => p.value);
  if (!own || !panels.length) return () => null;
  const by = new Map();
  for (const p of panels) by.set(p.key, [...(by.get(p.key) ?? []), p]);
  return ({ at, self }) => {
    const near = (by.get(attackKey(self)) ?? panels).reduce((best, p) => (Math.abs(p.at - at) < Math.abs(best.at - at) ? p : best));
    return near.value.map((v, i) => attack[i] + v - own[i]);
  };
}

/** 戰場的序曲 gives this much more than its state says while the potion of 攻擊力增加 (63) is on: 1.195 times in the panels of the logs of two characters, for both ends of the attack; just as much without it. */
const SONG_MORE = 1.195;
/** What 1 point of attack of the gear is in the panel with a song of `song` % on, which adds its percent to it too. potion: whether it is on, or how much of the time. */
export const songFactor = (song, potion) => 1 + song / 100 * (1 + (SONG_MORE - 1) * Number(potion));

/** States of sets the gear of the code has: with the handle put away they are off, and what they give is not there. */
const SET_STATES = [{ id: 536, crit: { puppet: 80 } }, { id: 324, crit: { puppet: 7, owner: 7 } }, { id: 1103, row: 'act7First', percent: 10 }];

/** What the sets of the gear do not give at this moment: { critLess: { owner, puppet }, setsOff: { [row]: factor } }. worn: ids of the states the code has. */
function lostSets(self, worn) {
  const off = SET_STATES.filter((s) => worn.has(s.id) && !(s.id in self));
  const less = (who) => off.reduce((n, s) => n + (s.crit?.[who] ?? 0), 0);
  return { critLess: { owner: less('owner'), puppet: less('puppet') }, setsOff: Object.fromEntries(off.filter((s) => s.row).map((s) => [s.row, 1 / (1 + s.percent / 100)])) };
}

/** `now` of hitDamage() for a hit. protection: of the target before all states. pierceResist: for one whose state the log lacks. combo: of comboSteps(). circles: { [row]: rate of the magic circle }. worn: ids of the states in the code.
 * grown: what 1 more point of attack is with the song and the percents that were on. */
export function hitState(hit, { owner, protection = 0, pierceResist = 0, combo = 0, circles = {}, worn = new Set() }) {
  const { self, puppet, on, hp } = hit;
  const { taken, ...states } = targetStates(on);
  const off = { act1: 10085, act4: 10086, act7First: 10088 };
  return {
    ...(owner && { owner }), potion: 63 in self, grown: songFactor(number(self, 680, 'MCMBAMAX'), 63 in self) * raiseOf(hit, 63 in self), ...lostSets(self, worn), song: number(self, 680, 'MCMBAMAX'), songExtra: number(self, 680, 'MCMBBD'), awake: 1167 in puppet,
    extra: number(self, 406, 'D_RATE') * 100 + number(self, 577, 'BF_DM') + number(self, 230, 'MCBDR') * 100, eye: number(on, 1122, 'SEDSDR') || 1, critExtra: number(on, 1004, 'MCVSD'), critDamage: number(self, 471, 'CDR'),
    weak: Object.keys(on).length > 0, rage: hp !== null && hp < 0.3,
    noCircles: Object.fromEntries(Object.entries(off).filter(([row, id]) => circles[row] && !(id in self)).map(([row]) => [row, circles[row]])),
    web: number(on, 1161, 'MCWWMBD') || 1, vital: 476 in self ? (number(self, 476, 'WPR') || 1.15) + (1086 in self ? number(self, 1086, 'WeaknessPierce_up') / 100 : 0) : 1,
    taken, combo, target: { protection, ...states, pierceResist: states.pierceResist || pierceResist },
  };
}
