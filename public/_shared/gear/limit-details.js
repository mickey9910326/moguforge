// Where each source of 提升效益 comes from on a gear: every place that can have it, those without it too, so players can compare theirs.
// Only tells; what counts is worked out in healing.js and songs.js.
import { awakening, conditionList, echoList, egoList, grandmaster, metalwareList, oghamList, relicList, setList, talentList } from './bonuses.js';
import { farmList } from './farm.js';
import { ACCESSORIES, COIN } from './healing-limits.js';
import { ITEM_KEYS, TOTEM_KEYS } from './keys.js';
import { NONE, RELIC_ENCHANTS } from './limits.js';
import { parseMeta } from './meta.js';
import { oghamFactor } from './rates.js';
import { CROWN, SILK_WINGS, SONG_SET_ITEMS, SONG_SETS, SONG_SKILLS, songSetValue } from './songs.js';
import { POCKET_LABEL, weaponPockets, wornItems } from './sources.js';
import { specialUpgrade } from './special.js';
import { linesOf, round } from './support-effects.js';

const ARMOUR = [8, 5, 6, 7];
const [BODY, SHOES, ROBE] = [5, 7, 9];
const ERG_TYPE = { 1: 'S', 2: 'A', 3: 'B' };
const [CHARM, ENHANCE_SET] = [49, 16];
const share = (v) => (v ? `+${round(v)}%` : NONE);

