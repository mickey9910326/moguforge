// Writes the list of modules /gear/, /music/ and /healing/ load ahead into their <head>: node tools/gear-preload.mjs
// Without it the browser finds the modules one import level at a time. A test fails when the list is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
export const PAGES = ['gear', 'music', 'healing'];
const START = '<!-- modules: tools/gear-preload.mjs -->';
const END = '<!-- /modules -->';

const text = (path) => readFileSync(PUBLIC + path, 'utf8');

/** Every module the entry loads by a static import, without the entry itself. */
export function modulesOf(entry, read = text) {
  const seen = new Set([entry]);
  for (const path of seen) {
    for (const [, from] of read(path).matchAll(/^(?:import|export)\s(?:[^'";]*?\sfrom\s)?\s*'(\.[^']+)'/gm)) seen.add(posix.join(posix.dirname(path), from));
  }
  seen.delete(entry);
  return [...seen].sort();
}

/** The page with its list written anew. */
export function withPreloads(html, modules) {
  const [start, end] = [html.indexOf(START), html.indexOf(END)];
  if (start < 0 || end < start) throw new Error('no place for the modules');
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  return html.slice(0, start) + [START, ...modules.map((m) => `<link rel="modulepreload" href="${m}">`), ''].join(eol) + html.slice(end);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const modules = modulesOf('/_shared/gear/page.js');
  for (const page of PAGES) writeFileSync(`${PUBLIC}/${page}/index.html`, withPreloads(text(`/${page}/index.html`), modules));
  console.log(`${modules.length} modules`);
}
