// The !alchshooter_dmg_calc command of 普洛貓. The wording and the full-width spaces must stay as they are.
import { enchantCondition } from './conditions.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { weaponPockets, wornItems } from './sources.js';
import { oghamCombo, oghamList, relicList, setList } from './bonuses.js';
import { arrowRatio, ergValue, reforgeTotals, weaponOwn } from './rates.js';
import { autoFields as sharedFields, panelFields } from './procat.js';

/** A line as it is, or [label, field]. */
export const TEMPLATE = [
  '!alchshooter_dmg_calc',
  '【有效副本時間，以秒計=分鐘X60+秒】',
  ['副本時間秒', 'seconds'],
  '【符文變化技能,無=0,爆炎箭=1,流水射擊=2,三重極限=3】',
  ['　變化技能', 'changed'],
  '【星塵開關0/1】',
  ['　　穿心箭', 'dustMagnum'],
  ['　　爆炎箭', 'dustBurst'],
  ['　流水射擊', 'dustStream'],
  ['　三重極限', 'dustTriple'],
  '【技能使用次數】',
  ['　　穿心箭', 'useMagnum'],
  ['　　爆炎箭', 'useBurst'],
  ['　流水射擊', 'useStream'],
  ['　三重極限', 'useTriple'],
  ['　秘術聚狙', 'useSnipe'],
  '【有效副本時間內的狀態覆蓋率％】',
  ['　戰場狂吼', 'overRoar'],
  ['　力量團聚', 'overUnity'],
  ['　要害貫通', 'overVital'],
  ['精武實體化', 'overSummon'],
  ['人類拉狄卡', 'overHuman'],
  ['精靈拉狄卡', 'overElf'],
  ['　零秒狙擊', 'overSnipe'],
  '【狀態開關0/1】',
  ['　戰鬥服務', 'shopService'],
  ['達可達威光', 'auraDakoda'],
  ['名匠推進器', 'propeller'],
  ['物理攻擊水', 'water'],
  ['聖詠者戰場', 'songField'],
  ['　連續攻擊', 'chain'],
  '【狀態效果％】',
  ['戰場序曲％', 'overture'],
  ['戰場狂吼％', 'roar'],
  ['狀態支援％', 'support'],
  '【乾淨面板 (Ｘ攻水戰場狀支；Ｏ娃包辦桌宗師變身寵物)】',
  ['最大攻擊力', 'attackMax'],
  ['最小攻擊力', 'attackMin'],
  ['　　平衡％', 'balance'],
  ['　防禦貫通', 'armorPierce'],
  '【角色銳利等級 (不要算要害貫通)】',
  ['　銳利等級', 'sharpness'],
  '【暴擊】',
  ['農場額外暴擊率', 'farmRate'],
  ['農場暴擊傷', 'farmCrit'],
  ['圖騰暴擊傷', 'totemCrit'],
  ['稱號暴擊傷', 'titleCrit'],
  ['聖水暴擊傷', 'holyCrit'],
  ['套裝暴擊傷', 'setCrit'],
  ['娃包暴擊傷', 'dollBag'],
  '【額外傷害】',
  ['農場額外傷', 'farmBonus'],
  ['圖騰額外傷', 'totemBonus'],
  ['稱號額外傷', 'titleBonus'],
  ['套裝額外傷', 'setBonus'],
  ['長袍額外傷', 'robeBonus'],
  ['星盤額外傷', 'tarotBonus'],
  '【秘法傷害】',
  ['飾品秘法傷', 'accessoryArcana'],
  ['圖騰秘法傷', 'totemArcana'],
  '【星塵細項設定】',
  ['　　星塵外型支援傷害增加％', 'dustShape'],
  ['　命運編織星星狀態增加率％', 'starRaise'],
  ['　命運編織星星狀態覆蓋率％', 'starCover'],
  '【武器 (預設為R7終焉毀滅之弓+箭)】',
  ['　　　　武器等級額外傷害％', 'weaponBonus'],
  ['　武器特殊改造Ｒ暴擊傷害％', 'specialR'],
  ['　武器特殊改造Ｓ額外傷害％', 'specialS'],
  ['　　　武器穿心箭加算倍率％', 'magnumAdd'],
  ['　　　武器爆裂箭加算倍率％', 'crashAdd'],
  ['　　　武器穿心箭乘算倍率％', 'magnumMultiply'],
  ['　　　武器爆裂箭乘算倍率％', 'crashMultiply'],
  ['　黑暗聚能增加穿心箭倍率％', 'darkErg'],
  ['　　　　箭矢等級額外傷害％', 'arrowBonus'],
  ['　　　　箭矢增加傷害倍率％', 'arrowRate'],
  '【技能倍率】',
  ['穿心箭－－－－－瞄準比例％', 'aim'],
  ['穿心箭－－連續技卡均增傷％', 'chainCard'],
  ['穿心箭－－－－－套裝０／１', 'magnumSet'],
  ['穿心箭－－－－－－細工等級', 'magnumReforge'],
  ['穿心箭－－－－－魔法陣等級', 'magnumCircle'],
  ['穿心箭－－－－－－符文等級', 'magnumOgham'],
  ['爆裂箭－－－－－－細工等級', 'crashReforge'],
  ['爆裂箭－－－－－－符文等級', 'crashOgham'],
  ['爆炎箭－－－－－－遺物等級', 'burstRelic'],
  ['爆炎箭－－－－－－符文等級', 'burstOgham'],
  ['流水射擊－－－－－遺物等級', 'streamRelic'],
  ['流水射擊－－－－－符文等級', 'streamOgham'],
  ['三重極限－－－－－遺物等級', 'tripleRelic'],
  ['三重極限－－－－－符文等級', 'tripleOgham'],
  ['精通火鍊金術－－－細工等級', 'fireReforge'],
  ['精通水鍊金術－－－細工等級', 'waterReforge'],
  ['精通風鍊金術－－－細工等級', 'windReforge'],
  ['精通土鍊金術－－－細工等級', 'earthReforge'],
  '【裝備0/1】',
  ['　　特別的日月之神ＸＸ服裝', 'outfitSun'],
  ['　　特別的皇家學會戶外服裝', 'outfitAcademy'],
  ['　連續攻擊發動機率增加套裝', 'comboSet'],
  '【目標減傷數值 (預設為雷楠：三段鉤拳+細工5,貓蒼水球,刻印,沒聖歌雪人魔法陣)】',
  ['　　　　　　　　　目標防禦', 'targetDefense'],
  ['　　　　　　　　　目標保護', 'targetProtection'],
  ['　　　　　　　目標銳利抵抗', 'targetPierceResist'],
  '【目標增傷狀態 (增傷預設為三段烙印+細工20+強化套裝)】',
  ['　　　目標增加受到的傷害％', 'targetTaken'],
  ['　　鯨魚狐狸兔子增傷倍率％', 'targetWhale'],
  ['　命運編織倒吊人增傷倍率％', 'targetHanged'],
  ['　命運編織倒吊人覆蓋比例％', 'targetHangedCover'],
  ['　　特性洞察之眼增傷倍率％', 'targetInsight'],
  ['　　特性洞察之眼覆蓋比例％', 'targetInsightCover'],
  '【普洛貓輸出結果】',
  ['　基本資訊', 'outBasic'],
  ['　戰鬥資訊', 'outCombat'],
  ['　變數分析', 'outAnalysis'],
  ['　星塵分析', 'outStardust'],
  '【電腦版DC右鍵/手機版DC長按訊息 複製文字，修改數值後貼上並輸出，這行不要刪，會報錯】',
];

