// A chart as text for a link: `s1-<53 slots>`, one character each in the order of SKILLS: the effect id as a digit of DIGITS.
import { emptyChart } from './model.js';
import { SKILLS } from './layout.js';

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const SLOTS = SKILLS.reduce((n, { stars }) => n + stars.length, 0);
const TEXT = new RegExp(`(?:^|#)s1-([0-9A-Za-z]{${SLOTS}})(?![0-9A-Za-z])`);

export const encodeChart = ({ slots }) => `s1-${slots.flat().map((n) => DIGITS[n]).join('')}`;

/** The chart in a text or a link, or null. Whether the effects exist and fit is for the rules to say. */
export function decodeChart(text) {
  const found = TEXT.exec(String(text).trim());
  if (!found) return null;
  const ids = [...found[1]].map((c) => DIGITS.indexOf(c));
  let at = 0;
  return { slots: emptyChart().slots.map((s) => ids.slice(at, at += s.length)) };
}

/** The charts of a gear code of mogugi: [{ index, chart, active }], those with something in them. */
export function chartsOfGear(gear) {
  const known = (id) => (id < DIGITS.length ? id : 0);
  return (gear.astrology?.charts ?? []).flatMap((slots, index) => (slots?.flat().some(Boolean)
    ? [{ index, active: gear.astrology.active === index, chart: { slots: slots.map((s) => s.map(known)) } }] : []));
}
