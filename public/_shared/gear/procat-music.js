// The !music command of 普洛貓 for 聖詠者. The wording and the full-width spaces must stay as they are.
// It takes one gear, that of 戰場的序曲, and how much less the gears of the other two songs have (the section 切裝設定值).
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { NONE, readTemplate } from './procat-shared.js';
import { reforgeTotals } from './rates.js';
import { BUFFS, CARDS, DRAGONS, buffList, givenBy } from './song-buffs.js';
import { CROWN, SILK_WINGS, SONG_SKILLS } from './songs.js';
import { linesOf, round, titleSum } from './support-effects.js';
import { weaponPockets, wornItems } from './sources.js';

const TEXT = `!music
【角色細工(自己算總和，max(身體所有部位細工總和,回音) )，優演比例例外】
　　　　　　　樂器演奏效果：20
　音樂知識天籟之音演奏效果：16
　音樂知識天籟之音演奏比例：6
　　音樂知識優秀的演奏效果：0
　回音音樂知識優秀演奏比例：0
　樂器音樂知識優秀演奏比例：0
　左飾品音樂知識優演奏比例：0
　右飾品音樂知識優演奏比例：0
　　　音樂知識普通演奏效果：0
　　　　戰場的序曲持續時間：0
　　　　　　活潑板持續時間：0
　　　　　　活潑板ＸＸ速度：9
　　　　　　進行曲持續時間：0
　　　　進行曲徒步移動速度：9
　　　　進行曲寵物移動速度：0
【角色稱號效果 (第一稱號 + 第二稱號)】
　　　　戰場的序曲技能效果：8
　　　　　　　　活潑板效果：8
　　　　　　　　進行曲效果：8
　　　　　　　音樂技能效果：10
　　　　　音樂效果持續時間：13
【角色裝備狀態 (1:發動  0:未發動)】
　　　　特別的優雅絲緞翅膀：0
　　吟遊詩人浪漫假髮與帽子：0
　　　特別吟遊詩人浪漫服裝：0
　　　　　吟遊詩人浪漫鞋子：1
　　　　熾天使歌唱手部裝飾：0
　　　　　　祕法聖詠者啓用：1
　一代宗師吟遊詩人效果啓用：1
　情侶同步手部服裝效果發動：0
　　　紅炎的精靈龍召喚狀態：1
　　　蒼冰的精靈龍召喚狀態：1
　　　　原初精靈龍召喚狀態：0
　　　　　　　音樂強化藥水：0
　　　　　　柯勒斐雷的喇叭：0
　充滿大祝福的柯勒斐雷喇叭：0
　　　卡片神諭戀人音樂效果：0
　　　卡片神諭戰車戰場時間：0
　　　卡片神諭太陽活潑時間：0
【角色其他狀態 (打數字)】
　　好奇心的和聲　０～７　：0
　戰場序曲魔法陣　０～１０：0
　　活潑板魔法陣　０～１０：0
　　進行曲魔法陣　０～１０：0
【角色樂器】
　　　樂器改造音樂技能效果：25
　　　樂器賦予音樂技能效果：6
　樂器改造音樂增益持續時間：5
　樂器賦予音樂增益持續時間：10
樂器ＳＲ改造戰場活潑攻擊％：4.5
樂器裝備等級戰場活潑攻擊％：7
【角色裝備賦予、農場物、娃娃背包】
　　左飾品賦予音樂技能效果：3
　　右飾品賦予音樂技能效果：2
　　　頭部賦予音樂技能效果：3
　　　身體賦予音樂技能效果：9
　　　手部賦予音樂技能效果：2
　　　腳部賦予音樂技能效果：2
　　　翅膀賦予音樂技能效果：5
　　　　農場物音樂技能效果：8
　　　娃娃背包音樂技能效果：1
　▲音樂效果▲　▼持續時間▼
　頭部賦予音樂增益持續時間：10
　身體賦予音樂增益持續時間：10
　翅膀賦予音樂增益持續時間：3
　娃娃背包音樂增益持續時間：6
【調整參數 (聖水、圖騰、草冠，根據個人需要自行調整)】
　　　　　音樂效果技能效果：8
　　　　　音樂增益持續時間：0
　　　　　戰場活潑攻擊力％：0
【切裝設定值 (自行調整，沒有對應音樂切裝時全部填0)】
　　　活潑板音樂效果減少值：3
　活潑板細工天籟效果減少值：6
　　　進行曲音樂效果減少值：7
　進行曲細工天籟效果減少值：6
【請右鍵完整複製文字，修改數值後貼上並輸出，這行不要刪，會報錯】`;

