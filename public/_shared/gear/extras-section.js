// Pets and traits, as the code has them. Nothing on the page is calculated from these cards; each gives undefined when there is nothing to show.
import { isCombatTrait, NO_EXTRA } from './extra-data.js';
import { esc, skillName } from './html.js';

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

/** The game has no skill icon for some traits: they share one picture of a lock. Those get a cut of their card, or no picture without a card. */
function traitName(ui, id, row, card, shared) {
  if (!row?.icon) return esc(row?.local_name ?? `#${id}`);
  if (!shared.has(row.icon)) return skillName(ui, id, row.local_name, 20);
  if (!card?.icon) return `<span class="g-skill">${esc(row.local_name)}</span>`;
  return `<span class="g-skill"><span class="g-trait" data-category="${esc(card.category)}"><img class="g-icon" src="${esc(ui.img('specialization', card.specialization_id))}" alt="" loading="lazy"></span>${esc(row.local_name)}</span>`;
}

export function traitsSection({ gear, data }, ui) {
  const icons = Object.entries(data.skills).filter(([id, row]) => isCombatTrait(Number(id)) && row.icon).map(([, row]) => row.icon);
  const shared = new Set(icons.filter((icon, i) => icons.indexOf(icon) !== i));
  const { traitCards } = data.extra ?? NO_EXTRA;
  return list(Object.entries(gear.skillRanks ?? {}).map(([id, rank]) => [Number(id), rank]).filter(([id]) => isCombatTrait(id)).sort(([a], [b]) => a - b).map(([id, rank]) => [traitName(ui, id, data.skills[id], traitCards[id], shared), `Lv.${rank}`]));
}
