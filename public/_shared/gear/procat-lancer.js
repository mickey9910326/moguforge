// The !burstlancer_dmg_calc command of 普洛貓. The wording and the full-width spaces must stay as they are.
import { weaponPockets, wornItems } from './sources.js';
import { weaponKind } from './weapon-kind.js';
import { DAMAGE_LABELS, circleFields, commonFields, only, ownFields, panelFields, readTemplate, reforgeFields, relicValueFields, setFields } from './procat-shared.js';

const TEXT = `!burstlancer_dmg_calc
【角色基本設定 (1:套用  0:未套用)】
　爆裂槍兵：1
【技能使用次數 (根據個人需要自行調整)】
　騎槍衝擊：16
　專注之刃：20
　衝擊粉碎：6
　旋渦風暴：8
　衝鋒突擊：4
　超載爆發：8
　湮滅一槍：2
【角色機體狀態】
物理攻擊水：1
戰場序曲％：70.77
戰場狂吼％：35.2
狀態支援％：12
力量團聚％：0
　連續攻擊：1
　要害貫通：0
　　　星塵：1
【角色乾淨面板 (↑↑不要開　　要開：娃娃包辦桌宗師，變身寵物隨意)】
最大攻擊力（沒裝子彈）：2029
最小攻擊力（沒裝子彈）：1013
子彈攻擊力：10
　　平衡％：84
　防禦貫通：162
【角色銳利等級 (不要計算要害貫通)】
　銳利等級：11
【角色暴擊傷害】
　套裝效果：7
　娃娃背包：5
　　農場物：5
　　　圖騰：3
　　　稱號：0
　　　聖水：7
【角色額外傷害】
　　農場物：4
　　　圖騰：0.5
　　　稱號：1
【角色秘法技能額外傷害】
　　秘法技能額外傷害增加％：0
【精靈武器】
　精靈武器席捲槍衝冷卻減少：2.5
　　　　精靈武器攻擊力增加：50
　　精靈武器暴擊傷害增加％：15
精靈武器最終暴擊機率增加％：5
精靈武器弱點分析額外傷害％：10
　精靈武器實體化額外傷害％：25
【角色武器 (預設為R7暗夜使者先鋒)】
　　武器裝備等級額外傷害％：84
　武器特殊改造Ｒ暴擊傷害％：74
　武器特殊改造Ｓ額外傷害％：0
　　武器騎槍衝擊乘算倍率％：35
【角色細工套裝 (自己算總和，max(身體所有部位細工總和,回音) )】
　騎槍衝擊冷卻時間細工等級：5
　　　騎槍衝擊傷害細工等級：24
騎槍衝擊主目標傷害細工等級：19
　騎槍衝擊馬上傷害細工等級：20
　騎槍衝擊馬上距離細工等級：18
　　　十字槍擊傷害細工等級：0
　　　　　拉近傷害細工等級：0
　　　　　　　憤怒衝擊套裝：0
【角色狀態裝備 (1:套用  0:未套用)】
　　　　　　　商城戰鬥服務：0
　　　　　達可達的強力威光：0
　　　　安樂的碎片星塵形象：0
　　農場卡莉亞赫的結界模型：0
　　特別的日月之神ＸＸ服裝：0
　　特別的皇家學會戶外服裝：1
　　蓋亞斯破壞連續攻擊套裝：0
終焉蓋亞斯破壞連續攻擊套裝：0
　　精靈武器實體化增益發動：0
　　　　人類拉狄卡氣息發動：0
【戰鬥狀態參數 (根據個人需要自行調整)】
　騎槍衝擊連續技卡均增傷％：35.5
　　目標憤怒衝擊覆蓋比例％：0
　湮滅一槍施放時護盾比例％：100
　湮滅一槍施放時過熱比例％：100
　　命運星盤物理傷害增加％：0
　魔法陣十字槍擊倍率增傷％：0
　　　魔法陣拉近倍率增傷％：0
　魔法陣憤怒衝擊倍率增傷％：0
　　遺物衝擊粉碎倍率增傷％：0
　　遺物超載爆發倍率增傷％：0
　遺物湮滅一槍過熱係數增加：0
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
【普洛貓輸出結果】
　　　　　　　　　基本資訊：0
　　　　　　　　　戰鬥資訊：1
　　　角色機體提升效益分析：1
特殊改造與特別服裝效益分析：1
【電腦版DC右鍵/手機版DC長按訊息 複製文字，修改數值後貼上並輸出，這行不要刪，會報錯】`;

export const { TEMPLATE, FIELDS } = readTemplate(TEXT, `
  arcana:f useCharge:m* useBlade:m* useCrush:m* useStorm:m* useRush:m* useOverload:m* useAnnihilate:m*
  water:m overture:m roar:m support:m unity:m chain:m vitalPierce:m stardust:m
  attackMax:a* attackMin:a* bulletAttack:a balance:a* armorPierce:a* sharpness:a*
  setCrit:a dollBag:m farmCrit:a totemCrit:a titleCrit:a holyCrit:a
  farmBonus:a totemBonus:a titleBonus:a arcanaBonus:a
  egoSweep:a egoAttack:a egoCrit:a egoFinalCrit:a egoWeakness:a egoSummon:a
  weaponBonus:a specialR:a* specialS:a weaponCharge:a
  reforgeCooldown:a reforgeCharge:a reforgeTarget:a reforgeMount:a reforgeDistance:a reforgeCross:a reforgePull:a setRage:a
  shopService:a auraDakoda:a stardustShape:a farmBarrier:a outfitSun:a outfitAcademy:a setGaius:a setFinalGaius:a egoActive:m radeka:m
  chainCard:m? rageCover:m shieldRatio:m heatRatio:m tarot:m circleCross:a circlePull:a circleRage:a relicCrush:a relicOverload:a relicHeat:a
  targetDefense:f targetProtection:f targetPierceResist:f targetTaken:f targetHanged:f targetWhale:f targetDog:f targetInsight:f
  outBasic:f outCombat:f outAnalysis:f outSpecial:f`, DAMAGE_LABELS);

const REFORGE = {
  reforgeCooldown: 'SkillVar8:20017', reforgeCharge: 'SkillVar3:20017', reforgeTarget: 'SkillVar6:20017', reforgeMount: 'SkillVar11:20017', reforgeDistance: 'SkillVar10:20017',
  reforgeCross: 'SkillVar2:54303', reforgePull: 'SkillVar2:54304',
};
const RELIC = { relicCrush: 59102, relicOverload: 59105, relicHeat: 59106 };
export const RAGE_SET = 172; // 憤怒衝擊強化

/** { [field]: { value, detail } } for what the code tells; see procat-shared.js. */
export function autoFields({ gear, data, weaponSet, manualFarm, table, circles }) {
  const out = only(FIELDS, { ...commonFields(gear, data, { weaponSet, manualFarm }), ...panelFields(table), ...circleFields(circles), ...reforgeFields(gear, data, weaponSet, REFORGE),
    ...relicValueFields(gear, data, RELIC), ...setFields(gear, data, weaponSet, { setRage: [RAGE_SET] }) });
  const main = wornItems(gear, weaponSet).find((e) => e.pocket === weaponPockets(weaponSet)[0])?.item;
  if (main) Object.assign(out, ownFields(main, data, { weaponCharge: 'lanceCharge' }));
  // The same ability of another weapon raises something else.
  if (weaponKind(main?.id) !== 'lance') delete out.egoSweep;
  return out;
}
