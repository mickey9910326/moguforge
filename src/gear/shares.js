// The database of shared gears: who may make one, how long it is kept, and what was used today. Days are those of UTC.
// Every place is taken in the same transaction as the share, so that several at once cannot all take the last one.
import { arcanaOf } from '../../public/_shared/gear/arcana/index.js';
import { anonymousName } from '../../public/_shared/gear/share-name.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const ID_LENGTH = 10;
export const ID = /^[1-9A-HJ-NP-Za-km-z]{10}$/;
const SWEEP = 500;
const USAGE_DAYS = 31;
const LISTED = 50;

export const LIMITS = { perHour: 10, perDay: 30, today: 300, dbBytes: 450_000_000, imageBytes: 3_000_000_000, browserMs: 600_000, days: 180 };

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
export const hourOf = (ms) => new Date(ms).getUTCHours();
const startOf = (day) => Date.parse(`${day}T00:00:00Z`);
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const encoder = new TextEncoder();

/** What tells one content from another: a hash of the text that is kept, not of its compressed bytes, which another zlib makes differently. */
export const contentOf = async (text) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));

function newId() {
  let id = '';
  while (id.length < ID_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) if (byte < 232 && id.length < ID_LENGTH) id += ALPHABET[byte % 58]; // 232 = 4 × 58: above it some letters would come more often
  }
  return id;
}

/** An IPv6 home gets a whole /64, so only that part counts. */
function network(ip) {
  if (!ip.includes(':')) return ip;
  if (ip.includes('.')) return ip.slice(ip.lastIndexOf(':') + 1);
  const [head, tail] = ip.toLowerCase().split('::').map((part) => part.split(':').filter(Boolean));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

export async function hashIp(secret, ip, day) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(`${day} ${network(ip)}`))).slice(0, 32);
}

export async function addUsage(db, nowMs, key, n) {
  await db.prepare('INSERT INTO usage (day, key, n) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n').bind(dayOf(nowMs), key, n).run();
}

/** Which limit the address or the day is at, or null. */
async function limitAt(db, ipHash, nowMs) {
  const day = dayOf(nowMs);
  const row = await db.prepare(`SELECT (SELECT n FROM makers WHERE day = ?1 AND ip_hash = ?2 AND hour = ?3) AS hour,
    (SELECT sum(n) FROM makers WHERE day = ?1 AND ip_hash = ?2) AS day, (SELECT n FROM usage WHERE day = ?1 AND key = 'shares') AS today`).bind(day, ipHash, hourOf(nowMs)).first();
  return row.hour >= LIMITS.perHour ? 'perHour' : row.day >= LIMITS.perDay ? 'perDay' : row.today >= LIMITS.today ? 'today' : null;
}

/** Whether there is a place left: ?1 day, ?2 address, ?3 hour. */
const HAS_PLACE = `coalesce((SELECT n FROM makers WHERE day = ?1 AND ip_hash = ?2 AND hour = ?3), 0) < ${LIMITS.perHour}
  AND (SELECT coalesce(sum(n), 0) FROM makers WHERE day = ?1 AND ip_hash = ?2) < ${LIMITS.perDay}
  AND coalesce((SELECT n FROM usage WHERE day = ?1 AND key = 'shares'), 0) < ${LIMITS.today}`;
const INSERT = `INSERT INTO shares (id, content, code, adjust, name, created_at, expires_at, extended_day, arcana)
  SELECT ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?1, ?11 WHERE ${HAS_PLACE} ON CONFLICT DO NOTHING RETURNING id`;
/** An old one that is not swept yet comes back with its id: the content is the same. One whose picture was removed has only that left, see sweepShares(). */
const REVIVE = `UPDATE shares SET created_at = ?5, expires_at = ?6, extended_day = ?1, code = ?7, adjust = ?8, name = ?9, arcana = ?10 WHERE id = ?4 AND expires_at <= ?5 AND ${HAS_PLACE} RETURNING id`;
const TAKE_TURN = `INSERT INTO makers (day, ip_hash, hour, n) SELECT ?1, ?2, ?3, 1 WHERE EXISTS (SELECT 1 FROM shares WHERE id = ?4 AND created_at = ?5) ON CONFLICT DO UPDATE SET n = n + 1`;
const TAKE_TODAY = `INSERT INTO usage (day, key, n) SELECT ?1, 'shares', 1 WHERE EXISTS (SELECT 1 FROM shares WHERE id = ?2 AND created_at = ?3) ON CONFLICT DO UPDATE SET n = n + 1`;

const FIND = 'SELECT id, expires_at, card FROM shares WHERE content = ?';

/**
 * share: { content: of contentOf(), code: () => bytes, asked for a new share only, adjust: text, name: text or null, arcana: class_id or null, ipHash, nowMs } → { id, expiresAt, card }, or { error }: perHour, perDay, today, full.
 * A content that is there already gives that share. It takes no place, so no limit is in its way.
 * One question and one batch, which is one transaction: each trip to the database costs time of the 10 ms.
 */
