// Worker entry: /api/drops/*, /api/gear/* and /g/* are handled here, everything else is static assets.
// The old host's pages move permanently to the new host. Its /api/* and /_shared/* keep
// being served there: shipped mogugi builds POST to the old /api/drops/report, and a
// redirect would turn that POST into a GET.
import { handleDrops } from './drops/api.js';
import { handleGear, sweep } from './gear/api.js';
import { handleSharePage } from './gear/page.js';

const OLD_HOST = 'mabinogi.elden-mogu.com';
const NEW_HOST = 'mabinogi.moguforge.com';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/drops/')) return handleDrops(request, env, ctx);
    if (url.pathname.startsWith('/api/gear/')) return handleGear(request, env, ctx);
    if (url.hostname === OLD_HOST && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/_shared/')) {
      return Response.redirect(`https://${NEW_HOST}${url.pathname}${url.search}`, 301);
    }
    if (url.pathname.startsWith('/g/')) return handleSharePage(request, env);
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sweep(env, event.scheduledTime));
  },
};
