// How far each source of the healing of 聖詠者 goes, for 提升效益: what the gear has now, each step up to the most there is, and what to add in the formulas to get there.
import { awakening, metalwareList } from './bonuses.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { round } from './support-effects.js';

/** 布里萊赫的硬幣 for support: another kind of totem than the one of the healing. */
export const COIN = 5160412;
const GRACIOUS = 21600; // 慈悲的, a prefix of body armour
const BODY = 5;
const ACCESSORIES = [16, 17];
const ECHO_RELIC = 73004;
const [ERG_TOP, S_TYPE] = [50, 1];
const EGO_WAND = 20;
/**
 * The most there is, in %. HOLY: 10 on one item (optionset 72022), on 8 items. TOTEM and COIN: the range of the client's itemDB_ETC.xml (iruneko itemrecord-totem.md).
 * CHARM: 10, and 2 of the stone. RUNE: 10 of one ability on each of 5 runes. TITLES: 20 for each of the two. QUALITY is guessed for want of a table.
 */
const MOST = { holy: 80, totem: 10, coin: 20, charm: 12, gracious: 10, titles: 40, rune: 50, quality: 112 };

const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/**
 * now: { [id]: amount } of what counts, by the ids of `owned` in healing.js; upgrades: { level, values: % by level }. → { rows, full }: full has the names of
 * what cannot go further; a row is { id: top:…, name, note, guess, unit, steps }, and each of steps, the last of which is the most,
 * { label, text, raise: { [id]: more }, count: how many of `unit` that is, or null }.
 */
