// Rates of the magic attack. The mastery of the element, the sync with the dark erg, and the relic multiply; an arcana skill adds the talent skill as it is
// with all of its own. Assumed from the texts, none checked with damage: that they multiply, and that 潛伏點燃 takes 800% of the whole rate of 信念解放.
const TALENT = /魔法才能(和縛魂者)?技能傷害增加/;
const ARCANA = /魔法才能和縛魂者技能傷害增加/;
const wandOr = (text) => [{ column: 'var17', holds: ['wand'], text }, { column: 'var18', holds: ['staff'], text }];
const MIDDLE = { weapon: 'intermediate', sets: { 137: 15, 154: 8, 200: 10 }, brief: false };
const LEFT_OUT = ['稱號與附魔的屬性魔法傷害', '破碎、終焉集魔杖的屬性精通', '精通黑闇', '精通火、冰、雷魔法強化套裝'];
/** Rows of the largest and the smallest rate of a skill. both: what they share; max, min: what is of one. */
const pair = (key, name, both, max, min) => [
  { ...both, key, name: `${name}（最大）`, short: name, source: `${name}（最大）`, part: 'max', ...max },
  { ...both, key: `${key}Min`, name: `${name}（最小）`, source: `${name}（最小）`, part: 'min', ...min, brief: false },
];

export default {
  id: 3,
  headline: ['magicAttack'],
  others: ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'],
  rates: [
    ...pair('fireball', '火球', { skill: 30202, ...MIDDLE, factors: ['middle', 'fire', 'talent'], leftOut: LEFT_OUT }, { code: 'SkillVar2:30202', circle: 'circleFireball' }, { code: 'SkillVar1:30202' }),
    ...pair('iceSpear', '冰刃', { skill: 30302, ...MIDDLE, factors: ['middle', 'ice', 'talent'] }, { code: 'SkillVar2:30302' }, { code: 'SkillVar1:30302' }),
    ...pair('thunder', '雷擊', { skill: 30102, ...MIDDLE, weapon: ['intermediate', 'thunder'], factors: ['middle', 'lightning', 'talent'] }, { code: 'SkillVar2:30102', circle: 'circleThunder' }, { code: 'SkillVar1:30102' }),
    { key: 'release', name: '信念解放', skill: 27012, part: 'hit', code: 'SkillVar1:27012', circle: 'circleRelease', brief: false },
    ...pair('flame', '龍焰', { skill: 59040, relicTimes: true, factors: ['fire', 'arcana', 'flameRelic'] }, { code: 'SkillVar3:59040', borrows: { from: ['fireball'], name: '火球', factors: ['flameRelic'] }, leftOut: ['暗雷連結使用中的龍焰傷害增加'] },
      { borrows: { from: ['fireballMin'], name: '火球', factors: ['flameRelic'] } }),
    ...pair('chain', '暗雷連結', { skill: 59041, relicTimes: true, factors: ['lightning', 'arcana', 'chainRelic'] }, { code: 'SkillVar4:59041', leftOut: ['暗雷連結另加的雷矢傷害'] }, {}),
    ...pair('storm', '寒冰送葬', { skill: 59042, relicVar: 3, factors: ['ice', 'arcana'] }, { code: 'SkillVar3:59042', borrows: { from: ['iceSpear'], name: '冰刃' } }, { relicVar: 2, borrows: { from: ['iceSpearMin'], name: '冰刃' } }),
    ...pair('ignition', '潛伏點燃', { skill: 59047, factors: ['fire', 'arcana'], borrows: { from: ['release'], part: ['var4', 100], factors: ['fire', 'arcana'] } }, { code: 'SkillVar3:59047' }, {}),
  ],
  factors: {
    middle: { name: '聚能中級魔法', erg: { set: 9, column: 'add_var3' } },
    fire: { name: '精通火魔法', skill: 30016, var: 'var1', code: 'SkillVar1:30016', sets: { 139: 15, 243: 5 } },
    ice: { name: '精通冰魔法', skill: 30017, var: 'var1', code: 'SkillVar1:30017', sets: { 139: 15, 243: 5 } },
    lightning: { name: '精通雷魔法', skill: 30018, var: 'var1', code: 'SkillVar1:30018', sets: { 139: 15, 243: 5 } },
    talent: { name: '秘法同步與黑暗聚能', darkErg: [8, 9], sync: wandOr(TALENT) },
    arcana: { name: '秘法同步', sync: wandOr(ARCANA) },
    flameRelic: { name: '遺物', relic: 59040 },
    chainRelic: { name: '遺物', relic: 59041 },
  },
  circles: {
    circleFireball: 'SkillVar2:30202', circleThunder: 'SkillVar2:30102', circleRelease: 'SkillVar1:27012',
    circleCompose: 'SkillVar1:30453', circleFirebolt: 'SkillVar2:30201', circleBolt: 'SkillVar2:30101', // only for the command
  },
  sync: { kind: 'magic', column: 'var19' },
  conditions: '火球以最大蓄力、雷擊以一道落雷計算，暗雷連結與寒冰送葬為每次傷害',
  emblem: 59040,
  command: 'mage',
};