export const { TEMPLATE, FIELDS } = readTemplate(TEXT, `
  playEffect:a wonderEffect:a wonderRatio:a excellentEffect:a excellentEcho:a excellentInstrument:a excellentLeft:a excellentRight:a normalEffect:a
  battleHold:a vivaceHold:a vivaceSpeed:a marchHold:a marchSpeed:a marchPetSpeed:a
  titleBattle:a titleVivace:a titleMarch:a titleMusic:a titleTime:a
  wings:a hat:a dress:a shoes:a seraphHands:a sync:a master:a couple:a
  fireDragon:a iceDragon:a firstDragon:a potion:a smallHorn:a bigHorn:a
  cardLovers:a cardChariot:a cardSun:a
  curiosity:a circleBattle:a circleVivace:a circleMarch:a
  upgradeMusic:a instrumentMusic:a upgradeTime:a instrumentTime:a specialUpgrade:a quality:a
  leftMusic:a rightMusic:a headMusic:a bodyMusic:a handMusic:a footMusic:a wingMusic:a farmMusic:a dollMusic:a
  headTime:a bodyTime:a wingTime:a dollTime:a
  moreMusic:a moreTime:a moreAttack:a
  lessVivace:a lessVivaceWonder:a lessMarch:a lessMarchWonder:a`, {
  moreMusic: '調整 音樂技能效果（聖水、圖騰等）', moreTime: '調整 音樂增益持續時間', moreAttack: '調整 戰場活潑攻擊力％',
  titleMusic: '稱號 音樂技能效果', cardLovers: '卡片 戀人音樂效果', cardChariot: '卡片 戰車戰場時間', cardSun: '卡片 太陽活潑時間',
});

const [MUSIC, TIME] = [113, 114];
const COUPLE = 638; // CoupleLinkMusic
/** Seconds the bot adds for 祕法聖詠者; the game adds 300 from 同步 3 on. Told by an answer of the bot (v20261009): each song of the example was 120 short. */
const BOT_SYNC = 180;
/** The same for 一代宗師, which 提升效益 can try without its seconds. */
const BOT_MASTER = 30;
/** By the pocket: where the command has a line for the enchants. */
const ENCHANTS = { 16: ['leftMusic'], 17: ['rightMusic'], 8: ['headMusic', 'headTime'], 5: ['bodyMusic', 'bodyTime'], 6: ['handMusic'], 7: ['footMusic'], 9: ['wingMusic', 'wingTime'] };
/** Levels of reforges: { [field]: [song whose gear it is of, code] }. */
const REFORGES = {
  playEffect: ['battle', 'SkillVar7:10003'], wonderEffect: ['battle', 'SkillVar6:10006'], wonderRatio: ['battle', 'SkillVar3:10006'], excellentEffect: ['battle', 'SkillVar5:10006'], normalEffect: ['battle', 'SkillVar4:10006'],
  battleHold: ['battle', 'SkillVar3:53101'], vivaceHold: ['vivace', 'SkillVar3:53103'], vivaceSpeed: ['vivace', 'SkillVar5:53103'], marchHold: ['march', 'SkillVar3:53106'], marchSpeed: ['march', 'SkillVar5:53106'], marchPetSpeed: ['march', 'SkillVar6:53106'],
};
const RATIO = 'SkillVar2:10006';
/** The id in 提升效益 of what a field of REFORGES is about; that of the performance is of the one the page shows. */
const TRIED = { playEffect: 'music:reforge', wonderEffect: 'play:reforge', excellentEffect: 'play:reforge', normalEffect: 'play:reforge', wonderRatio: 'song:reforge:battleRatio',
  battleHold: 'song:reforge:battleHold', vivaceHold: 'song:reforge:vivaceHold', vivaceSpeed: 'song:reforge:vivaceCast', marchHold: 'song:reforge:marchHold', marchSpeed: 'song:reforge:marchMove' };
