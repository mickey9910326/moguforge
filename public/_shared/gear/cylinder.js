// Cylinders by item id, the only list of them: the item table is too big for a phone. To copy again for a new version (tw v176), by item.category
// of the items with /equip/. All of 1060000 to 1069999 are cylinders for the main hand and all of 1440000 to 1449999 are shields.
const LISTS = {
  // /righthand/, /inverse_transmutator/ and /cylinder_repairable/
  plain: '40258 40284-40287 40296 40356 40371 40380-40383 40557 40733 40768-40772 40856 41084 41185 41232 41357-41358 41473 41478 41592 44041 45135-45139'
    + ' 45150-45151 45164-45165 45168-45169 45188-45189 45201-45202 46057 46114-46115 143007-143015 143039 153007-153015 153039',
  // the same without /cylinder_repairable/: old spirit weapons, those of the demons and of monsters
  old: '40270 40585-40593 40629-40632 41049-41050 41482',
  // /cylinder_turret/, without /inverse_transmutator/; the second one is a spirit weapon without /cylinder_repairable/
  turret: '40338',
  spiritTurret: '40594',
  // /lefthand/ and /shield/
  shield: '40817 40822 41142 41472 41474 41479',
};
const BY_PREFIX = { 106: 'plain', 144: 'shield' };
const KINDS = new Map(Object.entries(LISTS).flatMap(([kind, ids]) => ids.split(' ').flatMap((range) => {
  const [from, to = from] = range.split('-').map(Number);
  return Array.from({ length: to - from + 1 }, (_, i) => [from + i, kind]);
})));
const kindOf = (itemId) => KINDS.get(itemId) ?? BY_PREFIX[Math.floor(itemId / 10000)] ?? null;

export const isCylinder = (itemId) => kindOf(itemId) !== null;

/** In the main hand, for alchemy such as the hydra. The text of the turret says that some skills cannot be used with it, not which. */
export const castsAlchemy = (itemId) => ['plain', 'old'].includes(kindOf(itemId));

/** In the main hand, for skills 59140 to 59145: weapon_string_id of the skill table is /cylinder_repairable/. */
export const castsArcanaAlchemy = (itemId) => ['plain', 'turret'].includes(kindOf(itemId));
