// How far each source of the healing of 聖詠者 goes, for 提升效益: what the gear has now, the most there is, and what to add in the formulas to get there.
import { awakening } from './bonuses.js';
import { round } from './support-effects.js';

/** 布里萊赫的硬幣 for support: another kind of totem, worn beside the one of the healing. */
export const COIN = 5160412;
const GRACIOUS = 21600; // 慈悲的, a prefix of body armour
const BODY = 5;
const ECHO_RELIC = 73004;
const [ERG_TOP, S_TYPE] = [50, 1];
const EGO_WAND = 20;
/**
 * The most there is, in %. HOLY: 10 on one item (optionset 72022), on 8 items. TOTEM and COIN: the range of the client's itemDB_ETC.xml (iruneko itemrecord-totem.md).
 * CHARM: 10, and 2 of the stone. RUNE: 10 of one ability on each of 5 runes. TITLES: 20 for each of the two. UPGRADE and QUALITY are guessed for want of a table.
 */
const MOST = { holy: 80, totem: 10, coin: 20, charm: 12, gracious: 10, titles: 40, rune: 50, upgrade: 20, quality: 112 };

/**
 * now: { [id]: amount } of what counts, by the ids of `owned` in healing.js. → { rows, full }: full has the names of what cannot go further; a row is
 * { id: top:…, name, text, note, guess, raise: { [id]: more }, count: how many of `unit` that is, or null }.
 */
export function limitsOf({ gear, data, worn, mana, isEgo, now, reforges, names, erg, own, enhanced }) {
  const [rows, full] = [[], []];
  const has = (id) => now[id] ?? 0;
  const add = (id, name, to, { unit = '%', note = '', guess = false, count, shown } = {}) => {
    if (!Number.isFinite(to) || to <= 0) return;
    const text = (v) => (v ? `+${round(v)}${unit === '%' ? '%' : ''}` : '沒有');
    const more = round(to - has(id), 4);
    if (more <= 0) full.push(name);
    else rows.push({ id: `top:${id}`, name, text: shown ?? `${text(has(id))} → ${text(to)}`, note, guess, raise: { [id]: more }, unit, count: count === undefined ? more : count });
  };

  add('healing:聖水', '聖水', MOST.holy, { note: '8 個部位各 10%' });
  if (Array.isArray(gear.totems)) { // an old code tells nothing about them
    add('healing:治癒圖騰', '治癒圖騰', MOST.totem);
    add('healing:布里萊赫的硬幣', '布里萊赫的硬幣（支援）', MOST.coin);
    add('healing:護身符', '護身符', MOST.charm, { note: '10%，配合追加屬性石再 +2%' });
  }
  add('healing:稱號', '稱號', MOST.titles, { note: '兩個稱號各 20%' });

  const body = worn.find((e) => e.pocket === BODY)?.item;
  const gracious = data.optionsets[GRACIOUS];
  if (body && gracious) {
    const other = body.enchantPrefix && body.enchantPrefix !== GRACIOUS ? data.optionsets[body.enchantPrefix]?.local_name ?? `#${body.enchantPrefix}` : null;
    const name = `衣服的接頭「${gracious.local_name}」`;
    if (body.enchantPrefix === GRACIOUS) full.push(name);
    else add('healing:慈悲的', name, MOST.gracious, { note: `需要組隊治癒 1 級以上${other ? `；會換掉現在的「${other}」` : ''}` });
  }

  const level = awakening(gear, data)?.level ?? 0;
  const { currentClassId } = gear.profile?.multiClass ?? {};
  add('healing:秘法覺醒', '秘法覺醒', (data.awakeningBonus(currentClassId, data.awakeningMax)?.healing ?? 0) / 10, { note: `覺醒 ${level} → ${data.awakeningMax} 級` });

  // The erg raises both, so it is one thing with two amounts.
  const top = (dark) => data.erg({ dark, type: S_TYPE, level: ERG_TOP, weaponSet: erg });
  const [light, dark] = [top(false), top(true)];
  const [share, flat] = [parseFloat(light?.add_var3), parseFloat(light?.base_var1)];
  if (share > 0 && flat > 0) {
    const raise = Object.fromEntries([['healing:聚能', share], ['amount:erg', flat]].map(([id, to]) => [id, round(to - has(id), 4)]).filter(([, more]) => more > 0));
    if (Object.keys(raise).length) rows.push({ id: 'top:erg', name: '聚能', text: `+${has('healing:聚能')}%、回復量 +${has('amount:erg')} → +${share}%、回復量 +${flat}`, note: `S 型 ${ERG_TOP} 級`, guess: false, raise, unit: '', count: null });
    else full.push('聚能');
  }
  add('healing:黑暗聚能', '黑暗聚能', parseFloat(dark?.base_var1), { note: `${ERG_TOP} 級` });
  if (own.rate) {
    add('healing:特殊改造', '特殊改造', MOST.upgrade, { note: '8 階', guess: true });
    if (has('healing:武器品質')) add('healing:武器品質', '武器品質', MOST.quality, { note: '最高稀有度', guess: true });
  }

  if (isEgo) {
    const step = (n) => { const a = data.ego(EGO_WAND, n); return a?.perLevel ? a.max * a.perLevel : NaN; };
    add('healing:精靈打磨', '精靈打磨', step(102), { note: '5 級' });
    add('amount:growth', '精靈養成', step(101), { unit: '點', note: '回復量，5 級' });
    if (Number.isFinite(mana)) add('amount:control', '精靈控制', Math.min(Math.floor(mana * 0.02), step(103)), { unit: '點', note: '回復量，5 級，最多是基礎魔力的 2%' });
    add('ego:boost', '實體化增益效果強化', step(304), { note: '5 級，只有勾選實體化時才有差' });
  }

  // 20 levels on the one item that can have so many and 3 on each accessory; an echo stone and the reforges do not add up.
  for (const [id, skill, place] of [['heal', 30006, '衣服'], ['party', 30008, '治癒魔杖']]) {
    const row = data.step(`SkillVar1:${skill}`);
    const [most, small] = [row?.base_max_level, row?.base_max_level_acc];
    const line = (n) => (row.initial_value + (n - 1) * row.value_per_level) * (row.standard ?? 1);
    const mine = reforges[`SkillVar1:${skill}`];
    const from = mine?.value ? mine.level : 0;
    if (most && small) {
      const to = most + 2 * small;
      add(`${id}:reforge`, `${names[id]}細工`, line(most) + 2 * line(small), { unit: '級', count: Number.isFinite(from) && to > from ? to - from : null,
        shown: `${mine?.echo ? '回音石 ' : ''}${from} 級 +${round(has(`${id}:reforge`))} → 細工 ${to} 級 +${round(line(most) + 2 * line(small))}`,
        note: `${place} ${most} 級、兩個飾品各 ${small} 級；突破可再到 ${most + 5}、${small + 1} 級，沒有算進來${mine?.echo ? '；細工與回音石只取大的' : ''}` });
    }
    add(`${id}:rune`, `${names[id]}歐甘`, MOST.rune, { unit: '點', note: '回復量，5 個符文各 +10' });
  }

  add('relic:echo', `${names.echo}遺物`, Number(/上限\s*(\d+)%/.exec(data.optionsets[ECHO_RELIC]?.description ?? '')?.[1]));
  if (enhanced) full.push('強化治癒套裝');
  else rows.push({ id: 'top:amount:set', name: '強化治癒套裝', text: '沒有發動 → 發動', note: `${names.heal}的回復量 ×1.2`, guess: false, raise: { 'amount:set': 1 }, unit: '', count: null });
  return { rows, full };
}
