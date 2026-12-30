// What 傷害模擬 knows of each arcana it can do.
import { GUN_SKILLS, SKILLS } from './damage.js';
import { gunGains, puppetGains } from './damage-gains.js';
import { GUNNER, gunStats } from './damage-gunner.js';
import { PUPPETEER, damageStats } from './damage-input.js';
import { BY_STRENGTH } from './combat-log.js';

/**
 * unknown: what the hits on the bosses of 布里萊赫 have more than all that is known: the ratio of the damage of `logs` to the model. Where it comes from is not known, so the page shows it as that
 * and the result without it too. Other logs came to within 2.4% each with it for 旋律人偶師 (four of 2026-12-26), and within 2.8% for 幻變槍手 (four of 12-25, with 10% and 55% in the fields).
 * notes: by race, for bosses it does not hold for. by: of serverAttack(). puppets: whether the card, 弦音編織 and the puppets matter; guns: whether the fields, the aim and 槍手之眼 do.
 * rolls: what sets off 閃焰, single: the skill that sets off 爆破 instead, both as the logs have it.
 */
export const SIMULATED = {
  __proto__: null,
  [PUPPETEER]: {
    name: '旋律人偶師', skills: SKILLS, stats: damageStats, gains: puppetGains, by: BY_STRENGTH, puppets: true, unknown: 1.179, logs: 3,
    notes: { 193810: '一般難度約少算 13%，深淵難度約多算 1%' }, rolls: '第一幕與律動步伐以外的招式每次施放', single: '律動步伐',
  },
  [GUNNER]: {
    name: '幻變槍手', skills: GUN_SKILLS, stats: gunStats, gains: gunGains, by: { of: ['str', 'int'], min: 5, max: 4 }, guns: true, unknown: 1.266, logs: 3,
    notes: {}, rolls: '死亡準星以外的招式每下命中', single: '死亡準星',
  },
};