export async function createShare(db, { content, code, adjust, name, arcana = null, ipHash, nowMs }) {
  let bytes;
  for (let i = 0; i < 3; i++) {
    const { results: [row], meta } = await db.prepare(FIND).bind(content).all();
    if (row?.expires_at > nowMs) {
      const kept = await extendShare(db, row.id, nowMs);
      if (kept) return { id: row.id, expiresAt: kept, card: row.card };
      continue;
    }
    if (meta.size_after >= LIMITS.dbBytes) return { error: 'full' };
    const [day, hour, expiresAt] = [dayOf(nowMs), hourOf(nowMs), nowMs + LIMITS.days * DAY];
    const id = row?.id ?? newId();
    bytes ??= await code();
    const [{ results: [made] }] = await db.batch([
      row ? db.prepare(REVIVE).bind(day, ipHash, hour, id, nowMs, expiresAt, bytes, adjust, name, arcana) : db.prepare(INSERT).bind(day, ipHash, hour, id, content, bytes, adjust, name, nowMs, expiresAt, arcana),
      db.prepare(TAKE_TURN).bind(day, ipHash, hour, id, nowMs),
      db.prepare(TAKE_TODAY).bind(day, id, nowMs),
    ]);
    if (made) return { id, expiresAt, card: row?.card ?? 'none' };
    // No place, or another one made the same at the same moment; then the next round finds it.
    const same = await db.prepare(FIND).bind(content).first();
    const error = !(same?.expires_at > nowMs) && await limitAt(db, ipHash, nowMs);
    if (error) return { error };
  }
  throw new Error('no free id');
}

/** null for one that is not there or too old. */
export async function readShare(db, id, nowMs) {
  const row = await db.prepare('SELECT code, adjust, name, arcana, expires_at, card FROM shares WHERE id = ? AND expires_at > ?').bind(id, nowMs).first();
  return row && { code: new Uint8Array(row.code), adjust: row.adjust, name: row.name ?? anonymousName(id, row.arcana), expiresAt: row.expires_at, card: row.card };
}

/** Somebody opened it: it is kept for the full time again. Written once a day at most. */
export async function extendShare(db, id, nowMs) {
  await db.prepare('UPDATE shares SET expires_at = ?, extended_day = ? WHERE id = ? AND extended_day <> ? AND expires_at > ?')
    .bind(nowMs + LIMITS.days * DAY, dayOf(nowMs), id, dayOf(nowMs), nowMs).run();
  return (await db.prepare('SELECT expires_at FROM shares WHERE id = ?').bind(id).first())?.expires_at ?? null;
}

/**
 * Removes what is too old → the ids of the shares, 500 at most. drop: deletes the pictures of these ids, before anything forgets them. Of all: one can be left where the row knows of none.
 * When it fails, the shares with a picture wait for the next day, the rest goes on.
 * Of a share whose picture was removed the id and the hash stay, and nothing of the character: the same content must not get another picture.
 */
export async function sweepShares(db, nowMs, drop = () => {}) {
  let { results: old } = await db.prepare("SELECT id, card FROM shares WHERE expires_at <= ? AND NOT (card = 'removed' AND length(code) = 0) ORDER BY expires_at LIMIT ?").bind(nowMs, SWEEP).all();
  try {
    await drop(old.map((s) => s.id));
  } catch (err) {
    console.error('gear sweep:', err?.name ?? 'error');
    old = old.filter((s) => s.card === 'none');
  }
  const OLD = 'id IN (SELECT value FROM json_each(?)) AND expires_at <= ?';
  const ids = JSON.stringify(old.map((s) => s.id));
  const [, { results }] = await db.batch([
    db.prepare(`UPDATE shares SET code = x'', adjust = '{}', name = NULL, arcana = NULL WHERE ${OLD} AND card = 'removed'`).bind(ids, nowMs),
    db.prepare(`DELETE FROM shares WHERE ${OLD} AND card <> 'removed' RETURNING id`).bind(ids, nowMs),
    // Shared again since they were looked up: their pictures are gone.
    db.prepare("UPDATE shares SET card = 'none', card_bytes = 0 WHERE id IN (SELECT value FROM json_each(?)) AND expires_at > ? AND card <> 'removed'").bind(ids, nowMs),
    db.prepare("UPDATE usage SET n = (SELECT coalesce(sum(card_bytes), 0) FROM shares) WHERE day = 'total' AND key = 'card_bytes'"),
    db.prepare('DELETE FROM makers WHERE day < ?').bind(dayOf(nowMs)),
    db.prepare('DELETE FROM usage WHERE day < ?').bind(dayOf(nowMs - USAGE_DAYS * DAY)),
  ]);
  return results.map((r) => r.id);
}

/** What GET /api/gear/shares tells; supermogugi reads it, so its fields keep their names. */
export async function listShares(db, nowMs) {
  const { results } = await db.prepare('SELECT id, name, arcana, created_at, expires_at, card FROM shares WHERE expires_at > ? ORDER BY created_at DESC, id DESC LIMIT ?').bind(nowMs, LISTED).all();
  return {
    v: 1,
    shares: results.map((s) => ({
      id: s.id, name: s.name ?? anonymousName(s.id, s.arcana), arcana: arcanaOf(s.arcana).name, createdAt: new Date(s.created_at).toISOString(), expiresAt: new Date(s.expires_at).toISOString(),
      card: ['done', 'removed'].includes(s.card) ? s.card : 'none',
    })),
  };
}

/** What GET /api/gear/usage tells; supermogugi reads it, so its fields keep their names. */
export async function usageOf(db, nowMs) {
  const day = dayOf(nowMs);
  const { results, meta } = await db.prepare("SELECT key, n FROM usage WHERE day = ? OR day = 'total'").bind(day).all();
  const of = Object.fromEntries(results.map((r) => [r.key, r.n]));
  return {
    v: 1, day, resetsAt: new Date(startOf(day) + DAY).toISOString(),
    shares: { used: of.shares ?? 0, limit: LIMITS.today },
    cards: { renderer: 'client', done: of.card_done ?? 0, failed: of.card_failed ?? 0, skipped: of.card_skipped ?? 0 },
    browser: { usedMs: 0, limitMs: LIMITS.browserMs, exhausted: false }, // of a way to draw that is not used
    database: { bytes: meta.size_after ?? 0, limit: LIMITS.dbBytes },
    images: { bytes: of.card_bytes ?? 0, limit: LIMITS.imageBytes },
  };
}
