// Healing and the discord of 音波的洗禮. 治癒, 組隊治癒 and the discord are read from the tw client v168 (iruneko knowledge/client/heal-amount.md and
// sonic-barrage-discord.md) and give the numbers of a tooltip exactly. The other skills only have the number of their text.
import { awakening, egoList, relicList, setList } from './bonuses.js';
import { characterBase } from './base.js';
import { ITEM_KEYS, TOTEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { ergValue } from './rates.js';
import { charmOption } from './sources.js';
import { specialUpgrade } from './special.js';
import { linesOf, merged, round, sum, titleSum } from './support-effects.js';

const HEAL = 30006;
const PARTY = 30008;
const SONIC = 59009;
const CODE = { healing: 247, [HEAL]: 281, [PARTY]: 282 };
const CHARM = 49;
const RARITY = 7; // IMRBT
const ERG = 20;
const ENHANCE_SET = 16;
const LAYERS = 5;
/** Share of the magic attack that adds to the least and the most; the info of the skills in the client (heal-amount.md). Not in gamedata. */
const MAGIC = { [HEAL]: [0.012, 0.015], [PARTY]: [0.016, 0.02] };
/** % by level of the special upgrade of a healing wand, from the Korean calculator; level 7 is 16 in a tw packet too. */
const UPGRADE = [2, 3, 5, 7, 10, 13, 16, 20];
/** xml_healing_heal_bonus (xml_party_healing_heal_bonus is the same), sb_sncb_def_bonus and sb_sncb_prot_bonus of itemDB_Weapon.xml, tw v176: copy again for a new version. */
const WAND = { __proto__: null, 1650001: { rate: 10, defence: 2, protection: 0.8 }, 1650005: { rate: 10, defence: 2, protection: 0.8 }, 1650002: { rate: 5 }, 1650003: { rate: 5 }, 1650006: { rate: 5 } };

export function healingStyle({ gear, data, arcana, syncRow, worn, main, mainEntry, reforges, oghams, rankRow, unreadOf, unread, totals, missing }) {
  const at = { gear, data, arcana };
  const own = WAND[main.id] ?? {};
  const meta = parseMeta(main.metadata, ITEM_KEYS);
  const ego = egoList(gear, data).find((e) => e.pocket === mainEntry.pocket);
  const egoStep = (n) => { const r = ego?.rows.find((x) => x.id === n); return r ? r.level * (data.ego(ego.type, n)?.perLevel ?? 0) : 0; };
  const erg = (options) => { const e = ergValue(main, data, { set: ERG, ...options }); for (const m of e.missing) missing.add(m); return e.value; };
  const reforge = (code) => { for (const m of unread(code)) missing.add(m); return [reforges[code]?.echo ? '回音石' : '細工', reforges[code]?.value ?? 0]; };
  const rune = (code) => { for (const m of unread(code)) missing.add(m); return ['歐甘', oghams[code] ?? 0]; };

  const [mana, most] = [characterBase(gear, data).mana, egoStep(103)];
  if (most && !Number.isFinite(mana)) missing.add('魔力的基礎值');
  const flat = [['精靈控制', Number.isFinite(mana) ? Math.min(Math.floor(mana * 0.02), most) : 0], ['聚能', erg({})]];
  const sets = setList(worn.map((e) => e.item), data).filter((s) => s.id === ENHANCE_SET);
  if (sets.some((s) => s.points === null)) missing.add(`套裝「${sets[0].name}」的點數`);
  const enhanced = sets.some((s) => s.active);
  const awake = (awakening(gear, data)?.bonus.healing ?? 0) / 10;
  const totem = (gear.totems ?? []).reduce((n, e) => n + (Number(parseMeta(e?.item?.metadata, TOTEM_KEYS).IMITHE) || 0), 0);
  const upgrade = specialUpgrade(main);
  const shared = [['稱號', titleSum('healing', at)], ...unreadOf(linesOf(CODE.healing, worn, at)), ['護身符', charmOption(gear, CHARM)], ['武器本身', own.rate ?? 0],
    ['武器品質', own.rate && Number(meta.IMRBT) === RARITY ? Number(meta.IMRBV) || 0 : 0], ['圖騰', totem], ['精靈打磨', egoStep(102)], ['特殊改造', UPGRADE[upgrade?.level - 1] ?? 0],
    ['聚能', erg({ column: 'add_var3' })], ['黑暗聚能', erg({ dark: true })], ['秘法覺醒', awake]];

  const magic = totals.magicAttack.value;
  const of = (skill, { least, top, code, bonus, extra, times }) => {
    const row = rankRow(skill);
    const known = Number.isFinite(row?.[least]) && Number.isFinite(row?.[top]);
    if (!known) missing.add(`技能 #${skill} 的數值`);
    const rate = merged([...shared, ...unreadOf(linesOf(CODE[skill], [mainEntry], at)).map(([, v]) => ['武器改造', v])]);
    const raised = [reforge(code), ['精靈養成', egoStep(101)]];
    const amount = [['技能', row?.[top] ?? 0], ...raised, rune(bonus)];
    const low = [['技能', row?.[least] ?? 0], ...raised];
    const total = 100 + sum(rate);
    const max = (power) => Math.floor(round((Math.floor(round(sum(amount) + power * MAGIC[skill][1], 6)) + sum([...flat, ...extra])) * times, 6));
    const min = (power) => Math.floor(round(sum(low) + power * MAGIC[skill][0], 6));
    return { rate, amount: merged([...amount, ...flat, ...extra]), plain: known ? max(0) * total / 100 : null,
      values: known && magic !== null ? [round(min(magic) * total / 100), Math.round(round(max(magic) * total, 4)) / 100] : [null, null] };
  };
  const heal = of(HEAL, { least: 'var1', top: 'var3', code: `SkillVar1:${HEAL}`, bonus: `SkillVar3:${HEAL}`, extra: [['治癒魔杖', rankRow(HEAL)?.var2 ?? 0]], times: enhanced ? 1.2 : 1 });
  const party = of(PARTY, { least: 'var1', top: 'var9', code: `SkillVar1:${PARTY}`, bonus: `SkillVar9:${PARTY}`, extra: [], times: 1 });
  if (magic === null) missing.add('魔法攻擊力');

  const sonic = rankRow(SONIC);
  const [first, firstParty] = [data.rank(HEAL, 15, 'base'), data.rank(PARTY, 15, 'base')];
  const start = first?.var2 + first?.var3 + firstParty?.var9; // rank 1 of both, whatever the rank of the character
  const int = totals.int.value;
  if (int === null) missing.add('智力');
  if (syncRow?.var1 === undefined) missing.add('秘法同步等級的數值');
  const share = syncRow?.var1 ?? 0;
  const counted = heal.plain === null || party.plain === null || int === null || !Number.isFinite(start) ? null
    : [['治癒', round(heal.plain)], ['組隊治癒', round(party.plain)], [`智力的 ${share}%`, round(int * share / 100)], ['1 段的基本量', -start]];
  const q = counted && Math.max(0, sum(counted));
  const layer = (column, bonus) => {
    if (q === null || !Number.isFinite(sonic?.[column])) return [null, null];
    const each = q * sonic[column] + (bonus ?? 0);
    return [round(each), Math.ceil(round(each * LAYERS, 4))]; // the server rounds the sum of the layers up
  };

  const name = (skill) => data.skills[skill]?.local_name ?? `#${skill}`;
  const relics = relicList(gear, data).filter((r) => r.enabled);
  const relicOf = (skill) => relics.filter((r) => r.skillId === skill).reduce((n, r) => {
    if (r.value !== null && r.level === null) missing.add(`${name(skill)}遺物的等級`); // codes before 2026-12 hold another unit
    return n + (r.level === null ? 0 : r.value);
  }, 0);
  const [hand, echo, voice, pulse] = [59000, 59001, 59002, 59004].map(rankRow);
  const only = (v) => [null, Number.isFinite(v) ? v : null];
  const rows = [
    { key: 'heal', skill: HEAL, values: heal.values }, { key: 'party', skill: PARTY, values: party.values },
    { key: 'hand', skill: 59000, values: only(hand?.var1), partial: true, note: '另依治癒的回復量增加，還算不出來' },
    { key: 'echo', skill: 59001, values: only(echo?.var1), partial: true, note: `另依組隊治癒的回復量增加，還算不出來${relicOf(59001) ? `；遺物 +${relicOf(59001)}%` : ''}` },
    { key: 'voice', skill: 59002, values: only(round((voice?.var1 + rune('SkillVar1:59002')[1] + voiceOfTitles(gear, data)) * (1 + (syncRow?.var15 ?? 0) / 100))), each: true, note: `每秒，持續 ${voice?.var4 / 1000} 秒` },
    { key: 'pulse', skill: 59004, values: only(pulse?.var6), each: true, note: `每秒，持續 ${round(pulse?.var10 / 1000 + relicOf(59004))} 秒` },
    { key: 'sonic', skill: SONIC, values: only(sonic?.var15), note: '被擊中的敵人周圍，生命比例最低的隊友' },
  ].map((r) => ({ ...r, name: name(r.skill), unit: '' }));
  const discord = [['defence', '防禦、魔法防禦', 'var11', own.defence], ['protection', '保護、魔法保護', 'var12', own.protection]]
    .map(([key, stat, column, bonus]) => ({ key, skill: SONIC, name: name(SONIC), stat, unit: '', sign: '−', values: layer(column, bonus), note: `最多 ${LAYERS} 層，${sonic?.var6 / 1000} 秒` }));
  const times = (r) => (r.each ? '每秒' : r.partial ? '基本量' : '最大');
  return {
    title: '回復與破防',
    tables: [{ id: 'discord', caption: '不協和音（敵人減少的數值）', head: ['每層', `${LAYERS} 層`], rows: discord }, { id: 'healing', caption: '生命值回復量', head: ['最小', '最大'], rows }],
    tiles: [...discord.map((r) => ({ skill: r.skill, name: `不協和音 ${r.stat.split('、')[0]}`, value: r.values[1], unit: '', sign: r.sign, marks: [`${LAYERS} 層`] })),
      ...rows.filter((r) => r.key !== 'sonic').map((r) => ({ skill: r.skill, name: r.name, value: r.values[1], unit: '', marks: [times(r)] }))],
    tilesNote: '',
    makeup: [{ name: '治癒的最大回復量', unit: '', parts: heal.amount, note: `未含魔法攻擊力${enhanced ? '，合計 ×1.2（強化治癒）' : ''}` }, { name: '治癒效果', unit: '%', parts: heal.rate },
      { name: '組隊治癒的最大回復量', unit: '', parts: party.amount, note: '未含魔法攻擊力' }, { name: '組隊治癒效果', unit: '%', parts: party.rate },
      ...(counted ? [{ name: '不協和音的恢復量', unit: '', parts: counted, note: '不含魔法攻擊力' }] : [])],
    formula: `回復量＝（最大回復量＋魔法攻擊力 × ${MAGIC[HEAL][1] * 100}%，組隊治癒 ${MAGIC[PARTY][1] * 100}%）×（1＋治癒效果）；不協和音每層＝恢復量 × ${round((sonic?.var11 ?? 0) * 100)}%（保護 ${round((sonic?.var12 ?? 0) * 100)}%）${own.defence ? `＋武器 ${own.defence}（保護 ${own.protection}）` : ''}`,
    notes: ['暴擊時治癒與組隊治癒 ×1.5。', '不協和音是施加的數值，沒有換算成隊伍的傷害。'],
    leftOut: ['淨化的鼓動維持中的治癒效果', '生命的溫度每層的加成', '精靈武器實體化的增益', '對生命值過低的隊友的加成'],
  };
}

/** SetSkillVarOnEquip(title, 20, 59002, 1) of the titles. */
function voiceOfTitles(gear, data) {
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  return [titleId, optionTitleId].reduce((n, id) => n + Number(/SetSkillVarOnEquip\(\s*title\s*,\s*(\d+)\s*,\s*59002\s*,\s*1\s*\)/i.exec(data.titles[id]?.effect ?? '')?.[1] ?? 0), 0);
}
