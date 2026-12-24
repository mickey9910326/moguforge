// The !elementknight_dmg_calc command of 普洛貓. The wording and the full-width spaces must stay as they are.
// In the equipment window the main hand is above the gloves and the off hand above the robe: the right and the left hand of the template.
import { raceOf } from './info.js';
import { weaponPockets, wornItems } from './sources.js';
import { weaponHand } from './weapon-hand.js';
import { ergValue } from './rates.js';
import { RAGE_SET } from './procat-lancer.js';
import { DAMAGE_LABELS, circleFields, commonFields, ergField, only, ownFields, panelFields, readTemplate, reforgeFields, relicValueFields, setFields, weaponFields } from './procat-shared.js';

const TEXT = `!elementknight_dmg_calc
【角色基本設定】
　　　　　　　　　元素騎士：1
　　　　　　　　　　　精靈：0
　　　　　　　　　　　巨人：0
　　　　　　　　　　　人類：1
右手離手套比較近為雙手武器：0
右手離手套比較近為單手武器：1
左手離長袍比較近為單手武器：1
【技能使用次數】
　　　猛擊：26
　　　重擊：0
旋風擺蓮腿：0
　破陣突圍：68
　火焰躍擊：0
　寒冰旋風：7
　閃電雷擊：7
　高級防禦：0
【角色機體狀態】
　　　注魔：1
物理攻擊水：1
戰場序曲％：70.00
戰場狂吼％：35.2
狀態支援％：12
力量團聚％：0
　連續攻擊：1
　要害貫通：0
　　　星塵：1
【角色乾淨面板】
雙持時輸入僅持右手的數據
最大攻擊力：2620
最小攻擊力：1508
　　平衡％：84
　防禦貫通：155
【角色銳利等級(不要計算要害貫通)】
　銳利等級：10
【暴擊傷害】
　套裝效果：7
　娃娃背包：5
　　農場物：6
　　　圖騰：0
　　　稱號：3
　　　聖水：0
【額外傷害】
　　農場物：4
　　　圖騰：0
　　　稱號：0
【角色秘法技能額外傷害】
　　秘法技能額外傷害增加％：0
【精靈武器】
精靈武器席捲猛擊傷害增加％：20
　　　　精靈武器攻擊力增加：40
　　精靈武器暴擊傷害增加％：15
精靈武器最終暴擊機率增加％：5
精靈武器弱點分析額外傷害％：10
　精靈武器實體化額外傷害％：25
【離手套比較近的右手武器】
　　武器裝備等級額外傷害％：56
　武器特殊改造Ｒ暴擊傷害％：50
　武器特殊改造Ｓ額外傷害％：0
　　　　聚能重擊加算倍率％：60
　聚能旋風擺蓮腿加算倍率％：0
　日月貓武器重擊乘算倍率％：0
　　靈魂武器重擊乘算倍率％：0
　　靈魂武器躍擊乘算倍率％：0
　　靈魂武器猛擊乘算倍率％：10
【離長袍比較近的左手武器】
　　　左手武器面板最大傷害：301
　　　左手武器面板最小傷害：201
左手賦予與聖水最大傷害總和：134
左手賦予與聖火最小傷害總和：0
　　武器裝備等級額外傷害％：56
　武器特殊改造Ｒ暴擊傷害％：50
　武器特殊改造Ｓ額外傷害％：0
　　　　聚能重擊加算倍率％：60
　　靈魂武器猛擊乘算倍率％：10
【角色細工套裝】
　　　　　　　重擊細工等級：4
　　　　　　　躍擊細工等級：16
　　　　旋風擺蓮腿細工等級：1
　　　　　　　　　重擊套裝：0
　　　　　　　　　躍擊套裝：0
　　　　　　　　　猛擊套裝：0
　　　兇猛野蠻鬥錘猛擊套裝：0
　　暗夜使者執行者猛擊套裝：0
　　精製莊嚴旋風擺蓮腿套裝：0
　　　　兇猛旋風擺蓮腿套裝：0
　日月貓靈魂旋風擺蓮腿套裝：0
　　　　　　　憤怒衝擊套裝：0
【角色狀態裝備】
　　　　　　　商城戰鬥服務：0
　　　　　達可達的強力威光：0
　　　　安樂的碎片星塵形象：0
　　農場卡莉亞赫的結界模型：0
　　特別的日月之神ＸＸ服裝：1
　　特別的皇家學會戶外服裝：0
　　蓋亞斯破壞連續攻擊套裝：0
終焉蓋亞斯破壞連續攻擊套裝：0
　　精靈武器實體化增益發動：0
　　　　人類拉狄卡氣息發動：1
　　　　巨人拉狄卡力量發動：0
【戰鬥狀態參數】
　　　猛擊連續技卡均增傷％：38.5
　　　重擊連續技卡均增傷％：0
　　目標憤怒衝擊覆蓋比例％：70
　　命運星盤物理傷害增加％：3
　　　魔法陣猛擊倍率增傷％：40
　　　魔法陣重擊倍率增傷％：0
　魔法陣憤怒衝擊倍率增傷％：3
　　遺物火焰躍擊倍率增傷％：0
　　遺物寒冰旋風倍率增傷％：0
　　遺物閃電雷擊倍率增傷％：0
【目標減傷數值 (預設為雷楠的米勒：三段鉤拳+細工5,貓,蒼龍,刻印)】
　　　　　　　　　目標防禦：688
　　　　　　　　　目標保護：193
　　　　　　　目標銳利抵抗：2
【目標增傷狀態 (增傷預設為三段烙印+細工20+強化套裝)】
　　　目標增加受到的傷害％：61
　命運編織倒吊人增傷倍率％：5
　　鯨魚狐狸兔子增傷倍率％：15
　　犬靈暴擊傷害增加倍率％：0
　　特性洞察之眼增傷倍率％：0
【普洛貓】
　　　　　　　　　基本資訊：0
　　　　　　　　　戰鬥資訊：1
　　　角色機體提升效益分析：1
特殊改造與特別服裝效益分析：1
【底線勿刪】`;

