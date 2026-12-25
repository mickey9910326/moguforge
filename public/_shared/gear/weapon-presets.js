// The weapons of 聖詠者 to choose from in 提升效益, each with its usual upgrades, and an item turned into one of them. Written down here because gamedata has no effects of
// upgrades and no ranges of quality: ItemUpgradeDB.xml and ItemRarity.xml of the tw client v171. To look at again for a new version, with WAND of healing.js.
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { round } from './support-effects.js';
import { supportMost } from './special.js';

const [HEAL, PARTY, MUSIC] = [281, 282, 113]; // param codes of the upgrades
const MAGIC_MOST = 30; // the wands with `magic` are made with 20 to 30 of the magic attack
const wand = (heal, party) => ({ heal, party });
const lyre = (music, seconds, note = '') => ({ music, seconds, note });

/**
 * By part, from the least to the most. id: the item it becomes; ids: all that are this weapon, null for every other one; rate: what the wand has itself, in %;
 * rarity: { type: IMRBT, tiers: [[from, to]] }; erg, magic: whether it can have them; upgrades: with all of them done, the last one is taken at first. The artisan upgrade is in `music`.
 */
export const WEAPONS = {
  debuff: [
    { key: 'plain', name: '一般治癒魔杖', id: 40090, ids: null, rate: 0, upgrades: [wand(0, 0)] },
    { key: 'savior', name: '暗夜使者救贖者', id: 1650002, ids: [1650002, 1650003, 1650006], rate: 5, erg: true, magic: true, upgrades: [wand(5, 5)],
      rarity: { type: 7, tiers: [[12, 12], [13.8, 30], [31.8, 48], [49.8, 66], [67.8, 84]] } },
    { key: 'liberator', name: '靈魂解放者', id: 1650001, ids: [1650001, 1650005], rate: 10, erg: true, magic: true, upgrades: [wand(0, 30), wand(10, 20), wand(20, 10), wand(30, 0)],
      rarity: { type: 7, tiers: [[16, 16], [18.4, 40], [42.4, 64], [66.4, 88], [90.4, 112]] } },
  ],
  music: [
    { key: 'plain', name: '一般里拉、提琴', id: 41072, ids: [40848, 41072, 41122, 41123, 1080003, 1080062, 1080063], upgrades: [lyre(10, 0)] },
    { key: 'gloomy', name: '黑色星期天', id: 45145, ids: [40779, 41364, 45145], upgrades: [lyre(16, 10)] },
    { key: 'liberator', name: '靈魂解放者里拉', id: 1080048, ids: [1080048, 1080065], upgrades: [lyre(22, 5, '不用工匠'), lyre(25, 5, '工匠 +6')],
      rarity: { type: 5, tiers: [[1, 1], [1.15, 2.5], [2.65, 4], [4.15, 5.5], [5.65, 7]] } },
  ],
};
const listed = (part, id) => WEAPONS[part].find((w) => w.ids?.includes(id));
/** Which of WEAPONS an item is, or undefined. */
export const weaponOf = (part, id) => listed(part, id) ?? WEAPONS[part].find((w) => !w.ids);

const total = (item, lists, code) => round(lists.flatMap((list) => item[list] ?? []).reduce((n, e) => n + (e.code === code ? e.value : 0), 0));
/** What the upgrades of an item give, like those of WEAPONS. */
export function upgradeOf(part, item) {
  if (part === 'debuff') return wand(total(item, ['upgradeEffects'], HEAL), total(item, ['upgradeEffects'], PARTY));
  return { music: round((Number(parseMeta(item.metadata, ITEM_KEYS).MBB) || 0) + total(item, ['upgradeEffects', 'artisanEffects'], MUSIC)), note: '' };
}
export const sameUpgrade = (a, b) => a.heal === b.heal && a.party === b.party && a.music === b.music;
export function upgradeText({ heal, party, music }) {
  if (music !== undefined) return music ? `+${music}%` : '沒有';
  return [heal && `治癒 +${heal}`, party && `組隊 +${party}`].filter(Boolean).join('、') || '沒有';
}

