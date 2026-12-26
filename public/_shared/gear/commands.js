// The commands of 普洛貓, a Discord bot, by the name an arcana gives in `command`.
import * as gunslinger from './procat.js';
import * as archer from './procat-archer.js';
import * as fury from './procat-fury.js';
import * as knight from './procat-knight.js';
import * as lancer from './procat-lancer.js';
import * as mage from './procat-mage.js';
import * as music from './procat-music.js';

const labelsOf = ({ TEMPLATE, FIELDS }) => Object.fromEntries(TEMPLATE.filter(Array.isArray)
  .map(([label, field]) => [field, FIELDS[field].label ?? (field.startsWith('use') ? `${label.trim()} 次數` : label.trim())]));
const command = (name, { TEMPLATE, FIELDS }, auto) => ({ name, TEMPLATE, FIELDS, LABELS: labelsOf({ TEMPLATE, FIELDS }), auto });

/** auto({ gear, data, weaponSet, manualFarm, table, circles, manual, arcana, buffs, songs: of songGears() }) → { [field]: { value, detail } } */
export const COMMANDS = {
  gunslinger: command('幻變槍手', gunslinger, ({ gear, data, weaponSet, manualFarm, table, circles }) => (
    { ...gunslinger.autoFields(gear, data, { weaponSet, manualFarm }), ...gunslinger.panelFields(table), ...gunslinger.circleFields(circles) })),
  archer: command('秘術遊俠', archer, archer.autoFields),
  lancer: command('爆裂槍兵', lancer, lancer.autoFields),
  knight: command('元素騎士', knight, knight.autoFields),
  fury: command('狂怒鬥士', fury, fury.autoFields),
  mage: command('縛魂者', mage, mage.autoFields),
  music: command('聖詠者', music, music.autoFields),
};
/** Said for an arcana without a command. name: null when the code does not tell the arcana. */
export const noProcat = (name) => `普洛貓目前不支援${name ?? '這個秘法'}`;

/** values: { [field]: number }. Missing fields take their default. */
export function renderProcat({ TEMPLATE, FIELDS }, values) {
  return TEMPLATE.map((line) => (typeof line === 'string' ? line : `${line[0]}：${values[line[1]] ?? FIELDS[line[1]].default}`)).join('\n');
}
