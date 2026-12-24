// The !darkdmgtest command of 普洛貓. The wording and the full-width spaces must stay as they are.
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { weaponPockets, wornItems } from './sources.js';
import { weaponHand } from './weapon-hand.js';
import { ergValue } from './rates.js';
import { DAMAGE_LABELS, NONE, circleFields, commonFields, ergField, loaded, only, ownFields, panelFields, readTemplate, reforgeFields, relicValueFields, setFields } from './procat-shared.js';

const TEXT = `!darkdmgtest
【角色基本設定 (1:套用  0:未套用)】
縛魂者：1
武器為短魔杖：0
武器為集魔杖：1
【技能使用次數 (根據個人需要自行調整)】
雷火組魔：0
　　火球：0
　　雷擊：50
　　龍焰：6
黑暗點燃：2
暗雷連結攻擊次數：85
【角色機體狀態】
魔法攻擊水：1
活潑魔攻％：65
狀態支援％：12
力量團聚％：0
　連續攻擊：1
　要害貫通：0
　　　星塵：1
【角色乾淨面板 (↑↑不要開　　要開：娃娃包辦桌宗師，變身寵物隨意)】
魔法攻擊力：1684
【角色銳利等級 (不要計算要害貫通與魔法穿刺)】
　銳利等級：6
【角色暴擊傷害】
　套裝效果：7
　娃娃背包：3
　　農場物：10
　　　圖騰：5
　　　稱號：3
　　　聖水：0
【角色額外傷害】
　　農場物：4
　　　圖騰：0.3
　　　稱號：0
【角色秘法技能額外傷害】
　　秘法技能額外傷害增加％：0
【精靈武器】
　　精靈武器魔法攻擊力增加：30
　　精靈武器暴擊傷害增加％：15
精靈武器最終暴擊機率增加％：5
精靈武器弱點分析額外傷害％：10
　精靈武器實體化額外傷害％：25
【角色武器 (預設為S7破碎超載集魔杖)】
雙手裝備等級總和額外傷害％：84
　武器特殊改造Ｒ暴擊傷害％：0
　武器特殊改造Ｓ額外傷害％：9
　　聚能組合魔法乘算倍率％：0
　　聚能中級魔法乘算倍率％：10
　　武器屬性精通加算倍率％：35
　　　　武器雷擊乘算倍率％：0
　　武器組合魔法乘算倍率％：0
　　武器中級魔法乘算倍率％：0
　　武器高級魔法乘算倍率％：0
【角色第一稱號、第二稱號】
　　　　火焰最大傷害增加％：0
　　箭系組合魔法傷害增加％：0
　　　　箭系魔法傷害增加％：0
　　　　　火魔法傷害增加％：0
　　　　　雷魔法傷害增加％：0
【角色第一稱號 (0 or 1，這兩個是特例，不要算在上面)】
　　　組合魔法大師傷害５％：0
　　箭系魔法大師傷害１５％：0
【角色細工套裝】
　　　火焰最大傷害細工等級：0
　　　火焰最小傷害細工等級：0
　　　雷矢最大傷害細工等級：0
　　　雷矢最小傷害細工等級：0
　　雷矢魔杖影響力細工等級：0
　　　火球最大傷害細工等級：0
　　　火球最小傷害細工等級：0
　　　雷擊最大傷害細工等級：0
　　　雷擊最小傷害細工等級：0
　　　　　組合魔法細工等級：0
　　　箭系魔法精通細工等級：0
　　　　火魔法精通細工等級：0
　　　　雷魔法精通細工等級：20
　　　信念解放傷害細工等級：20
　　　　　黑闇精通細工等級：20
　　　　屬性精通套裝效果％：15
　伊弗烈特精通火魔法傷害％：0
　　　雷鳴精通雷魔法傷害％：0
　　　　　　黑柏納火焰套裝：0
　　　　精通火魔法強化套裝：0
　　　　精通雷魔法強化套裝：0
【角色狀態裝備】
　　　　　　　商城戰鬥服務：0
　　　　　達可達的強力威光：0
　　　　安樂的碎片星塵形象：0
　　農場卡莉亞赫的結界模型：0
　　特別的日月之神ＸＸ服裝：0
　　特別的皇家學會戶外服裝：0
　　蓋亞斯破壞連續攻擊套裝：0
終焉蓋亞斯破壞連續攻擊套裝：0
　　精靈武器實體化增益發動：0
　　　　人類拉狄卡氣息發動：0
　　　　　魔法穿刺技能發動：1
角色位於造雨技能Ｒ１範圍內：0
【戰鬥狀態參數】
　　　火焰連續技卡均增傷％：0
　　　雷矢連續技卡均增傷％：0
　　　火球連續技卡均增傷％：0
　　　雷擊連續技卡均增傷％：30
　　命運星盤魔法傷害增加％：3
　魔法陣組合魔法倍率增傷％：0
　　　魔法陣火焰倍率增傷％：0
　　　魔法陣雷矢倍率增傷％：0
　　　魔法陣火球倍率增傷％：0
　　　魔法陣雷擊倍率增傷％：0
　　　遺物龍焰主倍率增傷％：0
　遺物暗雷連結主倍率增傷％：0
【目標減傷數值 (預設為雷楠的米勒：R1海德拉+回音20,貓,蒼龍,刻印)】】
　　　　　　　目標魔法防禦：466
　　　　　　　目標魔法保護：183
　　　　　　　目標銳利抵抗：2
【目標增傷狀態 (增傷預設為三段烙印+細工20+強化套裝)】
　　　目標增加受到的傷害％：61
　命運編織倒吊人增傷倍率％：5
　　鯨魚狐狸兔子增傷倍率％：15
　　犬靈暴擊傷害增加倍率％：0
　　特性洞察之眼增傷倍率％：0
【愛改自己慢慢改】
　黑暗點燃火屬性最大傷害％：6500
　黑暗點燃火屬性最小傷害％：5200
黑暗點燃信念解放採計倍率％：800
　　　黑暗點燃採計精通黑暗：0
【普洛貓】
　　　　　　　　　基本資訊：0
　　　　　　　　　戰鬥資訊：1
　　　角色機體提升效益分析：1
特殊改造與特別服裝效益分析：0
【底線勿刪】`;

