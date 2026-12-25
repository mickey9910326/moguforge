// What raises healing and songs and has no stat column: lines on items, the text of titles and special upgrades.
import { enchantCondition } from './conditions.js';
import { ITEM_KEYS } from './keys.js';
import { parseMeta } from './meta.js';

const LISTS = [['prefixEffects', '魔力賦予', 'enchantPrefix'], ['suffixEffects', '魔力賦予', 'enchantSuffix'], ['blessEffects', '聖水'], ['artisanEffects', '工匠改造'], ['upgradeEffects', '改造'], ['fireEffects', '聖火']];
const RELICS = [32, 33, 34, 35];

export const round = (v, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;
export const sum = (parts) => round(parts.reduce((n, [, v]) => n + v, 0), 4);

/** Parts of the same name as one, without the empty ones, in the order they come. */
export function merged(parts) {
  const by = new Map();
  for (const [label, v] of parts) if (v) by.set(label, round((by.get(label) ?? 0) + v, 4));
  return [...by];
}

/** One reforge of reforgeTotals() as a part; off: without the one that counts, so the smaller one behind it does. */
export function reforgePart(total, off = false) {
  const counts = off ? total?.unused : total;
  return [counts?.echo ? '回音石' : '細工', counts?.value ?? 0];
}

/** The lines of a param code on the items (entries of wornItems): { parts: [[label, value]], assumed, unread }. Enchants on a relic that is off do not work. */
export function linesOf(code, items, { gear, data }) {
  const out = { parts: [], assumed: false, unread: false };
  for (const { pocket, item } of items) {
    if (RELICS.includes(pocket) && !Number(parseMeta(item.metadata, ITEM_KEYS).IMROM)) continue;
    for (const [list, label, id] of LISTS) {
      for (const line of Array.isArray(item[list]) ? item[list] : []) {
        if (line.code !== code) continue;
        const { met } = enchantCondition(line, null, data.optionsets[item[id]], gear);
        if (met === 'unread') out.unread = true;
        else if (met !== false) out.parts.push([RELICS.includes(pocket) ? '遺物' : label, line.value]);
        if (met === null) out.assumed = true;
      }
    }
  }
  return out;
}

const amount = (name) => new RegExp(`^(?:增加)?${name}\\s*(?:增加)?\\s*(\\d+)\\s*%?\\s*(?:增加)?$`, 'i');
const MUSIC = '音樂(?:增益|技能|buff|效果)+';
const TITLE = { healing: amount('治癒效果'), music: amount(MUSIC), duration: amount(`${MUSIC}持續時間`) };
for (const song of ['戰場的序曲', '活潑板', '進行曲']) TITLE[song] = amount(`${song}(?:增益|技能|效果)+`);

/** Adds up one kind of TITLE in the text of both titles, or of ids. A part of the text under 「…獎勵效果」 is for that arcana only. */
export function titleSum(kind, { gear, data, arcana }, ids = [gear.profile?.titles?.titleId, gear.profile?.titles?.optionTitleId]) {
  let total = 0;
  for (const id of ids) {
    let mine = true;
    for (const line of String(data.titles[id]?.effect_description ?? '').split(/\\n|\n|;/).map((s) => s.trim())) {
      const head = /^(.+)獎勵效果$/.exec(line)?.[1];
      if (head) mine = head === arcana.name;
      else if (mine) total += Number(TITLE[kind].exec(line)?.[1] ?? 0);
    }
  }
  return total;
}
