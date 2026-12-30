// A made-up share with every field. The API makes it ready a few times while the worker starts: a function costs the most the first time it runs,
// and the time of the start is not that of a request, which has 10 ms on the free plan.
const meta = 'MDEF:f:10;MIESUI:s:1,2;WU:s:00000000000000;UPR1:s:1,2,3;FL_BonusDamage0:8:12345678901234;SOME:4:1;FLAG:b:true;FORMID:4:1;OWNER:s:x;';
const effects = [{ code: 1, value: 2, cond: { func: 1, a: 2, b: 3 } }];
const item = { attackMax: 2, id: 1, metadata: meta, metalware: [{ id: 1, level: 2 }], awakening: [{ code: 1, level: 1 }], special: { type: 1, level: 7 }, prefixEffects: effects, upgradeEffects: effects };
const ego = { pocket: 10, type: 1, options: '1:2,3:4' };
const chart = [4, 7, 6, 7, 7, 7, 7, 3, 5].map((n) => Array(n).fill(0));
const cells = [{ ability: 1, level: 2 }, null, null];

export const WARM = {
  anonymous: false,
  gear: {
    v: 2, metaRule: 3, capturedAt: '2026-01-01T00:00:00+08:00', name: '某人',
    panel: { life: 1, limits: { life: 2 }, parts: { life: [1, null], base: { life: 1 }, weaponAttack: { melee: [1, 2] } } },
    profile: { supportRace: 1, trainingTalent: 1, age: 1, rebirths: 1, maxLevel: 1, titles: { titleId: 1 }, talent: { grandmasterTalentId: 1, ownedTitleIds: [1] }, multiClass: { currentClassId: 1, classes: [{ classId: 1, exp: 1 }] } },
    items: [{ pocket: 10, item }], totems: [{ pocket: 1, item }], farm: [{ facility: 1, text: 'PHSLOT1:s:x,1,2;EST:4:1;JBD:8:63900000000000;' }], ogham: [{ kind: 1, level: 1, slot: 1, options: [1] }],
    skillRanks: { 5: [10001, 2, 3], 18: [20000] }, egoWeapons: [ego], conditions: [{ id: 1175, params: '1:4:2;' }, { id: 511, params: 'SSAD:4:12;SBT:8:63900000000000;WHO:s:x;', temp: true }], blessing: 1,
    magicCircles: { setsAt: '2026-01-01T00:00:00', sets: [cells, cells, cells, cells] }, stardust: { grade: 1, levels: [1], enabled: [1], supportDamage: 1 },
    extraSets: {
      active: 0, ownTitles: { titleId: 1, optionTitleId: 0 },
      sets: [{ index: 0, swap: 1, items: [{ slot: 5, item }], titles: { titleId: 1, optionTitleId: 1 }, echoSwap: 1, echoStones: [{ slot: 0, item }], egoWeapons: [{ slot: 5, type: 1, options: '1:2' }] }],
    },
    astrology: { active: 0, charts: [chart, null, null, null], deck: Array(5).fill(0), cardLevels: Array(22).fill(0) },
    pets: [], dolls: { owned: [1], active: [1] },
  },
  adjust: {
    v: 1, weaponSet: 'I', ranks: { 10001: 1 }, blessing: 0, circles: 'auto', buffs: ['a', 'b'], dolls: [1, 2], gains: { music: '1' }, unmet: ['a', 'b'], curiosity: 0,
    trial: [{ id: 'b', name: 'x', place: 1, label: 'y' }, { id: 'a', name: 'x' }],
  },
};