/** Metadata with some keys anew: { [key]: 'type:value', or null for none }. */
const putMeta = (text, changes) => [...String(text ?? '').split(';').filter((t) => t && !Object.hasOwn(changes, t.split(':')[0])),
  ...Object.entries(changes).filter(([, v]) => v !== null).map(([key, v]) => `${key}:${v}`)].map((t) => `${t};`).join('');

function withUpgrade(part, item, upgrade) {
  const but = (list, codes) => (item[list] ?? []).filter((e) => !codes.includes(e.code));
  if (part === 'debuff') return { ...item, upgradeEffects: [...but('upgradeEffects', [HEAL, PARTY]), ...[[HEAL, upgrade.heal], [PARTY, upgrade.party]].filter(([, v]) => v).map(([code, value]) => ({ code, value }))] };
  return { ...item, metadata: putMeta(item.metadata, { MBB: `4:${upgrade.music}`, MBD: `4:${upgrade.seconds}` }), upgradeEffects: but('upgradeEffects', [MUSIC]), artisanEffects: but('artisanEffects', [MUSIC]) };
}

/** The same place in the same tier of the new weapon; the most when the old one has none. */
function qualityOf(value, from, to) {
  const at = from ? from.tiers.findIndex(([, most]) => value <= most) : -1;
  if (!(value > 0) || at < 0) return to.tiers.at(-1)[1];
  const [[low, high], [least, most]] = [from.tiers[at], to.tiers[at]];
  return round(least + (high > low ? Math.max(0, value - low) / (high - low) : 1) * (most - least));
}

/**
 * The item as another weapon, or with other upgrades when it is one already (weapon: null, and as it is without an upgrade). Enchants, reforges, holy water and the level of
 * the special upgrade go along, like with 裝備繼承; that the erg does and the quality stays in its tier is assumed. What the new weapon cannot have is left out.
 */
export function asWeapon(part, item, weapon, upgrade) {
  if (!weapon) return upgrade ? withUpgrade(part, item, upgrade) : item;
  const meta = parseMeta(item.metadata, ITEM_KEYS);
  const old = weaponOf(part, item.id);
  const { special, ...rest } = item;
  const { type, level } = special ?? { type: Number(meta.EHTY) || 0, level: Number(meta.EHLV) || 0 };
  const most = Math.min(level || 0, supportMost(weapon.id));
  const { rarity } = weapon;
  const quality = rarity && qualityOf(Number(meta.IMRBT) === rarity.type ? Number(meta.IMRBV) : 0, old?.rarity, rarity);
  const metadata = putMeta(item.metadata, {
    EHLV: null, EHTY: null, IMRBT: rarity ? `1:${rarity.type}` : null, IMRBV: rarity ? `f:${quality}` : null,
    ...(part === 'debuff' && !weapon.erg && { IMEET: null, IMEEL: null, IMEWSI: null, IMDEET: null, IMDEEL: null }),
    ...(part === 'debuff' && !(weapon.magic && old?.magic) && { WU: weapon.magic ? `s:000000000000${MAGIC_MOST.toString(16).padStart(2, '0')}` : null }),
  });
  return withUpgrade(part, { ...rest, id: weapon.id, metadata, upgradeEffects: [], artisanEffects: [], ...(most && { special: { type, level: most } }) }, upgrade ?? weapon.upgrades.at(-1));
}

/** What came of the old weapon in the new one: [[what, how]]. */
export function keptText(part, item, made) {
  const [was, is] = [item, made].map((i) => { const m = parseMeta(i.metadata, ITEM_KEYS); return { special: i.special?.level ?? (Number(m.EHLV) || 0), erg: Number(m.IMEEL) || 0, dark: Number(m.IMDEEL) || 0, quality: Number(m.IMRBV) || 0 }; });
  const level = (key, unit) => (!was[key] ? '沒有' : is[key] === was[key] ? `沿用 ${is[key]} ${unit}` : is[key] ? `${was[key]} → ${is[key]} ${unit}` : '不能有，拿掉');
  return [['賦予、細工、聖水', '沿用'], ['特殊改造', level('special', '階')], ...(part === 'debuff' ? [['聚能', level('erg', '級')], ['黑暗聚能', level('dark', '級')]] : []),
    ['品質', is.quality ? `+${is.quality}%${was.quality ? '' : '（假設最高）'}` : was.quality ? '不能有，拿掉' : '沒有']];
}
