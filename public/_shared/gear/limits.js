// The rows of 提升效益 that go from nothing to the most there is of a source: healing-limits.js and song-limits.js list the sources with this.
import { round } from './support-effects.js';

/** The order of the kinds in the card. */
export const BUFF_KIND = '增益';
export const LIMIT_KINDS = [BUFF_KIND, '稱號與才能', '裝備', '武器', '秘法與歐甘', '圖騰與護身符', '農場'];
export const NONE = '沒有';
export const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
/** The most levels of a reforge with a broken limit, by the most without (LimitBreakMaxLevel of the client's ItemNewMetalWare.xml, tw171). */
const BROKEN = { 3: 4, 5: 7, 10: 13, 20: 25 };
export const brokenMost = (row, most) => (row.limit_break ? BROKEN[most] ?? most : most);
/** The place of the most without a broken limit, or of the gear when it is past that. */
export const mostOf = ({ at, cap, steps }) => Math.max(at, cap ?? steps.length - 1);
/** The place of the step a row is on: where the gear is until it is ticked or moved. */
export const placeOf = (row, { on, picks }) => (on.includes(row.id) ? Math.min(picks[row.id] ?? mostOf(row), row.steps.length - 1) : row.at);
export const percent = (v) => (v ? `+${round(v)}%` : NONE);

/**
 * now: { [id]: amount } of what counts. rows: [{ id: top:…, kind, name, note, guess, unit, from: what the gear has, at: the place of the step the gear is on,
 * -1 when it is on none, steps }]; each of steps, from nothing to the most, is { label, goal, raise: { [id]: more, or less below what the gear has },
 * count: how many of `unit` that is, less than 0 below the gear, or null when it cannot be told, over: only with a broken limit }. A gear above the most has its own amount as the last step.
 */
export function limitRows(now) {
  const rows = [];
  let kind = LIMIT_KINDS[1];
  const has = (id) => now[id] ?? 0;
  const push = (id, name, from, steps, at, { unit = '', note = '', guess = false } = {}) => rows.push({ id: `top:${id}`, kind, name, note, guess, unit, from, at, steps });
  /** One source; steps: [{ to, label, goal, count, over }]. Nothing at all and what the gear has are steps too; level: how many counts nothing at all is below the gear, when it is not the amount. */
  const add = (id, name, steps, { unit = '%', from, level, ...more } = {}) => {
    const shown = (v) => (unit === '%' || !v ? percent(v) : `+${round(v)}`);
    const known = steps.filter((s) => Number.isFinite(s.to) && s.to > 0);
    if (!known.length) return;
    const mine = round(has(id), 4);
    const all = [...known];
    for (const to of [0, mine]) if (!all.some((s) => round(s.to, 4) === to)) all.push({ to, ...(!to && level !== undefined && { count: level === null ? null : -level }) });
    all.sort((a, b) => a.to - b.to);
    push(id, name, from ?? shown(mine), all.map(({ to, label = shown(to), goal = shown(to), count, over }) => {
      const up = round(to - mine, 4);
      return { label, goal, raise: up ? { [id]: up } : {}, count: up && count !== undefined ? count : up, ...(over && { over }) };
    }), all.findIndex((s) => round(s.to, 4) === mine), { unit, ...more });
  };
  const oneByOne = (id, name, most, more) => add(id, name, range(1, most).map((to) => ({ to })), more);
  /** On or off; raise: what it gives, by id. */
  const either = (id, name, on, raise, { from = [NONE, '發動'], ...more } = {}) => {
    const turned = (by) => Object.fromEntries(Object.entries(raise).map(([k, v]) => [k, v * by]));
    push(id, name, from[on ? 1 : 0], [{ label: from[0], goal: from[0], raise: on ? turned(-1) : {}, count: on ? -1 : 0 }, { label: from[1], goal: from[1], raise: on ? {} : turned(1), count: on ? 0 : 1 }], on ? 1 : 0, more);
  };
  return { rows, has, push, add, oneByOne, either, under: (name) => { kind = name; } };
}

/**
 * The rows of several gears as one, a list for each. All go to the same amount, so only the steps that every one of them has are kept, told apart by their
 * labels; an amount that only one gear has is none of them. raises and counts: what a step adds on each gear; at: where the gears are, with a step of its own, 現況,
 * when they are not on the same one, cap: the place of the most without a broken limit; below the first that takes nothing away from any of them.
 */
export function joinLimits(lists) {
  const ids = [...new Set(lists.flatMap((rows) => rows.map((r) => r.id)))];
  return ids.map((id) => {
    const each = lists.map((rows) => rows.find((r) => r.id === id));
    const [first, ...others] = each.filter(Boolean);
    const stepOf = (row, s) => (row === first ? s : row.steps.find((x) => x.label === s.label));
    const steps = first.steps.filter((s) => others.every((r) => stepOf(r, s))).map((s) => {
      const own = each.map((r) => r && stepOf(r, s));
      return { label: s.label, goal: s.goal, raises: own.map((x) => x?.raise ?? {}), counts: own.map((x) => (x ? x.count : 0)), ...(s.over && { over: true }) };
    });
    const from = [...new Set([first, ...others].map((r) => r.from))].join('、');
    let at = steps.findIndex((s) => s.raises.every((r) => !Object.keys(r).length));
    if (at < 0) {
      const above = steps.findIndex((s) => s.raises.every((r) => Object.values(r).every((v) => v >= 0)));
      at = above < 0 ? steps.length : above;
      steps.splice(at, 0, { label: '現況', goal: from, raises: each.map(() => ({})), counts: each.map(() => 0) });
    }
    const cap = steps.findLastIndex((s) => !s.over);
    return { ...first, from, steps, at, cap, atMost: at >= cap };
  });
}

const KIND_OF = [[/活動與藥水/, BUFF_KIND], [/稱號|才能|一代宗師/, '稱號與才能'], [/秘法|歐甘|遺物/, '秘法與歐甘'], [/圖騰|硬幣|護身符/, '圖騰與護身符'], [/農場/, '農場'], [/武器|精靈|特殊改造|聚能|樂器/, '武器']];
/**
 * What the gear has that no other row is about, as a row that can only be taken off: nobody knows how far it goes, so it is at its most.
 * owned: [{ id, name, text, values: how much of it each gear has, whole: it is one thing, not so many % }].
 */
export const fixedRows = (owned) => owned.map(({ id, name, text, values, whole }) => ({
  id: `top:${id}`, kind: KIND_OF.find(([of]) => of.test(name))?.[1] ?? '裝備', name, note: '沒有上限資料，只能拿掉', guess: false, unit: '%', from: text, at: 1, atMost: true, fixed: true, steps: [
    { label: NONE, goal: NONE, off: id, raises: values.map(() => ({})), counts: values.map((v) => (whole && v ? -1 : -v || 0)) },
    { label: /^\+[\d.]+%$/.test(text) ? text : '現況', goal: text, raises: values.map(() => ({})), counts: values.map(() => 0) }] }));
