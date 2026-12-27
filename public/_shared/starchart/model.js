// The rules of the star chart, as the game explains them in its own help texts. A chart is { slots }: the effect ids by skill and
// slot as in SKILLS, 0 for an empty slot. The skill 命運星盤 is taken to be at rank 1, where every slot and every effect is open.
import { CORE, SKILLS } from './layout.js';

export const TYPES = [1, 2, 3, 4];
export const TYPE_NAMES = { 1: '攻擊', 2: '支援', 3: '干擾', 4: '幸運' };
const FORCE = { 37: 1, 38: 2, 39: 3, 40: 4 };

export const emptyChart = () => ({ slots: SKILLS.map(({ stars }) => stars.map(() => 0)) });
export const withSlot = (chart, at, slot, id) => ({ slots: chart.slots.map((s, i) => (i === at ? s.map((v, j) => (j === slot ? id : v)) : s)) });
export const countOf = (chart) => chart.slots.flat().filter(Boolean).length;

/** From the tables astrologist_effect, astrologist_effect_skill and astrologist_skill_type. */
export function buildRules(effects, forSkills, types) {
  const byId = new Map(effects.map((e) => [e.effect_id, {
    id: e.effect_id, name: e.local_name, text: e.description, type: e.type, score: e.type_value, special: Boolean(e.special), order: e.sort_number,
    before: e.prev_option || 0, blocks: String(e.block_option || '').split('|').map(Number).filter(Boolean), icon: Boolean(e.icon), script: e.common_effect || '',
  }]));
  const own = new Map(SKILLS.map(({ skill }) => [skill, new Map()]));
  for (const e of byId.values()) if (e.script) own.get(CORE).set(e.id, e);
  for (const r of forSkills) {
    const e = byId.get(r.effect_id);
    if (e) own.get(r.skill_id)?.set(e.id, { ...e, text: r.description || e.text, script: r.effect || '' });
  }
  const base = new Map(types.map((t) => [t.skill_id, { type: t.type, score: t.type_value }]));
  return {
    /** The effects a skill can have, by type and then as the game sorts them. */
    choices: SKILLS.map(({ skill }) => [...own.get(skill).values()].sort((a, b) => a.type - b.type || a.order - b.order)),
    effect: (at, id) => own.get(SKILLS[at].skill).get(id) ?? null,
    base: (at) => base.get(SKILLS[at].skill) ?? null,
  };
}

const noScores = () => ({ 1: 0, 2: 0, 3: 0, 4: 0 });
/** The types with the most points; more than one when they are level. */
const leaders = (scores) => { const top = Math.max(...TYPES.map((t) => scores[t])); return top ? TYPES.filter((t) => scores[t] === top) : []; };

function skillScores(rules, chart, at) {
  const scores = noScores();
  const base = rules.base(at);
  if (base) scores[base.type] += base.score;
  for (const id of chart.slots[at]) { const e = rules.effect(at, id); if (e) scores[e.type] += e.score; }
  return scores;
}

/** { scores, types }: the points of the whole chart, and its style. Which one the game takes when two are level is not known, so both are told. */
export function styleOf(rules, chart) {
  const scores = noScores();
  chart.slots.forEach((_, at) => { const own = skillScores(rules, chart, at); for (const t of TYPES) scores[t] += own[t]; });
  return { scores, types: leaders(scores) };
}

/** The types of one skill, which cards go by. 強制固定 wins over the points. */
export function skillTypes(rules, chart, at) {
  const forced = chart.slots[at].map((id) => FORCE[id]).find(Boolean);
  return forced ? [forced] : leaders(skillScores(rules, chart, at));
}

/** Why an effect does not fit beside others ([ids]) of its skill, or null. A style that is level with another does not count as met. */
function conflict(rules, at, effect, others, style) {
  if (effect.before && !others.includes(effect.before)) return { why: 'before', id: effect.before };
  const block = others.find((id) => effect.blocks.includes(id) || rules.effect(at, id)?.blocks.includes(effect.id));
  if (block) return { why: 'block', id: block };
  if (effect.special && !(style.length === 1 && style[0] === effect.type)) return { why: 'style', type: effect.type };
  return null;
}

/** Whether an effect can go into a slot, in place of what is there: null, or why not. The style is the one without this slot. */
export function refusal(rules, chart, at, slot, id) {
  const effect = rules.effect(at, id);
  if (!effect) return { why: 'skill' };
  const others = chart.slots[at].filter((v, i) => v && i !== slot);
  if (others.includes(id)) return { why: 'twice' };
  return conflict(rules, at, effect, others, styleOf(rules, withSlot(chart, at, slot, 0)).types);
}

/** Puts an effect into a slot, or 0 to empty it: { chart, fallen }. What needed the one that was there, LV.2 after LV.1, comes off with it as in the game; fallen has their ids. */
export function change(rules, chart, at, slot, id) {
  const old = chart.slots[at][slot];
  let now = withSlot(chart, at, slot, id);
  const fallen = [];
  for (const gone = [old]; gone.length;) {
    const need = gone.pop();
    if (!need || now.slots[at].includes(need)) continue;
    now.slots[at].forEach((v, i) => {
      if (!v || rules.effect(at, v)?.before !== need) return;
      now = withSlot(now, at, i, 0);
      fallen.push(v);
      gone.push(v);
    });
  }
  return { chart: now, fallen };
}

/** What does not fit: an effect whose style is no longer that of the chart, or anything wrong in a link or a code. It is told, not taken off: [{ at, slot, of, ...reason }], of being the effect. */
export function problems(rules, chart) {
  const style = styleOf(rules, chart).types;
  const found = [];
  chart.slots.forEach((ids, at) => ids.forEach((id, slot) => {
    if (!id) return;
    const effect = rules.effect(at, id);
    const others = ids.filter((v, i) => v && i !== slot);
    const reason = !effect ? { why: 'skill' } : ids.indexOf(id) < slot ? { why: 'twice' } : conflict(rules, at, effect, others, style);
    if (reason) found.push({ at, slot, ...reason, of: id });
  }));
  return found;
}

/** Takes off what does not fit until all fits. */
export function repaired(rules, chart) {
  let now = chart;
  for (let list = problems(rules, now); list.length; list = problems(rules, now)) for (const p of list) now = withSlot(now, p.at, p.slot, 0);
  return now;
}

const SUMS = {
  DamageUp: (n) => ['額外傷害', n, '%'], AstroDamageUp: (n) => ['額外傷害', n, '%'],
  CriticalDamageUp: (n) => ['暴擊傷害', n, '%'], CriticalRateUp: (n) => ['暴擊率', n, '%'], CooltimeDecrease: (n) => ['冷卻時間', -n / 1000, ' 秒'],
};
/** What the effects of one skill add up to, for those that are plain numbers: [{ label, value, unit }]. */
export function sums(effects) {
  const out = new Map();
  for (const { script } of effects) {
    const [, name, number] = /^(\w+)\((\d+(?:\.\d+)?)\)$/.exec(script) ?? [];
    if (!SUMS[name]) continue;
    const [label, value, unit] = SUMS[name](Number(number));
    out.set(label, { label, value: (out.get(label)?.value ?? 0) + value, unit });
  }
  return [...out.values()];
}
