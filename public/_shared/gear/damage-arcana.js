// What 傷害模擬 knows of each arcana it can do.
import { GUN_SKILLS, SKILLS } from './damage.js';
import { gunGains, puppetGains } from './damage-gains.js';
import { GUNNER, gunStats } from './damage-gunner.js';
import { PUPPETEER, damageStats } from './damage-input.js';
import { BY_STRENGTH } from './combat-log.js';

/**
 * unknown: what the hits on the bosses of 布里萊赫 have more than all that is known: the ratio of the damage of `logs` to the model, null when there is nothing left. Where it comes from is not known, so
 * the page shows it as that and the result without it too. 旋律人偶師 needs none: seven logs there, three of 佩洛姆 and two of a wooden dummy came to within 2% each without. For 幻變槍手 four other logs
 * came to within 2.2% each with it (10% and 55% in the fields); its hits without a critical fit already, those with one are too low.
 * notes: by race, for bosses it does not hold for. by: of serverAttack(). puppets: whether the card, 弦音編織 and the puppets matter; guns: whether the fields, the aim and 槍手之眼 do.
 * rolls: what sets off 閃焰, single: the skill that sets off 爆破 instead, both as the logs have it.
 */
export const SIMULATED = {
  __proto__: null,
  [PUPPETEER]: {
    name: '旋律人偶師', skills: SKILLS, stats: damageStats, gains: puppetGains, by: BY_STRENGTH, puppets: true, unknown: null, logs: 7,
    notes: { 193810: '一般難度 3 場誤差都在 1% 內；深淵難度 2 場約多算 17%，可能是保護比較高' }, rolls: '第一幕與律動步伐以外的招式每次施放', single: '律動步伐',
  },
  [GUNNER]: {
    name: '幻變槍手', skills: GUN_SKILLS, stats: gunStats, gains: gunGains, by: { of: ['str', 'int'], min: 5, max: 4 }, guns: true, unknown: 1.041, logs: 3,
    notes: {}, rolls: '死亡準星以外的招式每下命中', single: '死亡準星',
  },
};
