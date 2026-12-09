// Usage: gh release list ... | node tools/gamedata-pick.mjs [--current <tag>] [--region tw]
// Prints the tag to publish, or an empty line when nothing is newer.
import { readFileSync } from 'node:fs';
import { pickLatest, shouldPublish } from './gamedata/tags.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
};
const tags = readFileSync(0, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const candidate = pickLatest(tags, opt('--region') || 'tw');
console.log(shouldPublish(candidate, opt('--current')) ? candidate : '');
