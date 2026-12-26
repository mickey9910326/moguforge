import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMMANDS, renderProcat } from '../public/_shared/gear/commands.js';
import { buildGearData } from '../public/_shared/gear/data.js';
import { arcanaOf } from '../public/_shared/gear/arcana/index.js';
import { buildModel, freshUi, renderSections } from '../public/_shared/gear/view.js';
import { ALL_OPEN } from './fixtures/gear/fake.mjs';

const TEMPLATES = { lancer: ['procat-blast-lancer.txt', 6], knight: ['procat-elemental-knight.txt', 1], fury: ['procat-fury-fighter.txt', 10], mage: ['procat-dark-mage.txt', 3], music: ['procat-music.txt', 2] };
const data = buildGearData({});

for (const [name, [file, classId]] of Object.entries(TEMPLATES)) {
  test(`${name}: the defaults give the template of the bot byte for byte`, () => {
    // The file ends with a line break, the command on the page does not.
    const golden = readFileSync(new URL(`fixtures/gear/${file}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
    assert.equal(`${renderProcat(COMMANDS[name], {})}\n`, golden);
    assert.equal(arcanaOf(classId).command, name);
  });

  test(`${name}: every field has a name of its own on the page`, () => {
    const labels = Object.values(COMMANDS[name].LABELS);
    assert.deepEqual(labels.filter((l, i) => labels.indexOf(l) !== i), []);
  });

  test(`${name}: an empty code fills nothing in and asks for it`, () => {
    const gear = { v: 1, profile: { multiClass: { currentClassId: classId, classes: [] } } };
    const ui = { ...freshUi(), img: () => '', fieldFolds: ALL_OPEN };
    const model = buildModel(gear, data, ui);
    assert.deepEqual(model.auto, {});
    const { fields } = renderSections(model, ui);
    const asked = Object.entries(COMMANDS[name].FIELDS).filter(([, d]) => d.from === 'auto' || d.ask);
    assert.equal(fields.split('請自填').length - 1, asked.length);
  });
}