const HAND_LABELS = {
  weaponBonus: '武器裝備等級額外傷害％', specialR: '武器特殊改造Ｒ暴擊傷害％', specialS: '武器特殊改造Ｓ額外傷害％', ergSmash: '聚能重擊加算倍率％', soulBash: '靈魂武器猛擊乘算倍率％',
};
const leftOf = (field) => `left${field[0].toUpperCase()}${field.slice(1)}`;

export const { TEMPLATE, FIELDS } = readTemplate(TEXT, `
  arcana:f elf:a giant:a human:a rightTwo:a rightOne:a leftOne:a
  useBash:m* useSmash:m* useWindmill:m* useRush:m* useFlame:m* useIce:m* useLightning:m* useGuard:m*
  infusion:m water:m overture:m roar:m support:m unity:m chain:m vitalPierce:m stardust:m
  attackMax:a* attackMin:a* balance:a* armorPierce:a* sharpness:a*
  setCrit:a dollBag:m farmCrit:a totemCrit:a titleCrit:a holyCrit:a
  farmBonus:a totemBonus:a titleBonus:a arcanaBonus:a
  egoSweep:a egoAttack:a egoCrit:a egoFinalCrit:a egoWeakness:a egoSummon:a
  weaponBonus:a specialR:a* specialS:a ergSmash:a ergWindmill:a catSmash:a soulSmash:a soulLeap:a soulBash:a
  leftMax:a* leftMin:a* leftAddMax:a* leftAddMin:a* leftWeaponBonus:a leftSpecialR:a leftSpecialS:a leftErgSmash:a leftSoulBash:a
  reforgeSmash:a reforgeLeap:a reforgeWindmill:a setSmash:a setLeap:a setBash:a setBashBrute:a setBashExecutor:a setWindmill:a setWindmillFierce:a setWindmillSoul:a setRage:a
  shopService:a auraDakoda:a stardustShape:a farmBarrier:a outfitSun:a outfitAcademy:a setGaius:a setFinalGaius:a egoActive:m radeka:m radekaGiant:m
  chainBash:m? chainSmash:m? rageCover:m tarot:m circleBash:a circleSmash:a circleRage:a relicFlame:a relicIce:a relicLightning:a
  targetDefense:f targetProtection:f targetPierceResist:f targetTaken:f targetHanged:f targetWhale:f targetDog:f targetInsight:f
  outBasic:f outCombat:f outAnalysis:f outSpecial:f`, {
  ...DAMAGE_LABELS, rightTwo: '右手（主手）為雙手武器', rightOne: '右手（主手）為單手武器', leftOne: '左手（副手）為單手武器',
  attackMax: '最大攻擊力（雙持時僅持右手）', attackMin: '最小攻擊力（雙持時僅持右手）', balance: '平衡％（雙持時僅持右手）', armorPierce: '防禦貫通（雙持時僅持右手）',
  ...Object.fromEntries(Object.entries(HAND_LABELS).flatMap(([field, label]) => [[field, `右手：${label}`], [leftOf(field), `左手：${label}`]])),
  ergWindmill: '右手：聚能旋風擺蓮腿加算倍率％', catSmash: '右手：日月貓武器重擊乘算倍率％', soulSmash: '右手：靈魂武器重擊乘算倍率％', soulLeap: '右手：靈魂武器躍擊乘算倍率％',
});

