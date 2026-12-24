// What the commands of 普洛貓 have in common: how a template is read, and the fields the code tells for every arcana.
import { ARTISAN, DAGDA, artisanDamage } from './final-damage.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { itemEffects, lacksArcanaDamage, sumEffects, totemList, weaponPockets, wornItems } from './sources.js';
import { farmList, farmTotal } from './farm.js';
import { BATTLE_SERVICE, unreadBless, awakening, egoList, oghamCombo, oghamList, relicList, setList, titleEffects } from './bonuses.js';
import { reforgeTotals, weaponOwn } from './rates.js';
import { sharpnessOf } from './sharpness.js';
import { specialUpgrade } from './special.js';
import { displayed } from './info.js';

export const NONE = '沒有這項';
const HOLY_WATER_CRIT = 265;
const ACCESSORIES = [16, 17];
const FARM_BARRIER = 5030526; // the other barrier model gives nothing
export const COMBO_SETS = [87, 93]; // 連續攻擊發動機率增加
const SUMMON_BONUS = 10; // bonus damage of every summoned ego weapon at every rank, tw v176
const ROBE = 9;

const round = (v) => Math.round(v * 100) / 100;
export const loaded = (index) => Object.keys(index).length > 0;
const itemName = (item, data) => data.names[item.id] ?? `#${item.id}`;

/**
 * { TEMPLATE, FIELDS } of a command, see procat.js. text: the command as the bot gives it. spec: a field for each line with a number, in their order: 'name:flags',
 * flags: a auto, m manual, f fixed, * common, ? ask. labels: { [field]: name on the page } where the one of the template needs its section to be understood.
 * The defaults are the numbers of the text, digit for digit.
 */
export function readTemplate(text, spec, labels = {}) {
  const fields = spec.trim().split(/\s+/);
  const FROM = { a: 'auto', m: 'manual', f: 'fixed' };
  const FIELDS = {};
  const TEMPLATE = text.split('\n').map((line) => {
    const at = line.indexOf('：');
    if (at < 0 || line.startsWith('【')) return line;
    const [name, flags] = fields.shift().split(':');
    FIELDS[name] = { from: FROM[flags[0]], default: line.slice(at + 1), ...(flags.includes('*') && { common: true }), ...(flags.includes('?') && { ask: true }), ...(labels[name] && { label: labels[name] }) };
    return [line.slice(0, at), name];
  });
  if (fields.length) throw new Error(`no line for ${fields[0]}`);
  return { TEMPLATE, FIELDS };
}

/** Names for the fields two sections of a template call the same. */
export const DAMAGE_LABELS = {
  farmCrit: '農場物 暴擊傷害', totemCrit: '圖騰 暴擊傷害', titleCrit: '稱號 暴擊傷害', holyCrit: '聖水 暴擊傷害', setCrit: '套裝效果 暴擊傷害',
  farmBonus: '農場物 額外傷害', totemBonus: '圖騰 額外傷害', titleBonus: '稱號 額外傷害',
};

/** Of `fields`, those the command has. */
export const only = (FIELDS, fields) => Object.fromEntries(Object.entries(fields).filter(([field]) => Object.hasOwn(FIELDS, field)));

/** The level bonus and the special upgrade of one weapon. */
export function weaponFields(item, data) {
  const out = {};
  const name = itemName(item, data);
  const meta = parseMeta(item.metadata, ITEM_KEYS);
  if (Number(meta.IMRBT) === 6 && Number.isFinite(Number(meta.IMRBV))) out.weaponBonus = { value: round(Number(meta.IMRBV)), detail: name };
  const up = specialUpgrade(item);
  if (up && !up.known) return out;
  const given = sumEffects(up?.effects ?? []);
  const detail = up ? `${name} 特殊改造 ${up.label}` : `${name} 沒有特殊改造`;
  out.specialR = { value: round(up?.type === 'R' ? given.critDamage : 0), detail };
  out.specialS = { value: round(up?.type === 'S' ? given.extraDamage : 0), detail };
  return out;
}

