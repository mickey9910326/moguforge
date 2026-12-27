// The picture of a share for link previews. The browser of a player draws it and sends it here; the first one stays.
// What is on it cannot be checked, only its form: whoever keeps the site can remove it, and then there is never another one.
import { LIMITS, dayOf, hourOf } from './shares.js';

export const CARD = { width: 1200, height: 630 };
export const CARD_LIMITS = { bytes: 300_000, perHour: 20, perDay: 60, stuckMs: 60_000 };
const TYPE = 'image/jpeg';
/** Kept with the usage, but of no day, so the sweep leaves it alone. */
const TOTAL = "day = 'total' AND key = 'card_bytes'";

const keyOf = (id) => `cards/${id}.jpg`;

/** Whether these are the bytes of a JPEG of the right size, as far as its header tells. */
export function isCard(bytes) {
  const end = bytes.length;
  if (end < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[end - 2] !== 0xff || bytes[end - 1] !== 0xd9) return false;
  for (let i = 2; i + 9 < end && bytes[i] === 0xff;) {
    const [marker, length] = [bytes[i + 1], bytes[i + 2] << 8 | bytes[i + 3]];
    if (marker === 0xc0 || marker === 0xc2) return (bytes[i + 5] << 8 | bytes[i + 6]) === CARD.height && (bytes[i + 7] << 8 | bytes[i + 8]) === CARD.width;
    if (marker === 0xda || length < 2) return false;
    i += 2 + length;
  }
  return false;
}

/** card of a share: none, drawing:<ms>:<random> while it is stored, done or removed. One that takes this long broke off. */
const isFree = (card, nowMs) => card === 'none' || (card.startsWith('drawing:') && parseInt(card.slice(8), 10) < nowMs - CARD_LIMITS.stuckMs);
export const wantsCard = (env, card, nowMs) => Boolean(env.GEAR_CARDS) && isFree(card, nowMs);

/** ?1 day, ?2 address, ?3 hour. The turns are in the table of the makers under another name, so they are not those for shares. */
const HAS_TURN = `coalesce((SELECT n FROM makers WHERE day = ?1 AND ip_hash = ?2 AND hour = ?3), 0) < ${CARD_LIMITS.perHour}
  AND (SELECT coalesce(sum(n), 0) FROM makers WHERE day = ?1 AND ip_hash = ?2) < ${CARD_LIMITS.perDay}`;
const CLAIM = `UPDATE shares SET card = ?5 WHERE id = ?4 AND expires_at > ?6
  AND (card = 'none' OR (card LIKE 'drawing:%' AND CAST(substr(card, 9) AS INTEGER) < ?6 - ${CARD_LIMITS.stuckMs}))
  AND coalesce((SELECT n FROM usage WHERE ${TOTAL}), 0) + ?7 <= ${LIMITS.imageBytes} AND ${HAS_TURN} RETURNING id`;
const TAKE_TURN = 'INSERT INTO makers (day, ip_hash, hour, n) SELECT ?1, ?2, ?3, 1 WHERE EXISTS (SELECT 1 FROM shares WHERE id = ?4 AND card = ?5) ON CONFLICT DO UPDATE SET n = n + 1';
const MINE = 'EXISTS (SELECT 1 FROM shares WHERE id = ?1 AND card = ?2)';

const turnOf = (ipHash, nowMs) => [dayOf(nowMs), `card:${ipHash}`, hourOf(nowMs)];

/** Which limit the address is at, or null. */
async function limitAt(db, turn) {
  const row = await db.prepare(`SELECT (SELECT n FROM makers WHERE day = ?1 AND ip_hash = ?2 AND hour = ?3) AS hour, (SELECT sum(n) FROM makers WHERE day = ?1 AND ip_hash = ?2) AS day`).bind(...turn).first();
  return row.hour >= CARD_LIMITS.perHour ? 'perHour' : row.day >= CARD_LIMITS.perDay ? 'perDay' : null;
}

/** Counts an upload that was of no use. It takes a turn, and who has none left is not counted, so nobody can make the database write without end. */
async function refuse(db, turn, error, key = 'card_failed') {
  const [, { results: [taken] }] = await db.batch([
    db.prepare(`INSERT INTO usage (day, key, n) SELECT ?1, ?4, 1 WHERE ${HAS_TURN} ON CONFLICT DO UPDATE SET n = n + 1`).bind(...turn, key),
    db.prepare(`INSERT INTO makers (day, ip_hash, hour, n) SELECT ?1, ?2, ?3, 1 WHERE ${HAS_TURN} ON CONFLICT DO UPDATE SET n = n + 1 RETURNING n`).bind(...turn),
  ]);
  return { error: taken ? error : await limitAt(db, turn) ?? error };
}

