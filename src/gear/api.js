// HTTP API for /api/gear/*: makes and reads shared gears. docs/gear-code.md tells what is kept of a code.
import { PREFIX, VERSION } from '../../public/_shared/gear/codec.js';
import { normalizeGear } from '../../public/_shared/gear/normalize.js';
import { isPacked, packRanks } from '../../public/_shared/gear/ranks.js';
import { readAdjust } from '../../public/_shared/gear/adjust.js';
import { cleanGear } from './clean.js';
import { siteOf } from './site.js';
import { WARM } from './warm.js';
import { ID, contentOf, createShare, dayOf, extendShare, hashIp, readShare, sweepShares, usageOf } from './shares.js';

const MAX_BODY = 64 * 1024;
const MAX_ADJUST = 16 * 1024;
const FRONT = `${PREFIX}${VERSION}:`;
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' };
const STATUS = { perHour: 429, perDay: 429, today: 429, full: 503 };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const fail = (status, error) => json({ error }, status);

const deflate = async (text) => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
function toText(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The text of the body, or null when it is too long; the rest is then not read. */
async function readBody(request) {
  const told = request.headers.get('content-length');
  if (told !== null) return Number(told) > MAX_BODY ? null : request.text(); // nobody can send more than was told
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

/** What is kept of the gear in a request, made anew field by field, or null when it is none. */
function keptOf({ gear: sent, anonymous }) {
  if (typeof sent !== 'object' || sent?.v !== VERSION) return null;
  let gear;
  try { gear = cleanGear(normalizeGear(sent), { anonymous }); } catch { return null; }
  // normalizeGear() has read the short form of the ranks, so it is right; only a list without a rank is of no use.
  if (gear.skillRanks) gear.skillRanks = isPacked(sent.skillRanks) ? Object.fromEntries(Object.entries(sent.skillRanks).filter(([, steps]) => steps.length)) : packRanks(gear.skillRanks);
  return gear;
}

/** The order in which things were ticked does not matter, so it must not make another content. */
const unordered = (adjust) => ({
  ...adjust,
  ...Object.fromEntries(['buffs', 'dolls', 'unmet'].filter((k) => adjust[k]).map((k) => [k, adjust[k].toSorted()])),
  trial: adjust.trial.toSorted((a, b) => (a.id < b.id ? -1 : 1)),
});

/** All of a new share that needs no other part of the world: { kept: the gear as text, adjust: text, content: what contentOf() is asked for, name }, or { error }. */
function readyOf(text) {
  const body = parse(text);
  const adjust = readAdjust(body?.adjust);
  const gear = typeof body?.anonymous === 'boolean' && adjust && keptOf(body);
  if (!gear) return { error: [400, 'bad'] };
  const kept = JSON.stringify(gear);
  const changes = JSON.stringify(adjust);
  if (new TextEncoder().encode(changes).length > MAX_ADJUST) return { error: [413, 'tooBig'] };
  return { kept, adjust: changes, content: `${kept}\n${JSON.stringify(unordered(adjust))}`, name: gear.name ?? null };
}

// While the worker starts, see warm.js. More rounds do not help.
for (let i = 0; i < 3; i++) { readyOf(JSON.stringify(WARM)); dayOf(i); }

async function make(request, env, nowMs, site) {
  const text = await readBody(request);
  if (text === null) return fail(413, 'tooBig');
  const ready = readyOf(text);
  if (ready.error) return fail(...ready.error);

  if (!env.GEAR_HASH_KEY) throw new Error('no GEAR_HASH_KEY');
  const ipHash = await hashIp(env.GEAR_HASH_KEY, request.headers.get('cf-connecting-ip') ?? '', dayOf(nowMs));
  const made = await createShare(env.GEAR_DB, { content: await contentOf(ready.content), code: () => deflate(ready.kept), adjust: ready.adjust, name: ready.name, ipHash, nowMs });
  if (made.error) return fail(STATUS[made.error], made.error);
  return json({ id: made.id, url: `${site}/g/${made.id}`, expiresAt: made.expiresAt }, 201);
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
  const site = siteOf(url);
  if (!site) return fail(404, 'not found');
  const [kind, id, ...more] = url.pathname.replace(/^\/api\/gear\//, '').split('/');
  const { method } = request;
  if (kind === 'usage' && id === undefined) {
    if (method !== 'GET') return fail(405, 'method');
    return await isKey(request.headers.get('x-usage-key'), env.GEAR_USAGE_KEY) ? json(await usageOf(env.GEAR_DB, nowMs)) : fail(403, 'key');
  }
  if (kind !== 'shares' || more.length) return fail(404, 'not found');
  if (id === undefined) return method === 'POST' ? make(request, env, nowMs, site) : fail(405, 'method');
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