const SHOWN = { wonderEffect: '天籟', excellentEffect: '優秀', normalEffect: '普通' };
/** What a change of the gear of one song does that the command has no line for, by the id of the row. */
const UNTOLD = [[/絲緞翅膀/, ['time', 'ratio']], [/草葉頭冠|title/, ['time']], [/^top:song:weapon/, ['time', 'attack', 'ratio']], [/Ratio$/, ['ratio']], [/^top:play:/, ['excellent']], [/^top:instrument:/, ['attack']]];
/** More enchants of 提升效益 are of no place, so they fill the places up to the best there is for each (see song-limits.js). */
const PLACES = [['bodyMusic', 11], ['handMusic', 6], ['footMusic', 6], ['headMusic', 3], ['instrumentMusic', 14], ['leftMusic', 3], ['rightMusic', 3]];
/** The cells of a magic circle about the length of a song. */
const CIRCLES = { circleBattle: ['battleTime', 266], circleVivace: ['vivaceTime', 268], circleMarch: ['marchTime', 271] };
/** What the bot adds by itself, or has a line for, of the parts of songs.js. */
const TOLD = { music: ['樂器演奏', '歌唱', '細工', '回音石', '稱號', '一代宗師', '秘法同步', '套裝', '絲緞翅膀'], time: ['技能', '細工', '回音石', '魔法陣', '秘法同步', '音樂才能', '一代宗師', '稱號', '套裝', '絲緞翅膀', '娃娃包', CARDS] };

const total = (parts, of = () => true) => round(parts.reduce((n, [label, v]) => n + (of(label) ? v : 0), 0));
const partsOf = (song, name) => song.part.makeup.find((m) => m.name === name)?.parts ?? [];
const isFarm = (label) => label.startsWith('農場');
const lineSum = (code, entries, at) => total(linesOf(code, entries, at).parts);
const enchantOnly = ({ pocket, item }) => ({ pocket, item: { metadata: item.metadata, enchantPrefix: item.enchantPrefix, enchantSuffix: item.enchantSuffix, prefixEffects: item.prefixEffects, suffixEffects: item.suffixEffects } });

/**
 * What of the changes the command cannot tell, as it has one gear with only the effect of the other songs apart: names of rows. Its other lines are about 戰場的序曲, so a change
 * of another song is told when that song has the same. tried: of gains.js.
 */
export function untoldOf({ songs, before, changed }) {
  const own = ['技能', '魔法陣', '細工', '回音石', CARDS];
  const sums = (part, play, song) => ({ time: total(part.durations.find((d) => d.skill === SONG_SKILLS[song]).parts, (l) => !own.includes(l)),
    attack: song === 'march' ? 0 : total(partsOf({ part }, '戰場、活潑板攻擊加成')), ratio: JSON.stringify(part.chances), excellent: play === '優秀' ? total(partsOf({ part }, '優秀演奏')) : 0 });
  const now = Object.fromEntries(Object.entries(songs).map(([song, s]) => [song, sums(s.part, s.play, song)]));
  return changed.filter(({ id, song }) => {
    if (!song || song === 'battle') return false;
    const was = sums(before[song], songs[song].play, song);
    const [, about] = UNTOLD.find(([of]) => of.test(id)) ?? [null, []];
    return about.some((what) => now[song][what] !== was[what] && now[song][what] !== now.battle[what]);
  }).map((r) => r.name);
}

