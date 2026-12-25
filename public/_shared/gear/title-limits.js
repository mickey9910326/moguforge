// The two titles of 聖詠者 for 提升效益, to be picked from those that have something of the healing or of the songs. Rows like those of joinLimits() in limits.js,
// but a step is a title, which gains.js puts on in place of the one of the gear: all it gives counts, not only what it is listed for.
import { titleSum } from './support-effects.js';

const SECOND = 7; // type of the titles that go beside another
const SONGS = ['戰場的序曲', '活潑板', '進行曲'];
const SLOTS = [['titleId', '第一稱號', 'first'], ['optionTitleId', '第二稱號', 'second']];
const PARTS = { debuff: 'top:title', music: 'top:song:title' };

/** { value: to sort by, text } of a title for a part. */
function worthOf(part, id, data, arcana) {
  const of = (kind) => titleSum(kind, { data, arcana }, [id]);
  if (part === 'debuff') { const value = of('healing'); return { value, text: value ? `+${value}%` : '' }; }
  const [all, songs] = [of('music'), SONGS.map(of)];
  const same = songs.every((v) => v === songs[0]);
  const own = same ? (songs[0] ? [`每首 +${songs[0]}%`] : []) : songs.flatMap((v, i) => (v ? [`${SONGS[i]} +${v}%`] : []));
  return { value: all * SONGS.length + songs.reduce((n, v) => n + v, 0), text: [...(all ? [`+${all}%`] : []), ...own].join('、') };
}

const lists = new WeakMap();
/** All titles with something for a part, those that are the same but for their number once: [{ id, second, value, text, name }]. */
function titlesFor(part, data, arcana) {
  if (!lists.has(data.titles)) lists.set(data.titles, {});
  const known = lists.get(data.titles);
  return (known[`${part}:${arcana.name}`] ??= [...new Map(Object.values(data.titles).filter((t) => t.effect_description).map((t) => ({ id: t.title_id, second: t.type === SECOND, name: t.local_name, ...worthOf(part, t.title_id, data, arcana), all: t.effect_description }))
    .filter((t) => t.value).reverse().map((t) => [`${t.second}:${t.name}:${t.all}`, t])).values()]);
}

/** part: debuff or music; gears: those the numbers are of. */
export function titleRows(part, gears, data, arcana) {
  const id = PARTS[part];
  return SLOTS.map(([field, name, slot]) => {
    const worn = gears.map((gear) => gear.profile?.titles?.[field] || 0);
    const same = worn.every((w) => w === worn[0]);
    const nameOf = (t) => (t ? data.titles[t]?.local_name ?? `#${t}` : '無');
    const listed = titlesFor(part, data, arcana).filter((t) => t.second === (slot === 'second'));
    const all = [{ id: 0, value: 0, text: '' }, ...listed, ...[...new Set(worn)].filter((w) => w && !listed.some((t) => t.id === w)).map((w) => ({ id: w, ...worthOf(part, w, data, arcana) }))];
    // From the least to the most; of equal ones that of the gear is the last, so it is at the most with it.
    all.sort((a, b) => a.value - b.value || (a.id !== 0) - (b.id !== 0) || worn.includes(a.id) - worn.includes(b.id) || b.id - a.id);
    const none = { raises: gears.map(() => ({})), counts: gears.map(() => null) };
    const steps = all.map((t) => ({ label: `${nameOf(t.id)}${t.text && `（${t.text}）`}`, goal: nameOf(t.id), short: t.text || '沒有', title: { [field]: t.id }, ...none }));
    if (!same) steps.splice(worn.every((w) => all.find((t) => t.id === w).value === all.at(-1).value) ? steps.length : steps.length - 1, 0, { label: '現況', goal: '現況', title: {}, ...none });
    const at = same ? all.findIndex((t) => t.id === worn[0]) : steps.findIndex((s) => s.label === '現況');
    return { id: `${id}:${slot}`, kind: '稱號與才能', name, note: '', details: [...new Set(worn)].map((w) => [nameOf(w), all.find((t) => t.id === w).text || '沒有']), now: [...new Set(worn.map((w) => all.find((t) => t.id === w).text || '沒有'))].join('、'), guess: false, unit: '', choice: true, from: [...new Set(worn)].map(nameOf).join('、'), at, atMost: at === steps.length - 1, steps };
  });
}
