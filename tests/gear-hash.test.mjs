import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { codeInHash, decodeGear, encodeGear } from '../public/_shared/gear/codec.js';

test('the code after the # is found as it is, or percent-encoded', async () => {
  const code = await encodeGear({ v: 1, name: '測試' });
  for (const hash of [`#${code}`, `#${encodeURIComponent(code)}`, `#${code.replaceAll(':', '%3a')}`, `#%20${code}`]) {
    const found = codeInHash(hash);
    assert.equal(found?.trim(), code, hash.slice(0, 30));
    assert.equal((await decodeGear(found)).gear.name, '測試');
  }
});

test('other anchors are left alone', () => {
  for (const hash of ['', '#', '#gear-stats', '#feed', '#%', '#%E0%A4%A', '#x=mogugi-gear:1:abc', '#mogugi-gear']) assert.equal(codeInHash(hash), null, hash);
});

test('a bad code is handed on, so that the page can say what is wrong', async () => {
  for (const [hash, error] of [['#mogugi-gear:1:', 'broken'], ['#mogugi-gear:1:abc%', 'broken'], ['#mogugi-gear%3A1%3Aabc%', 'broken'], ['#mogugi-gear:9:abc', 'newer'], ['#mogugi-gear:<img src=x>', 'notGear']]) {
    assert.equal((await decodeGear(codeInHash(hash))).error, error, hash);
  }
});

test('the statistics never get what is after the #', () => {
  const html = readFileSync(new URL('../public/gear/index.html', import.meta.url), 'utf8');
  assert.match(/<script[^>]*umami[^>]*>/.exec(html)[0], / data-exclude-hash="true"/);
});