/**
 * As in procat.js, with label: the name on the page where the one of the template needs its section to be understood.
 * A default in quotes keeps the digits of the template.
 */
export const FIELDS = {
  seconds: { from: 'manual', default: 600, common: true },
  changed: { from: 'auto', default: 0, common: true },
  dustMagnum: { from: 'manual', default: 1, label: '星塵：穿心箭' },
  dustBurst: { from: 'manual', default: 1, label: '星塵：爆炎箭' },
  dustStream: { from: 'manual', default: 1, label: '星塵：流水射擊' },
  dustTriple: { from: 'manual', default: 1, label: '星塵：三重極限' },
  useMagnum: { from: 'manual', default: 550, common: true, label: '穿心箭 次數' },
  useBurst: { from: 'manual', default: 80, common: true, label: '爆炎箭 次數' },
  useStream: { from: 'manual', default: 60, common: true, label: '流水射擊 次數' },
  useTriple: { from: 'manual', default: 20, common: true, label: '三重極限 次數' },
  useSnipe: { from: 'manual', default: 1, common: true, label: '秘術聚狙 次數' },
  overRoar: { from: 'manual', default: '39.00', label: '戰場狂吼 覆蓋率％' },
  overUnity: { from: 'manual', default: '00.00', label: '力量團聚 覆蓋率％' },
  overVital: { from: 'manual', default: '30.00', label: '要害貫通 覆蓋率％' },
  overSummon: { from: 'manual', default: '39.00', label: '精武實體化 覆蓋率％' },
  overHuman: { from: 'manual', default: '00.00', label: '人類拉狄卡 覆蓋率％' },
  overElf: { from: 'manual', default: '100.00', label: '精靈拉狄卡 覆蓋率％' },
  overSnipe: { from: 'manual', default: '99.00', label: '零秒狙擊 覆蓋率％' },
  shopService: { from: 'auto', default: 0 },
  auraDakoda: { from: 'auto', default: 0 },
  propeller: { from: 'manual', default: 0, ask: true },
  water: { from: 'manual', default: 1 },
  songField: { from: 'manual', default: 1 },
  chain: { from: 'manual', default: 1 },
  overture: { from: 'manual', default: '80.00' },
  roar: { from: 'manual', default: 35.2 },
  support: { from: 'manual', default: 12 },
  attackMax: { from: 'auto', default: 0, common: true },
  attackMin: { from: 'auto', default: 0, common: true },
  balance: { from: 'auto', default: 0, common: true },
  armorPierce: { from: 'auto', default: 0, common: true },
  sharpness: { from: 'auto', default: 0, ask: true, common: true },
  farmRate: { from: 'auto', default: 0 },
  farmCrit: { from: 'auto', default: 0 },
  totemCrit: { from: 'auto', default: 0 },
  titleCrit: { from: 'auto', default: 0 },
  holyCrit: { from: 'manual', default: 0, ask: true },
  setCrit: { from: 'auto', default: 0 },
  dollBag: { from: 'manual', default: 3 },
  farmBonus: { from: 'auto', default: 0 },
  totemBonus: { from: 'auto', default: 0 },
  titleBonus: { from: 'auto', default: 0 },
  setBonus: { from: 'manual', default: 0 },
  robeBonus: { from: 'manual', default: 0 },
  tarotBonus: { from: 'manual', default: 0 },
  accessoryArcana: { from: 'manual', default: 0, ask: true },
  totemArcana: { from: 'manual', default: 0, ask: true },
  dustShape: { from: 'manual', default: 0, ask: true },
  starRaise: { from: 'manual', default: 13.2 },
  starCover: { from: 'manual', default: '00.00' },
  weaponBonus: { from: 'auto', default: 0 },
  specialR: { from: 'auto', default: 0, common: true },
  specialS: { from: 'auto', default: 0 },
  magnumAdd: { from: 'auto', default: 0 },
  crashAdd: { from: 'auto', default: 0 },
  magnumMultiply: { from: 'auto', default: 0 },
  crashMultiply: { from: 'auto', default: 0 },
  darkErg: { from: 'auto', default: 0 },
  arrowBonus: { from: 'auto', default: 0 },
  arrowRate: { from: 'auto', default: 0 },
  aim: { from: 'manual', default: 90, label: '穿心箭 瞄準比例％' },
  chainCard: { from: 'manual', default: 35.5, label: '穿心箭 連續技卡均增傷％' },
  magnumSet: { from: 'auto', default: 0, label: '穿心箭 套裝０／１' },
  magnumReforge: { from: 'auto', default: 0, label: '穿心箭 細工等級' },
  magnumCircle: { from: 'auto', default: 0, common: true, label: '穿心箭 魔法陣等級' },
  magnumOgham: { from: 'auto', default: 0, label: '穿心箭 符文等級' },
  crashReforge: { from: 'auto', default: 0, label: '爆裂箭 細工等級' },
  crashOgham: { from: 'auto', default: 0, label: '爆裂箭 符文等級' },
  burstRelic: { from: 'auto', default: 0, label: '爆炎箭 遺物等級' },
  burstOgham: { from: 'auto', default: 0, label: '爆炎箭 符文等級' },
  streamRelic: { from: 'auto', default: 0, label: '流水射擊 遺物等級' },
  streamOgham: { from: 'auto', default: 0, label: '流水射擊 符文等級' },
  tripleRelic: { from: 'auto', default: 0, label: '三重極限 遺物等級' },
  tripleOgham: { from: 'auto', default: 0, label: '三重極限 符文等級' },
  fireReforge: { from: 'auto', default: 0, label: '精通火鍊金術 細工等級' },
  waterReforge: { from: 'auto', default: 0, label: '精通水鍊金術 細工等級' },
  windReforge: { from: 'auto', default: 0, label: '精通風鍊金術 細工等級' },
  earthReforge: { from: 'auto', default: 0, label: '精通土鍊金術 細工等級' },
  outfitSun: { from: 'auto', default: 0 },
  outfitAcademy: { from: 'auto', default: 0 },
  comboSet: { from: 'auto', default: 0 },
  targetDefense: { from: 'fixed', default: '687.70 - 00.00' },
  targetProtection: { from: 'fixed', default: '192.33 - 00.00' },
  targetPierceResist: { from: 'fixed', default: 2 },
  targetTaken: { from: 'fixed', default: 61 },
  targetWhale: { from: 'fixed', default: 15 },
  targetHanged: { from: 'fixed', default: 5 },
  targetHangedCover: { from: 'fixed', default: 95 },
  targetInsight: { from: 'fixed', default: 5 },
  targetInsightCover: { from: 'fixed', default: 40 },
  outBasic: { from: 'fixed', default: 0 },
  outCombat: { from: 'fixed', default: 1 },
  outAnalysis: { from: 'fixed', default: 1 },
  outStardust: { from: 'fixed', default: 1 },
};

