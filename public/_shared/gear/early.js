// Asks for the game data while page.js is still loading, where the page is sure to need it. gamedata.js keeps the requests, so page.js gets the same ones.
import { table } from '../gamedata.js';
import { TABLES } from './data.js';
import { DOLL_TABLES } from './extra-data.js';

/** /gear/ alone waits for a code, so it must not cost a visitor the data. */
export const isSure = ({ pathname, hash }) => /^\/(music|healing|g)\//.test(pathname) || hash.includes('mogugi-gear:');

if (globalThis.location && isSure(location)) {
  for (const name of [...TABLES, ...DOLL_TABLES]) table(name).catch(() => {}); // page.js asks again and tells of it
}
