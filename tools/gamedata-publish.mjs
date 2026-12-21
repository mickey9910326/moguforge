// Usage: node tools/gamedata-publish.mjs <outDir>
// Env: CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, CF_PURGE_TOKEN, CF_ZONE_ID
//      optional R2_BUCKET (default mabires), GAMEDATA_BASE (default https://mabires.moguforge.com/),
//      PINNED=true to mark a rollback so the daily run leaves it alone
import { r2Store } from './gamedata/s3.mjs';
import { publish, makePurge, makeVerify } from './gamedata/publish.mjs';

const outDir = process.argv[2];
const need = ['CLOUDFLARE_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'CF_PURGE_TOKEN', 'CF_ZONE_ID'];
const missing = need.filter((k) => !process.env[k]);
if (!outDir || missing.length) {
  console.error(`usage: gamedata-publish.mjs <outDir>${missing.length ? `\nmissing env: ${missing.join(', ')}` : ''}`);
  process.exit(2);
}
const env = process.env;
const store = r2Store({
  accountId: env.CLOUDFLARE_ACCOUNT_ID, keyId: env.R2_ACCESS_KEY_ID, secret: env.R2_SECRET_ACCESS_KEY,
  bucket: env.R2_BUCKET || 'mabires',
});
const res = await publish(store, outDir, {
  base: env.GAMEDATA_BASE || 'https://mabires.moguforge.com/',
  purge: makePurge({ zoneId: env.CF_ZONE_ID, token: env.CF_PURGE_TOKEN }),
  verify: makeVerify(),
  pinned: env.PINNED === 'true',
});
console.log(`uploaded ${res.uploadedImages} images, purged ${res.purgedUrls.length} URLs, deleted dirs: ${res.deletedDirs.join(', ') || 'none'}`);
