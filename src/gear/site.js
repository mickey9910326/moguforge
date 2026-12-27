// Where shared gears are: the new host only, not the old one and not workers.dev, which answer with the same worker.
const SITE = 'https://mabinogi.moguforge.com';
const LOCAL = ['localhost', '127.0.0.1'];

/** The origin of the links of a share for this address, or null where there are none. On the computer it is developed on, that computer. */
export function siteOf({ hostname, origin }) {
  if (hostname === new URL(SITE).hostname) return SITE;
  return LOCAL.includes(hostname) ? origin : null;
}
