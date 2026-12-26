// `mogugi-gear:<version>:<base64url(deflate-raw(JSON))>`; docs/gear-code.md describes the format for other programs.
// The prefix is the name of the format, whichever program made the code. Version 1 can still be read; new codes are version 2.
import { normalizeGear } from './normalize.js';

export const PREFIX = 'mogugi-gear:';
export const VERSION = 2;
const READABLE = [1, 2];
export const MAX_TEXT = 1_048_576;
export const MAX_JSON = 2_097_152;
const MAX_RETRIES = 8;

export const ERROR_TEXT = {
  notGear: '這不是裝備代碼，請確認有從 mogugi-gear: 開始整段複製',
  broken: '內容不完整，可能少複製了結尾',
  newer: '這份代碼的格式比較新，請重新整理頁面後再試',
  tooBig: '內容太大，不像是裝備代碼',
};
// When several prefixes fail, report the most specific error.
const RANK = { notGear: 0, broken: 1, tooBig: 2, newer: 3 };

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s) {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b + '='.repeat((4 - (b.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

/** Writes the newest version, whichever one the gear was read from; the gear is one normalizeGear() made. */
export async function encodeGear(gear) {
  const stream = new Blob([JSON.stringify({ ...gear, v: VERSION })]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return `${PREFIX}${VERSION}:${toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()))}`;
}

// Stops at MAX_JSON so a tiny code cannot expand without limit.
async function inflate(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    total += value.length;
    if (total > MAX_JSON) {
      await reader.cancel().catch(() => {});
      throw new Error('tooBig');
    }
    text += decoder.decode(value, { stream: true });
  }
}

const fail = (error) => ({ ok: false, error });

async function decodeToken(token, version) {
  let gear;
  try {
    gear = JSON.parse(await inflate(fromBase64Url(token)));
  } catch (e) {
    return fail(e.message === 'tooBig' ? 'tooBig' : 'broken');
  }
  if (typeof gear !== 'object' || gear === null || gear.v !== version) return fail('broken');
  try {
    return { ok: true, gear: normalizeGear(gear) };
  } catch {
    return fail('broken');
  }
}

// Whitespace may be a wrapped line or the end of the code, so on 'broken' retry cut at each gap.
async function decodeAt(rest) {
  const front = /^(\d+):/.exec(rest);
  if (!front) return fail('notGear');
  const version = Number(front[1]);
  if (!READABLE.includes(version)) return fail(version > VERSION ? 'newer' : 'notGear');
  const parts = /^[\w\s-]*/.exec(rest.slice(front[0].length))[0].split(/\s+/).filter(Boolean);
  const cuts = parts.map((_, i) => i + 1);
  const tries = new Set([parts.length, ...cuts.slice(0, 4), ...cuts.slice(-5).reverse()]);
  let last = fail('broken');
  for (const n of tries) {
    last = await decodeToken(parts.slice(0, n).join(''), version);
    if (last.ok || last.error !== 'broken') return last;
  }
  return last;
}

/**
 * The code in the # of a link, https://…/gear/#mogugi-gear:2:…, as text for decodeGear(); null when the # is something else.
 * Some programs percent-encode what follows the #.
 */
export function codeInHash(hash) {
  const raw = hash.replace(/^#/, '');
  let text;
  try { text = decodeURIComponent(raw); } catch { text = raw.replace(/%3A/gi, ':'); }
  return text.trimStart().startsWith(PREFIX) ? text : null;
}

export async function decodeGear(text) {
  if (text.length > MAX_TEXT) return fail('tooBig');
  let best = fail('notGear');
  // Chatter may mention the prefix too; the real code is usually the last one.
  let at = text.lastIndexOf(PREFIX);
  for (let i = 0; at >= 0 && i < MAX_RETRIES; i++) {
    const r = await decodeAt(text.slice(at + PREFIX.length));
    if (r.ok) return r;
    if (RANK[r.error] > RANK[best.error]) best = r;
    at = at > 0 ? text.lastIndexOf(PREFIX, at - 1) : -1;
  }
  return best;
}