/** map: { [field]: name of WEAPON_OWN } */
export function ownFields(item, data, map) {
  const own = weaponOwn(item.id);
  const name = itemName(item, data);
  return Object.fromEntries(Object.entries(map).map(([field, key]) => [field, { value: own[key] ?? 0, detail: own[key] ? `${name} 本身的效果` : `${name} 沒有這項` }]));
}

/** ergs: what ergValue() gives. No field when a number is missing. */
export function ergField(field, ergs, detail) {
  if (ergs.some((e) => e.missing.length)) return {};
  const value = round(ergs.reduce((n, e) => n + e.value, 0));
  return { [field]: { value, detail: value ? detail : NONE } };
}

/** 1 while the artisan bonus of the weapon runs. The user confirms that the materials of all weapon kinds give the same bonus. */
export function artisanField(field, item, capturedAt) {
  const artisan = artisanDamage(item, capturedAt);
  if (!artisan) return { [field]: { value: 0, detail: NONE } };
  if (artisan.active === null) return {};
  return { [field]: { value: Number(artisan.active), detail: `${ARTISAN}，${artisan.active ? `到 ${artisan.until}` : `已過期（${artisan.until.slice(0, 10)}）`}` } };
}

/** Levels that count, worn or of the echo stone. map: { [field]: ability code } */
export function reforgeFields(gear, data, weaponSet, map) {
  if (!Array.isArray(gear.items) || !loaded(data.metalware)) return {};
  const totals = reforgeTotals(gear, data, weaponSet);
  return Object.fromEntries(Object.entries(map).map(([field, code]) => {
    const r = totals[code];
    return [field, { value: r?.level ?? 0, detail: r ? `${r.echo ? '回音石' : '細工合計'} ${r.level}` : NONE }];
  }));
}

/** Levels of the runes. map: { [field]: ability code }; changed: { [skill of a combination]: number for the command }, for the field `changed`. */
export function oghamFields(gear, data, map, changed = null) {
  if (!Array.isArray(gear.ogham) || !loaded(data.oghamAbility)) return {};
  const out = {};
  const combo = oghamCombo(gear, data);
  if (changed && data.oghamCombos.length) out.changed = { value: changed[combo?.skill_id] ?? 0, detail: combo ? `歐甘組合「${combo.local_name}」` : '沒有歐甘組合' };
  const abilities = oghamList(gear, data).flatMap((o) => o.abilities);
  if (!abilities.every((a) => a.ability_code && Number.isFinite(a.level))) return out;
  for (const [field, code] of Object.entries(map)) {
    const mine = abilities.filter((a) => a.ability_code === code);
    out[field] = { value: mine.reduce((n, a) => n + a.level, 0), detail: mine.map((a) => `歐甘 ${a.level} 級`).join('＋') || NONE };
  }
  return out;
}

/** map: { [field]: skill of the relic } */
export function relicLevelFields(gear, data, map) {
  if (!Array.isArray(gear.items) || !loaded(data.optionsets)) return {};
  const relics = relicList(gear, data);
  const out = {};
  for (const [field, skill] of Object.entries(map)) {
    const mine = relics.find((r) => r.skillId === skill);
    if (mine) { if (mine.level !== null) out[field] = { value: mine.level, detail: `${mine.name} ${mine.level} 級` }; } else if (!relics.some((r) => r.enabled && r.text === null)) out[field] = { value: 0, detail: NONE };
  }
  return out;
}

/** As relicLevelFields(), with what the relic gives in place of its level. */
export function relicValueFields(gear, data, map) {
  if (!Array.isArray(gear.items) || !loaded(data.optionsets)) return {};
  const relics = relicList(gear, data);
  const out = {};
  for (const [field, skill] of Object.entries(map)) {
    const mine = relics.filter((r) => r.skillId === skill);
    if (mine.every((r) => Number.isFinite(r.value))) out[field] = { value: round(mine.reduce((n, r) => n + (r.value ?? 0), 0)), detail: mine.map((r) => r.text).join('＋') || NONE };
  }
  return out;
}

