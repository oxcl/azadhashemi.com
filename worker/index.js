/* The only code that runs on the server. Visitors never touch it: every page is a static file.
     POST /api/profile-webhook   Coco Jobs sends the whole profile here when it changes. Signed; stored in KV; then a rebuild is started.
     cron (every 10 minutes)     if the site was not built from the newest stored profile (failed build, KV not caught up yet), start
                                 the build again, a few times at most.
   Secrets (Cloudflare dashboard, never in this repository): COCO_WEBHOOK_SECRET, DEPLOY_HOOK_URL. */
const KEY = "profile", STATUS = "status";   // the body as it came | { hash, sent, tried, tries }
const MAX_BODY = 10 * 1024 * 1024, MAX_SKEW = 300, RETRY_AFTER = 8 * 60, MAX_TRIES = 6;
const enc = new TextEncoder();

const say = (status, message) => new Response(JSON.stringify({ message }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const now = () => Math.floor(Date.now() / 1000);

async function signed(secret, timestamp, raw, header) {
  const m = /^sha256=([0-9a-f]{64})$/i.exec(header || "");
  if (!m) return false;
  const sig = Uint8Array.from(m[1].match(/../g), (h) => parseInt(h, 16));
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const head = enc.encode(timestamp + "."), data = new Uint8Array(head.length + raw.byteLength);
  data.set(head); data.set(new Uint8Array(raw), head.length);
  return crypto.subtle.verify("HMAC", key, sig, data);
}
/** scripts/build.mjs works out the same from the stored body: that is how the site knows which profile it shows. */
async function hashOf(text) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)))].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function startBuild(env) {
  if (!env.DEPLOY_HOOK_URL) { console.error("DEPLOY_HOOK_URL is not set"); return false; }
  try {
    const r = await fetch(env.DEPLOY_HOOK_URL, { method: "POST", signal: AbortSignal.timeout(6000) });
    if (!r.ok) console.error("deploy hook answered", r.status);
    return r.ok;
  } catch (e) { console.error("deploy hook failed", e.name); return false; }
}

async function webhook(request, env) {
  if (request.method !== "POST") return say(405, "POST only");
  if (!env.COCO_WEBHOOK_SECRET) return say(503, "not set up yet");
  if (+request.headers.get("Content-Length") > MAX_BODY) return say(413, "too large");
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) return say(413, "too large");
  const ts = request.headers.get("X-Coco-Timestamp") || "";
  if (!/^\d{1,12}$/.test(ts) || Math.abs(now() - +ts) > MAX_SKEW) return say(401, "bad signature");
  if (!(await signed(env.COCO_WEBHOOK_SECRET, ts, raw, request.headers.get("X-Coco-Signature")))) return say(401, "bad signature");

  let text, body;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(raw).trim(); body = JSON.parse(text); } catch (e) { return say(400, "not JSON"); }
  if (!body || body.event !== "profile") return say(200, "ignored");
  if (body.version !== 3) return say(400, "only version 3 is understood");
  const p = body.profile;
  if (!p || typeof p.name !== "string" || !Array.isArray(p.pages) || !p.pages.some((x) => x && x.path === "/")) return say(400, "not a profile with a main page");

  const hash = await hashOf(text), old = await env.PROFILE.get(STATUS, "json");
  if (old && +ts < old.sent) return say(200, "older than the stored one");
  if (old && old.hash === hash) return say(200, "no change");
  await env.PROFILE.put(KEY, text);
  await env.PROFILE.put(STATUS, JSON.stringify({ hash, sent: +ts, tried: now(), tries: 1 }));
  return say(200, (await startBuild(env)) ? "stored, build started" : "stored, build will be retried");
}

async function catchUp(env) {
  const s = await env.PROFILE.get(STATUS, "json");
  if (!s || s.tries >= MAX_TRIES || now() - s.tried < RETRY_AFTER) return;
  const r = await env.ASSETS.fetch(new Request("https://site/built.json"));
  const built = r.ok ? await r.json().catch(() => ({})) : {};
  if (built.profile === s.hash) return;
  await env.PROFILE.put(STATUS, JSON.stringify({ ...s, tried: now(), tries: s.tries + 1 }));
  await startBuild(env);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/profile-webhook") return webhook(request, env);
    if (pathname.startsWith("/api/")) return say(404, "nothing here");
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env) { await catchUp(env); }
};
