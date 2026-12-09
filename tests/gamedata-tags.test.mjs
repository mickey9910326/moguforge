import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parseTag, compareTags, pickLatest, dirName, shouldPublish } from '../tools/gamedata/tags.mjs';

test('parseTag reads region, version and rebuild', () => {
  assert.deepEqual(parseTag('tw-v173'), { region: 'tw', version: 173, rebuild: 0 });
  assert.equal(parseTag('tw-v173.2').rebuild, 2);
  assert.equal(parseTag('x'), null);
  assert.equal(parseTag('tw-v173.2.1'), null);
  assert.equal(parseTag('tw-173'), null);
});

test('compareTags orders by version then rebuild', () => {
  const sorted = ['tw-v174', 'tw-v173.2', 'tw-v172.3', 'tw-v173'].sort(compareTags);
  assert.deepEqual(sorted, ['tw-v172.3', 'tw-v173', 'tw-v173.2', 'tw-v174']);
  assert.throws(() => compareTags('tw-v1', 'cn-v1'));
});

test('pickLatest ignores other regions and junk', () => {
  assert.equal(pickLatest(['cn-v500', 'tw-v172', 'tw-v173', 'tw-v171.2', 'junk']), 'tw-v173');
  assert.equal(pickLatest(['cn-v500'], 'tw'), null);
  assert.equal(pickLatest(['cn-v500', 'cn-v501'], 'cn'), 'cn-v501');
});

test('dirName strips the region prefix and adds the schema', () => {
  assert.equal(dirName('tw-v173.2', 15), 'v173.2-s15');
  assert.equal(dirName('tw-v173', 14), 'v173-s14');
});

test('shouldPublish only moves forward', () => {
  assert.equal(shouldPublish('tw-v173.2', 'tw-v173'), true);
  assert.equal(shouldPublish('tw-v173', 'tw-v173'), false);
  assert.equal(shouldPublish('tw-v172', 'tw-v173'), false);
  assert.equal(shouldPublish('tw-v173', null), true);
  assert.equal(shouldPublish(null, 'tw-v173'), false);
});

test('gamedata-pick CLI prints the tag to publish or nothing', () => {
  const run = (args, input) => execFileSync(process.execPath, ['tools/gamedata-pick.mjs', ...args], { input }).toString().trim();
  assert.equal(run(['--current', 'tw-v173'], 'tw-v172\ntw-v173.2\ncn-v900\n'), 'tw-v173.2');
  assert.equal(run(['--current', 'tw-v173.2'], 'tw-v173\ntw-v173.2\n'), '');
  assert.equal(run([], 'tw-v173\n'), 'tw-v173');
});

test('gamedata-pick skips while the live data is pinned', () => {
  const run = (args, input) => execFileSync(process.execPath, ['tools/gamedata-pick.mjs', ...args], { input }).toString().trim();
  assert.equal(run(['--current', 'tw-v173', '--pinned', 'true'], 'tw-v174\n'), '');
  assert.equal(run(['--current', 'tw-v173', '--pinned', 'false'], 'tw-v174\n'), 'tw-v174');
});