/** 1 while a set is active. map: { [field]: set ids }; giving: { [field]: { set id: % } } for fields that ask for the number instead. */
export function setFields(gear, data, weaponSet, map, giving = {}) {
  if (!Array.isArray(gear.items) || !loaded(data.setElements) || !data.itemSets.size) return {};
  const sets = setList(wornItems(gear, weaponSet).map((e) => e.item), data);
  const out = {};
  for (const [field, ids] of [...Object.entries(map), ...Object.entries(giving).map(([f, by]) => [f, Object.keys(by).map(Number)])]) {
    const mine = sets.filter((s) => ids.includes(s.id));
    if (mine.some((s) => s.points === null || !Number.isFinite(s.need))) continue;
    const active = mine.filter((s) => s.active);
    out[field] = { value: giving[field] ? active.reduce((n, s) => n + giving[field][s.id], 0) : Number(active.length > 0), detail: mine.map((s) => `${s.name} ${s.points}/${s.need}`).join('、') || NONE };
  }
  return out;
}

/** Levels of the circles in use, from the % that count. map: { [field]: [circle field, % per level] } */
export function circleLevelFields(circles, manual, map) {
  const out = {};
  for (const [field, [circle, step]] of Object.entries(map)) {
    const value = manual[circle] ?? circles?.values[circle];
    if (value !== undefined) out[field] = { value: round(value / step), detail: `魔法陣 +${value}%，每級 ${step}%` };
  }
  return out;
}

/** The barrier of the farm as the one more % of critical rate it gives, and the bonus damage of the robe. */
export function ratioFields(gear, table, common) {
  const out = common.farmBarrier ? { farmRate: { value: common.farmBarrier.value, detail: '農場有擺結界模型就填 1' } } : {};
  if (!Array.isArray(gear.items)) return out;
  const robe = table.groups.find((g) => g.id === 'armour').rows.find((r) => r.pocket === ROBE);
  return { ...out, robeBonus: { value: robe?.stats.extraDamage ?? 0, detail: robe?.stats.extraDamage ? robe.name ?? `#${robe.itemId}` : NONE } };
}

/**
 * { [field]: { value, detail } } for what the code tells. A field that is missing here
 * could not be read, so the player has to fill it.
 */
