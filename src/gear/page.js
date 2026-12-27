// The page of a shared gear, /g/<id>: that of /gear/ with the titles of the share, which Discord and others show. The gear itself is asked for by the page.
import { ID, readShare } from './shares.js';
import { siteOf } from './site.js';

const HEADERS = { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' };
const esc = (text) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Functions as replacements: a $ in a name would mean something in a text. */
function withShare(html, url, name) {
  const title = name && esc(`${name}的裝備‧魔古工坊`);
  const titled = title ? html.replace(/(<title>)[^<]*/, (_, tag) => tag + title).replace(/(<meta property="og:title" content=")[^"]*/, (_, tag) => tag + title) : html;
  return titled.replace(/<meta property="og:title"[^>]*>/, (tag) => `${tag}\n<meta property="og:url" content="${esc(url)}">`);
}

export async function handleSharePage(request, env, { now = Date.now } = {}) {
  const url = new URL(request.url);
  const { origin, pathname } = url;
  const site = siteOf(url);
  if (!site) return new Response('Not found', { status: 404, headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' } });
  const [, id, rest] = /^\/g\/([^/]*)(.*)$/.exec(pathname);
  if (ID.test(id) && rest === '/') return new Response(null, { status: 302, headers: { ...HEADERS, location: `${site}/g/${id}` } });
  const html = await (await env.ASSETS.fetch(new Request(`${origin}/gear/`))).text();
  if (!ID.test(id) || rest) return new Response(html, { status: 404, headers: HEADERS });
  try {
    const share = await readShare(env.GEAR_DB, id, now());
    return share ? new Response(withShare(html, `${site}/g/${id}`, share.name), { headers: HEADERS }) : new Response(html, { status: 404, headers: HEADERS });
  } catch (err) {
    console.error('gear page:', err?.name ?? 'error');
    return new Response(html, { headers: HEADERS });
  }
}