const CHANGED = { 59060: 1, 59061: 2, 59064: 3 };
const REFORGE = {
  magnumReforge: 'SkillVar1:21002', crashReforge: 'SkillVar2:22011',
  fireReforge: 'SkillVar1:35016', waterReforge: 'SkillVar1:35017', earthReforge: 'SkillVar1:35018', windReforge: 'SkillVar1:35019',
};
const OGHAM = {
  magnumOgham: 'SkillVar1:21002', crashOgham: 'SkillVar2:22011', burstOgham: 'SkillVar2:59060', streamOgham: 'SkillVar5:59061', tripleOgham: 'SkillVar6:59064',
};
const RELIC = { burstRelic: 59060, streamRelic: 59061, tripleRelic: 59064 };
const MAGNUM_SET = 20;
const COMBO_SETS = [87, 93]; // 連續攻擊發動機率增加
const CIRCLE_STEP = 10; // % per level of the magnum shot circle
const BOWS = [5, 6]; // weapon sets of the erg tables: bow, crossbow
const PIERCING = 109;

const NONE = '沒有這項';
const loaded = (index) => Object.keys(index).length > 0;

/**
 * Piercing level: LP plus enchant lines 109, which is what the client shows on an item (iruneko itemrecord-metadata.md). That the worn items add up is assumed.
 * null when the weapon has no LP in the code: older codes left it out.
 */
