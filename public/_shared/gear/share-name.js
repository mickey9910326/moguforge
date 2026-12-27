// The name of a share without one, for the page, the picture, the title of the link and the list of the server. Only to be shown:
// in the gear itself it would make another content, so another link, of the same share.
import { arcanaOf } from './arcana/index.js';

/** id: of the share; its number is always the same. classId: of the arcana, or null. → 聖詠者_4821 */
export function anonymousName(id, classId) {
  let hash = 0x811c9dc5; // FNV-1a
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return `${arcanaOf(classId).name ?? '角色'}_${String(hash % 10_000).padStart(4, '0')}`;
}
