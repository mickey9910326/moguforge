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
const PULSE = 59004;
const EGO_OUT = 35130;
const EGO_WAND = 20;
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

export function healingPart({ gear, data, arcana, syncRow, worn, main, mainEntry, reforges, oghams, rankRow, unreadOf, unread, totals, missing }) {
  const at = { gear, data, arcana };
  const own = WAND[main.id] ?? {};
  const meta = parseMeta(main.metadata, ITEM_KEYS);
  const ego = egoList(gear, data).find((e) => e.pocket === mainEntry.pocket);
  const isEgo = ego?.type === EGO_WAND;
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
  const upgrade = specialUpgrade(main);
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  const mainRow = { pocket: mainEntry.pocket };
  // What counts for both skills, and the row of the source table each is from.
  const sources = [
    ...[['稱號', titleId], ['第二稱號', optionTitleId]].map(([label, id]) => ({ part: '稱號', value: titleSum('healing', at, [id]), group: 'title', row: { label } })),
    ...worn.flatMap((e) => unreadOf(linesOf(CODE.healing, [e], at)).map(([part, value]) => ({ part, value, name: data.names[e.item.id] ?? null, row: part === '工匠改造' ? { label: part, name: data.names[e.item.id] ?? `#${e.item.id}` } : { pocket: e.pocket } }))),
    ...(gear.totems ?? []).filter((e) => e?.item).flatMap(({ item }) => [['護身符', charmOption({ totems: [{ item }] }, CHARM)], ['圖騰', Number(parseMeta(item.metadata, TOTEM_KEYS).IMITHE) || 0]]
      .map(([part, value]) => ({ part, value, name: data.names[item.id] ?? null, group: 'totem', row: { itemId: item.id } }))),
    { part: '武器本身', value: own.rate ?? 0, row: mainRow }, { part: '武器品質', value: own.rate && Number(meta.IMRBT) === RARITY ? Number(meta.IMRBV) || 0 : 0, row: mainRow },
    { part: '精靈打磨', value: egoStep(102), group: 'weapon', row: { label: '精靈武器', ...mainRow } }, { part: '特殊改造', value: UPGRADE[upgrade?.level - 1] ?? 0, group: 'weapon', row: { label: '特殊改造' } },
    { part: '聚能', value: erg({ column: 'add_var3' }), group: 'weapon', row: { label: '聚能' } }, { part: '黑暗聚能', value: erg({ dark: true }), group: 'weapon', row: { label: '聚能' } },
    { part: '秘法覺醒', value: awake, group: 'arcana', row: { label: `覺醒 Lv.${awakening(gear, data)?.level}` } }];
  const shared = sources.map((s) => [s.part, s.value]);

  const magic = totals.magicAttack.value;
  const of = (skill, { least, top, code, bonus, extra, times }) => {
    const row = rankRow(skill);
    const known = Number.isFinite(row?.[least]) && Number.isFinite(row?.[top]);
    if (!known) missing.add(`技能 #${skill} 的數值`);
    const upgraded = unreadOf(linesOf(CODE[skill], [mainEntry], at)).map(([, v]) => ['武器改造', v]);
    const rate = merged([...shared, ...upgraded]);
    const raised = [reforge(code), ['精靈養成', egoStep(101)]];
    const amount = [['技能', row?.[top] ?? 0], ...raised, rune(bonus)];
    const low = [['技能', row?.[least] ?? 0], ...raised];
    const all = ({ add, times: more }) => (100 + sum(rate) + add) * more;
    const max = (power) => Math.floor(round((Math.floor(round(sum(amount) + power * MAGIC[skill][1], 6)) + sum([...flat, ...extra])) * times, 6));
    const min = (power) => Math.floor(round(sum(low) + power * MAGIC[skill][0], 6));
    return { rate, upgraded: sum(upgraded), amount: merged([...amount, ...flat, ...extra]), plain: (c) => (known && c.why === null ? max(0) * all(c) / 100 : null),
      values: (c) => (known && magic !== null && c.why === null ? [min, max].map((f) => Math.round(round(f(magic) * all(c), 4)) / 100) : [null, null]) };
  };
  const heal = of(HEAL, { least: 'var1', top: 'var3', code: `SkillVar1:${HEAL}`, bonus: `SkillVar3:${HEAL}`, extra: [['治癒魔杖', rankRow(HEAL)?.var2 ?? 0]], times: enhanced ? 1.2 : 1 });
  const party = of(PARTY, { least: 'var1', top: 'var9', code: `SkillVar1:${PARTY}`, bonus: `SkillVar9:${PARTY}`, extra: [], times: 1 });
  if (magic === null) missing.add('魔法攻擊力');

  const name = (skill) => data.skills[skill]?.local_name ?? `#${skill}`;
  const relics = relicList(gear, data).filter((r) => r.enabled);
  const relicOf = (skill) => relics.filter((r) => r.skillId === skill).reduce((n, r) => {
    if (r.level === null) missing.add(`${name(skill)}遺物的等級`);
    return n + (r.level === null ? 0 : r.value);
  }, 0);
  const [hand, echo, voice, pulse] = [59000, 59001, 59002, PULSE].map(rankRow);
  const pulseTime = round(pulse?.var10 / 1000 + relicOf(PULSE));
  // The two that raise the healing for a while (heal-amount.md, HealRate and EgoBuff). why: the reason a case has no number.
  const pulseCase = Number.isFinite(pulse?.var11) ? { add: round(pulse.var11 * 100), times: 1, why: null } : { add: 0, times: 1, why: '缺技能的數值' };
  const out = isEgo ? rankRow(EGO_OUT) : null;
  const unknownStep = (n) => Boolean(ego?.rows.some((r) => r.id === n && r.level)) && !data.ego(EGO_WAND, n)?.perLevel;
  const egoWhy = !gear.egoWeapons ? '代碼沒有精靈武器的資料' : !isEgo ? '主手不是精靈治癒魔杖' : !Number.isFinite(out?.var5) ? '缺技能的數值' : unknownStep(304) ? '缺精靈能力的數值' : null;
  const egoCase = { add: 0, times: egoWhy ? 1 : 1 + (out.var5 + egoStep(304)) / 100, why: egoWhy };
  const cases = [
    { key: 'none', skill: null, name: '無增益', add: 0, times: 1, why: null },
    { key: 'pulse', skill: PULSE, name: name(PULSE), ...pulseCase, note: pulseCase.why ?? `治癒效果 +${pulseCase.add}%，持續 ${pulseTime} 秒` },
    { key: 'ego', skill: EGO_OUT, name: data.skills[EGO_OUT]?.local_name ?? '精靈武器實體化', ...egoCase, note: egoWhy ?? `治癒量 ×${round(egoCase.times)}${unknownStep(303) ? '' : `，持續 ${round(out.var4 / 1000 + egoStep(303))} 秒`}` },
    { key: 'both', skill: null, name: '兩者都開', add: pulseCase.add, times: egoCase.times, why: pulseCase.why ?? egoWhy },
  ];

  const sonic = rankRow(SONIC);
  const [first, firstParty] = [data.rank(HEAL, 15, 'base'), data.rank(PARTY, 15, 'base')];
  const start = first?.var2 + first?.var3 + firstParty?.var9; // rank 1 of both, whatever the rank of the character
  const int = totals.int.value;
  if (int === null) missing.add('智力');
  else if (totals.int.capUnknown) missing.add('智力的上限');
  if (syncRow?.var1 === undefined) missing.add('秘法同步等級的數值');
  const share = syncRow?.var1 ?? 0;
  const countedIn = (c) => (heal.plain(c) === null || party.plain(c) === null || int === null || !Number.isFinite(start) ? null
    : [['治癒', heal.plain(c)], ['組隊治癒', party.plain(c)], [`智力的 ${share}%`, round(int * share / 100)], ['1 段的基本量', -start]]);
  const counted = countedIn(cases[0]);
  const layer = (parts, column, bonus) => {
    const q = parts && Math.max(0, sum(parts));
    if (q === null || !Number.isFinite(sonic?.[column])) return [null, null];
    const each = q * sonic[column] + (bonus ?? 0);
    return [round(each), Math.ceil(round(each * LAYERS, 4))]; // the server rounds the sum of the layers up
  };

  const only = (v) => [Number.isFinite(v) ? v : null];
  const rows = [
    { key: 'hand', skill: 59000, values: only(hand?.var1), partial: true, note: '另依治癒的回復量增加，還算不出來' },
    { key: 'echo', skill: 59001, values: only(echo?.var1), partial: true, note: `另依組隊治癒的回復量增加，還算不出來${relicOf(59001) ? `；遺物 +${relicOf(59001)}%` : ''}` },
    { key: 'voice', skill: 59002, values: only(round((voice?.var1 + rune('SkillVar1:59002')[1] + voiceOfTitles(gear, data)) * (1 + (syncRow?.var15 ?? 0) / 100))), each: true, note: `每秒，持續 ${voice?.var4 / 1000} 秒` },
    { key: 'pulse', skill: 59004, values: only(pulse?.var6), each: true, note: `每秒，持續 ${pulseTime} 秒` },
    { key: 'sonic', skill: SONIC, values: only(sonic?.var15), note: '被擊中的敵人周圍，生命比例最低的隊友' },
  ].map((r) => ({ ...r, name: name(r.skill), unit: '' }));
  const discord = cases.map((c) => ({ key: `discord:${c.key}`, skill: c.skill, name: c.name, unit: '', sign: '−',
    values: [...layer(countedIn(c), 'var11', own.defence), ...layer(countedIn(c), 'var12', own.protection)], note: c.key === 'none' ? `最多 ${LAYERS} 層，${sonic?.var6 / 1000} 秒` : c.note }));
  const healed = cases.map((c) => ({ key: `heal:${c.key}`, skill: c.skill, name: c.name, unit: '', values: [heal.values(c), party.values(c)] }));
  const upgrades = [[HEAL, heal], [PARTY, party]].filter(([, s]) => s.upgraded).map(([skill, s]) => `${name(skill)} +${s.upgraded}%`);
  const [, defence, , protection] = discord[0].values;
  const tile = (skill, label, value, mark, sign) => ({ skill, name: label, value, unit: '', sign, marks: [mark] });
  return {
    tables: [{ id: 'discord', caption: '不協和音', head: ['防禦\n每層', `防禦\n${LAYERS} 層`, '保護\n每層', `保護\n${LAYERS} 層`], sums: [1, 3], rows: discord },
      { id: 'healing', caption: '生命值回復量', head: [name(HEAL), name(PARTY)], sums: [0, 1], rows: healed }, { id: 'others', caption: '其他回復', head: ['回復量'], rows }],
    column: { key: 'healing', after: 'magicAttack', label: '治癒效果', unit: '%', parts: sources,
      note: `治癒效果是${name(HEAL)}與${name(PARTY)}共同的加成，不含維持中的增益${upgrades.length ? `；武器改造另外加：${upgrades.join('、')}` : ''}。` },
    tiles: [tile(SONIC, '不協和音 防禦', defence, `${LAYERS} 層`, '−'), tile(SONIC, '不協和音 保護', protection, `${LAYERS} 層`, '−'),
      tile(HEAL, name(HEAL), healed[0].values[0][1], '最大'), tile(PARTY, name(PARTY), healed[0].values[1][1], '最大'),
      ...rows.filter((r) => r.key !== 'sonic').map((r) => tile(r.skill, r.name, r.values[0], r.each ? '每秒' : '基本量'))],
    checked: '還沒和遊戲核對。',
    tilesNote: '沒有增益時的數值；',
    makeup: [{ name: '治癒的最大回復量', unit: '', parts: heal.amount, note: `未含魔法攻擊力${enhanced ? '，合計 ×1.2（強化治癒）' : ''}` }, { name: '治癒效果', unit: '%', parts: heal.rate },
      { name: '組隊治癒的最大回復量', unit: '', parts: party.amount, note: '未含魔法攻擊力' }, { name: '組隊治癒效果', unit: '%', parts: party.rate },
      ...(counted ? [{ name: '不協和音的恢復量', unit: '', parts: counted.map(([label, v]) => [label, round(v)]), note: '沒有增益時，不含魔法攻擊力' }] : []),
      ...(pulseCase.why ? [] : [{ name: `${cases[1].name}維持中`, unit: '%', parts: [['治癒效果', pulseCase.add]], note: '和其他治癒效果相加' }]),
      ...(egoWhy ? [] : [{ name: cases[2].name, unit: '%', parts: merged([['技能', out.var5], ['精靈能力', egoStep(304)]]), note: '最後再乘上' }])],
    formula: `回復量＝（最大回復量＋魔法攻擊力 × ${MAGIC[HEAL][1] * 100}%，組隊治癒 ${MAGIC[PARTY][1] * 100}%）×（1＋治癒效果）× 實體化的增益；不協和音每層＝恢復量 × ${round((sonic?.var11 ?? 0) * 100)}%（保護 ${round((sonic?.var12 ?? 0) * 100)}%）${own.defence ? `＋武器 ${own.defence}（保護 ${own.protection}）` : ''}`,
    notes: ['不協和音的防禦包含魔法防禦，保護包含魔法保護。', ...(egoWhy ? [] : ['精靈等級達 21 才能實體化，代碼沒有精靈等級，沒有檢查。']), '暴擊時治癒與組隊治癒 ×1.5。', '不協和音是施加的數值，沒有換算成隊伍的傷害。'],
    leftOut: ['生命的溫度每層的加成', '對生命值過低的隊友的加成'],
  };
}

/** SetSkillVarOnEquip(title, 20, 59002, 1) of the titles. */
function voiceOfTitles(gear, data) {
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  return [titleId, optionTitleId].reduce((n, id) => n + Number(/SetSkillVarOnEquip\(\s*title\s*,\s*(\d+)\s*,\s*59002\s*,\s*1\s*\)/i.exec(data.titles[id]?.effect ?? '')?.[1] ?? 0), 0);
}
