// The four charts kept in the browser, and one from a link, which is not kept until the player saves it.
import { emptyChart } from './model.js';
import { decodeChart, encodeChart } from './share.js';

export const KEY = 'mw-starchart';
export const CHARTS = 4;
export const SHARED = CHARTS;
const UNDO = 50;

export function createState(storage) {
  let kept = {};
  try { kept = JSON.parse(storage.getItem(KEY)) ?? {}; } catch { /* nothing kept, or not to be read */ }
  let now = {
    charts: Array.from({ length: CHARTS }, (_, i) => decodeChart(kept.charts?.[i] ?? '') ?? emptyChart()),
    at: Number.isInteger(kept.at) && kept.at >= 0 && kept.at < CHARTS ? kept.at : 0,
  };
  let past = [];
  const keep = () => {
    try { storage.setItem(KEY, JSON.stringify({ at: now.at < CHARTS ? now.at : 0, charts: now.charts.slice(0, CHARTS).map(encodeChart) })); } catch { /* private window */ }
  };
  const change = (next) => { past = [...past.slice(1 - UNDO), now]; now = next; keep(); };
  const set = (index, chart) => { const charts = [...now.charts]; charts[index] = chart; return charts; };
  return {
    get at() { return now.at; },
    get chart() { return now.charts[now.at]; },
    get charts() { return now.charts; },
    get canUndo() { return past.length > 0; },
    show(at) { if (now.charts[at]) { now = { ...now, at }; keep(); } },
    edit(chart) { change({ ...now, charts: set(now.at, chart) }); },
    /** A chart from a link, beside the four. */
    share(chart) { change({ charts: set(SHARED, chart), at: SHARED }); },
    /** The chart on show goes to one of the four. */
    saveTo(at) { change({ charts: set(at, now.charts[now.at]), at }); },
    /** [{ index, chart }] of a gear code in place of those of the four. */
    take(list, at) { let { charts } = now; charts = [...charts]; for (const { index, chart } of list) charts[index] = chart; change({ charts, at }); },
    undo() { if (past.length) { now = past.at(-1); past = past.slice(0, -1); keep(); } },
  };
}
