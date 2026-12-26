// Game data published by tools/gamedata-publish.mjs on mabires.moguforge.com.
export const BASE = 'https://mabires.moguforge.com/';
export const REGION = 'tw';
export const KINDS = ['inv', 'skill', 'charactercondition', 'title', 'ogham', 'arcana', 'astrologisteffect', 'astrologistcard', 'astrologistcardtype', 'specialization'];

async function getJson(fetchFn, url) {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`gamedata: HTTP ${res.status} for ${url}`);
  return res.json();
}

export function createGamedata({ fetchFn = (...a) => fetch(...a), base = BASE, region = REGION } = {}) {
  const cache = new Map();
  // Cache the promise so concurrent callers share one request; drop it on failure so a retry refetches.
  const once = (key, load) => {
    if (!cache.has(key)) cache.set(key, load().catch((e) => { cache.delete(key); throw e; }));
    return cache.get(key);
  };
  const latest = () => once('latest', () => getJson(fetchFn, `${base}gamedata/${region}/latest.json`));
  const table = (name) => once(`table:${name}`, async () => getJson(fetchFn, `${base}${(await latest()).dir}${name}.json`));
  const imageUrl = (kind, id) => {
    if (!KINDS.includes(kind)) throw new Error(`gamedata: unknown image kind ${kind}`);
    return `${base}${kind}image/${region}/${id}/${id}.png`;
  };
  return { latest, table, imageUrl };
}

const shared = createGamedata();
export const { latest, table, imageUrl } = shared;
