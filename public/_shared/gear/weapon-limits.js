// The weapon of 提升效益 and its upgrades, both picked from a list. Another weapon is put on in place of the one of the gear, and the other rows are then those of it.
import { placeOf } from './limits.js';
import { weaponPockets } from './sources.js';
import { asWeapon, keptText, sameUpgrade, upgradeOf, upgradeText, weaponOf, WEAPONS } from './weapon-presets.js';

const IDS = { debuff: 'top:weapon', music: 'top:song:weapon' };
/** What the two rows are about, of `owned`. The artisan upgrade has a row of its own until the upgrades are told here. */
const COVERS = { debuff: ['healing:武器本身', 'healing:武器改造'], music: ['music:樂器', 'music:改造'] };
const ARTISAN = 'music:工匠改造';
/** Rows of a wand that cannot have an erg. */
const ERG = ['erg', 'healing:黑暗聚能'];
const MINE = '現況';
const NOTE = { debuff: '換武器時假設賦予、細工、聖水、特殊改造、聚能和精靈都搬過去，改造已滿，品質換成同一級；新武器不能有的會拿掉。下面各列可以再調整',
  music: '換樂器時假設賦予、細工、聖水和特殊改造都搬過去，改造已滿，品質換成同一級；新樂器不能有的會拿掉。下面各列可以再調整' };

const pocketOf = (candidate) => weaponPockets(candidate.weaponSet)[0];
const itemOf = (candidate) => candidate.gear.items.find((e) => e.pocket === pocketOf(candidate)).item;
const percent = (v) => (v ? `+${v}%` : '沒有');

/**
 * part: debuff or music; candidates: the gears the numbers are of; tried: { on, picks }. →
 * { rows: like those of joinLimits() in limits.js, key: of the other weapon that is picked, or null, names: { [item id]: name } of it, covers: ids of `owned` the rows are about,
 * wear(tried, i): the candidate with the weapon and the upgrades of it, the same one when they are its own }.
 */
export function weaponChoice(part, candidates, data, tried) {
  const items = candidates.map(itemOf);
  const kinds = items.map((item) => weaponOf(part, item.id));
  const same = kinds[0] ? kinds.every((k) => k === kinds[0]) : items.every((item) => item.id === items[0].id);
  const kind = same ? kinds[0] : undefined;
  const mine = items.map((item) => upgradeOf(part, item));
  const none = { raises: items.map(() => ({})), counts: items.map(() => null) };
  const row = (id, name, steps, at, more) => ({ id, kind: '武器', name, guess: false, unit: '', choice: true, steps: steps.map((s) => ({ ...none, goal: s.label, ...s })), at, atMost: false, from: steps[at].label, now: steps[at].short, ...more });

  const own = { label: kind?.name ?? (same ? data.names[items[0].id] ?? `#${items[0].id}` : MINE), weapon: null, short: part === 'debuff' ? percent(kind?.rate) : [...new Set(mine.map(upgradeText))].join('、') };
  const steps = WEAPONS[part].map((w) => (w === kind ? own : { label: w.name, weapon: w, short: part === 'debuff' ? percent(w.rate) : upgradeText(w.upgrades.at(-1)) }));
  if (!kind) steps.unshift(own); // nobody knows how good it is
  const weapons = row(IDS[part], part === 'debuff' ? '武器' : '樂器', steps, steps.indexOf(own), { note: NOTE[part], weapon: true });
  const { weapon } = steps[placeOf(weapons, tried)];

  // Of the two healings more of one is less of the other, so none is the most: the one it has is the last.
  const usual = (weapon ?? kind)?.upgrades ?? [];
  const nameOf = (u) => `${upgradeText(u)}${u.note ? `（${u.note}）` : ''}`;
  const others = usual.filter((u) => weapon || !mine.every((m) => sameUpgrade(m, u))).map((u) => ({ label: nameOf(u), upgrade: u, short: upgradeText(u) }));
  const asIs = !weapon && { label: [...new Set(mine.map(upgradeText))].join('、'), upgrade: null, short: [...new Set(mine.map(upgradeText))].join('、') };
  const list = [...others, ...(asIs ? [asIs] : [])];
  if (asIs && part === 'music') list.sort((a, b) => (a.upgrade ?? mine[0]).music - (b.upgrade ?? mine[0]).music);
  const upgrades = usual.length && list.length > 1
    ? row(`${IDS[part]}:upgrade${weapon ? `@${weapon.key}` : ''}`, '改造', list, asIs ? list.indexOf(asIs) : list.length - 1, { note: part === 'debuff' ? '改造全部做完時的組合' : '改造全部做完時的合計，含寶石改造；工匠改造是隨機的，算最高的 +6%', free: part === 'debuff', swapped: Boolean(weapon) }) : null;

  const made = new Map();
  const wear = (state, i) => {
    const to = steps[placeOf(weapons, state)].weapon;
    const upgrade = upgrades && to === weapon && state.on.includes(upgrades.id) ? upgrades.steps[placeOf(upgrades, state)].upgrade : null;
    const candidate = candidates[i];
    if (!to && !upgrade) return candidate;
    const key = JSON.stringify([i, to?.key, upgrade]);
    if (!made.has(key)) {
      const item = asWeapon(part, items[i], to, upgrade);
      const { gear } = candidate;
      made.set(key, { ...candidate, numbers: undefined, worn: gear, mainId: item.id, gear: { ...gear, items: gear.items.map((e) => (e.pocket === pocketOf(candidate) ? { ...e, item } : e)) } });
    }
    return made.get(key);
  };
  const told = (i) => (part === 'debuff' ? [['本身', percent(kinds[i]?.rate)], ['改造', upgradeText(mine[i])]] : [['改造', upgradeText(mine[i])]]);
  if (upgrades) upgrades.details = weapon ? [[weapon.name, upgradeText(weapon.upgrades.at(-1))]] : [...new Map(items.map((item, i) => [item.id, [data.names[item.id] ?? `#${item.id}`, upgradeText(mine[i])]])).values()];
  weapons.details = weapon ? [...keptText(part, items[0], itemOf(wear(tried, 0))), ...(candidates[0].gear.egoWeapons?.some((e) => e.pocket === pocketOf(candidates[0])) ? [['精靈武器', '沿用']] : [])] : [...new Map(items.map((item, i) => [item.id, [[data.names[item.id] ?? `#${item.id}`, ''], ...told(i)]])).values()].flat();
  return { rows: [weapons, ...(upgrades ? [upgrades] : [])], key: weapon?.key ?? null, names: weapon ? { [weapon.id]: weapon.name } : {}, wear,
    covers: [...COVERS[part], ...(part === 'music' && (weapon || kind) ? [ARTISAN] : []), ...(part === 'debuff' && weapon && !weapon.erg ? ERG : [])] };
}
