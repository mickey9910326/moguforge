// How far each source of the healing of 聖詠者 goes, for 提升效益: what the gear has now, each step up to the most there is, and what to add in the formulas to get there.
import { awakening, metalwareList } from './bonuses.js';
import { ITEM_KEYS } from './keys.js';
import { brokenMost, limitRows, NONE, percent, range, RELIC_ENCHANTS } from './limits.js';
import { parseMeta } from './meta.js';
import { round } from './support-effects.js';

/** 布里萊赫的硬幣 for support: another kind of totem than the one of the healing. */
export const COIN = 5160412;
const GRACIOUS = 21600; // 慈悲的, a prefix of body armour
const BODY = 5;
export const ACCESSORIES = [16, 17];
const ECHO_RELIC = 73004;
const [ERG_TOP, S_TYPE] = [50, 1];
const EGO_WAND = 20;
/**
 * The most there is, in %. HOLY: 10 on one item (optionset 72022), on 8 items. TOTEM and COIN: the range of the client's itemDB_ETC.xml (iruneko itemrecord-totem.md).
 * CHARM: 10, and 2 of the stone. RUNE: 10 of one ability on each of 5 runes. QUALITY: ItemRarity.xml, by the % the wand has itself.
 */
const MOST = { holy: 80, totem: 10, coin: 20, charm: 12, gracious: 10, rune: 50, quality: { 5: 84, 10: 112 } };

