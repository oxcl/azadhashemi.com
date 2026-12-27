/* The private dashboard: /dashboard. One password (the secret DASHBOARD_PASSWORD; without it nobody gets in), kept as a signed cookie for 60 days. */
import html from "./dashboard.html";
const enc = new TextEncoder(), DAYS = 60, MIN = 12;
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const key = (password) => crypto.subtle.importKey("raw", enc.encode("dashboard|" + password), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
const sign = async (password, t) => hex(await crypto.subtle.sign("HMAC", await key(password), enc.encode(t)));
async function same(a, b) {                                        // compares without telling by its speed how much was right
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}
const BASE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "same-origin", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Strict-Transport-Security": "max-age=31536000" };
const json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...BASE, "Content-Type": "application/json" } });
const to = (where, cookies = []) => { const h = new Headers({ ...BASE, Location: where }); cookies.forEach((c) => h.append("Set-Cookie", c)); return new Response(null, { status: 303, headers: h }); };
function show(view, status = 200) {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
  return new Response(html.replaceAll("__NONCE__", nonce).replace("__VIEW__", view), { status, headers: { ...BASE, "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'` } });
}
async function inside(request, password) {
  const m = /(?:^|;\s*)__Host-dash=(\d{1,13})\.([0-9a-f]{64})/.exec(request.headers.get("Cookie") || "");
  return !!m && +m[1] > Date.now() && same(m[2], await sign(password, m[1]));
}
/** The pages a link can lead to, from the stored profile. */
async function pages(env) {
  const p = ((await env.PROFILE.get("profile", "json").catch(() => null)) || {}).profile || {};
  return (Array.isArray(p.pages) ? p.pages : []).filter((x) => x && typeof x.path === "string" && /^\/[a-z0-9/-]*$/.test(x.path))
    .map((x) => ({ path: x.path, title: String(x.headline || ""), alias: x.alias ? "/" + String(x.alias).replace(/^\/+/, "") : "" }));
}

export async function dashboard(request, env, visits) {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, ""), post = request.method === "POST", password = env.DASHBOARD_PASSWORD || "";
  if (!post && request.method !== "GET" && request.method !== "HEAD") return json({ error: "not allowed" }, 405);
  if (post && request.headers.get("Origin") !== url.origin) return json({ error: "wrong origin" }, 403);
  if (password.length < MIN) return show("setup", 503);
  if (path === "/dashboard/login" && post) {
    const ip = request.headers.get("CF-Connecting-IP") || "";
    if (!(await visits.tries(ip, false))) return show("wait", 429);
    const given = String((await request.formData().catch(() => new FormData())).get("password") || "").slice(0, 500);
    if (!(await same(given, password))) { await visits.tries(ip, true); return show("wrong", 401); }
    const until = String(Date.now() + DAYS * 86400e3), age = `Path=/; Max-Age=${DAYS * 86400}; Secure; HttpOnly; SameSite=Lax`;
    // the second cookie goes to the whole site: visits from this browser are not counted
    return to("/dashboard", [`__Host-dash=${until}.${await sign(password, until)}; ${age}`, `owner=1; ${age}${/(^|\.)azadhashemi\.com$/.test(url.hostname) ? "; Domain=azadhashemi.com" : ""}`]);
  }
  if (!(await inside(request, password))) return path === "/dashboard" ? show("login") : json({ error: "log in" }, 401);
  if (path === "/dashboard") return show("board");
  if (path === "/dashboard/logout" && post) return to("/dashboard", ["__Host-dash=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax"]);
  if (path === "/dashboard/data" && !post) {
    const days = Math.min(366, Math.max(0, parseInt(url.searchParams.get("days"), 10) || 0));
    const [d, p] = await Promise.all([visits.data(days), pages(env)]);
    return json({ ...d, pages: p });
  }
  if (path === "/dashboard/link" && post) {
    const b = await request.json().catch(() => ({})), known = (await pages(env)).map((p) => p.path);
    if (!known.includes(b.page)) return json({ error: "This page does not exist." }, 400);
    const error = await visits.addLink(b.name, b.page);
    return json({ error }, error ? 400 : 200);
  }
  if (path === "/dashboard/unlink" && post) { await visits.dropLink((await request.json().catch(() => ({}))).slug); return json({ error: "" }); }
  return json({ error: "nothing here" }, 404);
}
