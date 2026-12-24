// The !furyfighter_dmg_calc command of 普洛貓. The wording and the full-width spaces must stay as they are.
import { weaponPockets, wornItems } from './sources.js';
import { ergValue } from './rates.js';
import { COMBO_SETS, artisanField, circleLevelFields, commonFields, ergField, oghamFields, only, ownFields, panelFields, ratioFields, readTemplate, reforgeFields, relicLevelFields, setFields } from './procat-shared.js';

const TEXT = `!furyfighter_dmg_calc
【有效副本時間，以秒計=分鐘X60+秒】
副本時間秒：600
【符文變化技能,無=0,疾風貫穿=1,原力崩裂=2,終結強襲=3】
　變化技能：1
【星塵開關0/1】
　　　突拳：1
　螺旋勾拳：1
　　　飛踢：1
　導電拳擊：1
　連鎖重擊：1
　迴旋落擊：1
　破敵猛擊：1
　疾風貫穿：1
　原力崩裂：1
　終結強襲：1
【技能使用次數】
　　　突拳：120
　螺旋勾拳：120
　　　飛踢：120
　導電拳擊：0
　連鎖重擊：90
　迴旋落擊：90
　破敵猛擊：90
　疾風貫穿：190
　原力崩裂：0
　終結強襲：20
　狂怒驅動：1
【有效副本時間內的狀態覆蓋率％】
　戰場狂吼：39.00
　力量團聚：00.00
　要害貫通：30.00
精武實體化：39.00
人類拉狄卡：00.00
　狂怒意志：99.00
　絕對狂怒：99.00
【狀態開關0/1】
　戰鬥服務：0
達可達威光：0
名匠研磨劑：0
物理攻擊水：1
聖詠者戰場：1
　連續攻擊：1
【狀態效果％】
戰場序曲％：80.00
戰場狂吼％：35.2
狀態支援％：12
【乾淨面板 (Ｘ攻水戰場狀支；Ｏ娃包辦桌宗師變身寵物)】
最大攻擊力：2543
最小攻擊力：1374
　　平衡％：84
　防禦貫通：182
【角色銳利等級 (不要算要害貫通)】
　銳利等級：11
【暴擊】
農場額外暴擊率：0
農場暴擊傷：14
圖騰暴擊傷：6
稱號暴擊傷：0
聖水暴擊傷：0
套裝暴擊傷：7
娃包暴擊傷：5
【額外傷害】
農場額外傷：4
圖騰額外傷：3.6
稱號額外傷：1
套裝額外傷：0
長袍額外傷：0
星盤額外傷：0
【秘法傷害】
飾品秘法傷：0
圖騰秘法傷：2.85
【星塵細項設定】
　　星塵外型支援傷害增加％：0
　命運編織星星狀態增加率％：13.2
　命運編織星星狀態覆蓋率％：00.00
【武器 (預設為R8靈魂解放者拳套)】
　　　　武器等級額外傷害％：112
　武器特殊改造Ｒ暴擊傷害％：89
　武器特殊改造Ｓ額外傷害％：0
　武器精通連續技加算倍率％：80
　　　　武器飛踢乘算倍率％：15
　　武器猛烈突擊乘算倍率％：80
　聚能精通連續技加算倍率％：100
　　黑暗聚能增加才能倍率％：7.5
【技能倍率】
精通連續細工等級：10
精通連續符文等級：0
突拳－－連續技卡均增傷％：18.5
突拳－－細工等級：0
突拳－－法陣等級：0
突拳－－符文等級：0
螺旋勾拳連續技卡均增傷％：33.5
螺旋勾拳細工等級：20
螺旋勾拳法陣等級：0
螺旋勾拳符文等級：0
飛踢－－連續技卡均增傷％：54.5
飛踢－－細工等級：21
飛踢－－法陣等級：10
飛踢－－符文等級：0
導電拳擊連續技卡均增傷％：0
導電拳擊細工等級：16
導電拳擊法陣等級：10
導電拳擊符文等級：0
翻筋斗－細工等級：18
翻筋斗－法陣等級：0
翻筋斗－符文等級：0
猛烈突擊細工等級：19
猛烈突擊法陣等級：10
猛烈突擊符文等級：0
連鎖重擊遺物等級：0
連鎖重擊符文等級：0
迴旋落擊遺物等級：7
迴旋落擊符文等級：0
破敵猛擊遺物等級：10
破敵猛擊符文等級：0
疾風貫穿符文等級：0
原力崩裂符文等級：0
終結強襲符文等級：0
【裝備0/1】
　　特別的日月之神ＸＸ服裝：1
　　特別的皇家學會戶外服裝：0
　連續攻擊發動機率增加套裝：0
【目標減傷數值 (預設為雷楠：三段鉤拳+細工5,貓蒼水球,刻印,沒聖歌雪人魔法陣)】
　　　　　　　　　目標防禦：687.70 - 00.00
　　　　　　　　　目標保護：192.33 - 00.00
　　　　　　　目標銳利抵抗：2
【目標增傷狀態 (增傷預設為三段烙印+細工20+強化套裝)】
　　　目標增加受到的傷害％：61
　　鯨魚狐狸兔子增傷倍率％：15
　命運編織倒吊人增傷倍率％：5
　命運編織倒吊人覆蓋比例％：95
　　特性洞察之眼增傷倍率％：5
　　特性洞察之眼覆蓋比例％：40
【普洛貓】
　基本資訊：0
　戰鬥資訊：1
　變數分析：1
　星塵分析：1
【此行勿刪】`;

