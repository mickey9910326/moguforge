// The source table: every group, its rows, and how they add up to the stat panel.
import { ALCHEMY, itemEffects, sumEffects, totemList, weaponPockets, wornItems } from './sources.js';
import { farmList } from './farm.js';
import { blessEffects, echoList, egoList, grandmaster, metalwareList, oghamList, relicList, setList, talentList, titleEffects } from './bonuses.js';
import { CONVERSIONS, STATS, converted, ewecaPart, raceOf, statTotals, unclassified } from './info.js';
import { rateNames } from './rates.js';

const ARMOUR = [[8, '頭'], [5, '衣服'], [6, '手'], [7, '腳'], [9, '長袍'], [16, '左飾品'], [17, '右飾品']];
const STAT_BONUS = ['life', 'mana', 'stamina', 'str', 'int', 'dex', 'will', 'luck'];

const round = (stats) => Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, Math.round(v * 100) / 100]));
const statsOf = (effects) => round(Object.fromEntries(Object.entries(sumEffects(effects)).filter(([, v]) => v)));
const empty = (label, extra) => ({ label, name: null, stats: {}, ...extra });

/** All a piece of gear gives on its own: stats, unmapped lines, and rates of the current arcana. */
export function itemRow(label, entry, gear, data) {
  if (!entry) return empty(label);
  const { item, pocket } = entry;
  const own = itemEffects(entry, gear.skillRanks);
  const bless = blessEffects(item);
  const reforge = metalwareList(item, data);
  const names = rateNames(gear.profile?.multiClass?.currentClassId);
  return {
    label, pocket, itemId: item.id, name: data.names[item.id] ?? null,
    stats: statsOf([...own.base, ...own.enchant, ...bless.effects, ...reforge.flatMap((r) => r.effects)]),
    rates: reforge.flatMap((r) => (names[r.code] ? [{ name: names[r.code], value: r.value }] : [])),
    unmapped: own.unmapped.length + bless.unmapped.length,
  };
}

function skillRows(gear, data) {
  const race = raceOf(gear);
  const rows = [];
  for (const [id, rank] of Object.entries(gear.skillRanks ?? {})) {
    const sum = {};
    for (let level = 1; level <= rank; level++) {
      const r = data.rank(id, level, race);
      if (r) for (const stat of STAT_BONUS) if (r[`bonus_${stat}`]) sum[stat] = (sum[stat] ?? 0) + r[`bonus_${stat}`];
    }
    if (Object.keys(sum).length) rows.push({ label: '技能', name: data.skills[id]?.local_name ?? `#${id}`, stats: round(sum), inBase: true });
  }
  return rows;
}

function arcanaRows(gear, data) {
  const { classes = [], currentClassId } = gear.profile?.multiClass ?? {};
  const rows = [];
  for (const c of classes) {
    const level = data.arcanaLevel(c.exp);
    const name = data.arcana[c.classId]?.local_name ?? `#${c.classId}`;
    const values = String(data.arcanaBonus(c.classId, level, raceOf(gear))?.stat_bonus ?? '').split('|').map(Number);
    rows.push({ label: level === null ? '等級未知' : `Lv.${level}`, name, inBase: true, stats: statsOf(STAT_BONUS.map((stat, i) => ({ stat, value: values[i] || 0 }))) });
    if (c.classId !== currentClassId) continue;
    const awake = data.awakeningLevel(c.awakeningExp);
    const b = data.awakeningBonus(c.classId, awake);
    if (b) {
      rows.push({ label: `覺醒 Lv.${awake}`, name, stats: statsOf([
        { stat: 'attackMin', value: b.attack_min ?? 0 }, { stat: 'attackMax', value: b.attack_max ?? 0 }, { stat: 'magicAttack', value: b.magic_damage ?? 0 },
        ...ALCHEMY.map((stat) => ({ stat, value: b.alchemy_damage ?? 0 }))]) });
    }
  }
  return rows;
}

const slots = (label, pockets, found, toRow) => pockets.map((p, i) => {
  const hit = found.find((e) => e.pocket === p);
  return hit ? { label: `${label} ${i + 1}`, ...toRow(hit) } : empty(`${label} ${i + 1}`, { pocket: p });
});

/**
 * { groups: [{ name, note, rows, sum, inBase }], totals, unclassified }.
 * inBase rows are listed but not added: the server already counts them in the character base.
 */
