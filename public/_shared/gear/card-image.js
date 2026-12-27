// Makes the picture of a share in the browser of a player and sends it. Loaded only when a share has none.
import { FONTS, HEIGHT, WIDTH, cardOf, drawCard, isAsDrawn, picturesOf } from './card.js';
import { sendCard } from './share-client.js';
import { imageUrl } from '../gamedata.js';

const MOST_BYTES = 300_000; // CARD_LIMITS of the server
const WAIT = 5000;
const soon = (promise) => Promise.race([promise.catch(() => null), new Promise((r) => setTimeout(r, WAIT, null))]);

/** null when it does not load. With CORS: any other picture would keep the canvas from being read. */
function loadPicture(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  return soon(img.decode().then(() => img));
}

/** id: of the share. → a JPEG as a Blob, or null when there is none to be made. */
export async function makeCard(id, gear, adjust, data) {
  const card = cardOf(gear, adjust, data, id);
  if (!card) return null;
  const said = JSON.stringify(card) + '主手武器・…—';
  const wanted = picturesOf(card);
  const [loaded] = await Promise.all([Promise.all(wanted.map((p) => loadPicture(imageUrl(p.kind, p.id)))), ...Object.values(FONTS).map((font) => soon(document.fonts.load(font(20), said)))]);
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
  const ctx = canvas.getContext('2d');
  drawCard(ctx, card, new Map(wanted.map((p, i) => [`${p.kind}/${p.id}`, loaded[i]])));
  if (!isAsDrawn(ctx)) return null;
  for (const quality of [0.9, 0.7]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
    if (blob?.type === 'image/jpeg' && blob.size <= MOST_BYTES) return blob;
  }
  return null;
}

/** Whatever goes wrong, the link works without a picture, so nothing is told. */
export async function giveCard(id, { gear, adjust, data }) {
  try {
    const blob = await makeCard(id, gear, adjust, data);
    if (blob) await sendCard(id, blob, { fetch: (...args) => fetch(...args) });
  } catch (e) {
    console.warn('no picture of this share:', e);
  }
}
