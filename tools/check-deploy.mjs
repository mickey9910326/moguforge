// Runs before `npm run deploy`: a database that was not made yet has an id of zeros in wrangler.jsonc.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const parse = (text) => JSON.parse(text.replace(/^\s*\/\/.*$/gm, '').replace(/^\{\s*\/\/.*$/m, '{'));

/** The bindings of wrangler.jsonc that have no real id. */
export const placeholders = (text) => (parse(text).d1_databases ?? []).filter((d) => /^[0-]*$/.test(d.database_id)).map((d) => d.binding);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const missing = placeholders(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  if (missing.length) {
    console.error(`wrangler.jsonc: no database_id for ${missing.join(', ')}`);
    process.exit(1);
  }
}
