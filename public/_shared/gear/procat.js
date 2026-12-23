// The !varigunslinger_dmg_calc command of 普洛貓, a Discord bot. The wording and the full-width spaces must stay as they are.
import { DAGDA } from './final-damage.js';
import { enchantCondition } from './conditions.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { itemEffects, lacksArcanaDamage, sumEffects, totemList, weaponPockets, wornItems } from './sources.js';
import { farmList, farmTotal } from './farm.js';
import { BATTLE_SERVICE, unreadBless, awakening, echoList, egoList, metalwareList, relicList, setList, titleEffects } from './bonuses.js';
import { weaponOwn } from './rates.js';
import { specialUpgrade } from './special.js';
import { displayed } from './info.js';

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

const HOLY_WATER_CRIT = 265;
const ACCESSORIES = [16, 17];
const FARM_BARRIER = 5030526; // the other barrier model gives nothing
const COMBO_SETS = [87, 93]; // 連續攻擊發動機率增加
const SUMMON_BONUS = 10; // bonus damage of the summoned dual guns at every rank, tw v175
const REFORGE = {
  reforgeCross: 'SkillVar2:54303', reforgeBulletHit: 'SkillVar2:54307', reforgeBulletCap: 'SkillVar8:54307',
  reforgeCharge: 'SkillVar2:54306', reforgeRetreat: 'SkillVar2:54305', reforgeFrenzy: 'SkillVar1:54402',
};
const RELIC = { relicArtillery: 59121, relicCannon: 59122, relicScope: 59123 };

const round = (v) => Math.round(v * 100) / 100;
const loaded = (index) => Object.keys(index).length > 0;
const PIERCING = 109;

/**
 * Piercing level: LP plus enchant lines 109, which is what the client shows on an item (iruneko itemrecord-metadata.md). That the worn items add up is assumed.
 * null when the weapon has no LP in the code: older codes left it out.
 */
function sharpnessOf(gear, data, weaponSet) {
  const worn = wornItems(gear, weaponSet);
  const lp = ({ item }) => parseMeta(item.metadata, ITEM_KEYS).LP;
  const main = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0]);
  if (!main || lp(main) === undefined) return null;
  const parts = worn.flatMap((e) => {
    const { item } = e;
    const name = data.names[item.id] ?? `#${item.id}`;
    const lines = [[item.prefixEffects, item.enchantPrefix], [item.suffixEffects, item.enchantSuffix]]
      .flatMap(([list, id]) => (list ?? []).filter((l) => l.code === PIERCING && enchantCondition(l, null, data.optionsets[id], gear).met === true));
    return [{ name, value: Number(lp(e)) || 0 }, ...lines.map((l) => ({ name: '附魔', value: l.value }))].filter((p) => p.value);
  });
  return { value: parts.reduce((n, p) => n + p.value, 0), detail: `${parts.map((p) => `${p.name} ${p.value}`).join('＋') || '沒有這項'}。依複製代碼當下穿戴的裝備計算，沒穿長袍就不含長袍` };
}

/**
 * { [field]: { value, detail } } for what the code tells. A field that is missing here
 * could not be read, so the player has to fill it.
 */
