// The page's side of a shared gear: asks the server, knows no element of the page.
import { readAdjust } from './adjust.js';
import { encodeGear } from './codec.js';

const API = '/api/gear/shares';
const NOTHING = { v: 1 };

/** The id in the path of a shared gear, or null. */
export const shareIdIn = (pathname) => /^\/g\/([1-9A-HJ-NP-Za-km-z]{10})\/?$/.exec(pathname)?.[1] ?? null;

/** → { ok: true, code, adjust } or { ok: false, error }: gone when the server does not have it, offline when it could not be asked. */
export async function fetchShare(id, { fetch }) {
  try {
    const res = await fetch(`${API}/${id}`);
    if (res.status === 404) return { ok: false, error: 'gone' };
    const { code, adjust } = await res.json();
    if (res.ok && typeof code === 'string') return { ok: true, code, adjust: readAdjust(adjust) ?? readAdjust(NOTHING) };
  } catch { /* the same as an answer that is none */ }
  return { ok: false, error: 'offline' };
}

const LIST = 'gear-shares';
const ANONYMOUS = 'gear-share-anonymous';
const MOST = 50;
const isKept = (s) => typeof s?.hash === 'string' && typeof s.id === 'string' && typeof s.url === 'string' && typeof s.key === 'string';

async function hashOf(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value))));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * The shares this browser made, with the keys that remove them; there is no login. storage: localStorage or null; without it they are known until the page is left.
 * share({ gear, adjust, anonymous }) → { ok: true, id, url, canRemove } or { ok: false, error }, the same link for the same again. remove(id) → whether it is gone.
 */
export function createShares({ fetch, storage }) {
  const memory = {};
  const load = (key) => { try { return storage.getItem(key) ?? memory[key] ?? null; } catch { return memory[key] ?? null; } };
  const save = (key, text) => { memory[key] = text; try { storage.setItem(key, text); } catch { /* until the page is left */ } };
  const list = () => { try { const all = JSON.parse(load(LIST)); return Array.isArray(all) ? all.filter(isKept) : []; } catch { return []; } };
  const forget = (id) => save(LIST, JSON.stringify(list().filter((s) => s.id !== id)));
  /** true or false, or null when the server did not say. */
  const isThere = async (id) => {
    try {
      const { status } = await fetch(`${API}/${id}?peek=1`);
      return status === 200 ? true : status === 404 ? false : null;
    } catch { return null; }
  };
  const told = ({ id, url }) => ({ ok: true, id, url, canRemove: true });

  async function share({ gear, adjust, anonymous }) {
    const { pets, name, ...rest } = gear;
    const sent = anonymous || name === undefined ? rest : { ...rest, name };
    const hash = await hashOf([sent, adjust, anonymous]);
    const known = list().find((s) => s.hash === hash);
    if (known) {
      const there = await isThere(known.id);
      if (there === null) return { ok: false, error: 'offline' };
      if (there) return told(known);
      forget(known.id);
    }
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: await encodeGear(sent), adjust, anonymous }) });
      const { error, id, url, key } = await res.json();
      if (!res.ok) return { ok: false, error: typeof error === 'string' ? error : 'offline' };
      const made = { hash, id, url, key };
      if (!isKept(made)) return { ok: false, error: 'offline' };
      save(LIST, JSON.stringify([...list(), made].slice(-MOST)));
      return told(made);
    } catch {
      return { ok: false, error: 'offline' };
    }
  }

  async function remove(id) {
    const known = list().find((s) => s.id === id);
    if (!known) return false;
    try {
      const { status } = await fetch(`${API}/${id}`, { method: 'DELETE', headers: { 'x-share-key': known.key } });
      if (status !== 204 && await isThere(id) !== false) return false;
    } catch { return false; }
    forget(id);
    return true;
  }

  return { share, remove, anonymous: { get: () => load(ANONYMOUS) === '1', set: (on) => save(ANONYMOUS, on ? '1' : '0') } };
}
