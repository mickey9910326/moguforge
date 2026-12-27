// Where things are on the star chart, from AstrologistGrandConjunctionView.xml of the TW client (v176), in pixels of the 512 x 512 board.
import { ASTROLOGY_SLOTS } from '../gear/keys.js';

export const SIZE = 512;

/** Written here: the table skill would be 200 kB more to load. */
const NAMES = { 27200: '鐮刀斬擊', 27201: '星之引爆', 27202: '星界突破', 27203: '迴旋斬擊', 27204: '星象輪迴', 27205: '黃道蔓延', 27206: '引力空間', 27208: '全體技能', 27210: '星魂卡陣' };
/** The slots in the middle, for effects on all skills. */
export const CORE = 27208;

// Top left corners of the slots, 32 x 32, or 40 x 40 in the middle. The slots of a skill are one line in this order.
const CORNERS = {
  27200: [[239, 171], [263, 130], [225, 131], [220, 98]],
  27201: [[284, 191], [310, 193], [332, 174], [326, 153], [314, 127], [350, 133], [361, 166]],
  27202: [[338, 253], [314, 233], [358, 235], [379, 274], [394, 240], [381, 201]],
  27203: [[353, 320], [332, 297], [289, 283], [300, 318], [331, 337], [307, 354], [330, 367]],
  27204: [[245, 309], [226, 341], [260, 352], [225, 371], [206, 394], [241, 387], [274, 394]],
  27205: [[196, 297], [182, 327], [159, 304], [133, 315], [111, 335], [149, 346], [161, 377]],
  27206: [[89, 203], [114, 234], [145, 225], [176, 237], [154, 260], [99, 277], [86, 254]],
  27208: [[236, 212], [216, 250], [259, 250]],
  27210: [[191, 189], [167, 169], [177, 136], [139, 135], [123, 166]],
};
/** The skills around the board, clockwise from the top. */
const RING = [27200, 27201, 27202, 27203, 27204, 27205, 27206, 27210];

/** [{ skill, name, stars: [[x, y]], turn }] in the order of the code of mogugi; turn: eighths of the circle from the top, null in the middle. */
export const SKILLS = ASTROLOGY_SLOTS.map(([skill]) => {
  const half = skill === CORE ? 20 : 16;
  return { skill, name: NAMES[skill], stars: CORNERS[skill].map(([x, y]) => [x + half, y + half]), turn: skill === CORE ? null : RING.indexOf(skill) };
});
