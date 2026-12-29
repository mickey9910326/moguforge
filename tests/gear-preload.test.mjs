// The modules and the game data a gear page asks for ahead (tools/gear-preload.mjs, early.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { modulesOf, PAGES, withPreloads } from '../tools/gear-preload.mjs';
import { isSure } from '../public/_shared/gear/early.js';
import { BASE, REGION } from '../public/_shared/gamedata.js';

const read = (path) => readFileSync(new URL(`../public${path}`, import.meta.url), 'utf8');

test('modulesOf follows static imports of every form, and no dynamic one', () => {
  const files = { '/a/x.js': "import { b,\n  c } from './b.js';\nimport '../c.js';\nawait import('./later.js');\n", '/a/b.js': "export { d } from './d.js';\nimport './x.js';", '/c.js': '', '/a/d.js': '' };
  assert.deepEqual(modulesOf('/a/x.js', (p) => files[p]), ['/a/b.js', '/a/d.js', '/c.js']);
});

test('the pages list every module of page.js: run `node tools/gear-preload.mjs` when this fails', () => {
  const modules = modulesOf('/_shared/gear/page.js');
  assert.ok(modules.length > 50);
  for (const m of modules) assert.ok(existsSync(new URL(`../public${m}`, import.meta.url)), m);
  assert.ok(!modules.includes('/_shared/gear/card-image.js'), 'only asked for by a share');
  for (const page of PAGES) {
    const html = read(`/${page}/index.html`);
    assert.equal(html, withPreloads(html, modules), page);
  }
});

test('the game data is asked for ahead only where the page is sure to need it', () => {
  const at = (pathname, hash = '') => isSure({ pathname, hash });
  assert.deepEqual([at('/music/'), at('/healing/'), at('/g/abcdefghij'), at('/gear/', '#mogugi-gear:2:x')], [true, true, true, true]);
  assert.deepEqual([at('/gear/'), at('/gear/', '#gains')], [false, false]);
  const latest = `<link rel="preload" href="${BASE}gamedata/${REGION}/latest.json" as="fetch" crossorigin>`;
  assert.deepEqual(PAGES.map((page) => read(`/${page}/index.html`).includes(latest)), [false, true, true]);
});
