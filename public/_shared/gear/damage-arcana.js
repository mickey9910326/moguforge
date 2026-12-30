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
 * usual: the means of the same seven logs, one player each, for what is not typed: hits in 60 seconds, % of the hits each state was on (damage-states.js), % of the card.
 */
export const SIMULATED = {
  __proto__: null,
  [PUPPETEER]: {
    name: '旋律人偶師', skills: SKILLS, stats: damageStats, gains: puppetGains, by: BY_STRENGTH, puppets: true, unknown: null, logs: 7,
    notes: { 193810: '一般難度 3 場誤差都在 1% 內；深淵難度 2 場約多算 17%，可能是保護比較高' }, rolls: '第一幕與律動步伐以外的招式每次施放', single: '律動步伐',
    usual: {
      song: 98.2, combos: { act1: 2, act2: 23, act4: 12, act7: 26 },
      counts: { strong: 9.7, gait: 10.9, interlude: 20.3, finaleHit: 1.7, finaleLast: 0.8, weave: 2.7, act1: 2.6, act2a: 3.1, act2b: 3.1, act2c: 3, act4: 3.3, act7: 4.1 },
      cover: {
        potion: 100, roar: 23, awake: 5, keen: 73, seed: 93, paw: 22, bishop: 100, ladeca: 54, spirit: 14, vital: 23, doll: 100, circles: 57, weak: 100, rage: 23, taken: 99, clover: 100, hanged: 70, web: 90,
        glare: 12, lower: 100, most: 97, clash: 100, collapse: 15, cat: 99, down: 99, ward: 13, splash: 98, ice: 34, resist: 76,
      },
    },
  },
  [GUNNER]: {
    name: '幻變槍手', skills: GUN_SKILLS, stats: gunStats, gains: gunGains, by: { of: ['str', 'int'], min: 5, max: 4 }, guns: true, unknown: 1.041, logs: 3,
    notes: {}, rolls: '死亡準星以外的招式每下命中', single: '死亡準星',
    usual: {
      song: 98.2, combos: { rain: 5, cross: 6 }, counts: { rapid: 10.2, artillery: 5.2, cannon: 3.1, scope: 7.1, rain: 1.6, cross: 1.6, retreat: 0.2 },
      cover: {
        potion: 100, roar: 15, awake: 8, keen: 55, seed: 82, paw: 13, bishop: 100, ladeca: 46, spirit: 7, frenzy: 36, vital: 16, doll: 43, weak: 100, rage: 25, taken: 100, clover: 99, hanged: 73, eye: 90,
        glare: 7, lower: 100, most: 94, clash: 100, collapse: 17, cat: 97, down: 100, ward: 15, splash: 96, ice: 17, resist: 43,
      },
    },
  },
};
