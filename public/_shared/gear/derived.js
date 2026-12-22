// Numbers of one arcana that the stat window does not show, made from the finished stats and the sources.
import { enchantCondition } from './conditions.js';
import { displayed, raceOf } from './info.js';
import { echoList, metalwareList, oghamList, setList, titleEffects } from './bonuses.js';
import { ergValue, reforgeTotals, unreadLines } from './rates.js';
import { charmOption, weaponPockets, wornItems } from './sources.js';
import { weaponKind } from './weapon-kind.js';

/**
 * Damage of the puppet, as its own window shows it (iruneko puppet-damage.md). Checked with the clown puppet of one character
 * at rank 1 and handle erg 50 (windows 1979~3479 and 1999~3545) and with the packets of the server, which keeps `fixed` (310 and 469)
 * apart from the owner's part. The minimum has 150 more than its known sources, in `fixed`: taken as the erg once again.
 */
const SIDES = [
  { stat: 'attackMax', word: '最大', param: 'marionette_damage_max', code: 178, charm: 20, own: 1, control: 2, triple: 2, puppet: 3 },
  { stat: 'attackMin', word: '最小', param: 'marionette_damage_min', code: 177, charm: 41, own: 0, control: 1, triple: 1, puppet: 2, ergAgain: true },
];
const PUPPETS = [{ skill: 54081, name: '小丑人偶' }, { skill: 54082, name: '巨像人偶', assumed: true }];
const CONTROL = 54001;
const TRIPLE = 59160;
const HANDLE_ERG = 4;
// marionette_damage_min and _max of itemDB_Weapon.xml (all items of tw v175 looked through, not in gamedata: copy again for a new version),
// the same number on both sides.
const HANDLE_DAMAGE = { __proto__: null, 1070002: 100, 1070019: 100, 1070022: 100, 1070014: 200, 1070028: 200 };

const OWNER = { group: 'owner', label: '主人', name: '角色自己的數字' };
const holdsHandle = (item) => item && weaponKind(item.id) === 'handle';
const add = (from) => from.reduce((n, f) => n + f.value, 0);

/** Where the reforge or echo stone lines of an ability are: [{ pocket, value }]. */
function reforgeSpots(key, { gear, data, worn, reforges }) {
  const total = reforges[key];
  if (!total) return [];
  if (total.echo) return [{ pocket: echoList(gear, data).find((e) => e.awakening.some((a) => a.code === key && a.value === total.value))?.pocket, value: total.value }];
  return worn.flatMap(({ pocket, item }) => metalwareList(item, data).filter((r) => r.code === key && r.value !== null).map((r) => ({ pocket, value: r.value })));
}

