// Makes the public sample codes of /gear/ from real ones: node tools/gear-examples.mjs <arcana.json> <name>=<code file> …
// <arcana.json> is the gamedata table. The character gets the name of its arcana with "Demo"; nothing else changes.
// Nothing is written when a code holds a field the format does not list, or one of the real names anywhere else.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { deflateRawSync, gunzipSync, inflateRawSync } from 'node:zlib';
import { isDeepStrictEqual } from 'node:util';
import { CONDITION_KEYS, FARM_KEYS, trimItemMeta, trimMeta } from '../public/_shared/gear/keys.js';
import { normalizeGear } from '../public/_shared/gear/normalize.js';
import { isPacked, unpackRanks } from '../public/_shared/gear/ranks.js';

export const unpack = (code) => JSON.parse(inflateRawSync(Buffer.from(code.trim().replace(/^mogugi-gear:\d+:/, ''), 'base64url')));
/** With the version the character has: a sample stays in the format it was made in. */
export const pack = (raw) => `mogugi-gear:${raw.v}:` + deflateRawSync(JSON.stringify(raw), { level: 9 }).toString('base64url');

/** What the format does not list, as text; [] when the code is clean. */
export function problemsOf(raw) {
  const out = [];
  // normalizeGear() drops every field and value of the wrong form, so nothing may be missing afterwards.
  const ranks = isPacked(raw.skillRanks) ? unpackRanks(raw.skillRanks) : raw.skillRanks;
  // In version 1 the source is the field mogugi.
  const { mogugi, ...rest } = raw;
  const expected = raw.v === 1 && mogugi !== undefined ? { source: { app: 'mogugi', version: mogugi }, ...rest } : raw;
  if (!isDeepStrictEqual(normalizeGear(raw), { ...expected, skillRanks: ranks })) out.push('有清單外的欄位');
  const trimmed = (text, keys) => !text || trimMeta(text, keys) === text;
  const clean = (e) => !e.item.metadata || trimItemMeta(e.item.metadata) === e.item.metadata;
  if (!(raw.items ?? []).every(clean)) out.push('物品有清單外的 metadata');
  if (!(raw.extraSets?.sets ?? []).every((s) => [...s.items, ...(s.echoStones ?? [])].every(clean))) out.push('額外裝備欄有清單外的 metadata');
  if (!(raw.totems ?? []).every(clean)) out.push('圖騰有清單外的 metadata');
  if (!(raw.farm ?? []).every((f) => trimmed(f.text, FARM_KEYS))) out.push('農場有清單外的 metadata');
  if (!(raw.conditions ?? []).every((c) => !c.params || (CONDITION_KEYS[c.id] && trimmed(c.params, CONDITION_KEYS[c.id])))) out.push('狀態有清單外的參數');
  return out;
}

/** codes: { [key]: code } → { [key]: public code }. arcana: rows of the arcana table. */
export function makeExamples(codes, arcana) {
  const raws = Object.entries(codes).map(([key, code]) => [key, unpack(code)]);
  const real = raws.map(([, raw]) => raw.name).filter(Boolean);
  return Object.fromEntries(raws.map(([key, raw]) => {
    const name = arcana.find((a) => a.class_id === raw.profile?.multiClass?.currentClassId)?.local_name;
    if (!name) throw new Error(`${key}：找不到目前秘法的名稱`);
    const out = { ...raw, name: `${name}Demo` };
    const problems = problemsOf(out);
    if (problems.length) throw new Error(`${key}：${problems.join('、')}`);
    const code = pack(out);
    const text = JSON.stringify(unpack(code));
    if (real.some((n) => text.includes(n) || text.includes(JSON.stringify(n).slice(1, -1)))) throw new Error(`${key}：還找得到原本的角色名稱`);
    return [key, code];
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [table, ...pairs] = process.argv.slice(2);
  if (!pairs.length) throw new Error('用法：node tools/gear-examples.mjs <arcana.json> <名稱>=<代碼檔> …');
  const bytes = readFileSync(table);
  const arcana = JSON.parse(bytes[0] === 31 ? gunzipSync(bytes) : bytes);
  const codes = Object.fromEntries(pairs.map((p) => [p.slice(0, p.indexOf('=')), readFileSync(p.slice(p.indexOf('=') + 1), 'utf8')]));
  const dir = new URL('../public/_shared/gear/examples/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  for (const [key, code] of Object.entries(makeExamples(codes, arcana))) {
    writeFileSync(new URL(`${key}.txt`, dir), `${code}\n`);
    console.log(`${key}：${unpack(code).name}，${code.length} 字元`);
  }
}