export function commonFields(gear, data, { weaponSet = 'I', manualFarm = [] } = {}) {
  const out = {};
  const set = (field, value, detail) => { out[field] = { value: round(value), detail }; };
  const nameOf = (item) => itemName(item, data);
  /** rows: [{ name, stats }] → the sum of one stat and the rows that give it. */
  const fromRows = (field, stat, rows) => {
    const giving = rows.filter((r) => r.stats[stat]);
    set(field, giving.reduce((n, r) => n + r.stats[stat], 0), giving.map((r) => `${r.name} ${round(r.stats[stat])}`).join('＋') || '沒有這項');
  };

  if (Array.isArray(gear.items)) {
    const worn = wornItems(gear, weaponSet);
    const main = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0]);
    if (main) mainHand(main);
    // Holy water on a relic that is off does nothing, as in the source table.
    const off = relicList(gear, data).filter((r) => !r.enabled).map((r) => r.pocket);
    const wet = worn.filter((e) => !off.includes(e.pocket)).map(({ item }) => ({ name: nameOf(item),
      value: (item.blessEffects ?? []).reduce((n, l) => n + (l.code === HOLY_WATER_CRIT ? l.value : 0), 0) })).filter((r) => r.value);
    if (!worn.some((e) => unreadBless(e.item))) set('holyCrit', wet.reduce((n, r) => n + r.value, 0), wet.map((r) => `${r.name} ${round(r.value)}`).join('＋') || '沒有這項');
    const arcanaOf = (e) => { const { base, enchant } = itemEffects(e, gear, data); return sumEffects([...base, ...enchant]).arcanaDamage ?? 0; };
    const accessories = worn.filter((e) => ACCESSORIES.includes(e.pocket)).map((e) => ({ name: nameOf(e.item), value: arcanaOf(e) })).filter((r) => r.value);
    set('accessoryArcana', accessories.reduce((n, r) => n + r.value, 0), accessories.map((r) => `${r.name} ${round(r.value)}`).join('＋') || '沒有這項');
    const sharpness = sharpnessOf(gear, data, weaponSet);
    if (sharpness) set('sharpness', sharpness.value, `${sharpness.parts.map((p) => `${p.name} ${p.value}`).join('＋') || '沒有這項'}。依複製代碼當下穿戴的裝備計算，沒穿長袍就不含長袍`);
    if (loaded(data.names)) outfits(worn);
    if (loaded(data.setElements) && data.itemSets.size) {
      const sets = setList(worn.map((e) => e.item), data);
      const active = sets.filter((s) => s.active).map((s) => ({ name: s.name, stats: sumEffects(s.effects) }));
      fromRows('setCrit', 'critDamage', active);
      fromRows('setBonus', 'extraDamage', active);
      if (loaded(data.names)) gaius(worn, sets);
    }
  }

  const titles = gear.profile?.titles;
  if (titles && loaded(data.titles)) {
    const rows = [titles.titleId, titles.optionTitleId].map((id) => titleEffects(id, data, gear.profile.multiClass?.currentClassId))
      .filter(Boolean).map((t) => ({ name: t.name, stats: sumEffects(t.effects) }));
    fromRows('titleCrit', 'critDamage', rows);
    fromRows('titleBonus', 'extraDamage', rows);
  }
  const farmKnown = loaded(data.names) && loaded(data.farm.facilities);
  if (Array.isArray(gear.farm) ? farmKnown : manualFarm.length) {
    const total = farmTotal(farmList(gear, data, manualFarm));
    set('farmCrit', total.critDamage ?? 0, '農場物品合計');
    set('farmBonus', total.extraDamage ?? 0, '農場物品合計');
  }
  if (Array.isArray(gear.farm) && loaded(data.farm.facilities)) {
    set('farmBarrier', Number(gear.farm.some((f) => data.farm.facilities[f?.facility] === FARM_BARRIER)), '農場擺設');
  }
  if (Array.isArray(gear.totems)) {
    const total = sumEffects(totemList(gear, data.names).flatMap((t) => t.effects));
    set('totemCrit', total.critDamage ?? 0, '圖騰合計');
    set('totemBonus', total.extraDamage ?? 0, '圖騰合計');
    if (!lacksArcanaDamage(gear)) {
      const totem = total.arcanaDamage ?? 0;
      const given = (part) => wornItems(gear, weaponSet).reduce((n, e) => n + (sumEffects(itemEffects(e, gear, data)[part]).arcanaDamage ?? 0), 0);
      const [enchant, own] = [given('enchant'), given('base')];
      set('totemArcana', totem, '圖騰合計');
      const awake = awakening(gear, data)?.arcanaDamage ?? 0;
      set('arcanaBonus', round(totem + enchant + awake + own), `圖騰 ${round(totem)}＋附魔 ${round(enchant)}＋覺醒 ${round(awake)}${own ? `＋裝備 ${round(own)}` : ''}`);
    }
  }
  if (Number.isFinite(gear.stardust?.supportDamage)) {
    const most = gear.stardust.supportDamage;
    const detail = most ? '星塵形象' : '沒有這項';
    set('stardustShape', Number(most > 0), detail);
    set('dustShape', most, detail);
  }
  if (Array.isArray(gear.conditions)) {
    const on = gear.conditions.some((c) => c?.id === BATTLE_SERVICE);
    set('shopService', Number(on), on ? '優質戰鬥服務' : '沒有這項');
  }
  return out;

  function mainHand({ pocket, item }) {
    Object.assign(out, weaponFields(item, data));
    const ego = egoList(gear, data).find((e) => e.pocket === pocket);
    if (!ego || ego.rows.some((r) => !r.description)) return;
    const stats = sumEffects(ego.effects);
    const row = (id) => ego.rows.find((r) => r.id === id);
    const step = (r) => (r ? Number(/\[\*?([\d.]+)(?:%|秒)?\]/.exec(r.description)?.[1]) * r.level : 0);
    set('egoAttack', stats.attackMax ?? 0, '精靈武器能力');
    set('egoCrit', stats.critDamage ?? 0, '精靈武器能力');
    set('egoMagic', stats.magicAttack ?? 0, '精靈武器能力');
    set('egoFinalCrit', step(row(105)), '精靈武器能力');
    set('egoSweep', step(row(201)), '精靈武器能力');
    set('egoWeakness', step(row(202)), '精靈武器能力');
    set('egoSummon', SUMMON_BONUS + step(row(304)), `實體化 ${SUMMON_BONUS}＋能力 ${step(row(304))}`);
  }

  function outfits(worn) {
    const at = (pocket) => { const e = worn.find((x) => x.pocket === pocket); return e ? nameOf(e.item) : ''; };
    const flag = (field, pocket, start) => set(field, Number(at(pocket).startsWith(start)), at(pocket) || '沒有裝備');
    const aura = worn.some((e) => e.pocket === 51 && e.item.id === DAGDA.id);
    set('auraDakoda', Number(aura), aura ? DAGDA.name : at(51) || '沒有裝備');
    flag('outfitSun', 5, '特別的日月之神');
    flag('outfitAcademy', 5, '特別的皇家學會戶外服裝');
  }

  function gaius(worn, sets) {
    const mine = sets.filter((s) => COMBO_SETS.includes(s.id));
    if (mine.some((s) => s.points === null)) return;
    const active = mine.some((s) => s.active);
    const has = (start) => worn.some((e) => nameOf(e.item).startsWith(start));
    const final = active && has('終焉蓋亞斯破壞');
    const detail = mine.map((s) => `${s.name} ${s.points}/${s.need}`).join('、') || '沒有這項套裝';
    set('setFinalGaius', Number(final), detail);
    set('setGaius', Number(active && !final && has('蓋亞斯破壞')), detail);
  }
}

