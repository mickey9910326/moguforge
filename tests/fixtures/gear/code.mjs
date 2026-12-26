// Any JSON as a code with any version in front, right or wrong: encodeGear() only writes proper codes of the newest version.
import { deflateRawSync } from 'node:zlib';

export const codeOf = (json, version = json?.v) => `mogugi-gear:${version}:${deflateRawSync(JSON.stringify(json)).toString('base64url')}`;

/** A made-up star chart: the first set full, the second with one skill, the others empty. */
const none = [4, 7, 6, 7, 7, 7, 7, 3, 5].map((n) => Array(n).fill(0));
const first = none.map((slots) => [...slots]);
first[0] = [11, 8, 0, 37];
first[5] = [34, 35, 25, 0, 0, 0, 0];
first[7] = [1, 0, 7];
const second = none.map((slots) => [...slots]);
second[1] = [10, 0, 0, 0, 0, 0, 0];
export const ASTROLOGY = { active: 0, charts: [first, second, null, null], deck: [6, 1, 0, 14, 20], cardLevels: Array.from({ length: 22 }, (_, i) => i) };
