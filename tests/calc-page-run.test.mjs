// page.js itself on /music/ and /healing/, in a document without the parts only /gear/ has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { calcRows } from './fixtures/gear/calc-rows.mjs';

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8');
const EXAMPLE = read('_shared/gear/examples/bishop.txt').trim();
const tracked = [];
let gate = null; // the tables wait for it
let opened = 0;

const answer = (body) => ({ ok: true, json: async () => body, text: async () => body });
async function fetchFake(url) {
  if (url.endsWith('.txt')) return answer(EXAMPLE);
  await gate;
  if (url.endsWith('latest.json')) return answer({ schema: 18, dir: 'gamedata/tw/x/' });
  return answer(calcRows[/(\w+)\.json$/.exec(url)[1]] ?? []);
}

/** Opens a page as a browser does, with a page.js of its own. */
async function open(path, hash = '') {
  const { window } = new JSDOM(read(`${path}/index.html`), { url: `https://mabinogi.moguforge.com/${path}/${hash}` });
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.HTMLElement.prototype.scrollTo = () => {};
  const globals = {
    document: window.document, location: window.location, history: window.history, localStorage: window.localStorage, navigator: window.navigator,
    addEventListener: window.addEventListener.bind(window), matchMedia: () => ({ matches: false, addEventListener() {} }), innerHeight: 800,
    CSS: { escape: (s) => s.replace(/[^\w-]/g, '\\$&') }, fetch: fetchFake, umami: { track: async (...args) => { tracked.push(args); } },
  };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  await import(`../public/_shared/gear/page.js?run=${++opened}`);
  const $ = (sel) => window.document.querySelector(sel);
  const text = (sel) => ($(sel).hidden ? null : $(sel).textContent);
  return {
    $, text, window,
    submit(code) { $('#gear-code').value = code; $('#gear-form').dispatchEvent(new window.Event('submit', { cancelable: true })); },
    click(sel) { $(sel).dispatchEvent(new window.MouseEvent('click', { bubbles: true })); },
    after: () => [...window.document.querySelectorAll('.g-gainafter [data-live]')].map((e) => e.textContent).join('|'),
  };
}

async function until(check, what) {
  for (let i = 0; i < 400; i++) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.fail(`never: ${what}`);
}
const shows = (page) => until(() => !page.$('#gear-result').hidden, 'a result');

test('a code that cannot be read does not stop the sample that is loading', async () => {
  let pass;
  gate = new Promise((r) => { pass = r; });
  const page = await open('music');
  await until(() => page.text('#gear-example-note'), 'the note of the sample');
  page.submit('mogugi-gear:1:zzz');
  await until(() => page.text('#gear-error'), 'the error');
  assert.match(page.text('#gear-status'), /正在載入/);
  pass();
  await shows(page);
  assert.match(page.text('#gear-example-note'), /範例角色/);
  assert.ok(page.text('#gear-error'), 'the error stays');
  assert.equal(page.$('#gear-code').getAttribute('aria-invalid'), 'true');
  assert.equal(page.text('#gear-status'), null);
});

for (const path of ['music', 'healing']) {
  test(`/${path}/ opens the sample, counts a change and takes it back, and tells no statistics`, async () => {
    const page = await open(path);
    await shows(page);
    assert.match(page.text('#gear-example-note'), /範例角色/);
    assert.equal(page.text('#gear-error'), null);
    const before = page.after();
    assert.match(before, /\d/);
    page.click('[data-step$="|1"]:not([aria-disabled])');
    assert.notEqual(page.after(), before);
    page.click('[data-act="gain-undo"]');
    assert.equal(page.after(), before);
    assert.deepEqual(tracked, []);
  });
}

test('the code in the link is read in place of the sample, and a wrong one later leaves it on the page', async () => {
  const page = await open('music', `#${EXAMPLE}`);
  await shows(page);
  assert.equal(page.text('#gear-example-note'), null);
  assert.match(page.text('#gear-status'), /已讀取/);
  page.submit('zzz');
  await until(() => page.text('#gear-error'), 'the error');
  assert.equal(page.$('#gear-result').hidden, false);
  assert.equal(page.text('#gear-status'), null);
  page.submit(EXAMPLE);
  await until(() => page.text('#gear-status')?.includes('已讀取'), 'the code');
  assert.equal(page.text('#gear-error'), null);
});
