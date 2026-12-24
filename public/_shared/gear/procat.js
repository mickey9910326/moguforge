// The !varigunslinger_dmg_calc command of 普洛貓, a Discord bot. The wording and the full-width spaces must stay as they are.
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { weaponPockets, wornItems } from './sources.js';
import { echoList, metalwareList } from './bonuses.js';
import { weaponOwn } from './rates.js';
import { NONE, commonFields, loaded, relicValueFields } from './procat-shared.js';

export { circleFields, panelFields } from './procat-shared.js';

/** A line as it is, or [label, field]. */
export const TEMPLATE = [
  '!varigunslinger_dmg_calc',
  '【角色基本設定 (1:套用  0:未套用)】',
  ['　幻變槍手', 'arcana'],
  '【技能使用次數】',
  ['　十字槍擊', 'useCross'],
  ['　　　彈雨', 'useBullet'],
  ['　　　退遠', 'useRetreat'],
  ['　迅捷連射', 'useRapid'],
  ['　重裝武力', 'useArtillery'],
  ['　毀滅砲擊', 'useCannon'],
  ['　死亡準星', 'useScope'],
  '【角色機體狀態】',
  ['物理攻擊水', 'water'],
  ['戰場序曲％', 'overture'],
  ['戰場狂吼％', 'roar'],
  ['狀態支援％', 'support'],
  ['力量團聚％', 'unity'],
  ['　連續攻擊', 'chain'],
  ['　要害貫通', 'vitalPierce'],
  ['　　　星塵', 'stardust'],
  '【角色乾淨面板 (↑↑不要開　　要開：娃娃包辦桌宗師，變身寵物隨意)】',
  ['最大攻擊力（沒裝子彈）', 'attackMax'],
  ['最小攻擊力（沒裝子彈）', 'attackMin'],
  ['子彈攻擊力', 'bulletAttack'],
  ['　　平衡％', 'balance'],
  ['　防禦貫通', 'armorPierce'],
  '【角色銳利等級 (不要計算要害貫通)】',
  ['　銳利等級', 'sharpness'],
  '【角色暴擊傷害】',
  ['　套裝效果', 'setCrit'],
  ['　娃娃背包', 'dollBag'],
  ['　　農場物', 'farmCrit'],
  ['　　　圖騰', 'totemCrit'],
  ['　　　稱號', 'titleCrit'],
  ['　　　聖水', 'holyCrit'],
  '【角色額外傷害】',
  ['　　農場物', 'farmBonus'],
  ['　　　圖騰', 'totemBonus'],
  ['　　　稱號', 'titleBonus'],
  '【角色秘法技能額外傷害】',
  ['　　秘法技能額外傷害增加％', 'arcanaBonus'],
  '【精靈武器】',
  ['　　　　精靈武器攻擊力增加', 'egoAttack'],
  ['　　精靈武器暴擊傷害增加％', 'egoCrit'],
  ['精靈武器最終暴擊機率增加％', 'egoFinalCrit'],
  ['精靈武器弱點分析額外傷害％', 'egoWeakness'],
  ['　精靈武器實體化額外傷害％', 'egoSummon'],
  '【角色武器 (預設為R7靈魂解放者雙槍，聚能S50)】',
  ['　　　　武器等級額外傷害％', 'weaponBonus'],
  ['　武器特殊改造Ｒ暴擊傷害％', 'specialR'],
  ['　武器特殊改造Ｓ額外傷害％', 'specialS'],
  ['　　　　武器衝射乘算倍率％', 'chargeMultiply'],
  ['　武器彈雨每一發加算倍率％', 'ergBullet'],
  ['　　　　聚能衝射加算倍率％', 'ergCharge'],
  ['聚能才能技能冷卻時間減少％', 'ergCooldown'],
  '【角色細工套裝 (自己算總和 max(身體所有部位細工總和,回音) )】',
  ['　十字槍擊傷害倍率細工等級', 'reforgeCross'],
  ['彈雨每一發傷害倍率細工等級', 'reforgeBulletHit'],
  ['　彈雨最大傷害倍率細工等級', 'reforgeBulletCap'],
  ['衝射每一發傷害倍率細工等級', 'reforgeCharge'],
  ['退遠每一發傷害倍率細工等級', 'reforgeRetreat'],
  ['　雙槍射擊維持時間細工等級', 'reforgeFrenzy'],
  '【角色狀態裝備】',
  ['　　　　　　　商城戰鬥服務', 'shopService'],
  ['　　　　　達可達的強力威光', 'auraDakoda'],
  ['　　　　安樂的碎片星塵形象', 'stardustShape'],
  ['　　農場卡莉亞赫的結界模型', 'farmBarrier'],
  ['　　特別的日月之神ＸＸ服裝', 'outfitSun'],
  ['　　特別的皇家學會戶外服裝', 'outfitAcademy'],
  ['　　蓋亞斯破壞連續攻擊套裝', 'setGaius'],
  ['終焉蓋亞斯破壞連續攻擊套裝', 'setFinalGaius'],
  ['　　精靈武器實體化增益發動', 'egoActive'],
  ['　　　　人類拉狄卡氣息發動', 'radeka'],
  '【戰鬥狀態參數 (根據個人需要自行調整)】',
  ['　　　　　轉化領域平均數量', 'domainCount'],
  ['　　　　槍手之眼覆蓋比例％', 'gunslingerEye'],
  ['　　命運星盤物理傷害增加％', 'tarot'],
  ['　魔法陣十字槍擊倍率增傷％', 'circleCross'],
  ['　魔法陣彈雨倍率限制增傷％', 'circleBulletCap'],
  ['魔法陣衝射每一發倍率增傷％', 'circleCharge'],
  ['魔法陣退遠每一發倍率增傷％', 'circleRetreat'],
  ['　魔法陣雙槍射擊時間增加秒', 'circleFrenzy'],
  ['　　遺物重裝武力倍率增傷％', 'relicArtillery'],
  ['　　遺物毀滅砲擊倍率增傷％', 'relicCannon'],
  ['　　遺物死亡準星倍率增傷％', 'relicScope'],
  '【目標減傷數值 (預設為雷楠的米勒：三段鉤拳+細工5,貓,蒼龍,刻印)】',
  ['　　　　　　　　　目標防禦', 'targetDefense'],
  ['　　　　　　　　　目標保護', 'targetProtection'],
  ['　　　　　　　目標銳利抵抗', 'targetPierceResist'],
  '【目標增傷狀態 (增傷預設為三段烙印+細工20+強化套裝)】',
  ['　　　目標增加受到的傷害％', 'targetTaken'],
  ['　命運編織倒吊人增傷倍率％', 'targetHanged'],
  ['　　鯨魚狐狸兔子增傷倍率％', 'targetWhale'],
  ['　　犬靈暴擊傷害增加倍率％', 'targetDog'],
  ['　　特性洞察之眼增傷倍率％', 'targetInsight'],
  '【普洛貓輸出結果】',
  ['　　　　　　　　　基本資訊', 'outBasic'],
  ['　　　　　　　　　戰鬥資訊', 'outCombat'],
  ['　　　角色機體提升效益分析', 'outAnalysis'],
  ['特殊改造與特別服裝效益分析', 'outSpecial'],
  '【電腦版DC右鍵/手機版DC長按訊息 複製文字，修改數值後貼上並輸出，這行不要刪，會報錯】',
];

