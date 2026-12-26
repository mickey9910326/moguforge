// Table rows and characters made up for the tests of a single arcana.
import { buildGearData } from '../../../public/_shared/gear/data.js';

export const rank = (skill_id, skill_level, vars, effect_description, race = 'base') => ({ skill_id, skill_level, race, ...vars, effect_description });
export const reforge = (ability_id, ability_code, step, standard = 1) => ({ ability_id, ability_code, name: ability_code, initial_value: step, value_per_level: step, standard });
export const rune = (ogham_ability_id, ability_code, value, description = 'x[*1] %', level = 5) => ({ ogham_ability_id, ability_code, value, description, level });
export const circle = (ability_id, skill, variable, step) => ({ ability_id, skill_id: skill, ability_code: `addskillvar(${skill}, var${variable}, *${step});`, description: `x [*${step}]% (*1等級)` });
export const relicOption = (optionset_id, skill, variable, factor) => ({ optionset_id, description: 'x{0}%', option_list: `: : SetSkillVarOnEquip(relic_of_murias, 1, ${skill}, ${variable}, ${factor});` });
export const erg = (weapon_set_id, vars, is_dark = 0) => ({ weapon_set_id, is_dark, erg_type_id: 1, erg_level: 50, ...vars });
export const set = (id, name = `set${id}`) => ({ set_element_id: id, name: `set${id}`, local_name: name, threshold_points: 10, condition_id: id });
export const setItem = (item_id, id) => ({ item_id, set_element_id: id, element_name: `set${id}`, points_min: 10, points_max: 10 });
export const tables = buildGearData;

/** The bags of dolls for the songs, with what they do to these; a buffer of each instead of those of its members. */
export const SONG_DOLLS = {
  gear_doll_item: [[5530172, 310, '秘法火焰組合娃娃背包'], [5530131, 260, '杜巴頓名流組合娃娃背包'], [5530100, 228, '塔拉王城舞會組合娃娃背包'], [5530164, 298, '蘿晚&&羅西尼組合娃娃背包']].map(([item_id, autobot_id, local_name]) => ({ item_id, autobot_id, local_name })),
  autobot: [[310, 1], [260, 1], [228, 1], [298, 0.7]].map(([autobot_id, summon_weight]) => ({ autobot_id, summon_weight, buffer_id: autobot_id })),
  autobot_buffer: [[310, 2, 11], [260, 1, 8], [228, 1, 6], [298, 1, 0]].map(([buffer_id, music, time]) => ({ buffer_id, conditions: `MBSE:${music},MBFD:${time}` })),
};

export const ergs = (weaponSet, dark = false) => `IMEET:1:1;IMEEL:2:50;IMEWSI:2:${weaponSet};${dark ? 'IMDEET:1:1;IMDEEL:2:50;' : ''}`;
export const held = (pocket, id, metadata = '', more = {}) => ({ pocket, item: { id, metadata, ...more } });
export const glove = (...metalware) => ({ pocket: 6, item: { id: 9, metadata: '', metalware: metalware.map(([id, level]) => ({ id, level })) } });
export const relic = (pocket, optionset, value) => ({ pocket, item: { id: 3600000 + pocket, metadata: `IMROM:4:${optionset};`, relicEffects: [{ code: 1, value }] } });
/** ranks: { [skill]: rank }; arcanaLevel: of the sync. */
export const character = (classId, items, { ranks = {}, arcanaLevel = 0, ...more } = {}) => ({
  panel: { charType: 10002, level: 1, parts: {}, limits: {} }, skillRanks: ranks,
  profile: { titles: {}, multiClass: { currentClassId: classId, classes: [{ classId, arcanaLevel }] } }, items, ...more,
});
export const circlesOf = (...cells) => ({ sets: [[0, 1, 2].map((i) => (cells[i] ? { ability: cells[i][0], level: cells[i][1] } : null)), [null, null, null], [null, null, null], [null, null, null]] });
export const byKey = (rows) => Object.fromEntries(rows.map((r) => [r.key, r]));

/** ui.fieldFolds with every group of the command open. */
export const ALL_OPEN = new Proxy({}, { get: () => true });
