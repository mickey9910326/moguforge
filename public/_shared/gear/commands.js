// The commands of 普洛貓, a Discord bot, by the name an arcana gives in `command`.
import * as gunslinger from './procat.js';
import * as archer from './procat-archer.js';
import * as fury from './procat-fury.js';
import * as knight from './procat-knight.js';
import * as lancer from './procat-lancer.js';
import * as mage from './procat-mage.js';
import * as music from './procat-music.js';
import { panelFields } from './procat-shared.js';

const labelsOf = ({ TEMPLATE, FIELDS }) => Object.fromEntries(TEMPLATE.filter(Array.isArray)
  .map(([label, field]) => [field, FIELDS[field].label ?? (field.startsWith('use') ? `${label.trim()} 次數` : label.trim())]));
/** The fields that are 0 or 1 in the templates. */
const SWITCHES = new Set(`elf giant human rightTwo rightOne leftOne wand staff water chain vitalPierce stardust infusion songField propeller abrasive shopService auraDakoda stardustShape farmBarrier egoActive radeka radekaGiant magicPierce rain
  dustMagnum dustBurst dustStream dustTriple dustPunch dustUppercut dustDropkick dustCharging dustChain dustWhirl dustCrush dustGale dustSplit dustFinal
  outfitSun outfitAcademy setGaius setFinalGaius setRage setSmash setLeap setBash setBashBrute setBashExecutor setWindmill setWindmillFierce setWindmillSoul setFirebolt setFire setLightning magnumSet comboSet masterCompose masterBolt
  wings hat dress shoes seraphHands sync master couple fireDragon iceDragon firstDragon potion smallHorn bigHorn cardLovers cardChariot cardSun`.split(/\s+/));

/** What the page calls the 【】 lines of a template, in their order; those after the last name have only fixed numbers. */
const PERSON = ['設定', '使用次數', '狀態', '面板', '銳利等級', '暴擊傷害', '額外傷害', '秘法傷害', '精靈武器'];
const [WORN, BATTLE] = ['狀態裝備', '戰鬥參數'];
const TIMED = ['副本時間', '變化技能', '星塵開關', '使用次數', '覆蓋率', '狀態開關', '狀態效果', '面板', '銳利等級', '暴擊', '額外傷害', '秘法傷害', '星塵細項', '武器', '技能倍率', '裝備'];

/** GROUPS: [{ title, fields }] without the fixed ones. CHOICES: { [field]: [[name, number]] } where the line lists them, as 無=0,爆炎箭=1. */
function groupsOf({ TEMPLATE, FIELDS }, titles) {
  const [groups, CHOICES] = [[], {}];
  let choices = [];
  for (const line of TEMPLATE) {
    if (Array.isArray(line)) {
      if (FIELDS[line[1]].from === 'fixed') continue;
      groups.at(-1).fields.push(line[1]);
      if (choices.length) CHOICES[line[1]] = choices;
    } else if (line.startsWith('【')) {
      groups.push({ title: titles[groups.length], fields: [] });
      choices = [...line.matchAll(/([^,【】=]+)=(\d+)/g)].map(([, name, n]) => [name, Number(n)]);
    }
  }
  return { GROUPS: groups.filter((g) => g.fields.length), CHOICES };
}
const command = (name, { TEMPLATE, FIELDS }, titles, auto, more) => ({ name, TEMPLATE, FIELDS, LABELS: labelsOf({ TEMPLATE, FIELDS }), SWITCHES, ...groupsOf({ TEMPLATE, FIELDS }, titles), auto, ...more });

/** part: that of 提升效益 whose changes can go into the command, untoldOf: see procat-music.js. auto({ gear, data, weaponSet, manualFarm, table, circles, manual, arcana, buffs, curiosity, songs: of songGears() }) → { [field]: { value, detail } } */
export const COMMANDS = {
  gunslinger: command('幻變槍手', gunslinger, [...PERSON, '武器', '細工', WORN, BATTLE], ({ gear, data, weaponSet, manualFarm, table, circles }) => (
    { ...gunslinger.autoFields(gear, data, { weaponSet, manualFarm }), ...gunslinger.panelFields(table), ...gunslinger.circleFields(circles) })),
  archer: command('秘術遊俠', archer, TIMED, archer.autoFields),
  lancer: command('爆裂槍兵', lancer, [...PERSON, '武器', '細工', WORN, BATTLE], lancer.autoFields),
  knight: command('元素騎士', knight, [...PERSON, '右手武器', '左手武器', '細工', WORN, BATTLE], knight.autoFields),
  fury: command('狂怒鬥士', fury, TIMED, fury.autoFields),
  mage: command('縛魂者', mage, [...PERSON, '武器', '稱號', '大師稱號', '細工', WORN, BATTLE], mage.autoFields),
  music: command('聖詠者', music, ['細工', '稱號', '裝備與狀態', '魔法陣與和聲', '樂器', '賦予與農場', '調整', '切裝'], music.autoFields, { part: 'music', untoldOf: music.untoldOf }),
};
/** A template that asks for the numbers of the window with the dolls out. That of the knight does not say. */
const DOLLS_IN_PANEL = /乾淨面板.*娃/;
/**
 * auto with the chosen dolls (dollState() of dolls.js): their critical damage in its own field, and the attack of the panel as it is with them. The stats of the page never
 * have them, so nothing counts twice. panels(): [the source table, the same with the stats of the dolls].
 */
export function withDolls({ TEMPLATE, FIELDS }, auto, { chosen, name, effects }, panels) {
  if (!chosen || !('dollBag' in FIELDS)) return auto;
  const out = { ...auto, dollBag: { value: effects.critDamage ?? 0, detail: name || '沒有娃娃包' } };
  if (!chosen.length || !TEMPLATE.some((line) => typeof line === 'string' && DOLLS_IN_PANEL.test(line))) return out;
  const [plain, more] = panels().map(panelFields);
  for (const [field, { value }] of Object.entries(more)) if (out[field] && out[field].value === plain[field]?.value && value !== plain[field].value) out[field] = { value, detail: `${out[field].detail}，加上娃娃包` };
  return out;
}

/** Said for an arcana without a command. name: null when the code does not tell the arcana. */
export const noProcat = (name) => `普洛貓目前不支援${name ?? '這個秘法'}`;

/** values: { [field]: number }. Missing fields take their default. */
export function renderProcat({ TEMPLATE, FIELDS }, values) {
  return TEMPLATE.map((line) => (typeof line === 'string' ? line : `${line[0]}：${values[line[1]] ?? FIELDS[line[1]].default}`)).join('\n');
}