export function limitsOf({ gear, data, worn, mainEntry, mana, isEgo, now, reforges, upgrades, names, erg, own, enhanced }) {
  const [rows, full] = [[], []];
  const has = (id) => now[id] ?? 0;
  const push = (id, name, steps, { unit = '', note = '', guess = false } = {}) => { if (steps.length) rows.push({ id: `top:${id}`, name, note, guess, unit, steps }); else full.push(name); };
  /** One source; steps: [{ to, label, text, count }], of which only those above what the gear has are left. */
  const add = (id, name, steps, { unit = '%', ...more } = {}) => {
    const shown = (v) => (v ? `+${round(v)}${unit === '%' ? '%' : ''}` : '沒有');
    const known = steps.filter((s) => Number.isFinite(s.to) && s.to > 0);
    if (!known.length) return;
    push(id, name, known.flatMap(({ to, label = shown(to), text = `${shown(has(id))} → ${shown(to)}`, count }) => {
      const up = round(to - has(id), 4);
      return up > 0 ? [{ label, text, raise: { [id]: up }, count: count === undefined ? up : count }] : [];
    }), { unit, ...more });
  };
  const oneByOne = (id, most) => { const from = Math.floor(has(id)) + 1; return from < most ? range(from, most).map((to) => ({ to })) : [{ to: most }]; };
  const only = (to) => [{ to }];

  add('healing:聖水', '聖水', oneByOne('healing:聖水', MOST.holy), { note: '8 個部位各 10%' });
  if (Array.isArray(gear.totems)) { // an old code tells nothing about them
    add('healing:治癒圖騰', '治癒圖騰', oneByOne('healing:治癒圖騰', MOST.totem));
    add('healing:布里萊赫的硬幣', '布里萊赫的硬幣（支援）', oneByOne('healing:布里萊赫的硬幣', MOST.coin));
    add('healing:護身符', '護身符', oneByOne('healing:護身符', MOST.charm), { note: '10%，配合追加屬性石再 +2%' });
  }
  add('healing:稱號', '稱號', only(MOST.titles), { note: '兩個稱號各 20%' });

  const body = worn.find((e) => e.pocket === BODY)?.item;
  const gracious = data.optionsets[GRACIOUS];
  if (body && gracious) {
    const other = body.enchantPrefix && body.enchantPrefix !== GRACIOUS ? data.optionsets[body.enchantPrefix]?.local_name ?? `#${body.enchantPrefix}` : null;
    const name = `衣服的接頭「${gracious.local_name}」`;
    if (body.enchantPrefix === GRACIOUS) full.push(name);
    else add('healing:慈悲的', name, only(MOST.gracious), { note: `需要組隊治癒 1 級以上${other ? `；會換掉現在的「${other}」` : ''}` });
  }

  const awake = awakening(gear, data)?.level ?? 0;
  const { currentClassId } = gear.profile?.multiClass ?? {};
  add('healing:秘法覺醒', '秘法覺醒', range(1, data.awakeningMax ?? 0).map((level) => ({ to: (data.awakeningBonus(currentClassId, level)?.healing ?? 0) / 10, label: `${level} 級` })), { note: `現在覺醒 ${awake} 級，最高 ${data.awakeningMax} 級` });

  // The light erg raises both, so it is one thing with two amounts.
  const meta = parseMeta(mainEntry.item.metadata, ITEM_KEYS);
  const ofErg = (dark, level) => data.erg({ dark, type: S_TYPE, level, weaponSet: erg });
  const levels = (dark) => range(Number(meta.IMEWSI) === erg && Number(dark ? meta.IMDEET : meta.IMEET) === S_TYPE ? (Number(dark ? meta.IMDEEL : meta.IMEEL) || 0) + 1 : 1, ERG_TOP).filter((level) => ofErg(dark, level));
  if (ofErg(false, ERG_TOP)) {
    const both = (share, flat) => `+${share}%、回復量 +${flat}`;
    push('erg', '聚能', levels(false).flatMap((level) => {
      const row = ofErg(false, level);
      const to = { 'healing:聚能': parseFloat(row.add_var3) || 0, 'amount:erg': parseFloat(row.base_var1) || 0 };
      const raise = Object.fromEntries(Object.entries(to).map(([id, v]) => [id, round(v - has(id), 4)]).filter(([, up]) => up));
      if (!Object.keys(raise).length || Object.values(raise).some((up) => up < 0)) return []; // another type can have more than the first levels of this one
      return [{ label: `${level} 級`, text: `${both(has('healing:聚能'), has('amount:erg'))} → ${both(to['healing:聚能'], to['amount:erg'])}`, raise, count: null }];
    }), { note: `S 型最高 ${ERG_TOP} 級` });
  }
  if (ofErg(true, ERG_TOP)) add('healing:黑暗聚能', '黑暗聚能', [...levels(true), ERG_TOP].filter((l, i, all) => all.indexOf(l) === i).map((level) => ({ to: parseFloat(ofErg(true, level).base_var1), label: `${level} 級` })), { note: `最高 ${ERG_TOP} 級` });
  if (own.rate) {
    add('healing:特殊改造', '特殊改造', upgrades.map((to, i) => ({ to, label: `${i + 1} 階` })), { note: `最高 ${upgrades.length} 階`, guess: true });
    if (has('healing:武器品質')) add('healing:武器品質', '武器品質', only(MOST.quality), { note: '最高稀有度', guess: true });
  }

  if (isEgo) {
    const steps = (n, most = Infinity) => { const a = data.ego(EGO_WAND, n); return a?.perLevel ? range(1, a.max).map((level) => ({ to: Math.min(most, level * a.perLevel), label: `${level} 級` })).filter((s, i, all) => s.to !== all[i - 1]?.to) : []; };
    add('healing:精靈打磨', '精靈打磨', steps(102), { note: '最高 5 級' });
    add('amount:growth', '精靈養成', steps(101), { unit: '點', note: '回復量，最高 5 級' });
    if (Number.isFinite(mana)) add('amount:control', '精靈控制', steps(103, Math.floor(mana * 0.02)), { unit: '點', note: '回復量，最高 5 級，最多是基礎魔力的 2%' });
    add('ego:boost', '實體化增益效果強化', steps(304), { note: '最高 5 級，只有勾選實體化時才有差' });
  }

  // 20 levels on the one item that can have so many and 3 on each accessory; an echo stone and the reforges do not add up.
  for (const [id, skill, place, pocket] of [['heal', 30006, '衣服', BODY], ['party', 30008, '治癒魔杖', mainEntry.pocket]]) {
    const code = `SkillVar1:${skill}`;
    const row = data.step(code);
    const [most, small] = [row?.base_max_level, row?.base_max_level_acc];
    const line = (n) => (n ? (row.initial_value + (n - 1) * row.value_per_level) * (row.standard ?? 1) : 0);
    const mine = reforges[code];
    const from = mine?.value ? mine.level : 0;
    if (most && small) {
      const lines = worn.flatMap((e) => metalwareList(e.item, data).filter((l) => l.code === code && l.value !== null).map((l) => ({ pocket: e.pocket, level: l.level, value: l.value })));
      const sumOf = (list, key) => list.reduce((n, l) => n + l[key], 0);
      const at = [[pocket, most], ...ACCESSORIES.map((p) => [p, small])].map(([p, cap]) => ({ cap, level: sumOf(lines.filter((l) => l.pocket === p), 'level') }));
      // One level at a time: first the large item, then the accessories. A line above its cap stays.
      let [level, value] = [sumOf(lines, 'level'), sumOf(lines, 'value')];
      const steps = level ? [{ level, value }] : [];
      for (const spot of at) for (; spot.level < spot.cap; spot.level++) steps.push({ level: ++level, value: value += line(spot.level + 1) - line(spot.level) });
      add(`${id}:reforge`, `${names[id]}細工`, steps.map((s) => ({ to: round(s.value, 4), label: `${s.level} 級`, count: Number.isFinite(from) && s.level > from ? s.level - from : null,
        text: `${mine?.echo ? '回音石 ' : ''}${from} 級 +${round(has(`${id}:reforge`))} → 細工 ${s.level} 級 +${round(s.value)}` })),
      { unit: '級', note: `${place}最高 ${most} 級、兩個飾品各 ${small} 級；突破可再到 ${most + 5}、${small + 1} 級，沒有算進來${mine?.echo ? '；細工與回音石只取大的' : ''}` });
    }
    add(`${id}:rune`, `${names[id]}歐甘`, oneByOne(`${id}:rune`, MOST.rune), { unit: '點', note: '回復量，5 個符文最高各 +10' });
  }

  const relicMost = Number(/上限\s*(\d+)%/.exec(data.optionsets[ECHO_RELIC]?.description ?? '')?.[1]);
  if (relicMost) add('relic:echo', `${names.echo}遺物`, oneByOne('relic:echo', relicMost));
  push('amount:set', '強化治癒套裝', enhanced ? [] : [{ label: '發動', text: '沒有發動 → 發動', raise: { 'amount:set': 1 }, count: null }], { note: `${names.heal}的回復量 ×1.2` });
  return { rows, full };
}
