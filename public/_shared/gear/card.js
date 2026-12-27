// The overview of a shared gear on a canvas of 1200x630, for link previews. No element of the page is in it.
// The numbers are those of overviewOf(), which the page shows too; only the arrangement is made here.
import { applyAdjust } from './adjust.js';
import { isBright, overviewOf } from './overview.js';
import { valueText } from './party-section.js';
import { anonymousName } from './share-name.js';
import { buildModel, freshUi } from './view.js';

export const WIDTH = 1200;
export const HEIGHT = 630;
const [EDGE, GAP, ROUND] = [26, 14, 12];
const INNER = WIDTH - 2 * EDGE;
/** Up to this many skills stand in one row, more in two. */
const ONE_ROW = 6;
const [PANEL, INK, MUTED, VALUE, GOLD, GREEN] = ['#0e1c13', '#dcefe3', '#a3bfae', '#ffe08a', '#d4a94a', '#1f9e5c'];
const BACK = [3, 8, 5];
const REST = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
/** The font for ctx.font, by use. */
export const FONTS = { display: (size) => `400 ${size}px Huninn, ${REST}`, body: (size) => `500 ${size}px ${REST}`, number: (size) => `600 ${size}px "Chakra Petch", ${REST}` };

/** What is on the card, as plain data: what somebody sees who opens the share, whatever else is typed on this page. adjust: of readAdjust(), id: of the share. null when not all of it can be restored. */
export function cardOf(gear, adjust, data, id) {
  const build = (ui) => buildModel(gear, data, ui);
  const { ui, lost } = applyAdjust(freshUi(), adjust, build);
  if (lost.length) return null;
  const o = overviewOf(build(ui));
  const party = (o.party ?? []).flatMap((p) => p.groups.flatMap((g) => g.tiles));
  return { ...o, name: gear.name || (id ? anonymousName(id, gear.profile?.multiClass?.currentClassId) : ''), tiles: [...(o.rates ?? []), ...party.map((t) => ({ ...t, value: valueText(t.value, t) }))] };
}

/** Whether the canvas gives back what drawCard() put there. Some browsers give noise instead, so that nobody is known by their canvas; the server would keep that for good. */
export const isAsDrawn = (ctx) => ctx.getImageData(0, 0, 8, 8).data.every((v, i) => i % 4 === 3 || Math.abs(v - BACK[i % 4]) <= 8);

/** The pictures drawCard() can use: [{ kind, id }] of gamedata.js. */
export function picturesOf(card) {
  const all = [['arcana', card.badge], ['skill', card.emblem], ...card.relics.map((r) => ['skill', r.skillId]), ['skill', card.ogham.combo?.skill], ...card.tiles.map((t) => ['skill', t.skill])];
  return [...new Map(all.filter(([, id]) => id).map(([kind, id]) => [`${kind}/${id}`, { kind, id }])).values()];
}

