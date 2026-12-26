// How far each source of the songs of 聖詠者 goes, for 提升效益 (limits.js).
import { farmRows } from './farm-limits.js';
import { ACCESSORIES } from './healing-limits.js';
import { brokenMost, limitRows, NONE, percent, range, RELIC_ENCHANTS } from './limits.js';
import { round } from './support-effects.js';

/**
 * The most there is, in %. HOLY: 1 on one item (optionset 72088), on 7 items: the other hand has a score, which takes none. ENCHANT: the best prefix and suffix there are for each place in the tw tables: armour 8 + 3,
 * hands 6, feet 6, head 3, instrument 9 + 5, accessories 3 each; WINGS: 5. ARTISAN: optionset 80099. TOTEM and COIN: the range of the
 * client's itemDB_ETC.xml; a coin holds a tenth of it (its text). QUALITY: ItemRarity.xml, of a lyre.
 */
const MOST = { holy: 7, enchant: 46, wings: 5, artisan: 6, master: 5, totem: 5, coin: 1, coinTime: 20, quality: 7 };

/** now: { [id]: amount }; songs: [{ set, title, setNow, sets: % of the sets there are }] of this gear; play: { code, name } of the reforge of the performance; speeds: [{ key, code }] of the numbers a reforge adds to before all else; others: [{ key, code, name, where, metric, suffix }] of what is no effect of a song, told in its own unit (metric: wonder or seconds); upgrades: % by level of the special upgrade, up to the most of the instrument; silk, crown: SILK_WINGS and CROWN of songs.js. */
export function songLimits({ gear, data, now, songs, upgrades, quality, reforges, play, speeds, others, silk, crown }) {
  const { rows, has, add, oneByOne, either, relics, under } = limitRows({ ...now, ...Object.fromEntries(songs.map((s) => [`song:set:${s.set}`, s.setNow])) });

  under('稱號與才能');
  add('music:一代宗師', '一代宗師（音樂）', [{ to: MOST.master }]);

  under('裝備');
  oneByOne('music:魔力賦予', '魔力賦予', MOST.enchant, { note: '衣服 11、手腳各 6、頭 3、樂器 14、飾品各 3' });
  oneByOne('music:翅膀賦予', '翅膀賦予', MOST.wings);
  either(`music:${silk.label}`, '特別的優雅絲緞翅膀', has(`music:${silk.label}`) > 0, { [`music:${silk.label}`]: silk.music }, { from: [NONE, percent(silk.music)], unit: '%', note: `持續時間另 +${silk.seconds} 秒、天籟演奏比例 +${silk.ratio}；可以魔力賦予，翅膀賦予照算` });
  oneByOne('music:聖水', '聖水', MOST.holy, { note: '7 個部位各 1%，副手的樂譜不能上' });
  oneByOne('music:工匠改造', '工匠改造', MOST.artisan);
  add(`music:${crown.label}`, '芙露亞的草葉頭冠', crown.music.map((to) => ({ to })), { note: `每頂 ${crown.music[0]}～${crown.music.at(-1)}%，持續時間另 +5～10 秒，沒戴時以 ${crown.seconds} 秒計算；和活潑板套裝的帽子只能戴一頂，取較高的` });
  for (const s of songs) add(`song:set:${s.set}`, `${s.title}套裝`, s.sets.map((to) => ({ to })));

  /** where: the place that takes the most levels; the accessories take some too. */
  const reforge = (id, code, name, where, more = {}) => {
    const row = data.step(code);
    if (!row?.base_max_level) return;
    const { initial_value: first, value_per_level: each, base_max_level: most, base_max_level_acc: small = 0 } = row;
    const levels = most + small * ACCESSORIES.length;
    const broken = brokenMost(row, most) + brokenMost(row, small) * ACCESSORIES.length;
    if (first !== each) return; // each level is worth the same, wherever it is
    const stone = reforges[code]?.echo ? '回音石 ' : '';
    add(id, `${name}細工`, range(1, broken).map((level) => ({ over: level > levels, to: round(level * each * (row.standard ?? 1), 4), label: `${level} 級` })), { note: small ? `${where} ${most}、飾品各 ${small} 級；突破 ${brokenMost(row, most)}、各 ${brokenMost(row, small)} 級` : `${where} ${most} 級；突破 ${brokenMost(row, most)} 級`, from: stone && `${stone}${percent(has(id))}` || undefined, ...more });
  };
  for (const { key, code } of speeds) reforge(`song:reforge:${key}`, code, data.step(code)?.name, '鞋子');
  for (const { key, code, name, where, ...more } of others) reforge(`song:reforge:${key}`, code, name, where, { unit: '', ...more, ...(reforges[code]?.echo && { from: `回音石 +${round(has(`song:reforge:${key}`))}` }) });

  under('武器');
  reforge('music:reforge', 'SkillVar7:10003', '樂器演奏效果', '樂器');
  reforge('play:reforge', play.code, `${play.name}演奏效果`, '樂器');
  add('instrument:特殊改造', '特殊改造', upgrades.map((to, i) => ({ to, label: `${i + 1} 階` })), { guess: true });
  if (quality) add('instrument:樂器品質', '樂器品質', range(1, MOST.quality).map((to) => ({ to })), { note: '里拉' });

  relics('music:遺物', data.optionsets[RELIC_ENCHANTS.genuine], 1, '每件 +1%');
  relics('instrument:遺物', data.optionsets[RELIC_ENCHANTS.present], 0.3, '每件 +0.3%，只加戰場與活潑板的攻擊力');

  if (Array.isArray(gear.totems)) { // an old code tells nothing about them
    under('圖騰與護身符');
    oneByOne('music:圖騰', '音樂效果圖騰', MOST.totem);
    add('instrument:圖騰', '布里萊赫的硬幣（支援）', range(1, 10).map((n) => ({ to: (n * MOST.coin) / 10 })));
    oneByOne('time:圖騰', '布里萊赫的硬幣持續時間', MOST.coinTime, { unit: '', suffix: ' 秒', metric: 'seconds', note: '支援圖騰，三首歌都加；和攻擊力各自隨機 1～20 秒' });
  }
  if (Array.isArray(gear.farm)) rows.push(...farmRows(gear, data));
  return rows;
}
