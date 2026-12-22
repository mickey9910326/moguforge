// Numbers of one arcana that the stat window does not show, made from the finished stats and the sources.
import { enchantCondition } from './conditions.js';
import { displayed, raceOf } from './info.js';
import { oghamList, titleEffects } from './bonuses.js';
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

function puppetAttack({ gear, data, totals, weaponSet }) {
  const worn = wornItems(gear, weaponSet);
  const handle = worn.find((e) => e.pocket === weaponPockets(weaponSet)[0])?.item;
  const reforges = reforgeTotals(gear, data, weaponSet);
  const unread = unreadLines(gear, data, weaponSet);
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  const titles = [titleId, optionTitleId].filter(Boolean);
  const erg = ergValue(handle, data, { set: HANDLE_ERG });
  // "marionette_damage_max +8": effects without a stat column stay text.
  const texts = titles.flatMap((id) => titleEffects(id, data, gear.profile?.multiClass?.currentClassId)?.unmapped ?? []);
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
    const isHandle = handle && weaponKind(handle.id) === 'handle';
    const missing = [
      ...(isHandle ? [] : ['主手沒有拿手把']),
      ...(gear.skillRanks ? [] : ['技能段位']),
      ...(isHandle && tables.length ? [`遊戲資料：${tables.join('、')}`] : []),
      ...(owner.value === null || owner.partial ? [`角色${word}傷害`] : []),
    ];
    const row = { key: `puppet-${stat}-${skill}`, name, label: `人偶${word}傷害`, unit: '', missing };
    if (missing.length) return { ...row, value: null, fixed: null, parts: [] };

    const enchants = { value: 0, assumed: false };
    for (const { item } of worn) {
      for (const [lines, id] of [[item.prefixEffects, item.enchantPrefix], [item.suffixEffects, item.enchantSuffix]]) {
        for (const line of lines ?? []) {
          if (line.code !== code) continue;
          const { met } = enchantCondition(line, null, data.optionsets[id], gear);
          if (met === false) continue;
          enchants.value += line.value;
          if (met !== true) enchants.assumed = true;
        }
      }
    }
    const said = texts.reduce((n, t) => n + (Number(new RegExp(`^${param}\\s+\\+?(-?[\\d.]+)`, 'i').exec(t)?.[1]) || 0), 0);
    const rune = oghamList(gear, data).flatMap((o) => o.abilities).filter((a) => a.ability_code === param).reduce((n, a) => n + a.value, 0);
    const reforge = (key) => reforges[key]?.value ?? 0;
    const parts = [
      { label: `角色${word}傷害`, value: displayed(stat, owner.value) },
      { label: '附魔', value: enchants.value, assumed: enchants.assumed },
      { label: `${name}技能`, value: puppetValue, assumed },
      { label: '人偶基本', value: own },
      { label: '手把本身', value: HANDLE_DAMAGE[handle.id] ?? 0 },
      { label: '手把聚能', value: erg.value },
      { label: '手把聚能的第二份', value: ergAgain ? erg.value : 0, assumed: true },
      { label: '操縱術細工', value: reforge(`SkillVar${control}:${CONTROL}`) },
      { label: '人偶操縱術', value: controlValue },
      { label: '三重劇舞', value: tripleValue },
      { label: '人偶傷害細工', value: reforge(param), assumed: true },
      { label: '歐甘', value: rune, assumed: true },
      { label: '稱號', value: said, assumed: true },
      { label: '護身符追加強化', value: charmOption(gear, charm), assumed: true },
    ].filter((p) => p.value);
    const sum = parts.reduce((n, p) => n + p.value, 0);
    return { ...row, value: Math.floor(sum), fixed: enchants.value + puppetValue + (ergAgain ? erg.value : 0), parts };
  };

  const [clown, giant] = PUPPETS.map((p) => SIDES.map((s) => side(s)(p)));
  // Which puppet is out is not in the code: the worn model (pocket 14) can be of the other kind. It matters only when the two skills differ in rank.
  if (clown.every((r, i) => r.value === giant[i].value)) return clown;
  return [...clown, ...giant].map((r) => ({ ...r, label: `${r.name}${r.label.slice(2)}` }));
}

const DERIVED = {
  puppetAttack: { note: '沒有音樂增益時人偶視窗的數字，由裝備與遊戲資料算出，未與伺服器合計比對。精靈武器的人偶攻擊力不在這個視窗裡，所以沒有加。小丑與巨像人偶數字不同時會分開列。標「推定」的項目還沒有核對過。', rows: puppetAttack },
};

/**
 * context: { gear, data, totals (finished stats), weaponSet }.
 * → [{ key, label, value (null = cannot be told), unit, missing: [what it lacks], parts: [{ label, value, assumed }] }]
 */
export const derivedRows = (arcana, context) => arcana.derived.flatMap((name) => DERIVED[name].rows(context));
export const derivedNotes = (arcana) => arcana.derived.map((name) => DERIVED[name].note);
