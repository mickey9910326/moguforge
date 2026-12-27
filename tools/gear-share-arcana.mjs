// Finds the arcana of shares made before the database kept it (migrations-gear/0002). Prints the SQL that fills it in, and writes nothing itself.
//   npx wrangler d1 execute moguforge-gear --remote --json --command "SELECT id, hex(code) AS code FROM shares WHERE arcana IS NULL AND length(code) > 0" | node tools/gear-share-arcana.mjs > arcana.sql
//   npx wrangler d1 execute moguforge-gear --remote --file arcana.sql
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { arcanaIdOf } from '../src/gear/clean.js';
import { ID } from '../src/gear/shares.js';

/** exported: what wrangler prints with --json → { updates: lines of SQL, none: how many have no arcana, unread: how many could not be read }. */
export function updatesOf(exported) {
  const out = { updates: [], none: 0, unread: 0 };
  for (const { id, code } of exported.flatMap((part) => part.results)) {
    let arcana;
    try { arcana = arcanaIdOf(JSON.parse(inflateRawSync(Buffer.from(code, 'hex')))); } catch { /* counted below */ }
    if (arcana === undefined || !ID.test(id)) out.unread++;
    else if (arcana === null) out.none++;
    else out.updates.push(`UPDATE shares SET arcana = ${arcana} WHERE id = '${id}' AND arcana IS NULL;`);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { updates, none, unread } = updatesOf(JSON.parse(readFileSync(0, 'utf8').replace(/^\ufeff/, '')));
  if (updates.length) console.log(updates.join('\n'));
  console.error(`可補 ${updates.length} 筆，沒有秘法 ${none} 筆，讀不懂 ${unread} 筆`);
}
