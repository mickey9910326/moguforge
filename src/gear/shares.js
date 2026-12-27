// The database of shared gears: who may make one, how long it is kept, and what was used today. Days are those of UTC.
// Every limit is taken with one statement, so that several at once cannot all take the last place.
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const ID_LENGTH = 10;
export const ID = /^[1-9A-HJ-NP-Za-km-z]{10}$/;
const SWEEP = 500;
const USAGE_DAYS = 31;

export const LIMITS = { perHour: 10, perDay: 30, today: 300, dbBytes: 450_000_000, imageBytes: 3_000_000_000, browserMs: 600_000, days: 180 };

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const startOf = (day) => Date.parse(`${day}T00:00:00Z`);
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const encoder = new TextEncoder();
const digest = async (text) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));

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

/** One turn of an address: null, or the limit it is at. */
async function takeTurn(db, ipHash, nowMs) {
  const [day, hour] = [dayOf(nowMs), new Date(nowMs).getUTCHours()];
  const { results: [taken] } = await db.prepare(`INSERT INTO makers (day, ip_hash, hour, n)
    SELECT ?1, ?2, ?3, 1 WHERE (SELECT coalesce(sum(n), 0) FROM makers WHERE day = ?1 AND ip_hash = ?2) < ?4
    ON CONFLICT DO UPDATE SET n = n + 1 WHERE n < ?5 RETURNING n`).bind(day, ipHash, hour, LIMITS.perDay, LIMITS.perHour).all();
  if (taken) return null;
  const now = await db.prepare('SELECT n FROM makers WHERE day = ? AND ip_hash = ? AND hour = ?').bind(day, ipHash, hour).first();
  return now?.n >= LIMITS.perHour ? 'perHour' : 'perDay';
}

async function takeToday(db, nowMs) {
  const { results: [taken] } = await db.prepare(`INSERT INTO usage (day, key, n) VALUES (?, 'shares', 1)
    ON CONFLICT DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n`).bind(dayOf(nowMs), LIMITS.today).all();
  return Boolean(taken);
}

const giveBack = (db, ipHash, nowMs) => db.prepare('UPDATE makers SET n = n - 1 WHERE day = ? AND ip_hash = ? AND hour = ?').bind(dayOf(nowMs), ipHash, new Date(nowMs).getUTCHours()).run();

/** share: { code: bytes, adjust: text, name: text or null, ipHash, nowMs } → { id, key, expiresAt }, or { error }: perHour, perDay, today, full. */
export async function createShare(db, { code, adjust, name, ipHash, nowMs }) {
  const { meta } = await db.prepare('SELECT 1 AS x').all();
  if (meta.size_after >= LIMITS.dbBytes) return { error: 'full' };
  const error = await takeTurn(db, ipHash, nowMs);
  if (error) return { error };
  if (!await takeToday(db, nowMs)) {
    await giveBack(db, ipHash, nowMs);
    return { error: 'today' };
  }
  const key = hex(crypto.getRandomValues(new Uint8Array(24)));
  const deleteHash = await digest(key);
  const expiresAt = nowMs + LIMITS.days * DAY;
  for (let i = 0; i < 3; i++) {
    const id = newId();
    const { meta: { changes } } = await db.prepare(`INSERT INTO shares (id, code, adjust, name, created_at, expires_at, extended_day, delete_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`).bind(id, code, adjust, name, nowMs, expiresAt, dayOf(nowMs), deleteHash).run();
    if (changes) return { id, key, expiresAt };
  }
  throw new Error('no free id');
}

/** null for one that is not there or too old. */
export async function readShare(db, id, nowMs) {
  const row = await db.prepare('SELECT code, adjust, name, expires_at, card FROM shares WHERE id = ? AND expires_at > ?').bind(id, nowMs).first();
  return row && { code: new Uint8Array(row.code), adjust: row.adjust, name: row.name, expiresAt: row.expires_at, card: row.card };
}

/** Somebody opened it: it is kept for the full time again. Written once a day at most. */
export async function extendShare(db, id, nowMs) {
  await db.prepare('UPDATE shares SET expires_at = ?, extended_day = ? WHERE id = ? AND extended_day <> ? AND expires_at > ?')
    .bind(nowMs + LIMITS.days * DAY, dayOf(nowMs), id, dayOf(nowMs), nowMs).run();
  return (await db.prepare('SELECT expires_at FROM shares WHERE id = ?').bind(id).first())?.expires_at ?? null;
}

export async function removeShare(db, id, key) {
  const { meta } = await db.prepare('DELETE FROM shares WHERE id = ? AND delete_hash = ?').bind(id, await digest(key)).run();
  return meta.changes > 0;
}

/** Removes what is too old → the ids of the shares, 500 at most. */
export async function sweepShares(db, nowMs) {
  const { results } = await db.prepare('DELETE FROM shares WHERE id IN (SELECT id FROM shares WHERE expires_at <= ? ORDER BY expires_at LIMIT ?) RETURNING id').bind(nowMs, SWEEP).all();
  await db.batch([
    db.prepare('DELETE FROM makers WHERE day < ?').bind(dayOf(nowMs)),
    db.prepare('DELETE FROM usage WHERE day < ?').bind(dayOf(nowMs - USAGE_DAYS * DAY)),
  ]);
  return results.map((r) => r.id);
}

/** What GET /api/gear/usage tells; supermogugi reads it, so its fields keep their names. */
export async function usageOf(db, nowMs) {
  const day = dayOf(nowMs);
  const { results, meta } = await db.prepare('SELECT key, n FROM usage WHERE day = ?').bind(day).all();
  const of = Object.fromEntries(results.map((r) => [r.key, r.n]));
  return {
    v: 1, day, resetsAt: new Date(startOf(day) + DAY).toISOString(),
    shares: { used: of.shares ?? 0, limit: LIMITS.today },
    cards: { renderer: 'off', done: 0, failed: 0, skipped: 0 },
    browser: { usedMs: 0, limitMs: LIMITS.browserMs, exhausted: false },
    database: { bytes: meta.size_after ?? 0, limit: LIMITS.dbBytes },
    images: { bytes: 0, limit: LIMITS.imageBytes },
  };
}