/** part: debuff or music. → { [id of `owned` or of limits.js without top:]: [[where, how much, null for all the row has]] }. */
export function detailsOf(part, { gear, weaponSet }, { data, arcana }) {
  const worn = wornItems(gear, weaponSet);
  const [main, ...others] = weaponPockets(weaponSet);
  const off = others.find((p) => worn.some((e) => e.pocket === p)) ?? others[0];
  const at = (pocket) => worn.find((e) => e.pocket === pocket)?.item;
  const where = (pocket) => (pocket === main ? (part === 'music' ? '樂器' : '魔杖') : POCKET_LABEL[pocket] ?? '裝備');
  const nameOf = (id) => data.names[id] ?? `#${id}`;
  const item = at(main);
  const meta = parseMeta(item?.metadata, ITEM_KEYS);
  const mine = (text) => [[nameOf(item?.id), text || NONE]];
  /** All of `places`, and any other place that has some. tell: item, pocket → text, '' for nothing. */
  const each = (places, tell) => [...new Set([...places, ...worn.map((e) => e.pocket)])].flatMap((pocket) => {
    const text = at(pocket) ? tell(at(pocket), pocket) : '';
    return text || places.includes(pocket) ? [[where(pocket), text || (at(pocket) ? NONE : '沒有裝備')]] : [];
  });
  const orNone = (rows) => (rows.length ? rows : [['', NONE]]);
  const ofLines = (code, label, places = []) => orNone(each(places, (it, pocket) => {
    const sum = linesOf(code, [{ pocket, item: it }], { gear, data }).parts.reduce((n, [l, v]) => n + (l === label ? v : 0), 0);
    return sum ? share(sum) : '';
  }));
  const enchants = (code, places, only = ['prefixEffects', 'suffixEffects']) => each(places, (it, pocket) => [['prefixEffects', 'enchantPrefix'], ['suffixEffects', 'enchantSuffix']].filter(([list]) => only.includes(list)).flatMap(([list, id]) => {
    const sum = linesOf(code, [{ pocket, item: { metadata: it.metadata, [id]: it[id], [list]: it[list] } }], { gear, data }).parts.reduce((n, [l, v]) => n + (l === '魔力賦予' ? v : 0), 0);
    return sum ? [`${data.optionsets[it[id]]?.local_name ?? ''} +${round(sum)}%`.trim()] : [];
  }).join('、'));
  const reforge = (code, places, unit = '') => {
    const text = (l) => `${l.level} 級 +${round(l.value)}${unit}`;
    const of = (lines) => lines.filter((l) => l.code === code && l.value !== null).map(text).join('、');
    return [...each(places, (it) => of(metalwareList(it, data))), ['回音石', of(echoList(gear, data).flatMap((e) => e.awakening)) || NONE]];
  };
  const totems = (key, takes = () => true) => orNone((gear.totems ?? []).filter((e) => e?.item && takes(e.item.id)).flatMap(({ item: { id, metadata } }) => { const v = Number(parseMeta(metadata, TOTEM_KEYS)[key]); return v ? [[nameOf(id), share(v)]] : []; }));
  const ofSet = (id) => {
    const total = setList(worn.map((e) => e.item), data).find((s) => s.id === id);
    const pieces = each([], (it) => { const points = setList([it], data).find((s) => s.id === id)?.points; return points ? `${points} 點` : ''; });
    return orNone([...pieces, ...(total && Number.isFinite(total.points) ? [['合計', `${total.points}${Number.isFinite(total.need) ? `／${total.need}` : ''} 點`]] : [])]);
  };
  /** The items that have the set of a song, the worn ones told; then the points when something else, such as holy water, gives some too. */
  const ofSongSet = (set, id) => {
    const items = SONG_SET_ITEMS[set];
    const known = items.flatMap(([, ids]) => ids);
    const other = worn.some((e) => !known.includes(e.item.id) && setList([e.item], data).some((s) => s.id === id && s.points));
    return [...items.map(([name, ids]) => [name, `${share(songSetValue(set, ids[0]))}${worn.some((e) => ids.includes(e.item.id)) ? '・目前穿著' : ''}`]), ...(other ? ofSet(id) : [])];
  };
  const upgrade = item && specialUpgrade(item);
  const relicNames = relicList(gear, data);
  /** What the relics have of an enchant, a line for each relic. */
  const onRelics = (id) => orNone(relicNames.map((r) => { const it = at(r.pocket); return [r.name ?? '遺物', [it?.enchantPrefix, it?.enchantSuffix].includes(id) ? (r.enabled ? data.optionsets[id]?.local_name : '沒有啟用') : NONE]; }));

  if (part === 'debuff') {
    const HEALING = 247;
    const erg = (type, level) => mine(Number(meta[level]) ? `${ERG_TYPE[meta[type]] ? `${ERG_TYPE[meta[type]]} 型 ` : ''}${Number(meta[level])} 級` : '');
    const ego = egoList(gear, data).find((e) => e.pocket === main);
    const step = (n) => mine(ego?.rows.find((r) => r.id === n)?.level ? `${ego.rows.find((r) => r.id === n).level} 級` : '');
    const rune = (code) => orNone([...oghamList(gear, data)].sort((a, b) => a.slot - b.slot).map((o) => { const v = o.abilities.reduce((n, a) => n + (a.ability_code === code ? a.value * oghamFactor(a) : 0), 0); return [`符文 ${o.slot}${o.name ? ` ${o.name}` : ''}`, v ? `+${round(v)}` : NONE]; }));
    const relic = (skill) => orNone(relicList(gear, data).filter((r) => r.enabled && r.skillId === skill).map((r) => [r.name ?? '遺物', share(r.value)]));
    const charms = (gear.totems ?? []).filter((e) => e?.item).map((e) => [e.item.id, parseMeta(e.item.metadata, TOTEM_KEYS)]).filter(([, m]) => Number(m.MIETBI) === CHARM);
    const awake = awakening(gear, data);
    const prefix = at(BODY)?.enchantPrefix;
    return {
      'healing:聖水': ofLines(HEALING, '聖水', [...ARMOUR, main, off, ...ACCESSORIES]),
      'healing:魔力賦予': enchants(HEALING, [BODY]), 'healing:慈悲的': [['衣服接頭', prefix ? data.optionsets[prefix]?.local_name ?? `#${prefix}` : NONE]],
      ...Object.fromEntries(['工匠改造', '改造', '聖火'].map((label) => [`healing:${label}`, ofLines(HEALING, label)])), 'healing:遺物': onRelics(RELIC_ENCHANTS.present),
      'healing:治癒圖騰': totems('IMITHE', (id) => id !== COIN), 'healing:布里萊赫的硬幣': totems('IMITHE', (id) => id === COIN),
      'healing:護身符': orNone(charms.map(([id, m]) => [nameOf(id), share(Number(m.MIETBV))])),
      'healing:秘法覺醒': [[arcana.name, awake?.level ? `${awake.level} 級` : NONE]],
      erg: erg('IMEET', 'IMEEL'), 'healing:黑暗聚能': erg('IMDEET', 'IMDEEL'), 'healing:特殊改造': mine(upgrade && `${upgrade.type ? `${upgrade.type} 型 ` : ''}${upgrade.level} 階`), 'healing:武器品質': mine(Number(meta.IMRBV) ? share(Number(meta.IMRBV)) : ''),
      'healing:精靈打磨': step(102), 'amount:growth': step(101), 'amount:control': step(103), 'ego:boost': step(304), 'healing:武器本身': [[nameOf(item?.id), null]], 'healing:武器改造': [[nameOf(item?.id), null]],
      'heal:reforge': reforge('SkillVar1:30006', [BODY, ...ACCESSORIES]), 'party:reforge': reforge('SkillVar1:30008', [main, ...ACCESSORIES]),
      'heal:rune': rune('SkillVar3:30006'), 'party:rune': rune('SkillVar9:30008'), 'relic:hand': relic(59000), 'relic:echo': relic(59001), 'amount:set': ofSet(ENHANCE_SET),
    };
  }
  const MUSIC = 113;
  // Of the models only the highest of a kind counts.
  const KIND = { ordinary: '一般模型', special: '特別模型', pet: '寵物' };
  const models = farmList(gear, data).filter((r) => r.music);
  const farm = Object.entries(KIND).map(([kind, label]) => { const best = models.filter((r) => r.music.kind === kind).sort((a, b) => b.music.value - a.music.value)[0]; return [label, best ? `${best.name && kind !== 'pet' ? `${best.name} ` : ''}+${best.music.value}%` : NONE]; });
  const named = (list) => (list ?? []).filter((s) => /^musicbuff_bonus\s/.test(s)).map((s) => share(Number(/(\d+)/.exec(s)?.[1]))).join('、');
  const states = [...conditionList(gear, data).flatMap((r) => r.unmapped.filter((u) => u.startsWith('12:')).map((u) => [r.name ?? r.label, share(Number(u.slice(3)))])),
    ...(gear.conditions ?? []).flatMap((c) => { const row = data.conditions[c?.id]; const v = Number(/音樂增益技能效果\s*(?:增加)?\s*(\d+)/.exec(row?.description ?? '')?.[1]); return v ? [[row.local_name ?? `#${c.id}`, share(v)]] : []; })];
  const master = grandmaster(gear, data);
  return {
    'music:聖水': ofLines(MUSIC, '聖水', [...ARMOUR, main, ...ACCESSORIES]), 'music:魔力賦予': enchants(MUSIC, [...ARMOUR, main, ...ACCESSORIES]).filter(([place]) => place !== where(ROBE)),
    'music:翅膀賦予': enchants(MUSIC, [ROBE]).filter(([place]) => place === where(ROBE)).map(([, much]) => ['翅膀', much]),
    [`music:${CROWN.label}`]: [['芙露亞的草葉頭冠', worn.some((e) => CROWN.ids.includes(e.item.id)) ? '目前穿著' : `+${CROWN.music[0]}～${CROWN.music.at(-1)}%`]],
    [`music:${SILK_WINGS.label}`]: [['特別的優雅絲緞翅膀(魔力賦予)', `${share(SILK_WINGS.music)}${worn.some((e) => e.item.id === SILK_WINGS.id) ? '・目前穿著' : ''}`]],
    ...Object.fromEntries(['工匠改造', '改造', '聖火'].map((label) => [`music:${label}`, ofLines(MUSIC, label)])), 'music:遺物': onRelics(RELIC_ENCHANTS.genuine),
    'music:一代宗師': [[master?.name ?? '一代宗師', named(master?.unmapped) || NONE]], 'music:音樂才能': orNone(talentList(gear, data).map((t) => [t.name ?? '才能', named(t.unmapped)]).filter(([, v]) => v)),
    'music:秘法同步': [[arcana.name, null]], 'music:農場物品': farm, 'music:樂器': mine(Number(meta.MBB) ? share(Number(meta.MBB)) : ''), 'music:圖騰': totems('IMITMBB'), 'music:活動與藥水': orNone(states),
    ...Object.fromEntries(Object.entries(SONG_SETS).map(([set, id]) => [`song:set:${set}`, ofSongSet(set, id)])),
    'song:reforge:vivaceCast': reforge('SkillVar5:53103', [SHOES, ...ACCESSORIES], '%'), 'song:reforge:marchMove': reforge('SkillVar5:53106', [SHOES, ...ACCESSORIES], '%'),
    ...Object.fromEntries(Object.entries(SONG_SKILLS).flatMap(([song, skill]) => [[`song:reforge:${song}Hold`, reforge(`SkillVar3:${skill}`, [BODY, ...ACCESSORIES], ' 秒')], [`song:reforge:${song}Ratio`, reforge('SkillVar3:10006', [main, ...ACCESSORIES])]])),
    'music:reforge': reforge('SkillVar7:10003', [main], '%'), 'play:reforge:5': reforge('SkillVar5:10006', [main, ...ACCESSORIES], '%'), 'play:reforge:6': reforge('SkillVar6:10006', [main, ...ACCESSORIES], '%'),
    'instrument:特殊改造': mine(upgrade && `${upgrade.type ? `${upgrade.type} 型 ` : ''}${upgrade.level} 階`), 'instrument:樂器品質': mine(Number(meta.IMRBV) ? share(Number(meta.IMRBV)) : ''), 'instrument:圖騰': totems('IMITMBD'),
    'instrument:遺物': onRelics(RELIC_ENCHANTS.present),
  };
}