const DUST = { Punch: '突拳', Uppercut: '螺旋勾拳', Dropkick: '飛踢', Charging: '導電拳擊', Chain: '連鎖重擊', Whirl: '迴旋落擊', Crush: '破敵猛擊', Gale: '疾風貫穿', Split: '原力崩裂', Final: '終結強襲' };
const COVER = { overRoar: '戰場狂吼', overUnity: '力量團聚', overVital: '要害貫通', overSummon: '精武實體化', overHuman: '人類拉狄卡', overWill: '狂怒意志', overAbsolute: '絕對狂怒' };

export const { TEMPLATE, FIELDS } = readTemplate(TEXT, `
  seconds:m* changed:a*
  dustPunch:m dustUppercut:m dustDropkick:m dustCharging:m dustChain:m dustWhirl:m dustCrush:m dustGale:m dustSplit:m dustFinal:m
  usePunch:m* useUppercut:m* useDropkick:m* useCharging:m* useChain:m* useWhirl:m* useCrush:m* useGale:m* useSplit:m* useFinal:m* useDrive:m*
  overRoar:m overUnity:m overVital:m overSummon:m overHuman:m overWill:m overAbsolute:m
  shopService:a auraDakoda:a abrasive:a water:m songField:m chain:m overture:m roar:m support:m
  attackMax:a* attackMin:a* balance:a* armorPierce:a* sharpness:a*
  farmRate:a farmCrit:a totemCrit:a titleCrit:a holyCrit:a setCrit:a dollBag:m
  farmBonus:a totemBonus:a titleBonus:a setBonus:a robeBonus:a tarotBonus:m accessoryArcana:a totemArcana:a
  dustShape:a starRaise:m starCover:m
  weaponBonus:a specialR:a* specialS:a weaponChain:a* weaponDropkick:a weaponPounding:a ergChain:a darkErg:a
  masteryReforge:a masteryOgham:a
  punchCard:m? punchReforge:a punchCircle:a punchOgham:a uppercutCard:m? uppercutReforge:a uppercutCircle:a uppercutOgham:a
  dropkickCard:m? dropkickReforge:a dropkickCircle:a dropkickOgham:a chargingCard:m? chargingReforge:a chargingCircle:a chargingOgham:a
  somersaultReforge:a somersaultCircle:a somersaultOgham:a poundingReforge:a poundingCircle:a poundingOgham:a
  chainRelic:a chainOgham:a whirlRelic:a whirlOgham:a crushRelic:a crushOgham:a galeOgham:a splitOgham:a finalOgham:a
  outfitSun:a outfitAcademy:a comboSet:a
  targetDefense:f targetProtection:f targetPierceResist:f targetTaken:f targetWhale:f targetHanged:f targetHangedCover:f targetInsight:f targetInsightCover:f
  outBasic:f outCombat:f outAnalysis:f outStardust:f`, {
  ...Object.fromEntries(Object.entries(DUST).map(([key, name]) => [`dust${key}`, `星塵：${name}`])),
  ...Object.fromEntries(Object.entries(COVER).map(([field, name]) => [field, `${name} 覆蓋率％`])),
});

const CHANGED = { 59185: 1, 59186: 2, 59187: 3 };
/** [skill, % per level of the circle] */
const FISTS = { punch: [24101, 2], uppercut: [24201, 3], dropkick: [24301, 4], charging: [24102, 2], somersault: [24202, 3], pounding: [24302, 4] };
const fists = (part, value) => Object.fromEntries(Object.entries(FISTS).map(([name, [skill, step]]) => [`${name}${part}`, value(skill, step, name)]));
const REFORGE = { masteryReforge: 'SkillVar1:24001', ...fists('Reforge', (skill) => `SkillVar1:${skill}`) };
const OGHAM = {
  masteryOgham: 'SkillVar1:24001', ...fists('Ogham', (skill) => `SkillVar1:${skill}`), chainOgham: 'SkillVar14:59180', whirlOgham: 'SkillVar7:59181', crushOgham: 'SkillVar5:59182',
  galeOgham: 'SkillVar7:59185', splitOgham: 'SkillVar6:59186', finalOgham: 'SkillVar16:59187',
};
const CIRCLES = fists('Circle', (skill, step, name) => [`circle${name[0].toUpperCase()}${name.slice(1)}`, step]);
const RELIC = { chainRelic: 59180, whirlRelic: 59181, crushRelic: 59182 };
const KNUCKLE_ERG = 7;

/** { [field]: { value, detail } } for what the code tells; see procat-shared.js. weaponChain is never told: see arcana/fury-fighter.js. */
export function autoFields({ gear, data, weaponSet, manualFarm, table, circles, manual = {} }) {
  const common = commonFields(gear, data, { weaponSet, manualFarm });
  const out = { ...only(FIELDS, { ...common, ...panelFields(table) }), ...ratioFields(gear, table, common), ...oghamFields(gear, data, OGHAM, CHANGED), ...circleLevelFields(circles, manual, CIRCLES),
    ...reforgeFields(gear, data, weaponSet, REFORGE), ...relicLevelFields(gear, data, RELIC), ...setFields(gear, data, weaponSet, { comboSet: COMBO_SETS }) };
  const main = wornItems(gear, weaponSet).find((e) => e.pocket === weaponPockets(weaponSet)[0])?.item;
  if (main) {
    const name = data.names[main.id] ?? `#${main.id}`;
    Object.assign(out, artisanField('abrasive', main, gear.capturedAt), ownFields(main, data, { weaponDropkick: 'dropkick', weaponPounding: 'pounding' }),
      ergField('ergChain', [ergValue(main, data, { set: KNUCKLE_ERG, column: 'add_var2' })], `${name} 聚能`), ergField('darkErg', [ergValue(main, data, { set: KNUCKLE_ERG, dark: true })], `${name} 黑暗聚能`));
  }
  return out;
}