const USES = { useCombo: '雷火組魔', useFireball: '火球', useThunder: '雷擊', useFlame: '龍焰', useIgnition: '黑暗點燃' };

export const { TEMPLATE, FIELDS } = readTemplate(TEXT, `
  arcana:f wand:a staff:a
  useCombo:m* useFireball:m* useThunder:m* useFlame:m* useIgnition:m* useChain:m*
  water:m lively:m support:m unity:m chain:m vitalPierce:m stardust:m
  magicAttack:a* sharpness:a*
  setCrit:a dollBag:m farmCrit:a totemCrit:a titleCrit:a holyCrit:a
  farmBonus:a totemBonus:a titleBonus:a arcanaBonus:a
  egoMagic:a egoCrit:a egoFinalCrit:a egoWeakness:a egoSummon:a
  weaponBonus:a specialR:a* specialS:a ergCompose:a ergMiddle:a weaponMastery:m? weaponThunder:a weaponCompose:a weaponMiddle:a weaponAdvanced:a
  titleFirebolt:a titleCompose:a titleBolt:a titleFire:a titleLightning:a masterCompose:a masterBolt:a
  fireboltMax:a fireboltMin:a boltMax:a boltMin:a boltWand:a fireballMax:a fireballMin:a thunderMax:a thunderMin:a composeReforge:a boltMastery:a fireMastery:a lightningMastery:a releaseReforge:a darkMastery:a
  setMastery:a enchantFire:a enchantLightning:a setFirebolt:a setFire:a setLightning:a
  shopService:a auraDakoda:a stardustShape:a farmBarrier:a outfitSun:a outfitAcademy:a setGaius:a setFinalGaius:a egoActive:m radeka:m magicPierce:m rain:m
  cardFirebolt:m? cardBolt:m? cardFireball:m? cardThunder:m? tarot:m circleCompose:a circleFirebolt:a circleBolt:a circleFireball:a circleThunder:a relicFlame:a relicChain:a
  targetDefense:f targetProtection:f targetPierceResist:f targetTaken:f targetHanged:f targetWhale:f targetDog:f targetInsight:f
  igniteMax:f igniteMin:f igniteShare:f igniteDark:f
  outBasic:f outCombat:f outAnalysis:f outSpecial:f`, {
  ...DAMAGE_LABELS, ...Object.fromEntries(Object.entries(USES).map(([field, name]) => [field, `${name} 使用次數`])),
});

