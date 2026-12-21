// Publishes an export directory (see export.mjs) to a store such as r2Store.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { compareTags } from './tags.mjs';

const SAFE_KEY = /^[a-z0-9][a-z0-9._/-]*$/;
const IMMUTABLE = 'public, max-age=31536000, immutable';
const SHORT = 'public, max-age=300';
const IMAGE = 'public, max-age=86400';
const JSON_TYPE = 'application/json; charset=utf-8';
const DIR = /^v(\d+(?:\.\d+)?)-s(\d+)$/;

const sha256 = (b) => createHash('sha256').update(b).digest('hex');

function checkKey(key) {
  if (!SAFE_KEY.test(key) || key.includes('..')) throw new Error(`unsafe key: ${key}`);
  return key;
}

async function pool(items, n, fn) {
  let i = 0;
  const worker = async () => { while (i < items.length) { const item = items[i++]; await fn(item); } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
}

export async function publish(store, outDir, {
  purge, verify, base = 'https://mabires.moguforge.com/', keep = 2, concurrency = 16, now = () => new Date(),
  notesPage = readFileSync(new URL('./index.html', import.meta.url)), pinned = false,
} = {}) {
  const regions = readdirSync(join(outDir, 'gamedata'));
  if (regions.length !== 1) throw new Error(`expected one region in ${outDir}/gamedata, found ${regions.join(',')}`);
  const region = regions[0];
  const local = (key) => readFileSync(join(outDir, key));
  const latest = JSON.parse(local(`gamedata/${region}/latest.json`));
  const dirPrefix = checkKey(latest.dir);
  const dir = dirPrefix.split('/')[2];
  const manifestBuf = local(`${dirPrefix}manifest.json`);
  const manifest = JSON.parse(manifestBuf);
  const imagesBuf = local(`gamedata/${region}/images.json`);
  const images = JSON.parse(imagesBuf);

  // Validate every key and decide what to do before writing anything.
  const tagOf = (d) => `${region}-v${DIR.exec(d)[1]}`;
  const dirsBefore = [...new Set((await store.list(`gamedata/${region}/`)).map((k) => k.split('/')[2]).filter((d) => DIR.test(d ?? '')))];
  // A rollback (a newer version is already up) keeps the newest images, as the spec says.
  const rollback = dirsBefore.some((d) => d !== dir && compareTags(tagOf(d), latest.tag) > 0);
  const uploads = [];
  const changed = [];
  const remoteBuf = await store.get(`gamedata/${region}/images.json`);
  const remote = remoteBuf ? JSON.parse(remoteBuf) : {};
  for (const [kindImage, ids] of Object.entries(rollback ? {} : images)) {
    for (const [id, hash] of Object.entries(ids)) {
      const key = checkKey(`${kindImage}/${region}/${id}/${id}.png`);
      const before = remote[kindImage]?.[id];
      if (before === hash) continue;
      uploads.push(key);
      if (before) changed.push(key);
    }
  }
  const tableKeys = Object.values(manifest.tables).map((t) => checkKey(`${dirPrefix}${t.file}`));
  // Published dirs never change. Same manifest = same build (retry or rollback): reuse it.
  // No manifest = an earlier run died mid-upload; nothing ever pointed at it, so clear it.
  const existing = await store.list(dirPrefix);
  let reuse = false;
  if (existing.length) {
    const remoteManifest = await store.get(`${dirPrefix}manifest.json`);
    if (remoteManifest && Buffer.from(remoteManifest).equals(manifestBuf)) reuse = true;
    else if (remoteManifest) throw new Error(`version directory already exists with different content: ${dirPrefix}`);
    else await store.del(existing);
  }

  // Changed-image URLs must survive a failed purge: once images.json is replaced, a re-run no longer
  // sees them as changed. Park them in purge-pending.json (merged with any left by an earlier run)
  // and delete that file only after the purge succeeds.
  const pendingKey = `gamedata/${region}/purge-pending.json`;
  const pendingBuf = await store.get(pendingKey);
  const pending = [...new Set([...(pendingBuf ? JSON.parse(pendingBuf) : []), ...changed])];
  if (changed.length) await store.put(pendingKey, JSON.stringify(pending), { 'Content-Type': JSON_TYPE, 'Cache-Control': 'no-store' });

  // 1-2. images, then the image index.
  await pool(uploads, concurrency, (key) => store.put(key, local(key), { 'Content-Type': 'image/png', 'Cache-Control': IMAGE }));
  if (!rollback) await store.put(`gamedata/${region}/images.json`, imagesBuf, { 'Content-Type': JSON_TYPE, 'Cache-Control': SHORT });

  // 3. tables, manifest last.
  if (!reuse) {
    await pool(tableKeys, concurrency, (key) => store.put(key, local(key), {
      'Content-Type': JSON_TYPE, 'Content-Encoding': 'gzip', 'Cache-Control': IMMUTABLE,
    }));
    await store.put(`${dirPrefix}manifest.json`, manifestBuf, { 'Content-Type': JSON_TYPE, 'Cache-Control': IMMUTABLE });
  }

  // 4. read back and check what readers will get.
  const back = JSON.parse(await store.get(`${dirPrefix}manifest.json`));
  for (const [name, t] of Object.entries(back.tables)) {
    // HTTP clients may already have undone Content-Encoding: gzip.
    const body = await store.get(`${dirPrefix}${t.file}`);
    const json = body && body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body) : body;
    if (!json || sha256(json) !== t.sha256) throw new Error(`sha256 mismatch after upload: ${name}`);
  }

  await store.put('index.html', notesPage, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': SHORT });

  // 5. switch readers over.
  const latestBody = JSON.stringify({ ...latest, published_at: now().toISOString(), pinned: Boolean(pinned) }, null, 1);
  await store.put(`gamedata/${region}/latest.json`, latestBody, { 'Content-Type': JSON_TYPE, 'Cache-Control': SHORT });

  // 6-7. purge and check from outside.
  const purgedUrls = [`gamedata/${region}/latest.json`, ...(rollback ? [] : [`gamedata/${region}/images.json`]), 'index.html', ...pending].map((k) => base + k);
  await purge(purgedUrls);
  if (pendingBuf || changed.length) await store.del([pendingKey]);
  await verify(`${base}gamedata/${region}/latest.json`, latestBody);

  // 8. retention: the live dir plus the newest `keep` others. Images are never deleted.
  const all = await store.list(`gamedata/${region}/`);
  const dirs = [...new Set(all.map((k) => k.split('/')[2]).filter((d) => DIR.test(d ?? '')))];
  // Only complete dirs (with manifest.json) count toward `keep`; leftovers of failed runs are dropped.
  const complete = (d) => all.includes(`gamedata/${region}/${d}/manifest.json`);
  const others = dirs.filter((d) => d !== dir && complete(d))
    .sort((a, b) => compareTags(tagOf(b), tagOf(a)) || Number(DIR.exec(b)[2]) - Number(DIR.exec(a)[2]));
  const deletedDirs = [...others.slice(keep), ...dirs.filter((d) => d !== dir && !complete(d))];
  const doomed = all.filter((k) => deletedDirs.includes(k.split('/')[2]));
  if (doomed.length) await store.del(doomed);

  return { uploadedImages: uploads.length, purgedUrls, deletedDirs };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function makePurge({ zoneId, token, fetchFn = fetch, batch = 30, retries = 5, wait = sleep }) {
  return async (urls) => {
    for (let i = 0; i < urls.length; i += batch) {
      for (let attempt = 1; ; attempt++) {
        const res = await fetchFn(`https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ files: urls.slice(i, i + batch) }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.success) break;
        // Rate limit (1,200 calls / 5 min) or a transient error: back off and retry the same batch.
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          const after = Number(res.headers?.get?.('retry-after'));
          await wait(after > 0 ? after * 1000 : 2000 * 2 ** (attempt - 1));
          continue;
        }
        throw new Error(`purge failed: HTTP ${res.status} ${JSON.stringify(json.errors ?? json)}`);
      }
    }
  };
}

export function makeVerify({ fetchFn = fetch, origin = 'https://example.com', attempts = 3, wait = sleep } = {}) {
  // With Origin first, so the edge never caches an origin-less (no CORS header) copy because of us.
  // Retries cover purge propagation delay right after the purge call returns.
  const once = async (url, expected) => {
    for (const headers of [{ Origin: origin }, {}]) {
      const res = await fetchFn(url, { headers, cache: 'no-store' });
      const text = await res.text();
      if (!res.ok) throw new Error(`verify ${url}: HTTP ${res.status}`);
      if (text !== expected) throw new Error(`verify ${url}: content differs from what was published`);
      if (headers.Origin && res.headers.get('access-control-allow-origin') !== '*') {
        throw new Error(`verify ${url}: CORS header is ${res.headers.get('access-control-allow-origin')}, expected *`);
      }
    }
  };
  return async (url, expected) => {
    for (let attempt = 1; ; attempt++) {
      try { return await once(url, expected); } catch (e) {
        if (attempt >= attempts) throw e;
        await wait(2000);
      }
    }
  };
}
