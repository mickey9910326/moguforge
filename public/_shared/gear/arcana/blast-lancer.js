// The text of 騎槍衝擊 has only the first number: the parts for the main target (var6) and for the charge on a pet (var11) are in the names of the reforges.
// Not checked with damage: that they multiply, that the two sync numbers of 湮滅一槍 multiply, and how its overheat number counts.
const CHARGE = { from: ['charge'] };
const SKILLS = ['blade', 'bladeNext', 'crush', 'storm', 'rush', 'overStab', 'overBurst', 'annihilateStab', 'annihilateBurst'];

export default {
  id: 6,
  others: ['magicAttack', 'alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'],
  sync: { kind: 'lance', column: 'var1' },
  rates: [
    { key: 'charge', name: '騎槍衝擊', skill: 20017, part: 'hit', code: 'SkillVar3:20017', darkErg: 17, weapon: 'lanceCharge', sets: { 57: 15, 123: 15, 202: 10, 206: 20 }, factors: ['target', 'mount'], leftOut: ['騎槍衝擊的距離加成'] },
    { key: 'cross', name: '十字槍擊', skill: 54303, part: 'hit', code: 'SkillVar2:54303', circle: 'circleCross', brief: false },
    { key: 'pull', name: '拉近', skill: 54304, part: 'hit', code: 'SkillVar2:54304', circle: 'circlePull', brief: false },
    { key: 'thrust', name: '騎槍疾刺', skill: 21016, part: 'hit', brief: false },
    { key: 'blade', name: '專注之刃', skill: 59101, part: 'hit' },
    { key: 'bladeNext', name: '專注之刃（連續使用）', short: '專注之刃 連續', skill: 59101, part: 'next' },
    { key: 'crush', name: '衝擊粉碎', skill: 59102, part: 'hit', code: 'SkillVar11:59102', borrows: { from: ['cross'] } },
    { key: 'storm', name: '旋渦風暴', skill: 59103, part: 'hit', code: 'SkillVar9:59103', borrows: { from: ['pull'] } },
    { key: 'rush', name: '衝鋒突擊', skill: 59104, part: 'hit', code: 'SkillVar12:59104', borrows: { from: ['thrust'] } },
    { key: 'overStab', name: '超載爆發（刺擊）', short: '超載爆發', skill: 59105, part: 'stab', relicVar: 11 },
    { key: 'overBurst', name: '超載爆發（爆炸）', short: '超載爆發', skill: 59105, part: 'burst', code: 'SkillVar16:59105', relicVar: 16, borrows: CHARGE },
    { key: 'annihilateStab', name: '湮滅一槍（刺擊）', short: '湮滅一槍', skill: 59106, part: 'stab', relicVar: 5 },
    // The relic raises the number of the overheat, which counts for each of the 5 parts of the explosion.
    { key: 'annihilateBurst', name: '湮滅一槍（大爆發）', short: '湮滅一槍', skill: 59106, part: 'burst', code: 'SkillVar19:59106', relicVar: 11, relicScale: 500, borrows: CHARGE },
  ],
  factors: {
    target: { name: '主要目標', source: '騎槍衝擊主要目標', skill: 20017, var: 'var6', whole: true, code: 'SkillVar6:20017' },
    mount: { name: '搭乘', source: '騎槍衝擊搭乘', skill: 20017, var: 'var11', scale: 100, whole: true, code: 'SkillVar11:20017' },
  },
  boosts: [
    { column: 'var4', keys: SKILLS, borrowed: true, text: /爆裂槍兵技能的最終傷害增加\{3\}%/ },
    { column: 'var11', keys: ['annihilateStab', 'annihilateBurst'], borrowed: true, text: /湮滅一槍主要目標物最終傷害增加\{10\}%/ },
  ],
  circles: {
    circleCross: 'SkillVar2:54303', circlePull: 'SkillVar2:54304',
    circleRage: 'SkillVar3:20018', // 憤怒衝擊, only for the command
  },
  conditions: '主要目標、騎槍衝擊的搭乘效果、湮滅一槍施放時魔法護盾與過熱精力全滿',
  highlights: ['balance', 'armorPierce'],
  emblem: 59106,
  command: 'lancer',
};
