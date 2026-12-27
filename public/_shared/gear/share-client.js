// The page's side of a shared gear: asks the server, knows no element of the page.
import { readAdjust } from './adjust.js';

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
