// Cylinders by item id: the item table is too big for a phone. To copy again for a new version: items with both
// inverse_transmutator and righthand in the category (gamedata tw v176); all of 1060000 to 1069999 are cylinders.
// Tower cylinders lack the first word, and shields that are cylinders go in the off hand.
const OLDER = '40258 40270 40284-40287 40296 40356 40371 40380-40383 40557 40585-40593 40629-40632 40733 40768-40772 40856 41049-41050 41084 41185 '
  + '41232 41357-41358 41473 41478 41482 41592 44041 45135-45139 45150-45151 45164-45165 45168-45169 45188-45189 45201-45202 46057 46114-46115 '
  + '143007-143015 143039 153007-153015 153039';
const older = OLDER.split(' ').map((range) => { const [from, to = from] = range.split('-').map(Number); return [from, to]; });

export const isCylinder = (itemId) => Math.floor(itemId / 10000) === 106 || older.some(([from, to]) => itemId >= from && itemId <= to);
