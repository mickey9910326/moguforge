// HTTP API for /api/gear/*: makes and reads shared gears. docs/gear-code.md tells what is kept of a code.
import { PREFIX, VERSION, decodeGear, encodeGear } from '../../public/_shared/gear/codec.js';
import { readAdjust } from '../../public/_shared/gear/adjust.js';
import { cleanGear } from './clean.js';
import { ID, contentOf, createShare, dayOf, extendShare, hashIp, readShare, sweepShares, usageOf } from './shares.js';

const OLD_HOST = 'mabinogi.elden-mogu.com';
const MAX_BODY = 64 * 1024;
const MAX_ADJUST = 16 * 1024;
const FRONT = `${PREFIX}${VERSION}:`;
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' };
const STATUS = { perHour: 429, perDay: 429, today: 429, full: 503 };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const fail = (status, error) => json({ error }, status);

const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
function toText(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The text of the body, or null when it is too long; the rest is then not read. */
async function readBody(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let [total, text] = [0, ''];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    total += value.length;
    if (total > MAX_BODY) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

/** The order in which things were ticked does not matter, so it must not make another content. */
const unordered = (adjust) => ({
  ...adjust,
  ...Object.fromEntries(['buffs', 'dolls', 'unmet'].filter((k) => adjust[k]).map((k) => [k, adjust[k].toSorted()])),
  trial: adjust.trial.toSorted((a, b) => (a.id < b.id ? -1 : 1)),
});

async function make(request, env, nowMs) {
  const text = await readBody(request);
  if (text === null) return fail(413, 'tooBig');
  const body = parse(text);
  const adjust = readAdjust(body?.adjust);
  if (typeof body?.code !== 'string' || typeof body.anonymous !== 'boolean' || !adjust) return fail(400, 'bad');
  const read = await decodeGear(body.code);
  if (!read.ok) return read.error === 'tooBig' ? fail(413, 'tooBig') : fail(400, 'bad');
  const gear = cleanGear(read.gear, body);
  const code = toBytes((await encodeGear(gear)).slice(FRONT.length));
  const changes = JSON.stringify(adjust);
  if (code.length > MAX_BODY || new TextEncoder().encode(changes).length > MAX_ADJUST) return fail(413, 'tooBig');

  if (!env.GEAR_HASH_KEY) throw new Error('no GEAR_HASH_KEY');
  const ipHash = await hashIp(env.GEAR_HASH_KEY, request.headers.get('cf-connecting-ip') ?? '', dayOf(nowMs));
  const made = await createShare(env.GEAR_DB, { content: await contentOf([{ ...gear, v: VERSION }, unordered(adjust)]), code, adjust: changes, name: gear.name ?? null, ipHash, nowMs });
  if (made.error) return fail(STATUS[made.error], made.error);
  return json({ id: made.id, url: `${new URL(request.url).origin}/g/${made.id}`, expiresAt: made.expiresAt }, 201);
}

async function read(env, id, nowMs, peek) {
  const share = await readShare(env.GEAR_DB, id, nowMs);
  if (!share) return fail(404, 'gone');
  let { expiresAt } = share;
  if (!peek) {
    try { expiresAt = await extendShare(env.GEAR_DB, id, nowMs); } catch (err) { console.error('gear extend:', err?.name ?? 'error'); } // it can be read all the same
  }
  return json({ code: FRONT + toText(share.code), adjust: JSON.parse(share.adjust), expiresAt });
}

const digest = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
/** Hashes are compared to the end, so the time tells nothing about the key. */
async function isKey(given, key) {
  if (!key || !given) return false;
  const [a, b] = await Promise.all([digest(given), digest(key)]);
  return a.reduce((n, byte, i) => n | (byte ^ b[i]), 0) === 0;
}

async function route(request, env, nowMs) {
  const url = new URL(request.url);
  if (url.hostname === OLD_HOST) return fail(404, 'not found');
  const [kind, id, ...more] = url.pathname.replace(/^\/api\/gear\//, '').split('/');
  const { method } = request;
  if (kind === 'usage' && id === undefined) {
    if (method !== 'GET') return fail(405, 'method');
    return await isKey(request.headers.get('x-usage-key'), env.GEAR_USAGE_KEY) ? json(await usageOf(env.GEAR_DB, nowMs)) : fail(403, 'key');
  }
  if (kind !== 'shares' || more.length) return fail(404, 'not found');
  if (id === undefined) return method === 'POST' ? make(request, env, nowMs) : fail(405, 'method');
  if (!ID.test(id)) return fail(404, 'gone');
  return method === 'GET' ? read(env, id, nowMs, url.searchParams.has('peek')) : fail(405, 'method');
}

export async function handleGear(request, env, ctx, { now = Date.now } = {}) {
  try {
    return await route(request, env, now());
  } catch (err) {
    console.error('gear api:', err?.name ?? 'error'); // not the message: it can hold what was asked for
    return fail(503, 'unavailable');
  }
}

/** Once a day, by the clock of wrangler.jsonc. */
export const sweep = (env, nowMs) => sweepShares(env.GEAR_DB, nowMs);
