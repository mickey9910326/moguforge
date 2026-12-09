// Usage: node tools/gamedata-export.mjs --tag <tag> <sqlite> <outDir>
import { exportBuild, writeBuild } from './gamedata/export.mjs';

const args = process.argv.slice(2);
const i = args.indexOf('--tag');
const tag = i >= 0 ? args[i + 1] : null;
const rest = args.filter((_, j) => i < 0 || (j !== i && j !== i + 1));
const [dbPath, outDir] = rest;
if (!tag || !dbPath || !outDir) {
  console.error('usage: gamedata-export.mjs --tag <tag> <sqlite> <outDir>');
  process.exit(2);
}
// Build fully in memory first, so a failed export leaves no output behind.
const build = exportBuild(dbPath, tag);
writeBuild(build, outDir);
const count = Object.values(build.images).reduce((n, m) => n + m.size, 0);
console.log(`${tag} -> ${outDir}: ${build.tables.size} tables, ${count} images, dir ${build.dir}`);