export function autoFields(gear, data, { weaponSet = 'I', manualFarm = [] } = {}) {
  const out = {};
  const set = (field, value, detail) => { out[field] = { value: round(value), detail }; };
  const nameOf = (item) => data.names[item.id] ?? `#${item.id}`;
  /** rows: [{ name, stats }] → the sum of one stat and the rows that give it. */
  const fromRows = (field, stat, rows) => {
    const giving = rows.filter((r) => r.stats[stat]);
    set(field, giving.reduce((n, r) => n + r.stats[stat], 0), giving.map((r) => `${r.name} ${round(r.stats[stat])}`).join('＋') || '沒有這項');
  };

  if (Array.isArray(gear.items)) {
    const worn = wornItems(gear, weaponSet);
    const main = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0]);
    if (main) mainHand(main);
    // Holy water on a relic that is off does nothing, as in the source table.
    const off = relicList(gear, data).filter((r) => !r.enabled).map((r) => r.pocket);
    const wet = worn.filter((e) => !off.includes(e.pocket)).map(({ item }) => ({ name: nameOf(item),
      value: (item.blessEffects ?? []).reduce((n, l) => n + (l.code === HOLY_WATER_CRIT ? l.value : 0), 0) })).filter((r) => r.value);
    if (!worn.some((e) => unreadBless(e.item))) set('holyCrit', wet.reduce((n, r) => n + r.value, 0), wet.map((r) => `${r.name} ${round(r.value)}`).join('＋') || '沒有這項');
    const arcanaOf = (e) => { const { base, enchant } = itemEffects(e, gear, data); return sumEffects([...base, ...enchant]).arcanaDamage ?? 0; };
    const accessories = worn.filter((e) => ACCESSORIES.includes(e.pocket)).map((e) => ({ name: nameOf(e.item), value: arcanaOf(e) })).filter((r) => r.value);
    set('accessoryArcana', accessories.reduce((n, r) => n + r.value, 0), accessories.map((r) => `${r.name} ${round(r.value)}`).join('＋') || '沒有這項');
    const sharpness = sharpnessOf(gear, data, weaponSet);
    if (sharpness) set('sharpness', sharpness.value, sharpness.detail);
    if (loaded(data.metalware)) reforges(worn);
    if (loaded(data.optionsets)) {
      const relics = relicList(gear, data);
      for (const [field, skill] of Object.entries(RELIC)) {
        const mine = relics.filter((r) => r.skillId === skill);
        if (mine.every((r) => Number.isFinite(r.value))) set(field, mine.reduce((n, r) => n + (r.value ?? 0), 0), mine.map((r) => r.text).join('＋') || '沒有這項');
      }
    }
    if (loaded(data.names)) outfits(worn);
    if (loaded(data.setElements) && data.itemSets.size) {
      const sets = setList(worn.map((e) => e.item), data);
      const active = sets.filter((s) => s.active).map((s) => ({ name: s.name, stats: sumEffects(s.effects) }));
      fromRows('setCrit', 'critDamage', active);
      fromRows('setBonus', 'extraDamage', active);
      if (loaded(data.names)) gaius(worn, sets);
    }
  }

  const titles = gear.profile?.titles;
  if (titles && loaded(data.titles)) {
    const rows = [titles.titleId, titles.optionTitleId].map((id) => titleEffects(id, data, gear.profile.multiClass?.currentClassId))
      .filter(Boolean).map((t) => ({ name: t.name, stats: sumEffects(t.effects) }));
    fromRows('titleCrit', 'critDamage', rows);
    fromRows('titleBonus', 'extraDamage', rows);
  }
  const farmKnown = loaded(data.names) && loaded(data.farm.facilities);
  if (Array.isArray(gear.farm) ? farmKnown : manualFarm.length) {
    const total = farmTotal(farmList(gear, data, manualFarm));
    set('farmCrit', total.critDamage ?? 0, '農場物品合計');
    set('farmBonus', total.extraDamage ?? 0, '農場物品合計');
  }
  if (Array.isArray(gear.farm) && loaded(data.farm.facilities)) {
    set('farmBarrier', Number(gear.farm.some((f) => data.farm.facilities[f?.facility] === FARM_BARRIER)), '農場擺設');
  }
  if (Array.isArray(gear.totems)) {
    const total = sumEffects(totemList(gear, data.names).flatMap((t) => t.effects));
    set('totemCrit', total.critDamage ?? 0, '圖騰合計');
    set('totemBonus', total.extraDamage ?? 0, '圖騰合計');
    if (!lacksArcanaDamage(gear)) {
      const totem = total.arcanaDamage ?? 0;
      const given = (part) => wornItems(gear, weaponSet).reduce((n, e) => n + (sumEffects(itemEffects(e, gear, data)[part]).arcanaDamage ?? 0), 0);
      const [enchant, own] = [given('enchant'), given('base')];
      set('totemArcana', totem, '圖騰合計');
      const awake = awakening(gear, data)?.arcanaDamage ?? 0;
      set('arcanaBonus', round(totem + enchant + awake + own), `圖騰 ${round(totem)}＋附魔 ${round(enchant)}＋覺醒 ${round(awake)}${own ? `＋裝備 ${round(own)}` : ''}`);
    }
  }
  if (Number.isFinite(gear.stardust?.supportDamage)) {
    const most = gear.stardust.supportDamage;
    const detail = most ? '星塵形象' : '沒有這項';
    set('stardustShape', Number(most > 0), detail);
    set('dustShape', most, detail);
  }
  if (Array.isArray(gear.conditions)) {
    const on = gear.conditions.some((c) => c?.id === BATTLE_SERVICE);
    set('shopService', Number(on), on ? '優質戰鬥服務' : '沒有這項');
  }
  return out;

  function mainHand({ pocket, item }) {
    const meta = parseMeta(item.metadata, ITEM_KEYS);
    if (Number(meta.IMRBT) === 6 && Number.isFinite(Number(meta.IMRBV))) set('weaponBonus', Number(meta.IMRBV), nameOf(item));
    const up = specialUpgrade(item);
    if (!up || up.known) {
      const given = sumEffects(up?.effects ?? []);
      const detail = up ? `${nameOf(item)} 特殊改造 ${up.label}` : `${nameOf(item)} 沒有特殊改造`;
      set('specialR', up?.type === 'R' ? given.critDamage : 0, detail);
      set('specialS', up?.type === 'S' ? given.extraDamage : 0, detail);
    }
    const own = weaponOwn(item.id);
    if (own.bullet) set('ergBullet', own.bullet, `${nameOf(item)} 本身的效果`);
    if (own.charge) set('chargeMultiply', own.charge, `${nameOf(item)} 本身的效果`);
    const erg = data.erg({ dark: false, type: Number(meta.IMEET), level: Number(meta.IMEEL), weaponSet: 1 });
    if (Number(meta.IMEWSI) === 1 && erg) {
      const detail = `${nameOf(item)} 聚能 ${meta.IMEEL} 級`;
      if (data.ergColumn('add_var2')) set('ergCharge', Number(erg.add_var2) || 0, detail);
      if (data.ergColumn('add_var3')) set('ergCooldown', Number(erg.add_var3) || 0, detail);
    }
    const ego = egoList(gear, data).find((e) => e.pocket === pocket);
    if (!ego || ego.rows.some((r) => !r.description)) return;
    const stats = sumEffects(ego.effects);
    const row = (id) => ego.rows.find((r) => r.id === id);
    const step = (r) => (r ? Number(/\[\*?([\d.]+)%\]/.exec(r.description)?.[1]) * r.level : 0);
    set('egoAttack', stats.attackMax ?? 0, '精靈武器能力');
    set('egoCrit', stats.critDamage ?? 0, '精靈武器能力');
    set('egoFinalCrit', step(row(105)), '精靈武器能力');
    set('egoWeakness', step(row(202)), '精靈武器能力');
    set('egoSummon', SUMMON_BONUS + step(row(304)), `實體化 ${SUMMON_BONUS}＋能力 ${step(row(304))}`);
  }

  function reforges(worn) {
    const lines = worn.flatMap(({ item }) => metalwareList(item, data).map((r) => ({ ...r, name: nameOf(item) })));
    const echoes = echoList(gear, data).flatMap((e) => e.awakening);
    for (const [field, code] of Object.entries(REFORGE)) {
      const mine = lines.filter((r) => r.code === code);
      const total = mine.reduce((n, r) => n + r.level, 0);
      const echo = Math.max(0, ...echoes.filter((a) => a.code === code).map((a) => a.level));
      if (echo > total) set(field, echo, `回音石 ${echo}`);
      else set(field, total, mine.map((r) => `${r.name} ${r.level}`).join('＋') || '沒有這項');
    }
  }

  function outfits(worn) {
    const at = (pocket) => { const e = worn.find((x) => x.pocket === pocket); return e ? nameOf(e.item) : ''; };
    const flag = (field, pocket, start) => set(field, Number(at(pocket).startsWith(start)), at(pocket) || '沒有裝備');
    const aura = worn.some((e) => e.pocket === 51 && e.item.id === DAGDA.id);
    set('auraDakoda', Number(aura), aura ? DAGDA.name : at(51) || '沒有裝備');
    flag('outfitSun', 5, '特別的日月之神');
    flag('outfitAcademy', 5, '特別的皇家學會戶外服裝');
  }

  function gaius(worn, sets) {
    const mine = sets.filter((s) => COMBO_SETS.includes(s.id));
    if (mine.some((s) => s.points === null)) return;
    const active = mine.some((s) => s.active);
    const has = (start) => worn.some((e) => nameOf(e.item).startsWith(start));
    const final = active && has('終焉蓋亞斯破壞');
    const detail = mine.map((s) => `${s.name} ${s.points}/${s.need}`).join('、') || '沒有這項套裝';
    set('setFinalGaius', Number(final), detail);
    set('setGaius', Number(active && !final && has('蓋亞斯破壞')), detail);
  }
}

