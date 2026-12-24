// The echo stones of an extra equipment set, put on and taken off. Rules: iruneko extra-equipment.md, 21,792 slots of recordings without an exception.
import { stoneColour } from './bonuses.js';

const FIRST = 62; // slot n is pocket 62 + n
const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const ticked = (ticks, slot) => (ticks >> slot) % 2 === 1;
const colourOf = (item) => stoneColour(item.id);
const same = (a, b) => a.every((item, i) => item === b[i]);
/** Where a stone sits changes no number, so the stones alone tell two outcomes apart. */
const alike = (a, b) => a.every((item) => !item || b.includes(item)) && b.every((item) => !item || a.includes(item));
const distinct = (outcomes) => outcomes.filter((o, i) => outcomes.findIndex((p) => alike(o, p)) === i);
const clashes = (worn) => { const colours = worn.filter(Boolean).map(colourOf); return new Set(colours).size < colours.length; };

/** Slot by slot, a stone changes places with the worn one of its colour, or with the one of its own slot when there is none; an empty slot takes that one off. */
function exchange(worn, cells, ticks, order) {
  const [on, held] = [[...worn], [...cells]];
  for (const slot of order.filter((s) => ticked(ticks, s))) {
    const at = held[slot] ? on.findIndex((item) => item && colourOf(item) === colourOf(held[slot])) : -1;
    const place = at === -1 ? slot : at;
    [on[place], held[slot]] = [held[slot], on[place]];
  }
  return { on, held };
}

/** What can have been worn before a set was put on, from what is worn and what its slots hold now: whatever leads back to just that. */
function before(worn, cells, ticks) {
  const found = [];
  for (const order of ORDERS) {
    const slots = order.filter((s) => ticked(ticks, s));
    for (let n = 0; n < 3 ** slots.length; n++) {
      const [own, set] = [[...worn], [...cells]];
      for (let i = slots.length - 1; i >= 0; i--) {
        const place = Math.floor(n / 3 ** i) % 3;
        [own[place], set[slots[i]]] = [set[slots[i]], own[place]];
      }
      if (clashes(own)) continue; // the game takes one stone of each colour
      const again = exchange(own, set, ticks, order);
      if (same(again.on, worn) && same(again.held, cells)) found.push(own);
    }
  }
  return distinct(found);
}

const cellsOf = (set) => [0, 1, 2].map((slot) => set.echoStones.find((c) => c.slot === slot)?.item ?? null);
const isRead = (set) => set?.echoSwap === 0 || (set?.echoSwap !== undefined && set.echoStones !== undefined);

/**
 * The stones worn after leaving `from` and putting `to` on, sets of a code or null for none: { items: [{ pocket, item }], why }.
 * why: 'echoUnread' when a set lacks its ticks or stones, which leaves them as they are; 'echo' when more than one outcome fits, or none; or ''.
 */
export function swapStones(items, from, to) {
  const worn = [0, 1, 2].map((slot) => items.find((e) => e.pocket === FIRST + slot)?.item ?? null);
  let why = '';
  let outcomes = [worn];
  if (from !== null) {
    if (!isRead(from)) why = 'echoUnread';
    else if (from.echoSwap) {
      outcomes = before(worn, cellsOf(from), from.echoSwap);
      if (outcomes.length !== 1) why = 'echo';
      if (!outcomes.length) outcomes = [exchange(worn, cellsOf(from), from.echoSwap, ORDERS[0]).on];
    }
  }
  if (to !== null) {
    if (!isRead(to)) why = 'echoUnread';
    else if (to.echoSwap) {
      outcomes = distinct(outcomes.flatMap((own) => ORDERS.map((order) => exchange(own, cellsOf(to), to.echoSwap, order).on)));
      if (!why && outcomes.length > 1) why = 'echo';
    }
  }
  return { items: outcomes[0].map((item, slot) => ({ pocket: FIRST + slot, item })).filter((e) => e.item), why };
}