export function sharpnessOf(gear, data, weaponSet) {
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
  return { value: parts.reduce((n, p) => n + p.value, 0), detail: `${parts.map((p) => `${p.name} ${p.value}`).join('＋') || NONE}（各件相加為推定）` };
}

/** { [field]: { value, detail } } for what the code tells; see autoFields() of procat.js. */
export function autoFields({ gear, data, weaponSet, manualFarm, table, circles, manual = {} }) {
  const shared = { ...sharedFields(gear, data, { weaponSet, manualFarm }), ...panelFields(table) };
  const out = Object.fromEntries(Object.entries(shared).filter(([field]) => field in FIELDS));
  const set = (field, value, detail) => { out[field] = { value, detail }; };
  const nameOf = (item) => data.names[item.id] ?? `#${item.id}`;
  if (shared.farmBarrier) set('farmRate', shared.farmBarrier.value, '農場有擺結界模型就填 1（推定這欄指的是它）');

  if (Array.isArray(gear.ogham) && loaded(data.oghamAbility)) {
    const combo = oghamCombo(gear, data);
    if (data.oghamCombos.length) set('changed', CHANGED[combo?.skill_id] ?? 0, combo ? `歐甘組合「${combo.local_name}」` : '沒有歐甘組合');
    const abilities = oghamList(gear, data).flatMap((o) => o.abilities);
    if (abilities.every((a) => a.ability_code && Number.isFinite(a.level))) {
      for (const [field, code] of Object.entries(OGHAM)) {
        const mine = abilities.filter((a) => a.ability_code === code);
        set(field, mine.reduce((n, a) => n + a.level, 0), mine.map((a) => `歐甘 ${a.level} 級`).join('＋') || NONE);
      }
    }
  }

  // The rate table takes the bonus in %, this command the level.
  const circle = manual.circleMagnum ?? circles?.values.circleMagnum;
  if (circle !== undefined) set('magnumCircle', circle / CIRCLE_STEP, `魔法陣 +${circle}%，每級 ${CIRCLE_STEP}%`);

  if (!Array.isArray(gear.items)) return out;
  const worn = wornItems(gear, weaponSet);
  const [mainPocket, ...offPockets] = weaponPockets(weaponSet);
  const main = worn.find((e) => e.pocket === mainPocket)?.item;
  if (main) {
    const own = weaponOwn(main.id);
    for (const [field, key] of [['magnumAdd', 'magnumAdd'], ['crashAdd', 'crashAdd'], ['magnumMultiply', 'magnum'], ['crashMultiply', 'crash']]) {
      set(field, own[key] ?? 0, own[key] ? `${nameOf(main)} 本身的效果` : `${nameOf(main)} 沒有這項`);
    }
    const ergs = BOWS.map((kind) => ergValue(main, data, { set: kind, dark: true }));
    if (ergs.every((e) => !e.missing.length)) set('darkErg', ergs.reduce((n, e) => n + e.value, 0), ergs.some((e) => e.value) ? `${nameOf(main)} 黑暗聚能` : NONE);
  }
  const arrow = worn.find((e) => offPockets.includes(e.pocket))?.item;
  if (arrow) {
    const meta = parseMeta(arrow.metadata, ITEM_KEYS);
    set('arrowBonus', Number(meta.IMRBT) === 6 ? Number(meta.IMRBV) || 0 : 0, nameOf(arrow));
    set('arrowRate', arrowRatio(arrow.id), `${nameOf(arrow)} 本身的效果`);
  }
  const sharpness = sharpnessOf(gear, data, weaponSet);
  if (sharpness) set('sharpness', sharpness.value, sharpness.detail);

  if (loaded(data.metalware)) {
    const totals = reforgeTotals(gear, data, weaponSet);
    for (const [field, code] of Object.entries(REFORGE)) {
      const r = totals[code];
      set(field, r?.level ?? 0, r ? `${r.echo ? '回音石' : '細工合計'} ${r.level}` : NONE);
    }
  }
  if (loaded(data.optionsets)) {
    // The code has the percentage of a relic, not its level.
    const relics = relicList(gear, data);
    for (const [field, skill] of Object.entries(RELIC)) if (!relics.some((r) => r.skillId === skill || (r.enabled && r.text === null))) set(field, 0, NONE);
  }
  if (loaded(data.setElements) && data.itemSets.size) {
    const sets = setList(worn.map((e) => e.item), data);
    for (const [field, ids] of [['magnumSet', [MAGNUM_SET]], ['comboSet', COMBO_SETS]]) {
      const mine = sets.filter((s) => ids.includes(s.id));
      if (mine.every((s) => s.points !== null)) set(field, Number(mine.some((s) => s.active)), mine.map((s) => `${s.name} ${s.points}/${s.need}`).join('、') || NONE);
    }
  }
  return out;
}