function puppetAttack({ gear, data, totals, weaponSet }) {
  const worn = wornItems(gear, weaponSet);
  const handle = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0])?.item;
  const reforges = reforgeTotals(gear, data, weaponSet);
  const unread = unreadLines(gear, data, weaponSet);
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  const titles = [titleId, optionTitleId].filter(Boolean);
  const erg = ergValue(handle, data, { set: HANDLE_ERG });
  // "marionette_damage_max +8": effects without a stat column stay text.
  const texts = [['稱號', titleId], ['第二稱號', optionTitleId]]
    .flatMap(([label, id]) => (titleEffects(id, data, gear.profile?.multiClass?.currentClassId)?.unmapped ?? []).map((text) => ({ label, text })));
  const rank = (skill) => gear.skillRanks?.[skill] ?? 0;
  const variable = (skill, n) => (data.rank(skill, rank(skill), raceOf(gear)) ?? data.rank(skill, rank(skill), 'base'))?.[`var${n}`];

  const side = ({ stat, word, param, code, charm, own, control, triple, puppet, ergAgain }) => ({ skill, name, assumed }) => {
    const owner = totals[stat];
    const used = [[skill, puppet], [CONTROL, control], [TRIPLE, triple]];
    const [puppetValue, controlValue, tripleValue] = used.map(([id, n]) => variable(id, n));
    const noNumber = used.filter(([id, n]) => !Number.isFinite(variable(id, n))).map(([id]) => id);
    const tables = [
      ...(gear.skillRanks && noNumber.length ? [`技能 ${noNumber.join('、')} 的數值`] : []), ...erg.missing,
      ...new Set([...unread(`SkillVar${control}:${CONTROL}`), ...unread(param)]), ...titles.filter((id) => !data.titles[id]).map((id) => `稱號 #${id}`),
    ];
    const isHandle = holdsHandle(handle);
    const missing = [
      ...(isHandle ? [] : ['主手沒有拿手把']),
      ...(gear.skillRanks ? [] : ['技能段位']),
      ...(isHandle && tables.length ? [`遊戲資料：${tables.join('、')}`] : []),
      ...(owner.value === null || owner.partial ? [`角色${word}傷害`] : []),
    ];
    const row = { key: `puppet-${stat}-${skill}`, name, label: `人偶${word}傷害`, unit: '', missing };
    if (missing.length) return { ...row, value: null, fixed: null, parts: [] };

    const enchants = { from: [], assumed: false };
    for (const { pocket, item } of worn) {
      for (const [lines, id] of [[item.prefixEffects, item.enchantPrefix], [item.suffixEffects, item.enchantSuffix]]) {
        for (const line of lines ?? []) {
          if (line.code !== code) continue;
          const { met } = enchantCondition(line, null, data.optionsets[id], gear);
          if (met === false) continue;
          enchants.from.push({ pocket, value: line.value });
          if (met !== true) enchants.assumed = true;
        }
      }
    }
    const said = texts.map(({ label: title, text }) => ({ group: 'title', label: title, value: Number(new RegExp(`^${param}\\s+\\+?(-?[\\d.]+)`, 'i').exec(text)?.[1]) || 0 }));
    const runes = oghamList(gear, data).flatMap((o) => o.abilities.filter((a) => a.ability_code === param).map((a) => ({ group: 'ogham', slot: o.slot, value: a.value })));
    const charms = (gear.totems ?? []).map((e) => ({ group: 'totem', itemId: e?.item?.id, value: charmOption({ totems: [e] }, charm) }));
    const reforge = (key) => reforgeSpots(key, { gear, data, worn, reforges });
    const main = weaponPockets(weaponSet)[0];
    const ofPuppet = (what, value) => [{ group: 'puppet', label: '人偶', name: what, value }];
    const parts = [
      { label: `角色${word}傷害`, from: [{ ...OWNER, value: displayed(stat, owner.value) }] },
      { label: '附魔', from: enchants.from, assumed: enchants.assumed },
      { label: `${name}技能`, from: ofPuppet(`${name}技能`, puppetValue), assumed },
      { label: '人偶基本', from: ofPuppet('人偶基本', own) },
      { label: '手把本身', from: [{ pocket: main, value: HANDLE_DAMAGE[handle.id] ?? 0 }] },
      { label: '手把聚能', from: [{ group: 'weapon', label: '聚能', value: erg.value }] },
      { label: '手把聚能的第二份', from: ofPuppet('手把聚能的第二份', ergAgain ? erg.value : 0), assumed: true },
      { label: '操縱術細工', from: reforge(`SkillVar${control}:${CONTROL}`) },
      { label: '人偶操縱術', from: ofPuppet('人偶操縱術', controlValue) },
      { label: '三重劇舞', from: ofPuppet('三重劇舞', tripleValue) },
      { label: '人偶傷害細工', from: reforge(param), assumed: true },
      { label: '歐甘', from: runes, assumed: true },
      { label: '稱號', from: said, assumed: true },
      { label: '護身符追加強化', from: charms, assumed: true },
    ].map((p) => ({ ...p, value: add(p.from) })).filter((p) => p.value);
    const sum = parts.reduce((n, p) => n + p.value, 0);
    return { ...row, value: Math.floor(sum), fixed: add(enchants.from) + puppetValue + (ergAgain ? erg.value : 0), parts };
  };

  const [clown, giant] = PUPPETS.map((p) => SIDES.map((s) => side(s)(p)));
  // Which puppet is out is not in the code: the worn model (pocket 14) can be of the other kind. It matters only when the two skills differ in rank.
  if (clown.every((r, i) => r.value === giant[i].value)) return clown;
  return [...clown, ...giant].map((r) => ({ ...r, label: `${r.name}${r.label.slice(2)}` }));
}

// The three sizes of the set; each is a condition of its own (536, 859, 1099), and the client adds whichever are on.
const CRIT_SETS = [103, 162, 229];