/** Without control signs and those that hide or turn what is next to them. */
const clean = (text) => String(text).replace(/\s+/g, ' ').replace(/(?!\u200d)[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim();

/** pictures: Map of 'kind/id' to an image; what is not in it is left out or named. */
export function drawCard(ctx, card, pictures) {
  const color = card.color ?? GREEN;
  const bright = isBright(color);
  const picture = (kind, id) => (id && pictures.get(`${kind}/${id}`)) || null;

  function box(x, y, w, h, fill, { alpha = 1, stroke } = {}) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, ROUND); else ctx.rect(x, y, w, h);
    ctx.fill();
    if (stroke) { ctx.globalAlpha = 1; ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
  }
  function image(img, x, y, size) {
    const scale = Math.min(size / img.width, size / img.height);
    const [w, h] = [img.width * scale, img.height * scale];
    ctx.drawImage(img, x + (size - w) / 2, y + (size - h) / 2, w, h);
  }
  const widthOf = (said, size, font) => { ctx.font = FONTS[font](size); return ctx.measureText(said).width; };
  /** y: the baseline. max: the width it may have; what is longer gets smaller, down to least, and then ends in an ellipsis. */
  function text(x, y, given, { size, least = size, font = 'body', fill = INK, center = false, max }) {
    let said = clean(given);
    let width = widthOf(said, size, font);
    while (width > max && size > least) width = widthOf(said, --size, font);
    if (width > max) {
      const signs = [...said].slice(0, 200);
      do { signs.pop(); said = `${signs.join('')}…`; width = widthOf(said, size, font); } while (signs.length && width > max);
    }
    ctx.fillStyle = fill;
    ctx.fillText(said, center ? x - width / 2 : x, y);
  }

  ctx.fillStyle = `rgb(${BACK})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  let y = 22;

  // Who it is.
  const TITLE = 116;
  box(EDGE, y, INNER, TITLE, color);
  if (!bright) box(EDGE, y, INNER, TITLE, '#000', { alpha: 0.26 });
  const shade = ctx.createLinearGradient(EDGE, 0, EDGE + INNER, 0);
  shade.addColorStop(0.3, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, `rgba(0, 0, 0, ${bright ? 0.15 : 0.38})`);
  box(EDGE, y, INNER, TITLE, shade);

  const badge = picture('arcana', card.badge);
  const emblem = badge ?? picture('skill', card.emblem);
  if (badge) image(badge, EDGE + 20, y + 12, 92); else if (emblem) image(emblem, EDGE + 30, y + 22, 72);
  const left = EDGE + (emblem ? 126 : 26);
  const ink = bright ? '#2a2000' : '#fff';
  const most = WIDTH - EDGE - 20 - left;
  const name = clean(card.name);
  text(left, y + 56, name || card.arcana, { size: 46, font: 'display', fill: ink, max: most });
  text(left, y + 92, [...(name ? [card.arcana] : []), card.race, ...card.levels].join('・'), { size: 22, fill: ink, max: most });
  y += TITLE + GAP;

  /** One row of boxes of the same width. all: that of the row. */
  function row(items, height, draw, all = INNER) {
    if (!items.length) return;
    const w = (all - 10 * (items.length - 1)) / items.length;
    items.forEach((item, i) => { const x = EDGE + i * (w + 10); box(x, y, w, height, PANEL); draw(item, x, w); });
    y += height + GAP;
  }
  /** The relics and the ogham, at the right of the numbers, each under its title and in a look of its own. → the width they took. */
  function besides(height) {
    const NUMBER = { size: 38, font: 'number', fill: VALUE };
    const { combo } = card.ogham;
    let end = WIDTH - EDGE;
    /** parts: [{ width, draw(x) }], in one line under the title. */
    const group = (title, parts, gap, { fill, titled, stroke }) => {
      const w = Math.max(28 + parts.reduce((n, p) => n + p.width + gap, -gap), 28 + widthOf(title, 28, 'body'));
      end -= w;
      box(end, y, w, height, fill, { stroke });
      text(end + 14, y + 35, title, { size: 28, fill: titled, max: w - 28 });
      let x = end + 14;
      for (const p of parts) { p.draw(x); x += p.width + gap; }
      end -= GAP;
    };
    /** The picture, or as much of the name as there is room for, and the number. */
    const mark = ({ img, name, value, off }) => {
      const label = img ? 46 : Math.min(widthOf(name, 18, 'body'), 60);
      return {
        width: label + 6 + widthOf(value, NUMBER.size, 'number'),
        draw(x) {
          ctx.save();
          if (off) { ctx.globalAlpha = 0.55; ctx.filter = 'grayscale(1)'; }
          if (img) image(img, x, y + 52, 46); else text(x, y + 82, name, { size: 18, least: 14, max: label + 0.1 });
          text(x + label + 6, y + 88, value, { ...NUMBER, max: 100 });
          ctx.restore();
        },
      };
    };
    if (combo) {
      // The skill over what the combination does with it.
      const lines = combo.name.split('：').slice(0, 2);
      const width = Math.min(Math.max(...lines.map((t) => widthOf(t, 21, 'body'))), 110);
      const names = { width, draw: (x) => lines.forEach((t, i) => text(x, y + (lines.length > 1 ? 71 + i * 25 : 83), t, { size: 21, least: 16, max: width + 0.1 })) };
      group('歐甘', [mark({ img: picture('skill', combo.skill), name: '', value: String(combo.points) }), names], 12, { fill: '#33270f', titled: '#f0c870', stroke: GOLD });
    }
    if (card.relics.length) group('遺物', card.relics.map((r) => mark({ img: picture('skill', r.skillId), name: r.name, value: String(r.level ?? '?'), off: r.level === 0 })), 14, { fill: PANEL, titled: INK });
    return WIDTH - EDGE - end;
  }
  const tall = card.main.some((m) => m.note) ? 134 : 112;
  row(card.main, tall, (m, x, w) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 7, tall);
    // Four of them beside the relics are narrow: what stands in brackets goes under the rest of the label.
    const [, first, second] = (widthOf(m.label, 18, 'body') > w - 26 && /^(.+)（(.+)）$/.exec(m.label)) || [null, m.label];
    if (second) text(x + 18, y + 51, second, { size: 20, max: w - 26 });
    text(x + 18, y + (second ? 27 : 34), first, { size: second ? 20 : 23, least: 14, fill: MUTED, max: w - 26 });
    text(x + 18, y + 92, m.value, { size: second ? 44 : 60, least: 32, font: 'number', max: w - 26 });
    if (m.note) text(x + 18, y + 120, m.note, { size: 18, fill: MUTED, max: w - 26 });
  }, INNER - besides(tall));

  row(card.cells, 78, (m, x, w) => {
    text(x + w / 2, y + 30, m.label, { size: 18, fill: MUTED, center: true, max: w - 8 });
    text(x + w / 2, y + 63, m.value, { size: 30, font: 'number', fill: VALUE, center: true, max: w - 8 });
  });
  // An arcana with numbers of its own has no cells; its gear is told there.
  row(card.cells.length ? [] : [...card.titles, ...(card.weapon ? [['主手武器', card.weapon.name]] : [])], 78, ([label, value], x, w) => {
    text(x + 18, y + 30, label, { size: 18, fill: MUTED, max: w - 30 });
    text(x + 18, y + 62, value ?? '—', { size: 25, max: w - 30 });
  });

  const { tiles } = card;
  const rows = tiles.length > ONE_ROW ? 2 : 1;
  const perRow = Math.ceil(tiles.length / rows);
  const h = Math.min((HEIGHT - 22 - y - 10 * (rows - 1)) / rows, 150);
  const w = (INNER - 10 * (perRow - 1)) / perRow;
  tiles.forEach((t, i) => {
    const [x, top] = [EDGE + (i % perRow) * (w + 10), y + Math.floor(i / perRow) * (h + 10)];
    const img = picture('skill', t.skill);
    const middle = x + w / 2;
    const [icon, note] = t.marks.length ? [38, 18] : [44, 0];
    let line = top + (h - (img ? icon + 2 : 0) - 48 - note) / 2;
    box(x, top, w, h, PANEL);
    if (img) { image(img, middle - icon / 2, line, icon); line += icon + 2; }
    text(middle, line + 17, t.name, { size: 18, least: 14, fill: MUTED, center: true, max: w - 8 });
    text(middle, line + 43, t.value, { size: 27, font: 'number', fill: VALUE, center: true, max: w - 8 });
    if (t.marks.length) text(middle, line + 61, t.marks.join('・'), { size: 16, fill: MUTED, center: true, max: w - 8 });
  });
}