/**
 * from: 'auto' is read from the code, 'manual' is typed by the player, 'fixed' keeps the template's number.
 * ask: the template's number belongs to one character, so it starts at 0 and the page asks for it.
 */
export const FIELDS = {
  arcana: { from: 'fixed', default: 1 },
  useCross: { from: 'manual', default: 4, common: true },
  useBullet: { from: 'manual', default: 4, common: true },
  useRetreat: { from: 'manual', default: 1, common: true },
  useRapid: { from: 'manual', default: 5, common: true },
  useArtillery: { from: 'manual', default: 6, common: true },
  useCannon: { from: 'manual', default: 6, common: true },
  useScope: { from: 'manual', default: 3, common: true },
  water: { from: 'manual', default: 1 },
  overture: { from: 'manual', default: 72 },
  roar: { from: 'manual', default: 0 },
  support: { from: 'manual', default: 12 },
  unity: { from: 'manual', default: 0 },
  chain: { from: 'manual', default: 1 },
  vitalPierce: { from: 'manual', default: 0 },
  stardust: { from: 'manual', default: 1 },
  attackMax: { from: 'auto', default: 0, common: true },
  attackMin: { from: 'auto', default: 0, common: true },
  bulletAttack: { from: 'auto', default: 10 },
  balance: { from: 'auto', default: 0, common: true },
  armorPierce: { from: 'auto', default: 0, common: true },
  sharpness: { from: 'auto', default: 0, ask: true, common: true },
  setCrit: { from: 'auto', default: 0 },
  dollBag: { from: 'manual', default: 5 },
  farmCrit: { from: 'auto', default: 0 },
  totemCrit: { from: 'auto', default: 0 },
  titleCrit: { from: 'auto', default: 0 },
  holyCrit: { from: 'auto', default: 0, ask: true },
  farmBonus: { from: 'auto', default: 0 },
  totemBonus: { from: 'auto', default: 0 },
  titleBonus: { from: 'auto', default: 0 },
  arcanaBonus: { from: 'auto', default: 0, ask: true },
  egoAttack: { from: 'auto', default: 0 },
  egoCrit: { from: 'auto', default: 0 },
  egoFinalCrit: { from: 'auto', default: 0 },
  egoWeakness: { from: 'auto', default: 0 },
  egoSummon: { from: 'auto', default: 0 },
  weaponBonus: { from: 'auto', default: 0 },
  specialR: { from: 'auto', default: 0, common: true },
  specialS: { from: 'auto', default: 0 },
  chargeMultiply: { from: 'auto', default: 0, common: true },
  ergBullet: { from: 'auto', default: 0 },
  ergCharge: { from: 'auto', default: 0 },
  ergCooldown: { from: 'auto', default: 0 },
  reforgeCross: { from: 'auto', default: 0 },
  reforgeBulletHit: { from: 'auto', default: 0 },
  reforgeBulletCap: { from: 'auto', default: 0 },
  reforgeCharge: { from: 'auto', default: 0 },
  reforgeRetreat: { from: 'auto', default: 0 },
  reforgeFrenzy: { from: 'auto', default: 0 },
  shopService: { from: 'auto', default: 0 },
  auraDakoda: { from: 'auto', default: 0 },
  stardustShape: { from: 'auto', default: 0, ask: true },
  farmBarrier: { from: 'auto', default: 0 },
  outfitSun: { from: 'auto', default: 0 },
  outfitAcademy: { from: 'auto', default: 0 },
  setGaius: { from: 'auto', default: 0 },
  setFinalGaius: { from: 'auto', default: 0 },
  egoActive: { from: 'manual', default: 1 },
  radeka: { from: 'manual', default: 0, ask: true },
  domainCount: { from: 'manual', default: 5 },
  gunslingerEye: { from: 'manual', default: 100 },
  tarot: { from: 'manual', default: 3 },
  circleCross: { from: 'manual', default: 0, ask: true },
  circleBulletCap: { from: 'manual', default: 0, ask: true },
  circleCharge: { from: 'manual', default: 0, ask: true },
  circleRetreat: { from: 'manual', default: 0, ask: true },
  circleFrenzy: { from: 'manual', default: 0, ask: true },
  relicArtillery: { from: 'auto', default: 0 },
  relicCannon: { from: 'auto', default: 0 },
  relicScope: { from: 'auto', default: 0 },
  targetDefense: { from: 'fixed', default: 688 },
  targetProtection: { from: 'fixed', default: 193 },
  targetPierceResist: { from: 'fixed', default: 2 },
  targetTaken: { from: 'fixed', default: 61 },
  targetHanged: { from: 'fixed', default: 5 },
  targetWhale: { from: 'fixed', default: 15 },
  targetDog: { from: 'fixed', default: 0 },
  targetInsight: { from: 'fixed', default: 0 },
  outBasic: { from: 'fixed', default: 0 },
  outCombat: { from: 'fixed', default: 1 },
  outAnalysis: { from: 'fixed', default: 1 },
  outSpecial: { from: 'fixed', default: 0 },
};

