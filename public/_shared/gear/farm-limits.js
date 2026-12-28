// The models and pet houses of the farm that raise the songs, for 提升效益: a row for each kind, to be picked from a list. Of a kind only the highest counts, and the kinds add up.
import { farmList, musicModels } from './farm.js';
import { NONE, noneOf, percent } from './limits.js';

/** ENHANCED: of a special model; its potion of the music works twice, with at most 2 each time. */
const ENHANCED = [1, 2, 3, 4];
const KINDS = [
  { kind: 'ordinary', name: '一般模型', note: '同類只算最高的一個，和特別模型、寵物小屋相加' },
  { kind: 'special', name: '特別模型', note: '同類只算最高的一個；強化藥水最多用 2 次，每次最多 +2%', more: ENHANCED.map((value) => ({ name: '強化過的特別模型', value })) },
  { kind: 'pet', name: '寵物小屋', note: '那一格要有寵物休息' },
];
/** Nearly all begin with the name of the farm, and a slot of a pet house is told by its house. */
const shortName = (name) => String(name ?? '').replace(/^浪漫農場(?=.)/, '').replace(/ 第 \d+ 格：.*$/, '');

/** Rows like those of limitRows(), but told as a list to pick from: ids music:農場:…, so each counts beside the others. */
export function farmRows(gear, data) {
  const placed = farmList(gear, data).filter((r) => r.music);
  const known = musicModels(data);
  const none = noneOf(gear.farm);
  return KINDS.flatMap(({ kind, name, note, more = [] }) => {
    const best = placed.filter((r) => r.music.kind === kind).sort((a, b) => b.music.value - a.music.value)[0];
    const own = best ? { name: shortName(best.name) || name, value: best.music.value } : { name: '', value: 0 };
    const same = (a, b) => a.name === b.name && a.value === b.value;
    const others = [{ name: '', value: 0 }, ...known.filter((m) => m.kind === kind).map((m) => ({ name: shortName(m.name), value: m.value })), ...more];
    const all = others.filter((m, i) => !same(m, own) && others.findIndex((o) => same(o, m)) === i);
    // From the least to the most; of equal ones that of the gear is the last, so it is at the most with it.
    const sorted = [...all, own].map((m, i) => [m, i]).sort(([a, i], [b, j]) => a.value - b.value || i - j).map(([m]) => m);
    if (sorted.length < 2) return [];
    const id = `music:農場:${kind}`;
    const steps = sorted.map((m) => ({ label: m.value ? `${percent(m.value)} ${m.name}` : none, goal: m.value ? m.name : none, short: percent(m.value), raise: m.value === own.value ? {} : { [id]: m.value - own.value } }));
    return [{ id: `top:${id}`, kind: '農場', name, note, guess: false, unit: '%', choice: true, from: own.name || none, now: percent(own.value), at: sorted.indexOf(own), steps, details: [[own.name || '目前', own.value ? percent(own.value) : none]] }];
  });
}
