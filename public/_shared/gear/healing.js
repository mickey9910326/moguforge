// Healing, the discord of 音波的洗禮 and the life barrier. 治癒, 組隊治癒, the discord and the barrier are from the tw client v168 (iruneko knowledge/client/heal-amount.md,
// sonic-barrage-discord.md, life-barrier-reduce.md) and give the numbers of a tooltip. 治癒之手 and 救贖的迴聲 are from the calculator of Korean players
// (itsmabi.com/heal-calculator, 2026-12) and agree with tw packets (2026-12-25), but for the least of 救贖的迴聲 and the buffs. The other skills only have the number of their text.
import { awakening, egoList, relicList, setList } from './bonuses.js';
import { characterBase } from './base.js';
import { COIN, limitsOf } from './healing-limits.js';
import { ITEM_KEYS, TOTEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';
import { ergValue } from './rates.js';
import { charmOption } from './sources.js';
import { specialUpgrade, supportMost } from './special.js';
import { linesOf, merged, reforgePart, round, sum, titleSum } from './support-effects.js';

const HEAL = 30006;
const PARTY = 30008;
const SONIC = 59009;
const PULSE = 59004;
const WAVE = 59005;
const EGO_OUT = 35130;
const EGO_WAND = 20;
const EGO_OUT_LEVEL = 21; // of the ego weapon
const CODE = { healing: 247, [HEAL]: 281, [PARTY]: 282 };
const CHARM = 49;
const RARITY = 7; // IMRBT
const ERG = 20;
const ENHANCE_SET = 16;
const LAYERS = 5;
/** The skills of the arcana on top of the ones they get stronger with. */
const [HAND, ECHO] = [59000, 59001];
/** A critical raises only the healing in the two; WARM: the most layers of 生命的溫度, which raise all of it. */
const CRITICAL = 1.5;
const WARM = 5;
/** The damage the life barrier takes off, in %: ConstantList 10, 25 and 26 of MultiClassCommon.xml. */
const BARRIER = { base: 40, each: 0.005, most: 90 };
/** Share of the magic attack that adds to the least and the most; the info of the skills in the client (heal-amount.md). Not in gamedata. */
const MAGIC = { [HEAL]: [0.012, 0.015], [PARTY]: [0.016, 0.02] };
/** % by level of the special upgrade of a healing wand, from the Korean calculator; level 7 is 16 in a tw packet too. */
const UPGRADE = [2, 3, 5, 7, 10, 13, 16, 20];
/** xml_healing_heal_bonus (xml_party_healing_heal_bonus is the same), sb_sncb_def_bonus, sb_sncb_prot_bonus and sb_barrier_damage_reduce of itemDB_Weapon.xml, tw v176: copy again for a new version. */
const WAND = { __proto__: null, 1650001: { rate: 10, defence: 2, protection: 0.8, barrier: 2 }, 1650005: { rate: 10, defence: 2, protection: 0.8, barrier: 2 }, 1650002: { rate: 5 }, 1650003: { rate: 5 }, 1650006: { rate: 5 } };

/** 不完美的空想王冠光環 and the one of an event: sb_barrier_damage_reduce of the client's ItemDB_SubEquip.xml, tw v176, in %. Not in gamedata. */
export const HALO = { ids: [3160099, 3160151], label: '不完美的空想王冠光環', barrier: 10 };

export function healingPart({ gear, data, arcana, syncRow, worn, main, mainEntry, reforges, oghams, rankRow, unreadOf, unread, totals, missing, trial }) {
  const at = { gear, data, arcana };
  const off = trial.off ?? new Set(); // ids of `owned` below that are taken off
  const raise = trial.raise ?? {}; // { [id]: more of it }, of healing-limits.js
  const kept = (id, [label, value]) => [label, (off.has(id) ? 0 : value) + (raise[id] ?? 0)];
  const own = WAND[main.id] ?? {};
  const meta = parseMeta(main.metadata, ITEM_KEYS);
  const ego = egoList(gear, data).find((e) => e.pocket === mainEntry.pocket);
  const isEgo = ego?.type === EGO_WAND;
  const egoStep = (n) => { const r = ego?.rows.find((x) => x.id === n); return r ? r.level * (data.ego(ego.type, n)?.perLevel ?? 0) : 0; };
  const erg = (options) => { const e = ergValue(main, data, { set: ERG, ...options }); for (const m of e.missing) missing.add(m); return e.value; };
  const reforge = (code, id) => { for (const m of unread(code)) missing.add(m); const [label, value] = reforgePart(reforges[code], off.has(id)); return [label, value + (raise[id] ?? 0)]; };
  const rune = (code) => { for (const m of unread(code)) missing.add(m); return ['歐甘', oghams[code] ?? 0]; };

  const [mana, most] = [characterBase(gear, data).mana, egoStep(103)];
  if (most && !Number.isFinite(mana)) missing.add('魔力的基礎值');
  const ergFlat = kept('amount:erg', ['聚能', erg({})]);
  const control = kept('amount:control', ['精靈控制', Number.isFinite(mana) ? Math.min(Math.floor(mana * 0.02), most) : 0]);
  const flat = [control, ergFlat];
  const growth = kept('amount:growth', ['精靈養成', egoStep(101)]);
  const sets = setList(worn.map((e) => e.item), data).filter((s) => s.id === ENHANCE_SET);
  if (sets.some((s) => s.points === null)) missing.add(`套裝「${sets[0].name}」的點數`);
  const enhanced = (sets.some((s) => s.active) && !off.has('amount:set') ? 1 : 0) + (raise['amount:set'] ?? 0) > 0;
  const awake = (awakening(gear, data)?.bonus.healing ?? 0) / 10;
  const upgrade = specialUpgrade(main);
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  const mainRow = { pocket: mainEntry.pocket };
  // What counts for both skills, and the row of the source table each is from.
  const sources = [
    ...[['稱號', titleId], ['第二稱號', optionTitleId]].map(([label, id]) => ({ part: '稱號', value: titleSum('healing', at, [id]), group: 'title', row: { label } })),
    ...worn.flatMap((e) => unreadOf(linesOf(CODE.healing, [e], at)).map(([part, value]) => ({ part, value, name: data.names[e.item.id] ?? null, row: part === '工匠改造' ? { label: part, name: data.names[e.item.id] ?? `#${e.item.id}` } : { pocket: e.pocket } }))),
    ...(gear.totems ?? []).filter((e) => e?.item).flatMap(({ item }) => [['護身符', charmOption({ totems: [{ item }] }, CHARM)], [item.id === COIN ? '布里萊赫的硬幣' : '治癒圖騰', Number(parseMeta(item.metadata, TOTEM_KEYS).IMITHE) || 0]]
      .map(([part, value]) => ({ part, value, name: data.names[item.id] ?? null, group: 'totem', row: { itemId: item.id } }))),
    { part: '武器本身', value: own.rate ?? 0, row: mainRow }, { part: '武器品質', value: own.rate && Number(meta.IMRBT) === RARITY ? Number(meta.IMRBV) || 0 : 0, row: mainRow },
    { part: '精靈打磨', value: egoStep(102), group: 'weapon', row: { label: '精靈武器', ...mainRow } }, { part: '特殊改造', value: UPGRADE[upgrade?.level - 1] ?? 0, group: 'weapon', row: { label: '特殊改造' } },
    { part: '聚能', value: erg({ column: 'add_var3' }), group: 'weapon', row: { label: '聚能' } }, { part: '黑暗聚能', value: erg({ dark: true }), group: 'weapon', row: { label: '聚能' } },
    { part: '秘法覺醒', value: awake, group: 'arcana', row: { label: `覺醒 Lv.${awakening(gear, data)?.level}` } },
    ...(trial.healing ? [{ part: '試算', value: trial.healing, name: null, row: { label: '試算' } }] : [])];
  const shared = [...sources.filter((s) => !off.has(`healing:${s.part}`)).map((s) => [s.part, s.value]),
    ...Object.entries(raise).flatMap(([id, more]) => (id.startsWith('healing:') ? [[id.slice('healing:'.length), more]] : []))];

  const magic = totals.magicAttack.value;
  const of = (skill, { id, least, top, code, bonus, extra, times, more = 0 }) => {
    const row = rankRow(skill);
    const known = Number.isFinite(row?.[least]) && Number.isFinite(row?.[top]);
    if (!known) missing.add(`技能 #${skill} 的數值`);
    const upgraded = off.has('healing:武器改造') ? [] : unreadOf(linesOf(CODE[skill], [mainEntry], at)).map(([, v]) => ['武器改造', v]);
    const rate = merged([...shared, ...upgraded]);
    const raised = [reforge(code, `${id}:reforge`), growth, ['試算', more]];
    const runeOf = kept(`${id}:rune`, rune(bonus));
    const amount = [['技能', row?.[top] ?? 0], ...raised, runeOf];
    const low = [['技能', row?.[least] ?? 0], ...raised];
    const all = ({ add, times: more }) => (100 + sum(rate) + add) * more;
    const max = (power) => Math.floor(round((Math.floor(round(sum(amount) + power * MAGIC[skill][1], 6)) + sum([...flat, ...extra])) * times, 6));
    const min = (power) => Math.floor(round(sum(low) + power * MAGIC[skill][0], 6));
    // What 治癒之手 takes for the least: with the erg, the wand and the set. The tooltip of the heal itself is without them (heal-amount.md).
    const fullMin = (power) => Math.floor(round((min(power) + sum([ergFlat, ...extra])) * times, 6));
    const exact = (c, least = min) => (known && magic !== null && c.why === null ? [least, max].map((f) => round(f(magic) * all(c) / 100, 6)) : [null, null]);
    return { rate, rune: runeOf[1], exact, fullMin, upgraded: sum(upgraded), amount: merged([...amount, ...flat, ...extra]), plain: (c) => (known && c.why === null ? max(0) * all(c) / 100 : null),
      values: (c) => (known && magic !== null && c.why === null ? [min, max].map((f) => Math.round(round(f(magic) * all(c), 4)) / 100) : [null, null]) };
  };
  const heal = of(HEAL, { id: 'heal', least: 'var1', top: 'var3', code: `SkillVar1:${HEAL}`, bonus: `SkillVar3:${HEAL}`, extra: [['治癒魔杖', rankRow(HEAL)?.var2 ?? 0]], times: enhanced ? 1.2 : 1, more: trial.heal });
  const party = of(PARTY, { id: 'party', least: 'var1', top: 'var9', code: `SkillVar1:${PARTY}`, bonus: `SkillVar9:${PARTY}`, extra: [], times: 1, more: trial.party });
  if (magic === null) missing.add('魔法攻擊力');

  const name = (skill) => data.skills[skill]?.local_name ?? `#${skill}`;
  const relics = relicList(gear, data).filter((r) => r.enabled);
  const relicOf = (skill) => relics.filter((r) => r.skillId === skill).reduce((n, r) => {
    if (r.level === null) missing.add(`${name(skill)}遺物的等級`);
    return n + (r.level === null ? 0 : r.value);
  }, 0);
  const named = (r) => ({ ...r, name: name(r.skill), unit: '' });
  const [voice, pulse, wave] = [59002, PULSE, WAVE].map(rankRow);
  /** How long a skill lasts, or null without its numbers: the table is not there, or the skill is not learned. */
  const lasting = (seconds) => (Number.isFinite(seconds) ? `持續 ${round(seconds)} 秒` : null);
  const told = (...parts) => parts.filter(Boolean).join('，');
  const pulseTime = lasting(pulse?.var10 / 1000 + relicOf(PULSE));
  // The two that raise the healing for a while (heal-amount.md, HealRate and EgoBuff). why: the reason a case has no number.
  const pulseCase = Number.isFinite(pulse?.var11) ? { add: round(pulse.var11 * 100), times: 1, why: null } : { add: 0, times: 1, why: '缺技能的數值' };
  const out = isEgo ? rankRow(EGO_OUT) : null;
  const unknownStep = (n) => Boolean(ego?.rows.some((r) => r.id === n && r.level)) && !data.ego(EGO_WAND, n)?.perLevel;
  const egoWhy = !gear.egoWeapons ? '代碼沒有精靈武器的資料' : !isEgo ? '主手不是精靈治癒魔杖' : ego.level < EGO_OUT_LEVEL ? `精靈等級 ${ego.level}，達 ${EGO_OUT_LEVEL} 才能實體化` : !Number.isFinite(out?.var5) ? '缺技能的數值' : unknownStep(304) ? '缺精靈能力的數值' : null;
  const egoCase = { add: 0, times: egoWhy ? 1 : 1 + (out.var5 + egoStep(304) + (raise['ego:boost'] ?? 0)) / 100, why: egoWhy };
  const cases = [
    { key: 'both', skill: null, name: '兩者都開', add: pulseCase.add, times: egoCase.times, why: pulseCase.why ?? egoWhy },
    { key: 'none', skill: null, name: '無增益', add: trial.pulse ? pulseCase.add : 0, times: trial.ego ? egoCase.times : 1, why: null },
    { key: 'pulse', skill: PULSE, name: name(PULSE), ...pulseCase, note: pulseCase.why ?? told(`治癒效果 +${pulseCase.add}%`, pulseTime) },
    { key: 'ego', skill: EGO_OUT, name: data.skills[EGO_OUT]?.local_name ?? '精靈武器實體化', ...egoCase, note: egoWhy ?? told(`治癒量 ×${round(egoCase.times)}`, !unknownStep(303) && lasting(out.var4 / 1000 + egoStep(303))) },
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
  const counted = countedIn(cases[1]);
  const eachLayer = (parts, column, bonus) => (parts && Number.isFinite(sonic?.[column]) ? Math.max(0, sum(parts)) * sonic[column] + (bonus ?? 0) : null);
  const allLayers = (each) => (each === null ? null : round(each * LAYERS, 4));
  const layer = (...of) => { const each = eachLayer(...of); return each === null ? [null, null] : [round(each), Math.ceil(allLayers(each))]; }; // the server rounds the sum of the layers up

  // Told by the sync of the arcana from a level on.
  const hasBarrier = /生命的帳幕傷害減少率/.test(syncRow?.description ?? '');
  const haloWorn = worn.some((e) => HALO.ids.includes(e.item.id));
  const halo = (haloWorn ? HALO.barrier : 0) + (raise['barrier:halo'] ?? 0);
  const barrierOf = (parts) => (parts && hasBarrier ? Math.min(BARRIER.most, BARRIER.base + Math.max(0, sum(parts)) * BARRIER.each + (own.barrier ?? 0) + halo) : null);
  const barrier = (parts) => { const share = barrierOf(parts); return share === null ? null : round(share); };

  const only = (v) => [Number.isFinite(v) ? v : null];
  const waveSeconds = only(round(wave?.var10 / 1000 + relicOf(WAVE)))[0];
  const warmth = syncRow?.var5 || 0;
  // The number of the skill, var2 times the healing below it (not rounded, without the intellect) and the intellect once; a relic and 生命的溫度 raise all of it.
  const strong = [['hand', HAND, heal, HEAL, heal.fullMin], ['echo', ECHO, party, PARTY]].map(([key, skill, from, below, least]) => {
    const row = rankRow(skill);
    const known = Number.isFinite(row?.var1) && Number.isFinite(row?.var2);
    const lack = known || (!row && data.rank(skill, 15, 'base')) ? null : `${name(skill)}的數值`; // no row: not learned
    if (lack) missing.add(lack);
    const relic = kept(`relic:${key}`, ['', relicOf(skill)])[1];
    const parts = (healing) => (known && healing !== null && int !== null ? [['技能', row.var1], [`${name(below)} × ${row.var2}`, round(row.var2 * healing, 6)], [`智力的 ${share}%`, round(int * share / 100, 6)]] : null);
    const amount = (healing, critical, layers) => { const p = parts(healing === null ? null : healing * critical); return p && Math.floor(round(sum(p) * (1 + relic / 100) * (1 + warmth * layers / 100), 6)); };
    const values = (c, layers = 0) => [1, CRITICAL].map((critical) => from.exact(c, least).map((healing) => amount(healing, critical, layers)));
    const rows = cases.flatMap((c) => (warmth ? [0, WARM] : [0]).map((layers) => ({ key: `${key}:${c.key}${layers ? ':warm' : ''}`, skill: c.skill, name: c.name, unit: '', values: values(c, layers), ...(warmth && { stat: `溫度 ${layers} 層` }) })));
    return { key, skill, lack, relic, parts: parts(from.exact(cases[1])[1]), most: values(cases[1], warmth ? WARM : 0)[0][1], shown: values(cases[1], warmth ? WARM : 0), rows };
  });
  const others = [
    { key: 'pulse', skill: 59004, values: only(pulse?.var6), each: true, note: told('每秒', pulseTime) },
    { key: 'voice', skill: 59002, values: only(round((voice?.var1 + rune('SkillVar1:59002')[1] + voiceOfTitles(gear, data)) * (1 + (syncRow?.var15 ?? 0) / 100))), each: true, note: told('每秒', lasting(voice?.var4 / 1000)) },
    { key: 'sonic', skill: SONIC, values: only(sonic?.var15), note: '被擊中的敵人周圍，生命比例最低的隊友' },
  ].map(named);
  const waves = [{ key: 'wave', skill: WAVE, values: [...only(wave?.var2), ...only(wave?.var1)], sign: '−', note: [lasting(waveSeconds), '另依死亡之舞的段位增加，還算不出來'].filter(Boolean).join('；') }].map(named);
  const discord = cases.map((c) => ({ key: `discord:${c.key}`, skill: c.skill, name: c.name, unit: '', sign: '−',
    values: [...layer(countedIn(c), 'var12', own.protection), ...layer(countedIn(c), 'var11', own.defence)], note: c.key === 'none' ? told(`最多 ${LAYERS} 層`, Number.isFinite(sonic?.var6) && `${sonic.var6 / 1000} 秒`) : c.note }));
  const healed = cases.map((c) => ({ key: `heal:${c.key}`, skill: c.skill, name: c.name, unit: '', values: [heal.values(c), party.values(c)] }));
  const barriers = cases.map((c) => ({ key: `barrier:${c.key}`, skill: c.skill, name: c.name, unit: '%', values: [barrier(countedIn(c))], note: hasBarrier ? '' : '這個秘法同步等級沒有' }));
  const upgrades = [[HEAL, heal], [PARTY, party]].filter(([, s]) => s.upgraded).map(([skill, s]) => `${name(skill)} +${s.upgraded}%`);
  const row = (rows, key) => rows.find((r) => r.key === key).values;
  const tile = (skill, label, value, marks, sign) => ({ skill, name: label, value, unit: '', sign, marks });
  // All that raises the healing, or what there is of it.
  const all = [['discord:both', '全開'], ['discord:pulse', `只有${name(PULSE)}`]].find(([key]) => row(discord, key)[1] !== null) ?? ['discord:both', '全開'];
  const heals = row(healed, 'heal:none');
  // The columns of gains.js, in the words of the player, before they are rounded: without a buff, and the discord with all of them too.
  const broken = (key) => allLayers(eachLayer(countedIn(cases.find((c) => `discord:${c.key}` === key)), 'var12', own.protection));
  const plain = [...strong.map((s) => ({ key: s.key, skill: s.skill, name: name(s.skill), value: s.most })),
    { key: 'protection', skill: SONIC, name: '音波破保', stat: `${LAYERS} 層`, value: broken('discord:none') },
    ...(pulseCase.why ? [] : [{ key: 'protectionAll', skill: SONIC, name: '音波破保', stat: `${LAYERS} 層＋${all[1]}`, value: broken(all[0]) }]),
    ...(hasBarrier ? [{ key: 'barrier', skill: null, name: '減傷率', full: '生命的帳幕傷害減少率', unit: '%', value: barrierOf(counted) }] : [])];
  const rates = [[HEAL, heal], [PARTY, party]].map(([skill, s]) => ({ name: name(skill), has: { healing: round(sum(s.rate)) } }));
  // What the gear has, each of which gains.js can take off (trial.off), and what it could have on for a while (trial.pulse and trial.ego).
  const amountText = (v) => `回復量 +${round(v)}`;
  const reforged = [['heal', HEAL], ['party', PARTY]].map(([id, skill]) => ({ id: `${id}:reforge`, name: `${name(skill)}${reforgePart(reforges[`SkillVar1:${skill}`])[0]}`, value: reforges[`SkillVar1:${skill}`]?.value, text: amountText(reforges[`SkillVar1:${skill}`]?.value ?? 0) }));
  const owned = [...merged(shared).filter(([label]) => label !== '試算').map(([label, value]) => ({ id: `healing:${label}`, group: 'main', name: label, value, text: `+${value}%` })),
    { id: 'healing:武器改造', group: 'main', name: '武器改造', value: heal.upgraded + party.upgraded, text: `只加${upgrades.join('、')}` },
    ...[...reforged, ...[['heal', HEAL, heal], ['party', PARTY, party]].map(([id, skill, s]) => ({ id: `${id}:rune`, name: `${name(skill)}歐甘`, value: s.rune, text: amountText(s.rune) })),
      ...[['growth', growth], ['control', control], ['erg', ergFlat]].map(([id, [label, value]]) => ({ id: `amount:${id}`, name: label === '聚能' ? '聚能的回復量' : label, value, text: amountText(value) })),
      { id: 'amount:set', name: '強化治癒套裝', value: enhanced ? 1 : 0, text: `${name(HEAL)}的回復量 ×1.2` }, ...strong.map((s) => ({ id: `relic:${s.key}`, name: `${name(s.skill)}遺物`, value: s.relic, text: `合計 +${s.relic}%` }))].map((o) => ({ ...o, group: 'more' }))]
    .filter((o) => o.value);
  const boosts = [...(pulseCase.why ? [] : [{ id: 'pulse', name: name(PULSE), text: `維持中，治癒效果 +${pulseCase.add}%` }]), ...(egoWhy ? [] : [{ id: 'ego', name: cases.find((c) => c.key === 'ego').name, text: `維持中，治癒量 ×${round(egoCase.times)}` }])];
  const reforgeNow = (skill) => { const { level = 0, value = 0, echo = false } = reforges[`SkillVar1:${skill}`] ?? {}; return { level: Number.isFinite(level) ? level : null, value, echo, behind: reforges[`SkillVar1:${skill}`]?.unused?.value ?? 0 }; };
  const now = { ...Object.fromEntries(owned.map((o) => [o.id, o.value])), 'ego:boost': egoStep(304) };
  const limits = limitsOf({ gear, data, worn, mainEntry, mana, isEgo, now, reforges, upgrades: UPGRADE.slice(0, supportMost(main.id)), own, erg: ERG, enhanced, halo: hasBarrier ? { ...HALO, worn: haloWorn } : null, names: { heal: name(HEAL), party: name(PARTY), echo: name(ECHO) } });
  const lacking = (...but) => [...missing].filter((m) => !but.includes(m) && !strong.some((s) => s.lack === m));
  return {
    plain, rates, owned, boosts, limits, reforged: { heal: { ...reforgeNow(HEAL), rune: heal.rune }, party: { ...reforgeNow(PARTY), rune: party.rune } },
    tables: [{ id: 'discord', caption: '不協和音', head: ['保護\n每層', `保護\n${LAYERS} 層`, '防禦\n每層', `防禦\n${LAYERS} 層`], sums: [1, 3], rows: discord },
      { id: 'wave', caption: '其他減益', head: ['保護', '防禦'], sums: [0, 1], rows: waves }, ...strong.map((s) => ({ id: s.key, caption: name(s.skill), head: ['一般', '暴擊'], sums: [0, 1], rows: s.rows })),
      { id: 'healing', caption: '生命值回復量', head: [name(HEAL), name(PARTY)], sums: [0, 1], rows: healed },
      { id: 'others', caption: '其他回復', head: ['回復量'], rows: others }, { id: 'barrier', caption: '生命的帳幕', head: ['傷害減少率'], rows: barriers }],
    // For the overview, each from the gear that has the most of it. None of them has the magic attack in it.
    figures: { healing: { value: round(sources.reduce((n, s) => n + s.value, 0)), missing: lacking('魔法攻擊力', '智力', '智力的上限', '魔力的基礎值', '秘法同步等級的數值') },
      barrier: { value: row(barriers, 'barrier:none')[0], missing: lacking('魔法攻擊力') } },
    column: { key: 'healing', after: 'magicAttack', label: '治癒效果', unit: '%', parts: sources,
      note: `治癒效果是${name(HEAL)}與${name(PARTY)}共同的加成，不含維持中的增益${upgrades.length ? `；武器改造另外加：${upgrades.join('、')}` : ''}。` },
    // In the order the player asked for; what they did not name comes last.
    tiles: [tile(SONIC, '不協和音 保護', row(discord, all[0])[1], [all[1], `${LAYERS} 層`], '−'), tile(SONIC, '不協和音 保護', row(discord, 'discord:none')[1], ['平常', `${LAYERS} 層`], '−'),
      tile(WAVE, `${name(WAVE)} 保護`, waves[0].values[0], waveSeconds === null ? [] : [`${waveSeconds} 秒`], '−'), ...strong.map((s) => tile(s.skill, name(s.skill), s.most, ['最大', ...(warmth ? [`溫度 ${WARM} 層`] : [])])),
      tile(HEAL, name(HEAL), heals[0][1], ['最大']), tile(PARTY, name(PARTY), heals[1][1], ['最大']), ...others.filter((r) => r.each).map((r) => tile(r.skill, r.name, r.values[0], ['每秒']))],
    // For gains.js, which compares them. The least of 救贖的迴聲 and of the two below is left out: it was not seen in the game.
    compared: [{ skill: null, name: '素質', rows: [{ name: '治癒效果', value: round(sources.reduce((n, s) => n + s.value, 0)), unit: '%' }] },
      ...strong.map((s) => ({ skill: s.skill, name: name(s.skill), rows: [['', s.shown[0]], ['暴擊', s.shown[1]]].flatMap(([kind, [min, max]]) => [...(s.key === 'hand' ? [[`${kind}最小`, min]] : []), [`${kind}最大`, max]])
        .map(([label, value]) => ({ name: label, value, unit: '', note: warmth ? `溫度 ${WARM} 層` : '' })) })),
      ...[[HEAL, heals[0]], [PARTY, heals[1]]].map(([skill, [, value]]) => ({ skill, name: name(skill), rows: [{ name: '最大', value, unit: '' }] })),
      ...others.filter((r) => r.each).map((r) => ({ skill: r.skill, name: r.name, rows: [{ name: '每秒回復', value: r.values[0], unit: '' }] })),
      { skill: SONIC, name: name(SONIC), rows: [...[['保護', 1], ['防禦', 3]].flatMap(([label, at]) => [['平常', 'discord:none'], [all[1], all[0]]].map(([of, key]) => ({ name: label, value: row(discord, key)[at], unit: '', sign: '−', note: `${of}・${LAYERS} 層` }))),
        { name: '隊友回復', value: row(others, 'sonic')[0], unit: '' }] },
      { skill: WAVE, name: name(WAVE), rows: [...['保護', '防禦'].map((label, i) => ({ name: label, value: waves[0].values[i], unit: '', sign: '−' })), { name: '持續時間', value: waveSeconds, unit: ' 秒' }] },
      { skill: null, name: '生命的帳幕', rows: [{ name: '傷害減少率', value: row(barriers, 'barrier:none')[0], unit: '%' }] }],
    checked: `沒有增益時的生命的帳幕傷害減少率、${name(HAND)}與${name(ECHO)}已和遊戲核對，${name(ECHO)}的最小值除外；其他還沒和遊戲核對。`,
    makeup: [{ name: '治癒的最大回復量', unit: '', parts: heal.amount, note: `未含魔法攻擊力${enhanced ? '，合計 ×1.2（強化治癒）' : ''}` }, { name: '治癒效果', unit: '%', parts: heal.rate },
      { name: '組隊治癒的最大回復量', unit: '', parts: party.amount, note: '未含魔法攻擊力' }, { name: '組隊治癒效果', unit: '%', parts: party.rate },
      ...strong.filter((s) => s.parts).map((s) => ({ name: name(s.skill), unit: '', parts: s.parts.map(([label, v]) => [label, round(v)]), note: `沒有增益${warmth ? '與生命的溫度' : ''}、一般的最大值，含魔法攻擊力${s.relic ? `；合計 ×${round(1 + s.relic / 100, 4)}（遺物）` : ''}；小數捨去${s.skill === HAND ? `；最小值也計入聚能與治癒魔杖，和${name(HEAL)}的最小值不同` : ''}` })),
      ...(counted ? [{ name: '不協和音的恢復量', unit: '', parts: counted.map(([label, v]) => [label, round(v)]), note: '沒有增益時，不含魔法攻擊力' }] : []),
      ...(counted && hasBarrier ? [{ name: '生命的帳幕傷害減少率', unit: '%', parts: merged([['基本', BARRIER.base], ['恢復量 × 0.005', round(Math.max(0, sum(counted)) * BARRIER.each, 4)], ['武器', own.barrier ?? 0], [HALO.label, halo]]), note: `沒有增益時，恢復量和不協和音相同，最多 ${BARRIER.most}%` }] : []),
      ...(pulseCase.why ? [] : [{ name: `${name(PULSE)}維持中`, unit: '%', parts: [['治癒效果', pulseCase.add]], note: '和其他治癒效果相加' }]),
      ...(egoWhy ? [] : [{ name: cases.find((c) => c.key === 'ego').name, unit: '%', parts: merged([['技能', out.var5], ['精靈能力', egoStep(304)]]), note: '最後再乘上' }])],
    formula: `回復量＝（最大回復量＋魔法攻擊力 × ${MAGIC[HEAL][1] * 100}%，組隊治癒 ${MAGIC[PARTY][1] * 100}%）×（1＋治癒效果）× 實體化的增益；不協和音每層＝恢復量 × ${round((sonic?.var11 ?? 0) * 100)}%（保護 ${round((sonic?.var12 ?? 0) * 100)}%）${own.defence ? `＋武器 ${own.defence}（保護 ${own.protection}）` : ''}`,
    notes: ['不協和音的防禦包含魔法防禦，保護包含魔法保護。', ...(egoWhy || ego.level !== undefined ? [] : [`精靈等級達 ${EGO_OUT_LEVEL} 才能實體化，代碼沒有精靈等級，沒有檢查。`]), `暴擊時治癒與組隊治癒 ×${CRITICAL}，${name(HAND)}與${name(ECHO)}只有乘上治癒與組隊治癒的部分 ×${CRITICAL}。`, ...(warmth ? [`生命的溫度每層 +${warmth}%，乘在${name(HAND)}與${name(ECHO)}的合計。`] : []), '不協和音是施加的數值，沒有換算成隊伍的傷害。'],
    leftOut: ['對生命值過低的隊友的加成'],
  };
}

/** SetSkillVarOnEquip(title, 20, 59002, 1) of the titles. */
function voiceOfTitles(gear, data) {
  const { titleId, optionTitleId } = gear.profile?.titles ?? {};
  return [titleId, optionTitleId].reduce((n, id) => n + Number(/SetSkillVarOnEquip\(\s*title\s*,\s*(\d+)\s*,\s*59002\s*,\s*1\s*\)/i.exec(data.titles[id]?.effect ?? '')?.[1] ?? 0), 0);
}