const REFORGE = {
  reforgeCross: 'SkillVar2:54303', reforgeBulletHit: 'SkillVar2:54307', reforgeBulletCap: 'SkillVar8:54307',
  reforgeCharge: 'SkillVar2:54306', reforgeRetreat: 'SkillVar2:54305', reforgeFrenzy: 'SkillVar1:54402',
};
const RELIC = { relicArtillery: 59121, relicCannon: 59122, relicScope: 59123 };

/** { [field]: { value, detail } } for what the code tells, with the fields every command shares. */
export function autoFields(gear, data, { weaponSet = 'I', manualFarm = [] } = {}) {
  const out = { ...commonFields(gear, data, { weaponSet, manualFarm }), ...relicValueFields(gear, data, RELIC) };
  if (!Array.isArray(gear.items)) return out;
  const set = (field, value, detail) => { out[field] = { value, detail }; };
  const nameOf = (item) => data.names[item.id] ?? `#${item.id}`;
  const worn = wornItems(gear, weaponSet);
  const main = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0])?.item;
  if (main) {
    const own = weaponOwn(main.id);
    if (own.bullet) set('ergBullet', own.bullet, `${nameOf(main)} 本身的效果`);
    if (own.charge) set('chargeMultiply', own.charge, `${nameOf(main)} 本身的效果`);
    const meta = parseMeta(main.metadata, ITEM_KEYS);
    const erg = data.erg({ dark: false, type: Number(meta.IMEET), level: Number(meta.IMEEL), weaponSet: 1 });
    if (Number(meta.IMEWSI) === 1 && erg) {
      const detail = `${nameOf(main)} 聚能 ${meta.IMEEL} 級`;
      if (data.ergColumn('add_var2')) set('ergCharge', Number(erg.add_var2) || 0, detail);
      if (data.ergColumn('add_var3')) set('ergCooldown', Number(erg.add_var3) || 0, detail);
    }
  }
  if (!loaded(data.metalware)) return out;
  const lines = worn.flatMap(({ item }) => metalwareList(item, data).map((r) => ({ ...r, name: nameOf(item) })));
  const echoes = echoList(gear, data).flatMap((e) => e.awakening);
  for (const [field, code] of Object.entries(REFORGE)) {
    const mine = lines.filter((r) => r.code === code);
    const total = mine.reduce((n, r) => n + r.level, 0);
    const echo = Math.max(0, ...echoes.filter((a) => a.code === code).map((a) => a.level));
    if (echo > total) set(field, echo, `回音石 ${echo}`);
    else set(field, total, mine.map((r) => `${r.name} ${r.level}`).join('＋') || NONE);
  }
  return out;
}
