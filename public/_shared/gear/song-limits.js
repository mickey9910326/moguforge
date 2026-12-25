// How far each source of the songs of 聖詠者 goes, for 提升效益 (limits.js).
import { ACCESSORIES } from './healing-limits.js';
import { brokenMost, limitRows, percent, range } from './limits.js';
import { round } from './support-effects.js';

/**
 * The most there is, in %. HOLY: 1 on one item (optionset 72088), on 7 items and, not seen yet, one in the other hand. ENCHANT: the best prefix and suffix there are for each place in the tw tables: armour 8 + 3,
 * hands 6, feet 6, head 3, instrument 9 + 5, accessories 3 each, wings 5. ARTISAN: optionset 80099. TOTEM and COIN: the range of the
 * client's itemDB_ETC.xml; a coin holds a tenth of it (its text). QUALITY: ItemRarity.xml, of a lyre. FARM: 5 of an ordinary model, 4 of a special one and 1 of a pet.
 */
const MOST = { holy: 8, enchant: 51, artisan: 6, master: 5, totem: 5, coin: 1, quality: 7, farm: 10 };

/** now: { [id]: amount }; songs: [{ set, title, setNow, sets: % of the sets there are }] of this gear; play: { code, name } of the reforge of the performance; upgrades: % by level of the special upgrade, up to the most of the instrument. */
export function songLimits({ gear, data, now, songs, upgrades, quality, reforges, play }) {
  const { rows, has, add, oneByOne, under } = limitRows({ ...now, ...Object.fromEntries(songs.map((s) => [`song:set:${s.set}`, s.setNow])) });

  under('稱號與才能');
  add('music:一代宗師', '一代宗師（音樂）', [{ to: MOST.master }]);

  under('裝備');
  oneByOne('music:魔力賦予', '魔力賦予', MOST.enchant, { note: '衣服 11、手腳各 6、頭 3、樂器 14、飾品各 3、翅膀 5' });
  oneByOne('music:聖水', '聖水', MOST.holy, { note: '8 個部位各 1%，含副手', guess: true });
  oneByOne('music:工匠改造', '工匠改造', MOST.artisan);
  for (const s of songs) add(`song:set:${s.set}`, `${s.title}套裝`, s.sets.map((to) => ({ to })));

  under('武器');
  for (const [id, code, name] of [['music:reforge', 'SkillVar7:10003', '樂器演奏效果'], ['play:reforge', play.code, `${play.name}演奏效果`]]) {
    const row = data.step(code);
    if (!row?.base_max_level) continue;
    const { initial_value: first, value_per_level: each, base_max_level: most, base_max_level_acc: small = 0 } = row;
    const levels = most + small * ACCESSORIES.length;
    const broken = brokenMost(row, most) + brokenMost(row, small) * ACCESSORIES.length;
    if (first !== each) continue; // each level is worth the same, wherever it is
    const stone = reforges[code]?.echo ? '回音石 ' : '';
    add(id, `${name}細工`, range(1, broken).map((level) => ({ over: level > levels, to: round(level * each * (row.standard ?? 1), 4), label: `${level} 級` })), { note: small ? `樂器 ${most}、飾品各 ${small} 級；突破 ${brokenMost(row, most)}、各 ${brokenMost(row, small)} 級` : `樂器 ${most} 級；突破 ${brokenMost(row, most)} 級`, from: stone && `${stone}${percent(has(id))}` || undefined });
  }
  add('instrument:特殊改造', '特殊改造', upgrades.map((to, i) => ({ to, label: `${i + 1} 階` })), { guess: true });
  if (quality) add('instrument:樂器品質', '樂器品質', range(1, MOST.quality).map((to) => ({ to })), { note: '里拉' });

  if (Array.isArray(gear.totems)) { // an old code tells nothing about them
    under('圖騰與護身符');
    oneByOne('music:圖騰', '音樂效果圖騰', MOST.totem);
    add('instrument:圖騰', '布里萊赫的硬幣（支援）', range(1, 10).map((n) => ({ to: (n * MOST.coin) / 10 })));
  }
  if (Array.isArray(gear.farm)) {
    under('農場');
    oneByOne('music:農場物品', '農場物品', MOST.farm, { note: '一般模型 5、特別模型 4、寵物 1' });
  }
  return rows;
}