const REFORGE = {
  fireboltMax: 'SkillVar2:30201', fireboltMin: 'SkillVar1:30201', boltMax: 'SkillVar2:30101', boltMin: 'SkillVar1:30101', boltWand: 'SkillVar3:30101', fireballMax: 'SkillVar2:30202', fireballMin: 'SkillVar1:30202',
  thunderMax: 'SkillVar2:30102', thunderMin: 'SkillVar1:30102', composeReforge: 'SkillVar1:30453', boltMastery: 'SkillVar1:30019', fireMastery: 'SkillVar1:30016', lightningMastery: 'SkillVar1:30018',
  releaseReforge: 'SkillVar1:27012', darkMastery: 'SkillVar2:27000',
};
/** Titles by their text. The two masters have fields of their own, and count as the first title only. */
const TITLES = {
  titleFirebolt: /火焰最大傷害\s*(?:增加)?\s*(\d+)\s*%/, titleCompose: /箭系組合魔法(?:傷害|攻擊力)\s*(?:增加)?\s*(\d+)\s*%/, titleBolt: /箭系魔法(?:傷害|攻擊力)\s*(?:增加)?\s*(\d+)\s*%/,
  titleFire: /(?:火屬性魔法的效率增加|精通火,冰,雷魔法傷害)\s*(\d+)\s*%/, titleLightning: /(?:雷屬性魔法的效率增加|精通火,冰,雷魔法傷害)\s*(\d+)\s*%/,
};
const UNCLEAR = /箭系魔法最大傷害/; // the command asks for the damage, not for the largest
const MASTERS = { masterCompose: 10119, masterBolt: 10107 };
/** Enchants that raise a mastery, and the optionset of each. */
const ENCHANTS = { enchantFire: ['enchantSuffix', 31685], enchantLightning: ['enchantPrefix', 21599] };

/** { [field]: { value, detail } } for what the code tells; see procat-shared.js. */
export function autoFields({ gear, data, weaponSet, manualFarm, table, circles }) {
  const out = only(FIELDS, { ...commonFields(gear, data, { weaponSet, manualFarm }), ...panelFields(table), ...circleFields(circles), ...reforgeFields(gear, data, weaponSet, REFORGE),
    ...relicValueFields(gear, data, { relicFlame: 59040, relicChain: 59041 }), ...setFields(gear, data, weaponSet, { setFirebolt: [15], setFire: [208], setLightning: [210] }, { setMastery: { 139: 15, 243: 5 } }) });
  const titles = gear.profile?.titles;
  if (titles && loaded(data.titles)) {
    const ids = [titles.titleId, titles.optionTitleId];
    const texts = ids.filter((id) => id && !Object.values(MASTERS).includes(id)).map((id) => data.titles[id]?.effect_description ?? null);
    if (!texts.includes(null)) for (const [field, pattern] of Object.entries(TITLES)) {
      const value = texts.reduce((n, text) => n + Number(pattern.exec(text)?.[1] ?? 0), 0);
      if (field !== 'titleBolt' || !texts.some((text) => UNCLEAR.test(text))) out[field] = { value, detail: value ? '稱號' : NONE };
    }
    for (const [field, id] of Object.entries(MASTERS)) out[field] = { value: Number(ids[0] === id), detail: data.titles[ids[0]]?.local_name ?? NONE };
  }
  if (!Array.isArray(gear.items)) return out;

  const worn = wornItems(gear, weaponSet);
  // What the enchant gives was rolled and is not among the lines that have a name, so one who wears it types it.
  for (const [field, [at, id]] of Object.entries(ENCHANTS)) if (!worn.some((e) => e.item[at] === id)) out[field] = { value: 0, detail: NONE };
  const [main, ...offs] = weaponPockets(weaponSet).map((pocket) => worn.find((e) => e.pocket === pocket)?.item);
  if (!main) return out;
  const nameOf = (item) => data.names[item.id] ?? `#${item.id}`;
  const hand = weaponHand(main.id);
  for (const kind of ['wand', 'staff']) out[kind] = { value: Number(hand === kind), detail: nameOf(main) };
  const erg = (set) => [ergValue(main, data, { set, column: 'add_var3' })];
  Object.assign(out, ownFields(main, data, { weaponThunder: 'thunder', weaponCompose: 'bolt', weaponMiddle: 'intermediate', weaponAdvanced: 'advanced' }),
    ergField('ergCompose', erg(8), `${nameOf(main)} 聚能`), ergField('ergMiddle', erg(9), `${nameOf(main)} 聚能`));
  if (out.weaponBonus) for (const item of offs.filter(Boolean)) {
    const meta = parseMeta(item.metadata, ITEM_KEYS);
    const value = Number(meta.IMRBT) === 6 ? Number(meta.IMRBV) || 0 : 0;
    if (value) out.weaponBonus = { value: Math.round((out.weaponBonus.value + value) * 100) / 100, detail: `${out.weaponBonus.detail}＋${nameOf(item)} ${value}` };
  }
  return out;
}
