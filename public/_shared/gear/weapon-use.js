// Healing wands and instruments by item id: the item table is too big for a phone (gamedata tw v176, item.category). Cylinders are in cylinder.js.
// To copy again for a new version: ids with /equip/ and healing_wand in the category, with /equip/ and /instrument/.
import { castsArcanaAlchemy } from './cylinder.js';

const LISTED = {
  healingWand: '40090 40234 40251 40255 40523 40597 40653 40821 1650001-1650006',
  instrument: '40004 40017-40018 40048-40050 40071-40077 40163 40190 40214-40216 40276-40283 40328-40336 40367 40387-40388 40449 40556 40558 40637-40647 40658-40663'
    + ' 40669 40750 40754 40779 40797 40847-40848 40850-40851 40858-40862 40889 40898 41060 41071-41072 41085-41087 41122-41123 41128 41171 41219-41221'
    + ' 41223-41225 41241 41246 41253-41255 41258-41268 41270-41271 41273 41289-41296 41364 41545-41548 41552-41557 41644 44001-44006 44031 45145 45157 46064'
    + ' 46068 46121 63379-63382 64666 75478 95107 140701 143022 150701 153022 1080002-1080005 1080007 1080017 1080020-1080026 1080031-1080032 1080036-1080040'
    + ' 1080042-1080044 1080048-1080049 1080059-1080063 1080065 1080067-1080069',
};
const USES = new Map(Object.entries(LISTED).flatMap(([use, ids]) => ids.split(' ').flatMap((range) => {
  const [from, to = from] = range.split('-').map(Number);
  return Array.from({ length: to - from + 1 }, (_, i) => [from + i, use]);
})));

/** 'healingWand' | 'instrument' | 'cylinder' (one the skills of the arcana take), or null for anything else and bare hands. */
export const weaponUse = (itemId) => USES.get(itemId) ?? (castsArcanaAlchemy(itemId) ? 'cylinder' : null);
