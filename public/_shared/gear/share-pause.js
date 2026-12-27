// Short links are paused until then: the database refuses to be read until its daily allowance is
// new. 分享 is then not on the page, and the link of a share says when to come back (page.js). It ends
// by itself. /drops/ reads the same allowance and pauses with it.
const PAUSED_UNTIL = Date.parse('2026-12-28T08:00:00+08:00');

/** How long short links stay paused, in ms. 0: they are not. */
export const pauseLeft = (now = Date.now()) => Math.max(0, PAUSED_UNTIL - now);
