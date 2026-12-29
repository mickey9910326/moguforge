// Which cards of the gear page are open; damage, gains, astrology, pets, traits, debug, compare and unread are not on every page. A choice of the player is stored; the page may also open a card for now.
export const CARDS = ['overview', 'damage', 'gains', 'basic', 'stats', 'rates', 'debuffs', 'sources', 'detail', 'total', 'astrology', 'pets', 'traits', 'procat', 'todo', 'debug', 'compare', 'unread'];
/** Sources (ids of the source table) whose list of single items is folded, with only the sum in sight. */
export const FOLDED_LISTS = ['skill', 'talent', 'arcana', 'farm', 'totem'];
export const listFold = (id) => `list-${id}`;
/** The groups of 提升效益, the same for both of its parts; open until they are folded, and only for this visit. */
export const GAIN_FOLDS = ['perform', 'scenes', 'up', 'full', 'all', 'typed'].map((id) => `gains-${id}`);
/** Parts inside a card that start folded at every width. */
export const INNER = ['otherStats', 'otherColumns', 'rateParts', 'musicParts', 'debuffParts', 'setNumbers', 'setItems', ...GAIN_FOLDS, ...FOLDED_LISTS.map(listFold)];
const OPEN_WHEN_NARROW = ['overview', 'compare', 'unread'];
/** The part for checking the page, with the comparison and the unread fields in it: out of sight at every width until its small switch at the bottom is pressed. */
const FOR_CHECKING = ['debug'];
/** Small cards that are only to look at: folded at every width until they are opened. */
const START_FOLDED = ['pets', 'traits'];
const KEY = 'mw-gear-folds';
/** The pages with one calculator remember their own cards. */
export const CALC_KEY = 'mw-calc-folds';

function read(storage, key) {
  try {
    const saved = JSON.parse(storage.getItem(key));
    return Object.fromEntries([...CARDS, ...INNER].filter((id) => !GAIN_FOLDS.includes(id) && typeof saved[id] === 'boolean').map((id) => [id, saved[id]]));
  } catch { return {}; } // no storage, or not ours
}

/** storage: localStorage or null. narrow: the cards are in one column. */
export function createFolds(storage, key = KEY) {
  const chosen = read(storage, key);
  const now = { ...chosen };
  return {
    isOpen: (id, narrow) => now[id] ?? (GAIN_FOLDS.includes(id) || ![...INNER, ...FOR_CHECKING, ...START_FOLDED].includes(id) && (!narrow || OPEN_WHEN_NARROW.includes(id))),
    set(id, open) {
      now[id] = open;
      if (GAIN_FOLDS.includes(id)) return;
      chosen[id] = open;
      try { storage.setItem(key, JSON.stringify(chosen)); } catch { /* works for this visit only */ }
    },
    show(id) { now[id] = true; },
  };
}
