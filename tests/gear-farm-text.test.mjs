// The texts of the farm go into a code like the params of a condition: all but times, entity ids and names, so that what the page learns to read later is there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FARM_KEYS, trimFarmText } from '../public/_shared/gear/keys.js';
import { parseMeta } from '../public/_shared/gear/meta.js';

test('numbers and flags stay, whatever their key', () => {
  for (const text of ['ETL:1:8;ELF:1:2;ELFL:1:2;ETL_AD:1:0;', 'COMPLT:b:true;_RESOURCE:f:99.5;ECD_AD:1:-18;', 'PET_ID:4:33069;DT:4:54432000;', 'MCGSDBI:4:1;MCGSDBET:8:0;', 'NEW_KEY:4:12;', '']) {
    assert.equal(trimFarmText(text), text);
  }
});

test('times and entity ids are left out: when a model was built, when it was picked, and the pet that rested before', () => {
  assert.equal(trimFarmText('JBD:8:63925780455070;EST:1:3;_LAST_COLLECT_TIME:8:63933808684620;PHSLOT1_PREV:s:1000000009c4b1;PHSLOT2_PREV:s:10000000091234;'), 'EST:1:3;');
});

test('a slot of a pet house has the race of the pet and the number after it, not which pet it is', () => {
  assert.equal(trimFarmText('PHSLOT4:s:1000000009c4b1,490122,220,808080,ffaa10,0,8dc0a1b2c3d4;'), 'PHSLOT4:s:,490122,220;');
  assert.equal(trimFarmText('PHSLOT2:s:;'), 'PHSLOT2:s:;', 'an empty one stays empty');
  for (const odd of ['s:1000000009c4b1', '8:4500000000000001', 's:1,2', 's:1,4500000000000001,220', 's:1,x,220']) assert.equal(trimFarmText(`PHSLOT1:${odd};`), `PHSLOT1:${odd[0]}:1;`, `${odd}: only that it is taken`);
  for (const text of ['PHSLOT4:s:,490122,220;', 'PHSLOT1:s:1;', 'PHSLOT2:s:;']) assert.equal(trimFarmText(text), text, 'nothing changes the second time, nor in an older code');
  assert.deepEqual(['PHSLOT4:s:,490122,220;', 'PHSLOT1:s:1;', 'PHSLOT2:s:;'].map((t) => Boolean(Object.values(parseMeta(t, FARM_KEYS))[0])), [true, true, false]);
});

test('an unknown key loses a value that could be a time, an id or a name, and shows that it was there', () => {
  assert.equal(trimFarmText('MCGSDBET:8:63925780455070;OWNER:s:SomePlayer;EST:8:4500000000000001;'), 'MCGSDBET:8:;OWNER:s:;EST:8:;');
  assert.equal(trimFarmText('PHSLOT3:甲:1;EST:16:1;broken;'), '');
  assert.equal(trimFarmText(undefined), '');
});