/** now: by the ids of `owned` in healing.js; upgrades: % by level of the special upgrade, up to the most of the wand; halo: HALO of healing.js and whether it is worn, null without the life barrier. → the rows of limits.js. */
export function limitsOf({ gear, data, worn, mainEntry, mana, isEgo, now, reforges, upgrades, names, erg, own, enhanced, halo }) {
  const { rows, has, push, add, oneByOne, either, relics, under } = limitRows(now);

  under('裝備');
  oneByOne('healing:聖水', '聖水', MOST.holy, { note: '8 個部位各 10%' });
  under('圖騰與護身符');
  if (Array.isArray(gear.totems)) { // an old code tells nothing about them
    oneByOne('healing:治癒圖騰', '治癒圖騰', MOST.totem);
    oneByOne('healing:布里萊赫的硬幣', '布里萊赫的硬幣（支援）', MOST.coin);
    oneByOne('healing:護身符', '護身符', MOST.charm, { note: '10%，追加屬性石再 +2%' });
  }
  under('裝備');
  const body = worn.find((e) => e.pocket === BODY)?.item;
  const gracious = data.optionsets[GRACIOUS];
  if (body && gracious) {
    const name = `衣服接頭「${gracious.local_name}」`;
    const [id, note] = ['healing:魔力賦予', '需要組隊治癒 1 級以上'];
    if (body.enchantPrefix !== GRACIOUS) add('healing:慈悲的', name, [{ to: MOST.gracious }], { note: `${note}${body.enchantPrefix ? `；會換掉「${data.optionsets[body.enchantPrefix]?.local_name ?? `#${body.enchantPrefix}`}」` : ''}` });
    // Worn, it is a part of what the enchants give.
    else if (has(id) >= MOST.gracious) either(id, name, true, { [id]: MOST.gracious }, { from: [NONE, percent(MOST.gracious)], note });
  }

  under('秘法與歐甘');
  const awake = awakening(gear, data)?.level ?? 0;
  const { currentClassId } = gear.profile?.multiClass ?? {};
  add('healing:秘法覺醒', '秘法覺醒', range(1, data.awakeningMax ?? 0).map((level) => ({ to: (data.awakeningBonus(currentClassId, level)?.healing ?? 0) / 10, label: `${level} 級` })));

  under('武器');
  // The light erg raises both, so it is one thing with two amounts, and several levels give the same.
  const meta = parseMeta(mainEntry.item.metadata, ITEM_KEYS);
  const ofErg = (dark, level) => data.erg({ dark, type: S_TYPE, level, weaponSet: erg });
  const levels = range(1, ERG_TOP);
  if (ofErg(false, ERG_TOP)) {
    const both = ([share, flat]) => (share || flat ? `${share ? `+${share}%、` : ''}回復量 +${flat}` : NONE);
    const mine = [has('healing:聚能'), has('amount:erg')];
    const level = Number(meta.IMEWSI) === erg ? Number(meta.IMEEL) || 0 : 0;
    const same = !level || Number(meta.IMEET) === S_TYPE;
    const steps = [{ level: 0, to: [0, 0] }, ...levels.flatMap((l) => { const row = ofErg(false, l); return row ? [{ level: l, to: [parseFloat(row.add_var3) || 0, parseFloat(row.base_var1) || 0] }] : []; })];
    // Of another type the gear has a step of its own, before the first level that gives as much of both.
    let at = same ? steps.findIndex((s) => s.level === level) : -1;
    if (at < 0) {
      at = steps.findIndex((s) => s.to.every((v, i) => v >= mine[i]));
      if (at < 0) at = steps.length;
      steps.splice(at, 0, { level, to: mine });
    }
    push('erg', '聚能', both(mine), steps.map((s) => {
      const raise = Object.fromEntries(['healing:聚能', 'amount:erg'].map((id, k) => [id, round(s.to[k] - mine[k], 4)]).filter(([, up]) => up));
      return { label: s.level ? `${s.level} 級` : NONE, goal: both(s.to), raise };
    }), at, { unit: '級', note: 'S 型' });
  }
  if (ofErg(true, ERG_TOP)) add('healing:黑暗聚能', '黑暗聚能', levels.map((level) => ({ to: parseFloat(ofErg(true, level)?.base_var1), label: `${level} 級` })));
  if (own.rate) {
    add('healing:特殊改造', '特殊改造', upgrades.map((to, i) => ({ to, label: `${i + 1} 階` })), { guess: true });
    if (has('healing:武器品質')) oneByOne('healing:武器品質', '武器品質', MOST.quality[own.rate]);
  }

  if (isEgo) {
    const steps = (n, most = Infinity) => { const a = data.ego(EGO_WAND, n); return a?.perLevel ? range(1, a.max).map((level) => ({ to: Math.min(most, level * a.perLevel), label: `${level} 級` })).filter((s, i, all) => s.to !== all[i - 1]?.to) : []; };
    add('healing:精靈打磨', '精靈打磨', steps(102));
    add('amount:growth', '精靈養成', steps(101), { unit: '點', note: '回復量' });
    if (Number.isFinite(mana)) add('amount:control', '精靈控制', steps(103, Math.floor(mana * 0.02)), { unit: '點', note: '回復量，不超過基礎魔力的 2%' });
    add('ego:boost', '實體化增益效果強化', steps(304), { note: '只在實體化時有差' });
  }

  // 20 levels on the one item that can have so many and 3 on each accessory; an echo stone and the reforges do not add up.
  for (const [id, skill, place, pocket] of [['heal', 30006, '衣服', BODY], ['party', 30008, '魔杖', mainEntry.pocket]]) {
    under('裝備');
    const code = `SkillVar1:${skill}`;
    const row = data.step(code);
    const [most, small] = [row?.base_max_level, row?.base_max_level_acc];
    const line = (n) => (n ? (row.initial_value + (n - 1) * row.value_per_level) * (row.standard ?? 1) : 0);
    const mine = reforges[code];
    const from = mine?.value ? mine.level : 0;
    if (most && small) {
      const lines = worn.flatMap((e) => metalwareList(e.item, data).filter((l) => l.code === code && l.value !== null).map((l) => ({ pocket: e.pocket, level: l.level, value: l.value })));
      const sumOf = (list, key) => list.reduce((n, l) => n + l[key], 0);
      const spots = [[pocket, most], ...ACCESSORIES.map((p) => [p, small])].map(([p, cap]) => ({ cap, broken: brokenMost(row, cap), level: sumOf(lines.filter((l) => l.pocket === p), 'level') }));
      const start = { level: sumOf(lines, 'level'), value: sumOf(lines, 'value') };
      // One level at a time, first the large item, then the accessories, and with all at their caps those of a broken limit in the same order. A line above its cap goes down from there.
      const walk = (by) => {
        let { level, value } = start;
        const go = (n, to, over) => { const out = []; for (; by > 0 ? n < to : n > to; n += by) out.push({ level: level += by, value: value += line(n + by) - line(n), over }); return out; };
        return by < 0 ? spots.flatMap((s) => go(s.level, 0)) : [...spots.flatMap((s) => go(s.level, s.cap)), ...spots.flatMap((s) => go(Math.max(s.level, s.cap), s.broken, true))];
      };
      const reforged = [...walk(-1).reverse(), ...(start.level ? [start] : []), ...walk(1)].filter((s) => s.level > 0);
      const behind = mine?.echo ? start.value : 0; // what counts once the stone gives less
      const stone = mine?.echo ? range(1, Math.max(most, from || 0)).map((level) => ({ level, value: line(level), echo: true })).filter((s) => s.value > behind) : [];
      const best = stone.at(-1)?.value ?? 0;
      const steps = [...(mine?.echo ? reforged.filter((s) => s.value === behind) : []), ...stone, ...reforged.filter((s) => s.value > best)];
      const kind = (s) => (mine?.echo ? `${s.echo ? '回音石' : '細工'} ` : '');
      const value = round(has(`${id}:reforge`));
      add(`${id}:reforge`, `${names[id]}細工`, steps.map((s) => ({ to: round(s.value, 4), label: `${s.level} 級`, over: s.over,
        goal: `${kind(s)}${s.level} 級 +${round(s.value)}` })),
      { from: value ? `${kind({ echo: true })}${from} 級 +${value}` : NONE, unit: '級', note: `${mine?.echo ? '和回音石取大的；' : ''}${place} ${most}、飾品各 ${small} 級；突破 ${brokenMost(row, most)}、各 ${brokenMost(row, small)} 級` });
    }
    under('秘法與歐甘');
    oneByOne(`${id}:rune`, `${names[id]}歐甘`, MOST.rune, { unit: '點', note: '回復量，5 個符文各 +10' });
  }

  const relicMost = Number(/上限\s*(\d+)%/.exec(data.optionsets[ECHO_RELIC]?.description ?? '')?.[1]);
  if (relicMost) oneByOne('relic:echo', `${names.echo}遺物`, relicMost);
  relics('healing:遺物', data.optionsets[RELIC_ENCHANTS.present], 5, '每件 +5%');
  under('裝備');
  either('amount:set', '強化治癒套裝', enhanced, { 'amount:set': 1 }, { note: `${names.heal}的回復量 ×1.2` });
  if (halo) either('barrier:halo', halo.label, halo.worn, { 'barrier:halo': halo.barrier }, { from: [NONE, percent(halo.barrier)], unit: '%', note: '生命的帳幕傷害減少率；要佔一格飾品，沒有扣掉換下的飾品' });
  return rows;
}