/**
 * The fields that are numbers of the stat panel, from sourceTable(). The attack is asked for without bullets.
 * A number that lacks a part, or may be over a cap the code does not tell, is left to the player.
 */
export function panelFields({ totals, bullets }) {
  const out = {};
  for (const [field, label] of [['attackMax', '最大傷害'], ['attackMin', '最小傷害'], ['balance', '平衡性'], ['armorPierce', '防禦貫通']]) {
    const { value, partial, capUnknown } = totals[field];
    if (value === null || partial || capUnknown) continue;
    const loadedWith = bullets[field] ?? 0;
    out[field] = { value: displayed(field, value - loadedWith), detail: `素質資訊的${label}${loadedWith ? `，扣掉子彈 ${loadedWith}` : ''}` };
  }
  // Taken for the damage the window adds while the gun is loaded, 5 for the sample; the default of the template is 10.
  if (bullets.attackMax) out.bulletAttack = { value: bullets.attackMax, detail: '主手裝填的子彈所加的最大傷害' };
  return out;
}

/** circles: what pickCircles() gives. */
export function circleFields(circles) {
  const detail = !circles || circles.chosen === null ? '沒有使用魔法陣' : `魔法陣第 ${circles.chosen + 1} 組`;
  return Object.fromEntries(Object.entries(circles?.values ?? {}).map(([field, value]) => [field, { value, detail }]));
}