const REFORGE = { reforgeSmash: 'SkillVar1:20002', reforgeLeap: 'SkillVar4:20012', reforgeWindmill: 'SkillVar1:22001' };
const RELIC = { relicFlame: 59024, relicIce: 59025, relicLightning: 59026 };
const SETS = { setSmash: [11], setLeap: [12], setBash: [50, 145], setBashBrute: [195], setBashExecutor: [194], setWindmill: [28], setWindmillFierce: [188], setWindmillSoul: [120], setRage: [RAGE_SET] };
const OF_BOTH = ['attackMax', 'attackMin', 'balance', 'armorPierce'];
const LEFT = Object.keys(FIELDS).filter((field) => field.startsWith('left') && field !== 'leftOne');

/** { [field]: { value, detail } } for what the code tells; see procat-shared.js. */
export function autoFields({ gear, data, weaponSet, manualFarm, table, circles }) {
  const out = only(FIELDS, { ...commonFields(gear, data, { weaponSet, manualFarm }), ...panelFields(table), ...circleFields(circles), ...reforgeFields(gear, data, weaponSet, REFORGE),
    ...relicValueFields(gear, data, RELIC), ...setFields(gear, data, weaponSet, SETS) });
  const race = raceOf(gear);
  if (race) for (const name of ['elf', 'giant', 'human']) out[name] = { value: Number(race === name), detail: '角色的種族' };
  if (!Array.isArray(gear.items)) return out;

  const nameOf = (item) => (item ? data.names[item.id] ?? `#${item.id}` : '沒有武器');
  const worn = wornItems(gear, weaponSet);
  const [main, ...offs] = weaponPockets(weaponSet).map((pocket) => worn.find((e) => e.pocket === pocket)?.item);
  const hand = main ? weaponHand(main.id) : null;
  const left = offs.find((item) => item && weaponHand(item.id) === 'one');
  const flag = (field, on, item) => { out[field] = { value: Number(on), detail: nameOf(item) }; };
  flag('rightTwo', hand === 'two', main);
  flag('rightOne', hand === 'one', main);
  flag('leftOne', Boolean(left), left);
  if (hand !== 'one') delete out.egoSweep; // the same ability of another weapon raises something else
  if (main) {
    const erg = (column, set) => [ergValue(main, data, { set, column })];
    Object.assign(out, ownFields(main, data, { catSmash: 'smash', soulSmash: 'smashFinal', soulLeap: 'downAttack', soulBash: 'bash' }),
      ergField('ergSmash', erg('add_var2', 12), `${nameOf(main)} 聚能`), ergField('ergWindmill', erg('add_var2', 13), `${nameOf(main)} 聚能`));
  }
  if (!left) for (const field of LEFT) out[field] = { value: 0, detail: '左手沒有武器' };
  else {
    // The panel has the left weapon in it, and what it would be without is not known: the player reads it in the game.
    for (const field of OF_BOTH) delete out[field];
    const fields = { ...weaponFields(left, data), ...ownFields(left, data, { soulBash: 'bash' }), ...ergField('ergSmash', [ergValue(left, data, { set: 12, column: 'add_var2' })], `${nameOf(left)} 聚能`) };
    for (const [field, value] of Object.entries(fields)) out[leftOf(field)] = value;
  }
  return out;
}
