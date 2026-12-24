// 猛擊 is taken from its fifth hit on. The numbers of both held weapons add up, and what one-handed or two-handed weapons raise goes by the main hand.
// Not checked with damage: that the ergs of both hands add, that the 20% of two-handed weapons and the sync add, and whether 注魔 is in the panel.
const HANDS = ['one', 'two'];

export default {
  id: 1,
  others: ['alchemyFire', 'alchemyWater', 'alchemyWind', 'alchemyEarth'],
  sync: { kind: 'melee', hands: HANDS, column: 'var1', share: { column: 'var6', text: /魔法攻擊力的\{5\}%[\s\S]*?最多 *(\d+)/ } },
  rates: [
    { key: 'bash', name: '猛擊（第 5 擊起）', short: '猛擊', skill: 20019, part: 'fifth', circle: 'circleBash', darkErg: [12, 14], bothHands: true, weapon: 'bash', sets: { 50: 10, 145: 10, 194: 15, 195: 10 }, leftOut: ['猛擊疊加的近距離戰鬥技能傷害增加', '精靈武器的猛擊傷害增加'] },
    { key: 'smash', name: '重擊', skill: 20002, part: 'hit', code: 'SkillVar1:20002', circle: 'circleSmash', erg: { set: 12, column: 'add_var2' }, darkErg: [11, 15, 16], bothHands: true, weapon: ['smash', 'smashFinal'], sets: { 11: 15, 193: 10, 231: 15 }, factors: ['twoHand'] },
    { key: 'windmill', name: '旋風擺蓮腿', skill: 22001, part: 'hit', code: 'SkillVar1:22001', erg: { set: 13, column: 'add_var2' }, darkErg: 13, bothHands: true, sets: { 28: 30, 120: 15, 188: 10, 230: 20 }, brief: false },
    { key: 'leap', name: '躍擊', skill: 20012, part: 'hit', code: 'SkillVar4:20012', bothHands: true, weapon: 'downAttack', sets: { 12: 15 }, brief: false },
    { key: 'rush', name: '破陣突圍', skill: 59028, part: 'hit', code: 'SkillVar3:59028', borrows: { from: ['bash'], name: '猛擊' } },
    { key: 'flame', name: '火焰躍擊', skill: 59024, part: 'hit', code: 'SkillVar2:59024', relicVar: 2, borrows: { from: ['leap'] } },
    { key: 'flameInfused', name: '火焰躍擊（注魔另加）', skill: 59024, part: 'infused', relicVar: 5, brief: false },
    { key: 'ice', name: '寒冰旋風', skill: 59025, part: 'hit', code: 'SkillVar7:59025', relicVar: 7, borrows: { from: ['windmill'] } },
    { key: 'iceInfused', name: '寒冰旋風（注魔另加）', skill: 59025, part: 'infused', relicVar: 10, brief: false },
    { key: 'iceTick', name: '寒冰旋風（注魔每 2 秒）', skill: 59025, part: 'tick', relicVar: 12, brief: false },
    { key: 'lightning', name: '閃電雷擊', skill: 59026, part: 'hit', code: 'SkillVar2:59026', relicVar: 2, borrows: { from: ['smash'] } },
    { key: 'lightningInfused', name: '閃電雷擊（注魔另加）', skill: 59026, part: 'infused', relicVar: 6, brief: false },
    { key: 'lightningFrozen', name: '閃電雷擊（注魔，冰凍的敵人）', skill: 59026, part: 'frozen', relicVar: 7, brief: false },
    { key: 'guard', name: '高級防禦（最高）', skill: 59023, part: 'most', brief: false },
  ],
  factors: { twoHand: { name: '雙手武器', skill: 20002, var: 'var4', holds: ['two'], sync: { column: 'var14', text: /重擊傷害增加\{13\}%/ } } },
  boosts: [{ column: 'var13', keys: ['bash'], holds: ['one'], text: /猛擊傷害增加\{12\}%/ }],
  circles: {
    circleBash: 'SkillVar12:20019', circleSmash: 'SkillVar1:20002',
    circleRage: 'SkillVar3:20018', // 憤怒衝擊, only for the command
  },
  highlights: ['balance', 'armorPierce'],
  conditions: '合併的倍率不含注魔另加的傷害',
  emblem: 59026,
  command: 'knight',
};