/** iruneko puppet-damage.md: the critical damage of the owner, all of it, plus what is said to be of the puppet. */
function puppetCrit({ gear, data, totals, weaponSet }) {
  const worn = wornItems(gear, weaponSet);
  const owner = totals.critDamage;
  const sets = setList(worn.map((e) => e.item), data).filter((s) => CRIT_SETS.includes(s.id));
  const sizeOf = (s) => Number(/(\d+)%/.exec(s.description ?? '')?.[1] ?? NaN);
  const nameOf = (s) => s.name ?? `#${s.id}`;
  const missing = !holdsHandle(worn.find((e) => e.pocket === weaponPockets(weaponSet)[0])?.item) ? ['主手沒有拿手把'] : [
    ...(data.itemSets.size ? [] : ['遊戲資料：套裝']),
    ...sets.filter((s) => s.points === null || !Number.isFinite(s.need)).map((s) => `套裝「${nameOf(s)}」的點數`),
    ...sets.filter((s) => s.active && !Number.isFinite(sizeOf(s))).map((s) => `套裝「${nameOf(s)}」的數值`),
    ...(owner.value === null || owner.partial ? ['角色暴擊傷害'] : [])];
  const row = { key: 'puppet-crit', name: '人偶', label: '人偶暴擊傷害', unit: '%', missing };
  if (missing.length) return [{ ...row, value: null, parts: [] }];
  const parts = [
    { label: '角色暴擊傷害', value: owner.value, from: [{ ...OWNER, value: owner.value }] },
    ...sets.filter((s) => s.active).map((s) => ({ label: `套裝「${nameOf(s)}」`, value: sizeOf(s), from: [{ group: 'armour', label: '套裝', name: s.name, value: sizeOf(s) }] })),
  ].filter((p) => p.value);
  return [{ ...row, value: add(parts), parts }];
}

const NEW_GROUPS = { owner: { name: '主人的素質', note: '人偶採用角色自己的數字' }, puppet: { name: '人偶技能' } };
const round = (v) => Math.round(v * 100) / 100;

/**
 * Copies of the groups of the source table with the parts of the derived numbers in their rows, under the key of the number, so that
 * the rows of each add up to it. A part whose source has no row gets a row. guessed: rows with a part that is an assumption.
 */
export function placeDerived(groups, derived) {
  const out = groups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, stats: { ...r.stats } })), sum: { ...g.sum } }));
  const fits = (row, { pocket, slot, itemId, label, name }) => (pocket !== undefined ? row.pocket === pocket : slot !== undefined ? row.slot === slot
    : itemId !== undefined ? row.itemId === itemId : row.label === label && (name === undefined || row.name === name));
  for (const { key, parts } of derived) {
    for (const { label, assumed, from } of parts) {
      for (const { value, ...spot } of from.filter((f) => f.value)) {
        const id = spot.group ?? out.find((g) => g.rows.some((r) => fits(r, spot)))?.id ?? 'puppet';
        let group = out.find((g) => g.id === id);
        if (!group) {
          group = { id, ...NEW_GROUPS[id], rows: [], sum: {} };
          out.splice(id === 'owner' ? 0 : out.findIndex((g) => g.id !== 'owner'), 0, group);
        }
        let row = group.rows.find((r) => fits(r, spot));
        if (!row) group.rows.push(row = { label: spot.label ?? label, name: spot.name ?? null, stats: {} });
        row.stats[key] = round((row.stats[key] ?? 0) + value);
        if (assumed) row.guessed = true;
        group.sum[key] = round((group.sum[key] ?? 0) + value);
      }
    }
  }
  return out;
}

const DERIVED = {
  puppetAttack: { note: '沒有音樂增益時人偶視窗的數字，由裝備與遊戲資料算出，未與伺服器合計比對。精靈武器的人偶攻擊力不在這個視窗裡，所以沒有加。小丑與巨像人偶數字不同時會分開列。標「推定」的項目還沒有核對過。', rows: puppetAttack },
  puppetCrit: { note: '人偶暴擊傷害＝角色的暴擊傷害全部（含特殊改造 R）＋人偶暴擊傷害套裝，相加方式與一位人偶師的實測合計相符。遊戲計算傷害時另有武器的 150%，與上面的暴擊傷害一樣沒有列入。', rows: puppetCrit },
};

/**
 * context: { gear, data, totals (finished stats), weaponSet }.
 * → [{ key, label, value (null = cannot be told), unit, missing: [what it lacks], parts: [{ label, value, assumed, from }] }]
 * from: where a part belongs in the source table: [{ value, and pocket, slot, itemId or label of the row, group }].
 */
export const derivedRows = (arcana, context) => arcana.derived.flatMap((name) => DERIVED[name].rows(context));
export const derivedNotes = (arcana) => arcana.derived.map((name) => DERIVED[name].note);
