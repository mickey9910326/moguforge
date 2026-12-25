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
  return { value: all * SONGS.length + songs.reduce((n, v) => n + v, 0), each: songs.map((v) => v + all), text: [...(all ? [`+${all}%`] : []), ...own].join('、') };
}

const lists = new WeakMap();
/** All titles with something for a part, those that are the same but for their number once: [{ id, second, value, text, name }]. */
function titlesFor(part, data, arcana) {
  if (!lists.has(data.titles)) lists.set(data.titles, {});
  const known = lists.get(data.titles);
  return (known[`${part}:${arcana.name}`] ??= [...new Map(Object.values(data.titles).filter((t) => t.effect_description).map((t) => ({ id: t.title_id, second: t.type === SECOND, name: t.local_name, ...worthOf(part, t.title_id, data, arcana), all: t.effect_description }))
    .filter((t) => t.value).reverse().map((t) => [`${t.second}:${t.name}:${t.all}`, t])).values()]);
}

/** The first title for the songs: the one of a song gives it as much as the one of all songs, so what counts is how much and not which it is. songs: places in SONGS. */
function songTitle(gear, songs, data, arcana) {
  const { titleId = 0 } = gear.profile?.titles ?? {};
  const worth = (id) => { const { each } = worthOf('music', id, data, arcana); return songs.map((i) => each[i]); };
  const sum = (list) => list.reduce((n, v) => n + v, 0);
  const text = (list) => (list.some(Boolean) ? (list.every((v) => v === list[0]) ? `+${list[0]}%` : list.flatMap((v, i) => (v ? [`${SONGS[songs[i]]} +${v}%`] : [])).join('、')) : '沒有');
  const mine = worth(titleId);
  const best = titlesFor('music', data, arcana).filter((t) => !t.second).map((t) => ({ id: t.id, each: worth(t.id) })).sort((a, b) => sum(b.each) - sum(a.each))[0];
  const raises = [{}];
  const step = (label, title) => ({ label, goal: label, title, raises });
  const steps = [...(sum(mine) ? [step('沒有', { titleId: 0 })] : []), step(text(mine), {}), ...(best && sum(best.each) > sum(mine) ? [step(text(best.each), { titleId: best.id })] : [])];
  if (steps.length < 2) return [];
  const at = sum(mine) ? 1 : 0;
  return [{ id: `${PARTS.music}:first`, kind: '稱號與才能', name: '第一稱號', note: '各首歌的大師和音樂家對那首歌一樣多，所以不分是哪一個', details: [[titleId ? data.titles[titleId]?.local_name ?? `#${titleId}` : '無', text(mine)]],
    guess: false, unit: '', from: text(mine), at, atMost: at === steps.length - 1, steps }];
}

/** part: debuff or music; gear: the one the numbers are of; songs: for the music, the songs that are taken from the gear. */
export function titleRows(part, gear, data, arcana, songs = [0, 1, 2]) {
  const id = PARTS[part];
  return SLOTS.flatMap(([field, name, slot]) => {
    if (part === 'music' && slot === 'first') return songTitle(gear, songs, data, arcana);
    const worn = gear.profile?.titles?.[field] || 0;
    const nameOf = (t) => (t ? data.titles[t]?.local_name ?? `#${t}` : '無');
    const listed = titlesFor(part, data, arcana).filter((t) => t.second === (slot === 'second'));
    const all = [{ id: 0, value: 0, text: '' }, ...listed, ...(worn && !listed.some((t) => t.id === worn) ? [{ id: worn, ...worthOf(part, worn, data, arcana) }] : [])];
    // From the least to the most; of equal ones that of the gear is the last, so it is at the most with it.
    all.sort((a, b) => a.value - b.value || (a.id !== 0) - (b.id !== 0) || (a.id === worn) - (b.id === worn) || b.id - a.id);
    const steps = all.map((t) => ({ label: `${nameOf(t.id)}${t.text && `（${t.text}）`}`, goal: nameOf(t.id), short: t.text || '沒有', title: { [field]: t.id }, raises: [{}] }));
    const at = all.findIndex((t) => t.id === worn);
    const now = all[at].text || '沒有';
    return { id: `${id}:${slot}`, kind: '稱號與才能', name, note: '', details: [[nameOf(worn), now]], now, guess: false, unit: '', choice: true, from: nameOf(worn), at, atMost: at === steps.length - 1, steps };
  });
}