/** songs: { battle, vivace, march }: { gear, weaponSet, name, part: of partOf() }, or null without an instrument, with what is tried also off, raise, more and play of gains.js; buffs: the ticked ids of song-buffs.js, curiosity: the level picked for 好奇心的和聲. → { [field]: { value, detail } } */
export function autoFields({ gear, data, arcana, circles, songs, buffs, curiosity }) {
  if (!songs) return {};
  const { battle, vivace, march } = songs;
  const out = {};
  const put = (field, value, detail) => { out[field] = { value: round(value), detail: value ? detail : NONE }; };

  const reforges = Object.fromEntries(Object.entries(songs).map(([key, s]) => [key, reforgeTotals(s.gear, data, s.weaponSet)]));
  for (const [field, [song, code]] of Object.entries(REFORGES)) {
    const { off, raise = {}, more = {}, play } = songs[song];
    const r = off?.has(TRIED[field]) ? reforges[song][code]?.unused : reforges[song][code];
    const step = data.step(code);
    const added = field in SHOWN && SHOWN[field] !== play ? 0 : (raise[TRIED[field]] ?? 0) + (field in SHOWN ? more.play ?? 0 : 0);
    const level = (r?.level ?? 0) + (added ? added / ((step?.value_per_level ?? 1) * (step?.standard ?? 1)) : 0);
    put(field, level, `${songs[song].name} ${r?.echo ? '回音石' : '細工合計'} ${r?.level}`);
  }
  const worn = wornItems(battle.gear, battle.weaponSet);
  const main = worn.find((e) => e.pocket === weaponPockets(battle.weaponSet)[0]);
  // The bot picks the stone or the rest by itself, so each is told.
  const only = (items) => reforgeTotals({ ...battle.gear, items: items.map((e) => ({ ...e })) }, data, battle.weaponSet)[RATIO]?.level ?? 0;
  put('excellentEcho', only(battle.gear.items.filter((e) => e.pocket >= 62 && e.pocket <= 64)), '回音石');
  for (const [field, pocket] of [['excellentInstrument', main.pocket], ['excellentLeft', 16], ['excellentRight', 17]]) put(field, only(worn.filter((e) => e.pocket === pocket)), '細工');

  const title = (kind, s) => titleSum(kind, { gear: s.gear, data, arcana });
  for (const [field, kind, s] of [['titleBattle', '戰場的序曲', battle], ['titleVivace', '活潑板', vivace], ['titleMarch', '進行曲', march], ['titleMusic', 'music', battle], ['titleTime', 'duration', battle]]) put(field, title(kind, s), `${s.name} 稱號`);

  const [music, time, attack] = ['音樂技能效果', '戰場的序曲持續時間', '戰場、活潑板攻擊加成'].map((name) => partsOf(battle, name));
  const set = (s, key) => s.part.setValues[key] + (s.raise?.[`song:set:${key}`] ?? 0);
  const status = (field, on, detail) => put(field, Number(Boolean(on)), detail);
  status('wings', total(music, (l) => l === SILK_WINGS.label), battle.name);
  // The hat and the crown are for the same head. The crown is in what all songs have, so with the hat it counts less.
  const crown = total(partsOf(vivace, '音樂技能效果'), (l) => l === CROWN.label);
  status('hat', set(vivace, 'vivace') > crown, vivace.name);
  status('shoes', set(march, 'march'), march.name);
  // Of the two only the larger counts, the bot would add both.
  status('dress', set(battle, 'battle') === 3, battle.name);
  status('seraphHands', set(battle, 'battle') === 5, battle.name);
  status('sync', total(music, (l) => l === '秘法同步'), '秘法同步等級');
  status('master', total(music, (l) => l === '一代宗師'), '一代宗師');
  if (gear.conditions) status('couple', gear.conditions.some((c) => c?.id === COUPLE), '代碼的狀態');

  // As ticked, or in the code; of a kind that can be on once, the larger.
  const kinds = buffList(gear, buffs).map(({ kind, buffs: list }) => ({ kind, list: list.filter((b) => b.on || b.inCode) }));
  const best = Object.fromEntries(kinds.map(({ kind, list }) => [kind, list.sort((a, b) => b.gives.battle - a.gives.battle)[0]]));
  // The third dragon gives no more than the others, so it is told only when it is alone.
  const dragon = (id) => buffs.includes(id) && (id !== 'firstDragon' || !['fireDragon', 'iceDragon'].some((d) => buffs.includes(d)));
  for (const { id, kind, name } of BUFFS) if (id in FIELDS) status(id, kind === DRAGONS ? dragon(id) : kind === CARDS ? buffs.includes(id) : best[kind]?.id === id, `自訂增益 ${name}`);
  put('curiosity', curiosity, '情境');
  put('dollMusic', best.娃娃包?.gives.battle ?? 0, `自訂增益 ${best.娃娃包?.name}`);
  put('dollTime', best.娃娃包?.seconds ?? 0, `自訂增益 ${best.娃娃包?.name}`);

  for (const [field, [name, id]] of Object.entries(CIRCLES)) {
    if (circles?.values[name] !== undefined) put(field, (circles.sets[circles.chosen]?.cells ?? []).reduce((n, c) => n + (c?.id === id ? c.level : 0), 0), '魔法陣');
  }

  const at = { gear: battle.gear, data };
  const meta = parseMeta(main.item.metadata, ITEM_KEYS);
  const made = { pocket: main.pocket, item: { upgradeEffects: main.item.upgradeEffects, artisanEffects: main.item.artisanEffects } };
  const { off = new Set(), raise = {} } = battle;
  const upgraded = (off.has('music:樂器') ? 0 : Number(meta.MBB) || 0) + total(linesOf(MUSIC, [made], at).parts, (l) => !off.has(`music:${l}`)) + (meta.MBB === undefined ? 0 : raise['music:工匠改造'] ?? 0);
  if (meta.MBB !== undefined) put('upgradeMusic', upgraded, '樂器改造與工匠改造');
  if (meta.MBD !== undefined) put('upgradeTime', Number(meta.MBD) + lineSum(TIME, [made], at), '樂器改造');
  put('instrumentMusic', lineSum(MUSIC, [enchantOnly(main)], at), '樂器的賦予');
  put('instrumentTime', lineSum(TIME, [enchantOnly(main)], at), '樂器的賦予');
  put('specialUpgrade', total(attack, (l) => l === '特殊改造'), '特殊改造');
  put('quality', total(attack, (l) => l === '樂器品質'), '樂器品質');
  for (const [pocket, fields] of Object.entries(ENCHANTS)) {
    const own = worn.filter((e) => e.pocket === Number(pocket)).map(enchantOnly);
    fields.forEach((field, i) => put(field, lineSum([MUSIC, TIME][i], own, at), '賦予'));
  }
  put('farmMusic', total(music, isFarm), '農場物品');
  const change = (field, by) => put(field, out[field].value + by, '賦予');
  if (raise['music:翅膀賦予']) change('wingMusic', raise['music:翅膀賦予']);
  let left = raise['music:魔力賦予'] ?? 0;
  for (const [field, most] of left > 0 ? PLACES : [...PLACES].reverse()) {
    const by = left > 0 ? Math.min(left, Math.max(0, most - out[field].value)) : Math.max(left, -out[field].value);
    if (by) change(field, by);
    left -= by;
  }

  // All else that the page counts: holy water, totems, relics, events, enchants on other items.
  const sumOf = (fields) => fields.reduce((n, f) => n + (out[f]?.value ?? 0), 0);
  const ticked = kinds.reduce((n, { kind, list }) => n + (kind === DRAGONS ? 0 : givenBy(kind, list)), 0);
  const places = Object.values(ENCHANTS);
  put('moreMusic', total(music, (l) => !TOLD.music.includes(l) && !isFarm(l)) - ticked - sumOf(['instrumentMusic', ...places.map(([f]) => f)]) - upgraded, '聖水、圖騰、活動等');
  put('moreTime', total(time, (l) => !TOLD.time.includes(l)) - sumOf(['instrumentTime', ...places.flatMap(([, f]) => f ?? [])]) - (Number(meta.MBD) || 0) - lineSum(TIME, [made], at)
    + total(time, (l) => l === '秘法同步') - BOT_SYNC * out.sync.value + total(time, (l) => l === '一代宗師') - BOT_MASTER * out.master.value, '圖騰、活動等，以及普洛貓少算的秘法同步');
  put('moreAttack', total(attack, (l) => !['特殊改造', '樂器品質'].includes(l)), '圖騰、遺物');

  // The page raises all performances by what is tried on the one it shows.
  const wonder = (s) => total(partsOf(s, '天籟演奏'), (l) => ['細工', '回音石'].includes(l)) - (s.play === '優秀' ? s.raise['play:reforge'] ?? 0 : 0);
  for (const [s, field] of [[vivace, 'lessVivace'], [march, 'lessMarch']]) {
    put(field, total(music) - total(partsOf(s, '音樂技能效果')) + (s === vivace && out.hat.value ? crown : 0), `${battle.name} 比 ${s.name} 多`);
    put(`${field}Wonder`, wonder(battle) - wonder(s), `${battle.name} 比 ${s.name} 多`);
  }
  return out;
}