/**
 * The fields that are numbers of the stat panel, from sourceTable(). The attack is asked for without bullets.
 * A number that lacks a part, or may be over a cap the code does not tell, is left to the player.
 */
export function panelFields({ totals, bullets }) {
  const out = {};
  for (const [field, label] of [['attackMax', '最大傷害'], ['attackMin', '最小傷害'], ['balance', '平衡性'], ['armorPierce', '防禦貫通'], ['magicAttack', '魔法攻擊力']]) {
    const { value, partial, capUnknown } = totals[field];
    if (value === null || partial || capUnknown) continue;
    const loadedWith = bullets[field] ?? 0;
    out[field] = { value: displayed(field, value - loadedWith), detail: `素質資訊的${label}${loadedWith ? `，扣掉子彈 ${loadedWith}` : ''}` };
  }
  // Taken for the damage the window adds while the gun is loaded, 5 for the sample; the default of the template is 10.
  if (bullets.attackMax) out.bulletAttack = { value: bullets.attackMax, detail: '主手裝填的子彈所加的最大傷害' };
  return out;
}

/** circles: what pickCircles() gives. */
export function circleFields(circles) {
  const detail = !circles || circles.chosen === null ? '沒有使用魔法陣' : `魔法陣第 ${circles.chosen + 1} 組`;
  return Object.fromEntries(Object.entries(circles?.values ?? {}).map(([field, value]) => [field, { value, detail }]));
}
