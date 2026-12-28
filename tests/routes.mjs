export const HOST = 'mabinogi.elden-mogu.com';
// The site is served on both hosts: the old one stays forever (shipped mogugi builds call it),
// the new one is the brand domain. Each host's routes must sit in that host's own zone.
export const NEW_HOST = 'mabinogi.moguforge.com';
export const HOSTS = [HOST, NEW_HOST];
export const zoneOf = (host) => host.split('.').slice(-2).join('.');

// Pages owned as a prefix (one `/x*` route) instead of exact paths. An exact route never matches
// a URL with a query string, and the tunnel redirects only the older pages' ?query away, so a
// shared /drops/?fbclid=… link fell through to the tunnel's 404. The tunnel has nothing under these.
const PREFIX_PAGES = new Set(['/drops/', '/gear/', '/starchart/', '/music/', '/healing/']);

// The Worker may only own the site's own pages (with and without the trailing
// slash) plus /_shared/* and /api/drops/*, and on the new host the shared gears; everything else on the host belongs to the tunnel.
export function expectedRoutes(pagePaths, hosts = [HOST]) {
  const set = new Set();
  for (const host of hosts) {
    set.add(`${host}/_shared/*`);
    set.add(`${host}/api/drops/*`);
    if (host === NEW_HOST) { set.add(`${host}/api/gear/*`); set.add(`${host}/g/*`); }
    for (const p of pagePaths) {
      if (PREFIX_PAGES.has(p)) { set.add(`${host}${p.slice(0, -1)}*`); continue; }
      set.add(host + p);
      if (p !== '/' && p.endsWith('/')) set.add(host + p.slice(0, -1));
    }
  }
  return set;
}

export function routeProblems(routes, pagePaths, hosts = [HOST]) {
  const problems = [];
  const expected = expectedRoutes(pagePaths, hosts);
  const seen = new Set();
  for (const r of routes) {
    const pattern = typeof r === 'string' ? r : r.pattern;
    if (typeof r === 'object' && r.custom_domain) problems.push(`custom_domain not allowed: ${pattern}`);
    if (!expected.has(pattern)) problems.push(`unexpected route: ${pattern}`);
    if (typeof r === 'object' && r.zone_name && r.zone_name !== zoneOf(pattern.split('/')[0])) problems.push(`wrong zone for ${pattern}: ${r.zone_name}`);
    seen.add(pattern);
  }
  for (const e of expected) if (!seen.has(e)) problems.push(`missing route: ${e}`);
  return problems;
}
