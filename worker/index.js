/* The only code that runs on the server. Visitors never touch it: every page is a static file.
     POST /api/profile-webhook   Coco Jobs sends the whole profile here when it changes. Signed; stored in KV; then a rebuild is started.
     POST /api/visit             js/seen.js reports a visit; kept by the Durable Object in worker/visits.js.
     /for/<name>                 a personal link made in the dashboard: goes to the right page and counts for that name.
     /dashboard                  the private dashboard, worker/dashboard.js.
     cron (every 10 minutes)     if the site was not built from the newest stored profile (failed build, KV not caught up yet), start
                                 the build again, a few times at most.
   Secrets (Cloudflare dashboard, never in this repository): COCO_WEBHOOK_SECRET, DEPLOY_HOOK_URL, DASHBOARD_PASSWORD. */
import { dashboard } from "./dashboard.js";
import { webhook, catchUp, say } from "./profile.js";
import { slug } from "./visit.js";
export { Visits } from "./visits.js";

const visits = (env) => env.VISITS.get(env.VISITS.idFromName("main"));

async function visit(request, env) {
  if (request.method !== "POST") return say(405, "POST only");
  const { origin, hostname } = new URL(request.url);
  if (request.headers.get("Origin") !== origin) return say(403, "wrong origin");
  if (/(?:^|;\s*)owner=1(?:;|$)/.test(request.headers.get("Cookie") || "") || request.headers.get("Sec-GPC") === "1") return new Response(null, { status: 204 });
  const raw = await request.text();
  if (raw.length > 12000) return say(413, "too large");
  let body; try { body = JSON.parse(raw); } catch (e) { return say(400, "not JSON"); }
  const { country, city, region, asOrganization } = request.cf || {};
  await visits(env).track(body, { ua: (request.headers.get("User-Agent") || "").slice(0, 400), ip: request.headers.get("CF-Connecting-IP") || "", host: hostname.replace(/^www\./, ""), cf: { country, city, region, asOrganization } });
  return new Response(null, { status: 204 });
}

async function personal(pathname, env) {
  const s = slug(pathname.slice(5)), l = s ? await visits(env).link(s).catch(() => null) : null;
  // a name nobody made still works: the main page
  return new Response(null, { status: 302, headers: { Location: (l ? l.page : "/") + (s ? "?for=" + s : ""), "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/profile-webhook") return webhook(request, env);
    if (pathname === "/api/visit") return visit(request, env);
    if (pathname.startsWith("/api/")) return say(404, "nothing here");
    if (pathname.startsWith("/for/")) return personal(pathname, env);
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return dashboard(request, env, visits(env));
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env) { await Promise.all([catchUp(env), visits(env).sweep()]); }
};
