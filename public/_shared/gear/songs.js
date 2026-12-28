// What the songs give the party. The way the parts combine is that of the Korean calculator hatsu-mabinogi.com (2026-10) and of two Taiwanese
// ones (fungarium mogugi/notes, music-calc), which agree; the numbers are those of the tw tables.
// Recordings of all three songs as 天籟, and of the march as 優秀, had the same numbers to six digits (tests/gear-bishop.test.mjs). None was of an ordinary performance.
import { conditionList, grandmaster, relicList, setList, talentList } from './bonuses.js';
import { farmList } from './farm.js';
import { carriesAllNumbers, ITEM_KEYS, TOTEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { buffParts, buffSeconds } from './song-buffs.js';
import { songLimits } from './song-limits.js';
import { specialUpgrade, supportMost } from './special.js';
import { linesOf, merged, reforgePart, round, sum, titleSum } from './support-effects.js';

const CODE = { music: 113, duration: 114, attack: 286 };
/** % by level of the special upgrade of an instrument; the same in the Korean calculator and the Taiwanese ones. */
const UPGRADE = [0.5, 1, 1.5, 2.3, 3, 3.8, 4.5, 5.5];
const WINGS = 9; // the pocket of the robe
const RARITY = 5; // IMRBT
const MUSIC_CHARM = 5160468;

/** Set effects of the songs. The set only has a placeholder: the number is in the xml of each item (tw v176: BattleSong, Vivace, March, MusicTime,
 * MUSICBUFFBONUSE, MUSICBUFFDURATE and INSPERFORMANCE; copy again for a new version). Of two pieces the larger counts: a packet with 3 and 5 had 5. */
const SETS = {
  battle: [115, { 3: [2200204, 2200205, 2200208, 2200209, 2201532, 2201533, 2201534, 2201535], 5: [2300281, 2300282, 2300684, 2300685] }],
  vivace: [114, { 3: [2120155, 2120156, 2120636, 2120637] }],
  march: [119, { 3: [2400079, 2400080, 2400673, 2400674] }],
  time: [113, { 10: [2400079, 2400080, 2400673, 2400674] }],
  music: [237, { 1: [3500879] }], timeToo: [238, { 30: [3500879] }], ratio: [236, { 2: [3500879] }],
};

/** The items with the set of each song: [name in the tw client v171, ids]. One of them has all the points the set needs. */
export const SONG_SET_ITEMS = {
  battle: [['熾天使歌唱手部裝飾', [2300281, 2300282, 2300684, 2300685]], ['特別吟遊詩人浪漫長版服裝', [2200204, 2200205, 2201532, 2201533]], ['特別吟遊詩人浪漫短版服裝', [2200208, 2200209, 2201534, 2201535]]],
  vivace: [['吟遊詩人浪漫假髮與帽子', [2120155, 2120156, 2120636, 2120637]]],
  march: [['吟遊詩人浪漫靴子（男）', [2400079, 2400673]], ['吟遊詩人浪漫高跟鞋（女）', [2400080, 2400674]]],
};
/** What the set adds with this item, in %. */
export const songSetValue = (set, id) => Number(Object.entries(SETS[set][1]).find(([, ids]) => ids.includes(id))?.[0] ?? 0);

/** 特別的優雅絲緞翅膀 has a set of three things for all songs: the effect in %, seconds and the ratio of 天籟. In parts and trials it goes by LABEL. */
const silk = (set) => Number(Object.keys(SETS[set][1])[0]);
export const SILK_WINGS = { id: 3500879, label: '絲緞翅膀', music: silk('music'), seconds: silk('timeToo'), ratio: silk('ratio') };

/** 芙露亞的草葉頭冠: made, of an event and of a dungeon (random_product of tw171 ItemDB.xml and ItemDB_MainEquip.xml). Each has its own numbers, in MBB and MBD as those of an instrument; no code with one was seen yet. */
export const CROWN = { ids: [29322, 2110270, 2110274], label: '草葉頭冠', music: [2, 3, 4], seconds: 10 };

export const SONG_SETS = Object.fromEntries(['battle', 'vivace', 'march'].map((name) => [name, SETS[name][0]]));

const SONGS = [
  { set: 'battle', title: '戰場的序曲', skill: 53101, circle: 'battleTime', rows: [
    { key: 'battleMax', stat: '最大傷害', var: 'var6', instrument: true }, { key: 'battleMin', stat: '最小傷害', var: 'var5', instrument: true },
    { key: 'battleCrit', stat: '暴擊率', var: 'var7', noDragon: true }, { key: 'battleExtra', stat: '額外傷害', of: 'battleMax' }] },
  { set: 'vivace', title: '活潑板', skill: 53103, circle: 'vivaceTime', rows: [
    { key: 'vivaceMagic', stat: '魔法攻擊力', var: 'var8', instrument: true }, { key: 'vivaceAlchemy', stat: '鍊金術傷害', var: 'var9', instrument: true },
    { key: 'vivaceCast', stat: '魔法施展速度', var: 'var5', raised: true }, { key: 'vivaceAlchemyCast', stat: '鍊金術施展速度', var: 'var6', raised: true },
    { key: 'vivaceAttack', stat: '攻擊速度', var: 'var7', raised: true }, { key: 'vivaceExtra', stat: '額外傷害', of: 'vivaceMagic' }] },
  { set: 'march', title: '進行曲', skill: 53106, circle: 'marchTime', rows: [
    { key: 'marchMove', stat: '移動速度', var: 'var5', raised: true }, { key: 'marchPet', stat: '寵物移動速度', var: 'var6', raised: true }] },
];
export const SONG_SKILLS = Object.fromEntries(SONGS.map((s) => [s.set, s.skill]));
/** The reforge that adds to a number of a song. */
const codeOf = (song, r) => `SkillVar${r.var.slice(3)}:${song.skill}`;
/**
 * How often each performance comes, in %: [天籟, 優秀, 普通]. wonder, excellent: the sums of 演奏比例, ten times as much with 同步 10, which also makes the one sure from 120 and the other from 350.
 * The weights are of the Taiwanese calculators (mogugi/notes/2026-09-08-music-calc-ntnu-music2.md), the same as an answer of 普洛貓 (60 and 0: 68.36, 8.45, 23.19).
 */
export function chancesOf(wonder, excellent) {
  if (wonder >= 120) return [100, 0, 0];
  if (excellent >= 350) return [0, 100, 0];
  const each = 296 / 30;
  const all = 296 + (wonder + excellent) * each;
  const [a, b] = [round(((15 + wonder * each) / all) * 100), round(((75 + excellent * each) / all) * 100)];
  return [a, b, round(100 - a - b)]; // rounded first, so they add up to 100 as told
}
const TILES = ['battleMax', 'vivaceMagic', 'vivaceCast', 'marchMove'];

/** As with the stats: the highest of each kind of model counts, and the kinds add up. */
function farmMusic(gear, data) {
  const best = {};
  for (const { music } of farmList(gear, data)) if (music) best[music.kind] = Math.max(best[music.kind] ?? 0, music.value);
  return Object.values(best).reduce((n, v) => n + v, 0);
}

const named = (list, name) => (list ?? []).reduce((n, raw) => n + Number(new RegExp(`^${name}\\s+\\+?(\\d+)`).exec(raw)?.[1] ?? 0), 0);

/** Parts that are a skill of the character, which cannot be taken off. */
const SKILLS = ['樂器演奏', '歌唱', '音樂知識'];
const idOf = (layer, label) => `${layer}:${['細工', '回音石'].includes(label) ? 'reforge' : label}`;

export function songPart({ gear, data, arcana, syncRow, circles, worn, main, reforges, rankRow, unreadOf, missing, only, buffs, trial }) {
  const off = trial.off ?? new Set(); // ids of `owned` below that are taken off
  const raise = trial.raise ?? {}; // { [id]: more of it }, of song-limits.js
  const reforge = (code, layer) => { const [label, value] = reforgePart(reforges[code], off.has(`${layer}:reforge`)); return [[label, value + (raise[`${layer}:reforge`] ?? 0)]]; };
  const raised = (layer) => Object.entries(raise).flatMap(([id, more]) => (id.startsWith(`${layer}:`) && !id.endsWith(':reforge') ? [[id.slice(layer.length + 1), more]] : []));
  // A reforge is already the one behind it.
  const kept = (layer, parts) => parts.filter(([label]) => idOf(layer, label).endsWith(':reforge') || !off.has(idOf(layer, label)));
  const at = { gear, data, arcana };
  const active = setList(worn.map((e) => e.item), data).filter((s) => s.active);
  const setOf = (name) => {
    const [id, byValue] = SETS[name];
    if (!active.some((s) => s.id === id)) return 0;
    const found = Object.keys(byValue).filter((v) => byValue[v].some((i) => worn.some((e) => e.item.id === i))).map(Number);
    if (!found.length) missing.add(`套裝「${data.setElements[id]?.local_name ?? `#${id}`}」的數值`);
    return Math.max(0, ...found);
  };
  const totems = (gear.totems ?? []).map((e) => ({ id: e?.item?.id, meta: parseMeta(e?.item?.metadata, TOTEM_KEYS) }));
  const totem = (key) => totems.reduce((n, t) => n + (Number(t.meta[key]) || 0), 0);
  const medal = (key) => conditionList(gear, data).flatMap((r) => r.unmapped).reduce((n, text) => n + (text.startsWith(`${key}:`) ? Number(text.split(':')[1]) : 0), 0);
  const states = {};
  for (const c of gear.conditions ?? []) states[c?.id] = (states[c?.id] ?? 0) + Number(/音樂增益技能效果\s*(?:增加)?\s*(\d+)/.exec(data.conditions[c?.id]?.description ?? '')?.[1] ?? 0);
  const ticked = buffParts(buffs, states);
  const [talents, master] = [talentList(gear, data).flatMap((t) => t.unmapped), grandmaster(gear, data)?.unmapped];
  const lines = (code) => unreadOf(linesOf(code, worn, at));
  // Told apart, as the wings are the same for all songs and the rest need not be.
  const [wings, others] = [true, false].map((mine) => unreadOf(linesOf(CODE.music, worn.filter((e) => (e.pocket === WINGS) === mine), at)));

  const meta = parseMeta(main?.metadata, ITEM_KEYS);
  // The sums of musicbuff_bonus and musicbuff_duration of the upgrades (ItemUpgradeDB.xml); upgradeEffects only has those of option sets.
  const [ownMusic, ownTime] = [Number(meta.MBB) || 0, Number(meta.MBD) || 0];
  if (meta.MBB === undefined && !carriesAllNumbers(gear)) missing.add('樂器改造的音樂效果');

  const crownMeta = parseMeta(worn.find((e) => CROWN.ids.includes(e.item.id))?.item.metadata, ITEM_KEYS);
  if (worn.some((e) => CROWN.ids.includes(e.item.id)) && crownMeta.MBB === undefined) missing.add('芙露亞的草葉頭冠的音樂效果');
  const crownWorn = Number(crownMeta.MBB) || 0;
  const crown = crownWorn + (raise[`music:${CROWN.label}`] ?? 0);
  const crownTime = crown > 0 ? (crownWorn ? Number(crownMeta.MBD) || 0 : CROWN.seconds) : 0;
  const silkWings = raise[`music:${SILK_WINGS.label}`] ?? 0; // 1% more or less is the whole set
  const silkMore = (what) => (silkWings / SILK_WINGS.music) * SILK_WINGS[what];
  const gearMusic = merged(kept('music', [['樂器演奏', rankRow(10003)?.var9 ?? 0], ['歌唱', rankRow(53200)?.var1 ?? 0], ...reforge('SkillVar7:10003', 'music'), ...others, ...wings.map(([label, v]) => [label === '魔力賦予' ? '翅膀賦予' : label, v]), ['稱號', titleSum('music', at)],
    ['音樂才能', named(talents, 'musicbuff_bonus')], ['一代宗師', named(master, 'musicbuff_bonus')], ['秘法同步', syncRow?.var10 ?? 0], [SILK_WINGS.label, setOf('music')], [CROWN.label, crownWorn],
    ['農場物品', farmMusic(gear, data)], ['樂器', ownMusic], ['圖騰', totem('IMITMBB')], ['活動與藥水', medal(12) + ticked.inCode]]).concat(raised('music')));
  const music = merged([...gearMusic, ...ticked.all, ['試算', trial.music ?? 0]]);
  if (!Array.isArray(gear.farm)) missing.add('農場的音樂加成（進一次自己的農場，再重新輸出代碼）');
  if (totems.some((t) => t.id === MUSIC_CHARM && t.meta.IMITMBB === undefined)) missing.add('圖騰的音樂效果');

  const quality = rankRow(10006);
  const better = [['普通', 0, 4], ['優秀', quality?.var5 ?? 0, 5], ['天籟', quality?.var6 ?? 0, 6]].map(([name, base, n]) => ({ name, parts: merged([['音樂知識', base], ...reforge(`SkillVar${n}:10006`, 'play'), ['試算', trial.play ?? 0]]) }));

  const upgrade = main && specialUpgrade(main);
  const on = relicList(gear, data).filter((r) => r.enabled).map((r) => r.pocket);
  const instrument = merged([...kept('instrument', [['特殊改造', UPGRADE[upgrade?.level - 1] ?? 0], ['樂器品質', Number(meta.IMRBT) === RARITY ? Number(meta.IMRBV) || 0 : 0],
    ['遺物', linesOf(CODE.attack, worn.filter((e) => on.includes(e.pocket)), at).parts.reduce((n, [, v]) => n + v / 10, 0)], ['圖騰', totem('IMITMBD')]]), ...raised('instrument'), ['試算', trial.instrument ?? 0]]);

  const songs = SONGS.filter((s) => !only || only.includes(s.skill)).map((song) => {
    const row = rankRow(song.skill);
    const setWorth = (off.has('music:套裝') ? 0 : setOf(song.set)) + (raise[`song:set:${song.set}`] ?? 0);
    // The hat of its set and the crown go on the same head: the larger counts, and the crown is in what all songs have.
    const hatFirst = song.set === 'vivace' && setWorth > crown;
    const own = merged(kept('music', [['稱號', titleSum(song.title, at)]]).concat([['套裝', song.set === 'vivace' ? Math.max(0, setWorth - crown) : setWorth]]));
    const parts = merged([...own, ...ticked.songs[song.set]]);
    const name = data.skills[song.skill]?.local_name ?? song.title;
    const exact = {};
    const rows = song.rows.map((r) => {
      const base = r.of ? null : row?.[r.var] === undefined ? null : row[r.var] + (r.raised ? (reforges[codeOf(song, r)]?.value ?? 0) + (raise[`song:reforge:${r.key}`] ?? 0) : 0);
      if (base === null && !r.of) missing.add(`技能 #${song.skill} 的數值`);
      exact[r.key] = better.map((q, i) => {
        if (r.of) return exact[r.of][i] === null ? null : exact[r.of][i] * (syncRow?.var20 ?? 0) / 100;
        return base === null ? null : base * ((1 + (sum(music) + sum(parts)) / 100) * (1 + sum(q.parts) / 100) + (r.noDragon ? 0 : ticked.own[song.set] / 100)) * (r.instrument ? 1 + sum(instrument) / 100 : 1);
      });
      return { key: r.key, skill: song.skill, name, stat: r.stat, unit: '%', sign: '+', values: exact[r.key].map((v) => (v === null ? null : round(v))) };
    }).filter((r) => !r.key.endsWith('Extra') || syncRow?.var20);
    return { ...song, name, row, own, parts, rows, exact, crownTime: hatFirst ? 0 : crownTime };
  });

  const shared = [['秘法同步', syncRow?.var3 ?? 0], ['音樂才能', named(talents, 'musicbuff_duration')], ['一代宗師', named(master, 'musicbuff_duration')], ...lines(CODE.duration), ['樂器', ownTime],
    ['稱號', titleSum('duration', at)], ['套裝', setOf('time')], [SILK_WINGS.label, setOf('timeToo') + silkMore('seconds')], ['圖騰', totem('IMITMBF') + (raise['time:圖騰'] ?? 0)], ['活動與藥水', medal(13)]];
  // Without any circles in the code the choice below the numbers says so.
  for (const m of circles?.missing ?? []) missing.add(m);
  const durations = songs.map((s) => {
    const parts = merged([['技能', (s.row?.var3 ?? 0) / 1000], ...reforge(`SkillVar3:${s.skill}`, 'time'), ['細工', raise[`song:reforge:${s.set}Hold`] ?? 0], ['魔法陣', circles?.values[s.circle] ?? 0], [CROWN.label, s.crownTime], ...shared, ...buffSeconds(buffs, s.set)]);
    return { skill: s.skill, name: s.name, seconds: s.row?.var3 === undefined ? null : sum(parts), parts };
  });

  const tenfold = Boolean(syncRow?.var20); // the level that also makes the ratios count ten times
  const ratio = (n) => reforges[`SkillVar${n}:10006`]?.value ?? 0;
  const more = Object.entries(raise).reduce((n, [id, v]) => n + (id.endsWith('Ratio') ? v : 0), 0); // each song is tried on its own
  const chances = chancesOf(...[ratio(3) + setOf('ratio') + silkMore('ratio') + more, ratio(2)].map((n) => n * (tenfold ? 10 : 1)));
  const certain = chances[0] === 100 ? 'wonder' : chances[1] === 100 ? 'excellent' : null;
  const shownAs = certain === 'excellent' ? 1 : 2;
  const all = songs.flatMap((s) => s.rows);
  const tiled = TILES.map((key) => all.find((x) => x.key === key)).filter(Boolean);
  const exact = Object.assign({}, ...songs.map((s) => s.exact));
  const hasOf = ({ key, skill }) => {
    const song = songs.find((s) => s.skill === skill);
    const raised = SONGS.find((s) => s.skill === skill).rows.find((r) => r.key === key).instrument;
    return { music: round(sum(music) + sum(song.parts)), play: round(sum(better[shownAs].parts)), ...(raised && { instrument: round(sum(instrument)) }),
      // What the gear has, each of which gains.js can take off (trial.off).
      ...Object.fromEntries([['music', merged([...gearMusic, ...song.own])], ['play', better[shownAs].parts], ...(raised ? [['instrument', instrument]] : [])]
        .flatMap(([layer, parts]) => parts.filter(([label]) => ![...SKILLS, '試算'].includes(label)).map(([label, v]) => [idOf(layer, label), v]))) };
  };
  const speeds = SONGS.flatMap((s) => s.rows.filter((r) => r.raised && TILES.includes(r.key)).map((r) => ({ key: r.key, code: codeOf(s, r) })));
  const besides = SONGS.flatMap((s) => [
    { key: `${s.set}Ratio`, code: 'SkillVar3:10006', name: '天籟演奏比例', where: '樂器', metric: 'wonder' },
    { key: `${s.set}Hold`, code: `SkillVar3:${s.skill}`, name: `${s.title}持續時間`, where: '衣服', metric: 'seconds', suffix: ' 秒' }]);
  const limits = songLimits({ gear, data, reforges, upgrades: UPGRADE.slice(0, supportMost(main?.id)), silk: SILK_WINGS, crown: CROWN, quality: Number(meta.IMRBT) === RARITY,
    speeds, others: besides,
    now: Object.fromEntries([['time:圖騰', totem('IMITMBF')], ...[...speeds, ...besides].map(({ key, code }) => [`song:reforge:${key}`, reforges[code]?.value ?? 0]), ...[['music', gearMusic], ['play', better[shownAs].parts], ['instrument', instrument]].flatMap(([layer, parts]) => parts.map(([label, v]) => [idOf(layer, label), v]))]),
    songs: songs.map((s) => ({ set: s.set, title: s.name, setNow: setOf(s.set), sets: Object.keys(SETS[s.set][1]).map(Number) })),
    play: { code: `SkillVar${better[shownAs].name === '優秀' ? 5 : 6}:10006`, name: better[shownAs].name } });
  return {
    certain, chances, durations, limits, setValues: Object.fromEntries(['music', ...SONGS.map((s) => s.set)].map((name) => [name, setOf(name)])), // what a set adds, 0 when it is off
    play: better[shownAs].name,
    owned: [['music', merged([...gearMusic, ...songs.flatMap((x) => x.own)])], ['play', better[shownAs].parts], ['instrument', instrument]]
      .flatMap(([layer, parts]) => parts.filter(([label]) => ![...SKILLS, '試算'].includes(label)).map(([label]) => ({ id: idOf(layer, label), layer, name: label }))),
    // What the tiles have, before it is rounded: for gains.js.
    plain: tiled.map(({ key, skill, name, stat }) => ({ key, skill, name, stat, value: exact[key][shownAs], has: hasOf({ key, skill }) })),
    tables: [{ id: 'songs', head: ['普通', '優秀', '天籟'], rows: all }],
    tiles: tiled.map((r) => ({ skill: r.skill, name: `${r.name}\n${r.stat}`, value: r.values[shownAs], unit: '%', sign: '+', marks: [...(shownAs === 1 ? ['優秀'] : []), timeText(durations.find((d) => d.skill === r.skill).seconds)] })),
    // For gains.js, which compares them.
    compared: songs.map((s, i) => ({ skill: s.skill, name: s.name, rows: [...s.rows.map((r) => ({ name: r.stat, value: r.values[shownAs], unit: '%', sign: '+', note: better[shownAs].name })), { name: '持續時間', value: durations[i].seconds, unit: ' 秒' }] })),
    checked: `三首歌${buffs.length ? '沒有自訂增益時' : ''}的數值與持續時間已和遊戲核對，普通的演奏除外。`,
    makeup: [{ name: '音樂技能效果', unit: '%', parts: music }, ...songs.filter((s) => s.parts.length).map((s) => ({ name: `${s.name}另加`, unit: '%', parts: s.parts })),
      ...songs.filter((s) => ticked.own[s.set]).map((s) => ({ name: `${s.name}的精靈龍`, unit: '%', parts: [['精靈龍', ticked.own[s.set]]], note: '技能數值的 %，不乘演奏效果' })),
      ...better.map((q) => ({ name: `${q.name}演奏`, unit: '%', parts: q.parts })), { name: '戰場、活潑板攻擊加成', unit: '%', parts: instrument, note: '只乘在傷害與魔法攻擊力' },
      ...durations.map((d) => ({ name: `${d.name}持續時間`, unit: ' 秒', parts: d.parts }))].filter((m) => m.parts.length),
    formula: '技能數值 ×（1＋音樂技能效果）×（1＋演奏效果）×（1＋戰場、活潑板攻擊加成）',
    notes: [certain === 'wonder' ? '天籟之音演奏比例足夠，每次都是天籟之音。' : certain === 'excellent' ? '優秀的演奏比例足夠，每次都是優秀的演奏。' : '演奏結果看運氣，比例依普洛貓的算法。'],
    leftOut: ['寵物的音樂加成', '忍耐的音樂等其他歌曲'],
  };
}

export const timeText = (s) => (s === null ? '—' : `${s >= 60 ? `${Math.floor(s / 60)} 分` : ''}${s % 60 || s < 60 ? `${s >= 60 ? ' ' : ''}${round(s % 60)} 秒` : ''}`);
