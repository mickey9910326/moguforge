// Pets and traits, as the code has them. Nothing on the page is calculated from these cards; each gives undefined when there is nothing to show.
import { NO_EXTRA } from './extra-data.js';
import { esc, skillName } from './html.js';

/** The combat traits (戰鬥特性) among the skills, both ends included. Whether one is switched on is not in a code. */
const COMBAT_TRAITS = [[58000, 58018], [58200, 58202]];

const list = (rows) => (rows.length ? `<ul class="g-lines g-extras">${rows.map(([name, value]) => `<li><span>${name}</span><b>${esc(value)}</b></li>`).join('')}</ul>` : undefined);

const levelList = (levels) => levels.sort((a, b) => b.level - a.level || (b.total ?? -1) - (a.total ?? -1))
  .map(({ level, total }) => `<i>${level}${total === undefined ? '' : `／${total}`}</i>`).join('、');
/** The cumulated level to show, undefined when it is not known. The code has it without the present level; the game counts that in for a character. */
const shownCumulated = ({ level, cumulatedLevel }) => (level === undefined || cumulatedLevel === undefined ? undefined : cumulatedLevel + level);

export function petsSection({ gear, data }) {
  const kinds = new Map();
  for (const pet of gear.pets ?? []) {
    // Two races may be one kind to the player.
    const name = (data.extra ?? NO_EXTRA).pets[pet.race] ?? `#${pet.race}`;
    const kind = kinds.get(name) ?? { count: 0, levels: [] };
    kind.count += 1;
    if (pet.level !== undefined) kind.levels.push({ level: pet.level, total: shownCumulated(pet) });
    kinds.set(name, kind);
  }
  const both = [...kinds.values()].some(({ levels }) => levels.some(({ total }) => total !== undefined));
  const rows = [...kinds].map(([name, { count, levels }]) => [`${esc(name)}${levels.length ? ` <small>Lv.${levelList(levels)}</small>` : ''}`, `×${count}`]);
  return rows.length ? `<p class="g-dim">帳號共 ${gear.pets.length} 隻${both ? '，等級為目前／累積' : ''}</p>${list(rows)}` : undefined;
}

export function traitsSection({ gear, data }, ui) {
  const isTrait = (id) => COMBAT_TRAITS.some(([from, to]) => id >= from && id <= to);
  return list(Object.entries(gear.skillRanks ?? {}).map(([id, rank]) => [Number(id), rank]).filter(([id]) => isTrait(id)).sort(([a], [b]) => a - b).map(([id, rank]) => {
    const row = data.skills[id];
    return [row?.icon ? skillName(ui, id, row.local_name, 20) : esc(row?.local_name ?? `#${id}`), `Lv.${rank}`];
  }));
}
