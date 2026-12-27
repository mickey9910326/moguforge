// The page's side of a shared gear: asks the server, knows no element of the page.
import { readAdjust } from './adjust.js';
import { VERSION } from './codec.js';
import { normalizeGear } from './normalize.js';
import { packRanks } from './ranks.js';

const API = '/api/gear/shares';
const NOTHING = { v: 1 };

/** The id in the path of a shared gear, or null. */
export const shareIdIn = (pathname) => /^\/g\/([1-9A-HJ-NP-Za-km-z]{10})\/?$/.exec(pathname)?.[1] ?? null;

/** Also of an address that was cut off or mistyped. */
export const isSharePath = (pathname) => pathname.startsWith('/g/');

/** id: of shareIdIn(). → { ok: true, code, adjust, card: whether no picture is wanted } or { ok: false, error }: gone when the server does not have it, offline when it could not be asked. */
export async function fetchShare(id, { fetch }) {
  if (id === null) return { ok: false, error: 'gone' };
  try {
    const res = await fetch(`${API}/${id}`);
    if (res.status === 404) return { ok: false, error: 'gone' };
    const { code, adjust, card } = await res.json();
    if (res.ok && typeof code === 'string') return { ok: true, code, adjust: readAdjust(adjust) ?? readAdjust(NOTHING), card: card !== false };
  } catch { /* the same as an answer that is none */ }
  return { ok: false, error: 'offline' };
}

/** The gear goes as JSON in the order of normalizeGear(), not as a code: the server has 10 ms for all of it. → { ok: true, id, url, card } or { ok: false, error }: what the server said, offline when it said nothing. The same content gets the same link from the server. */
export async function sendShare({ gear, adjust, anonymous }, { fetch }) {
  const { pets, source, name, skillRanks, ...rest } = gear;
  const sent = { ...normalizeGear(rest), v: VERSION, ...(skillRanks && { skillRanks: packRanks(skillRanks) }), ...(!anonymous && name !== undefined && { name }) };
  try {
    const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gear: sent, adjust, anonymous }) });
    const { error, id, url, card } = await res.json();
    if (res.ok && typeof url === 'string') return { ok: true, id, url, card: card !== false };
    if (!res.ok && typeof error === 'string') return { ok: false, error };
  } catch { /* the same as an answer that is none */ }
  return { ok: false, error: 'offline' };
}

/** blob: a JPEG of card-image.js. → whether it is the picture of the share now. */
export async function sendCard(id, blob, { fetch }) {
  try { return (await fetch(`${API}/${id}/card`, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: blob })).ok; } catch { return false; }
}

const ANONYMOUS = 'gear-share-anonymous';
/** Whether the player wants the name left out. storage: localStorage or null; without it nothing is remembered. */
export const anonymousChoice = (storage) => ({
  get: () => { try { return storage.getItem(ANONYMOUS) === '1'; } catch { return false; } },
  set: (on) => { try { storage.setItem(ANONYMOUS, on ? '1' : '0'); } catch { /* not remembered */ } },
});
