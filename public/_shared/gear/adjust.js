// What the player changed on the page, as it goes into a share: { v, weaponSet, ranks, blessing, circles, buffs, dolls, dollsAll, gains, unmet, curiosity, trial }.
// trial: [{ id, name, place, label }], a row of 提升效益 each. The page itself only counts steps, and a table can get more of them, so the label
// tells which step was meant. place and label are only there for a row with steps. The server and the page both read it with readAdjust().
import { GAINS, SCENES, START_GAINS } from './gains.js';
import { BUFFS } from './song-buffs.js';
import { weaponPockets } from './sources.js';

const VERSION = 1;
const MOST = { text: 100, list: 200, dolls: 500, ranks: 500, rank: 100, stage: 100, curiosity: 7, circles: 3 };
const ROUNDS = 4;

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (most) => (v) => Number.isInteger(v) && v >= 0 && v <= most;
const isText = (v) => typeof v === 'string' && v.length <= MOST.text;
const listOf = (is, most) => (v) => (Array.isArray(v) ? v.filter(is).slice(0, most) : null);
const mapOf = (v, is, most) => Object.fromEntries((isObject(v) ? Object.entries(v) : []).filter(is).slice(0, most));
const GAIN_IDS = GAINS.map((g) => g.id);

const once = (steps) => [...new Map(steps.reverse().map((t) => [t.id, t])).values()].reverse();

const stepOf = (v) => {
  if (!isObject(v) || !isText(v.id)) return null;
  const known = whole(10_000)(v.place) && isText(v.label);
  return { id: v.id, name: typeof v.name === 'string' ? v.name.slice(0, MOST.text) : '', ...(known && { place: v.place, label: v.label }) };
};

/** An adjust from outside with only what has the right form, or null when it is none at all. A wrong field is as if it had not been touched. */
export function readAdjust(v) {
  if (!isObject(v) || v.v !== VERSION) return null;
  const buffs = listOf(isText, MOST.list)(v.buffs);
  return {
    v: VERSION,
    weaponSet: v.weaponSet === 'II' ? 'II' : 'I',
    ranks: mapOf(v.ranks, ([id, n]) => /^\d{1,9}$/.test(id) && whole(MOST.rank)(n), MOST.ranks),
    blessing: whole(MOST.stage)(v.blessing) ? v.blessing : 0,
    circles: v.circles === 'none' || whole(MOST.circles)(v.circles) ? v.circles : 'auto',
    ...(buffs && { buffs }),
    dolls: listOf(whole(2 ** 32), MOST.dolls)(v.dolls),
    ...(v.dollsAll === true && { dollsAll: true }),
    gains: isObject(v.gains) ? Object.fromEntries(GAIN_IDS.filter((id) => Object.hasOwn(v.gains, id) && isText(v.gains[id])).map((id) => [id, v.gains[id]])) : {},
    unmet: listOf(isText, MOST.list)(v.unmet) ?? [],
    curiosity: whole(MOST.curiosity)(v.curiosity) ? v.curiosity : 0,
    trial: Array.isArray(v.trial) ? once(v.trial.map(stepOf).filter(Boolean)).slice(0, MOST.list) : [],
  };
}

/** Every row of 提升效益 that can be tried, by id. */
const rowsOf = (model) => new Map((model.gains ?? []).flatMap((p) => [...p.sources, ...p.rows]).map((r) => [r.id, r]));

/** model: of buildModel() with this ui. What is tried on a weapon that is not picked now does nothing, so it does not go along. */
export function packAdjust(ui, model) {
  const rows = rowsOf(model);
  const trial = ui.trial.on.flatMap((id) => {
    const row = rows.get(id);
    if (!row) return SCENES.includes(id) ? [{ id, name: '' }] : [];
    return [{ id, name: row.name, ...(row.steps && { place: row.place, label: row.steps[row.place].label }) }];
  });
  const { weaponSet, ranks, blessing, circles, buffs, dolls, dollsAll, gains, unmet, curiosity } = ui;
  return { v: VERSION, weaponSet, ranks, blessing, circles, buffs, dolls, ...(dollsAll === true && { dollsAll }), gains, unmet: [...unmet], curiosity, trial };
}

/** The place of the step that was meant, -1 when it is gone. */
const placeIn = (row, { place, label }) => (row.steps[place]?.label === label ? place : row.steps.findIndex((s) => s.label === label));

/**
 * The ui with an adjust of readAdjust() on it, and the names of what cannot be had any more. build: (ui) => model.
 * Some rows are only there when another one is on, those of a weapon for one, so this goes on as long as it finds more.
 */
export function applyAdjust(ui, adjust, build) {
  const { weaponSet, ranks, blessing, circles, buffs, dolls, dollsAll = null, gains, unmet, curiosity } = adjust;
  let next = {
    ...ui, shared: true, weaponSet, selected: `p:${weaponPockets(weaponSet)[0]}`, ranks, blessing, circles, dolls, dollsAll, curiosity, unmet: new Set(unmet), gains: { ...START_GAINS, ...gains }, trial: { on: [], picks: {} },
    ...(buffs && { buffs: buffs.filter((id) => BUFFS.some((b) => b.id === id)) }),
  };
  let left = adjust.trial;
  const lost = [];
  for (let round = 0; left.length && round < ROUNDS; round++) {
    const rows = rowsOf(build(next));
    const found = left.filter((t) => rows.has(t.id) || SCENES.includes(t.id));
    if (!found.length) break;
    left = left.filter((t) => !found.includes(t));
    const { on, picks } = next.trial;
    const trial = { on: [...on], picks: { ...picks } };
    for (const t of found) {
      const row = rows.get(t.id);
      const place = row?.steps ? placeIn(row, t) : null;
      if (place === -1) { lost.push(row.name); continue; }
      trial.on.push(t.id);
      if (place !== null) trial.picks[t.id] = place;
    }
    next = { ...next, trial };
  }
  return { ui: next, lost: [...new Set([...lost, ...left.map((t) => t.name)])].filter(Boolean) };
}
