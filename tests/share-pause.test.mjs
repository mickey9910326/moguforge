import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pauseLeft } from '../public/_shared/gear/share-pause.js';

test('short links come back by themselves at 8 in the morning in Taiwan', () => {
  const end = Date.UTC(2026, 11, 28);
  assert.equal(pauseLeft(end - 1000), 1000);
  assert.equal(pauseLeft(end), 0);
  assert.equal(pauseLeft(end + 1000), 0);
});