export function sourceTable(gear, data, { weaponSet = 'I', manualFarm = [] } = {}) {
  const worn = wornItems(gear, weaponSet);
  const at = (pocket) => worn.find((e) => e.pocket === pocket);
  const pockets = weaponPockets(weaponSet);
  const [main, ...off] = pockets;
  const offHeld = off.filter(at);
  const weapon = [
    itemRow('主手', at(main), gear, data),
    ...(offHeld.length > 1 ? offHeld.map((p) => itemRow(`副手（${p}）`, at(p), gear, data)) : [itemRow('副手', at(offHeld[0] ?? off[0]), gear, data)]),
    ...egoList(gear, data).filter((e) => pockets.includes(e.pocket)).map((e) => ({ label: '精靈武器', name: null, stats: statsOf(e.effects), pocket: e.pocket })),
  ];
  const sets = setList(worn.map((e) => e.item), data).filter((s) => s.active);
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  const classId = gear.profile?.multiClass?.currentClassId;
  const title = (label, id) => {
    const t = titleEffects(id, data, classId);
    return t ? { label, name: t.name, stats: statsOf(t.effects), unmapped: t.unmapped.length } : empty(label);
  };
  const oghams = oghamList(gear, data);
  const echoes = echoList(gear, data);
  const master = grandmaster(gear, data);
  const relicRow = (r) => {
    const { stats, unmapped } = itemRow('', at(r.pocket), gear, data);
    return { pocket: r.pocket, itemId: r.itemId, name: r.name, stats: r.enabled ? stats : {}, unmapped, text: r.text };
  };
  const plain = (r) => ({ name: r.name, stats: statsOf(r.effects), unmapped: r.unmapped?.length ?? 0 });

  const groups = [
    { id: 'weapon', name: '武器', rows: weapon },
    { id: 'armour', name: '防具・飾品', rows: [
      ...ARMOUR.map(([p, label]) => itemRow(label, at(p), gear, data)),
      ...sets.map((s) => ({ label: '套裝', name: s.name, stats: statsOf(s.effects) }))] },
    { id: 'title', name: '稱號', rows: [title('稱號', titleId), title('第二稱號', optionTitleId)] },
    { id: 'relic', name: '遺物', rows: slots('遺物', [32, 33, 34, 35], relicList(gear, data), relicRow) },
    { id: 'echo', name: '回音石', rows: slots('回音石', [62, 63, 64], echoes, (e) => ({ pocket: e.pocket, itemId: e.itemId, name: e.level ? `Lv.${e.level}` : null, stats: statsOf([...e.effects, ...e.awakening.flatMap((a) => a.effects)]) })) },
    { id: 'ogham', name: '歐甘符文', rows: [1, 2, 3, 4, 5].map((slot) => {
      const o = oghams.find((x) => x.slot === slot);
      return o ? { label: `符文 ${slot}`, slot, kind: o.kind, name: o.name, stats: statsOf(o.effects), text: o.lines.join('、') } : empty(`符文 ${slot}`, { slot });
    }) },
    { id: 'aura', name: '威光・星塵', rows: [itemRow('威光', at(51), gear, data), itemRow('星塵', at(54), gear, data)] },
    { id: 'farm', name: '農場物品', rows: farmList(gear, data, manualFarm).map((r) => ({ label: '農場', key: r.key, itemId: r.itemId, ...plain(r) })) },
    { id: 'totem', name: '圖騰', rows: totemList(gear, data.names).map((r) => ({ label: '圖騰', itemId: r.itemId, ...plain(r) })) },
    { id: 'skill', name: '技能加成', rows: skillRows(gear, data) },
    { id: 'talent', name: '才能等級加成', rows: [
      ...talentList(gear, data).map((t) => ({ label: `Lv.${t.level}`, ...plain(t) })),
      ...(master ? [{ label: '一代宗師', ...plain(master) }] : [])] },
    { id: 'arcana', name: '秘法等級加成', rows: arcanaRows(gear, data) },
    { id: 'eweca', name: '艾維卡', note: '由代碼帶入', rows: [{ label: '由代碼帶入', name: '艾維卡', stats: statsOf(Object.entries(ewecaPart(gear)).map(([stat, value]) => ({ stat, value: value ?? 0 }))) }] },
  ];
  const total = (rows) => round(rows.reduce((sum, r) => {
    for (const [k, v] of Object.entries(r.stats)) sum[k] = (sum[k] ?? 0) + v;
    return sum;
  }, {}));
  const summed = (g) => {
    g.sum = total(g.rows);
    g.inBase = g.rows.some((r) => r.inBase);
    return g;
  };
  groups.forEach(summed);
  // Echo stone innate values and eweca meet the caps differently, so they go in apart from the other sources.
  const sources = total([
    ...groups.filter((g) => g.id !== 'echo' && g.id !== 'eweca').flatMap((g) => g.rows.filter((r) => !r.inBase)),
    { stats: statsOf(echoes.flatMap((e) => e.awakening.flatMap((a) => a.effects))) }]);
  // The window adds the grandmaster damage by itself, so the server sum lacks it (iruneko character-parameter.md).
  const inServer = { ...sources };
  for (const { stat, value } of master?.effects ?? []) if (stat === 'attackMax' || stat === 'attackMin') inServer[stat] -= value;
  const condition = statsOf(echoes.flatMap((e) => e.effects));
  // The game turns attribute totals into defence and magic on top of the server sum.
  const given = converted(statTotals(gear, sources, { condition }));
  const labelOf = (key) => STATS.find((s) => s.key === key).label;
  groups.push(summed({ id: 'converted', name: '素質換算', note: '由五維總值換算', rows: CONVERSIONS.filter(({ stat }) => given[stat])
    .map(({ stat, from, per }) => ({ label: `（${labelOf(from)}－10）÷${per}`, name: labelOf(stat), stats: { [stat]: given[stat] } })) }));
  return {
    groups,
    totals: statTotals(gear, total([{ stats: sources }, { stats: given }]), { condition }),
    unclassified: unclassified(gear, inServer, { condition }),
  };
}