/** bytes: of the upload, or null when it was too long. → {} or { error }: tooBig, bad, gone, done, perHour, perDay, full. */
export async function keepCard(env, id, { bytes, ipHash, nowMs }) {
  const { GEAR_DB: db, GEAR_CARDS: cards } = env;
  if (!cards) return { error: 'full' };
  const turn = turnOf(ipHash, nowMs);
  if (!bytes) return refuse(db, turn, 'tooBig');
  if (!isCard(bytes)) return refuse(db, turn, 'bad');

  const mine = `drawing:${nowMs}:${crypto.randomUUID()}`;
  const [{ results: [claimed] }] = await db.batch([
    db.prepare(CLAIM).bind(...turn, id, mine, nowMs, bytes.length),
    db.prepare(TAKE_TURN).bind(...turn, id, mine),
  ]);
  if (!claimed) {
    const row = await db.prepare('SELECT card FROM shares WHERE id = ? AND expires_at > ?').bind(id, nowMs).first();
    if (!row) return { error: 'gone' };
    if (!isFree(row.card, nowMs)) return { error: 'done' };
    const error = await limitAt(db, turn);
    return error ? { error } : refuse(db, turn, 'full', 'card_skipped');
  }

  try {
    await cards.put(keyOf(id), bytes, { httpMetadata: { contentType: TYPE } });
  } catch (err) {
    await db.batch([
      db.prepare("UPDATE shares SET card = 'none' WHERE id = ? AND card = ?").bind(id, mine),
      db.prepare("INSERT INTO usage (day, key, n) VALUES (?, 'card_failed', 1) ON CONFLICT DO UPDATE SET n = n + 1").bind(turn[0]),
    ]);
    throw err;
  }
  const add = (day, key, n) => db.prepare(`INSERT INTO usage (day, key, n) SELECT ?3, ?4, ?5 WHERE ${MINE} ON CONFLICT DO UPDATE SET n = n + excluded.n`).bind(id, mine, day, key, n);
  const [, , { results: [done] }] = await db.batch([
    add('total', 'card_bytes', bytes.length),
    add(turn[0], 'card_done', 1),
    db.prepare("UPDATE shares SET card = 'done', card_bytes = ?3 WHERE id = ?1 AND card = ?2 RETURNING id").bind(id, mine, bytes.length),
  ]);
  if (done) return {};
  // Removed or swept in the meantime. When only another upload was faster, its picture has this name too.
  const now = await db.prepare('SELECT card FROM shares WHERE id = ?').bind(id).first();
  if (!now || now.card === 'removed') await cards.delete(keyOf(id));
  return { error: 'done' };
}

/** For good: also for the same content shared again. → whether there is such a share. */
export async function removeCard(env, id) {
  const db = env.GEAR_DB;
  const [, { results: [share] }] = await db.batch([
    db.prepare(`UPDATE usage SET n = n - coalesce((SELECT card_bytes FROM shares WHERE id = ?), 0) WHERE ${TOTAL}`).bind(id),
    db.prepare("UPDATE shares SET card = 'removed', card_bytes = 0 WHERE id = ? RETURNING id").bind(id),
  ]);
  if (share) await env.GEAR_CARDS?.delete(keyOf(id));
  return Boolean(share);
}

export const dropCards = (env, ids) => (ids.length ? env.GEAR_CARDS?.delete(ids.map(keyOf)) : undefined);

/** GET /g/<id>/card: the picture, or that of the site. Asked for anew each time, so that a removed one is gone at once. */
export async function showCard(env, id, nowMs, headers, siteCard) {
  let picture = null;
  try {
    const share = await env.GEAR_DB.prepare('SELECT card FROM shares WHERE id = ? AND expires_at > ?').bind(id, nowMs).first();
    if (!share) return new Response('Not found', { status: 404, headers: { ...headers, 'content-type': 'text/plain; charset=utf-8' } });
    if (share.card === 'done') picture = await env.GEAR_CARDS?.get(keyOf(id));
  } catch (err) {
    console.error('gear card:', err?.name ?? 'error');
  }
  const of = (type) => ({ ...headers, 'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' });
  return picture ? new Response(picture.body, { headers: of(TYPE) }) : new Response((await env.ASSETS.fetch(new Request(siteCard))).body, { headers: of('image/png') });
}
