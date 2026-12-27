import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { pagesFrom } from "../scripts/coco.mjs";
import { webhook, catchUp } from "../worker/profile.js";


const body = JSON.parse(await readFile(new URL("sample.json", import.meta.url)));
const clone = () => structuredClone(body);

test("profile -> pages", () => {
  const { pages, extra } = pagesFrom(body), d = pages[""], b = pages.backend;
  assert.deepEqual(extra, { "": { listed: true, canonical: "" }, backend: { listed: true, canonical: "" }, "jh-example": { listed: false, canonical: "/backend" }, "jh-sample": { listed: false, canonical: "" } });
  assert.deepEqual(Object.values(pages).map((p) => p.email), ["hello@example.com", "jh-example@example.com", "jh-example@example.com", ""]);
  assert.match(d.bio, /^Platform Engineer with 6 years/);
  assert.deepEqual(d.experience.map((e) => [e.company, e.end, e.logo]), [["Parcel Harbour", "present", ""], ["Old Mill Software", "2021-06", ""]]);
  assert.deepEqual(d.volunteering.map((e) => [e.company, e.end]), [["Repair Café", "present"]]);
  assert.deepEqual(d.projects.map((p) => [p.name, p.summary, p.repo, p.site]), [["crate", "Packs boxes.", "https://github.com/example/crate", ""], ["tide-table", "Tide times on **one page**{hl}. Works offline.", "https://github.com/example/tide", "https://tide.example.com/"]]);
  assert.deepEqual([d.education[0].degree, d.education[0].start, d.education[0].end], ["Bachelor in Computer Science", "2015-09", "2019"]);
  assert.deepEqual(d.writing, [{ id: "w1", logo: "", title: "How a depot sleeps", url: "https://example.com/post", date: "2024-05-02" }]);
  assert.deepEqual(d.languages, [{ name: "Dutch", level: "Native" }, { name: "English", level: "Advanced - C1" }]);
  assert.deepEqual(d.sections, ["bio", "experience", "projects", "volunteering", "education", "writing", "skills", "languages"]);
  assert.deepEqual([d.skills[0].items, d.skills[0].icons], [["Go", "Zig", "SQL"], { Go: "go", Zig: "zig" }]);
  assert.equal(d.links.length, 1);
  assert.deepEqual([b.headline, b.bio, b.experience[0].role, b.sections, b.projects.length], ["Backend Engineer", "", "Backend Engineer", ["skills", "experience"], 0]);
});
test("which company an application went to stays out of the pages", () => {
  const b = clone();
  for (const p of b.profile.pages) p.application = { company: "Secret Company", title: "Secret Job", submittedAt: 1 };
  assert.doesNotMatch(JSON.stringify(pagesFrom(b)), /Secret/);
});
test("a bare profile and odd values do not break it", () => {
  assert.throws(() => pagesFrom({ profile: { name: "A", pages: [] } }), /no main page/);
  assert.deepEqual(pagesFrom({ profile: { name: "A", pages: [{ path: "/" }] } }).pages[""].sections, []);
  pagesFrom({ profile: { name: "A", links: null, languages: [{}, null], pages: [null, 4, { path: "/", sections: ["toString", 3], skills: [null, { group: "x", items: [null, "y"] }], entries: [null, 3, { type: "job" }, { type: "toString" }, { type: "project", data: { title: "t", links: [null], tags: "x" }, bullets: [null] }] }] } });
});

function site(built = null) {
  const kv = new Map(), calls = [];
  const env = {
    COCO_WEBHOOK_SECRET: "made-up-secret-ü", DEPLOY_HOOK_URL: "https://hook.example/x",
    PROFILE: { put: async (k, v) => void kv.set(k, v), get: async (k, t) => (kv.has(k) ? (t === "json" ? JSON.parse(kv.get(k)) : kv.get(k)) : null) },
    ASSETS: { fetch: async () => new Response(JSON.stringify({ profile: built })) }
  };
  globalThis.fetch = async (u, o) => { calls.push(u + " " + o.method); return new Response("{}"); };
  const send = (b, { ts = Math.floor(Date.now() / 1000), secret = env.COCO_WEBHOOK_SECRET, sig, method = "POST" } = {}) => {
    const raw = typeof b === "string" ? b : JSON.stringify(b);
    return webhook(new Request("https://site/api/profile-webhook", { method, body: method === "POST" ? raw : undefined, headers: { "X-Coco-Timestamp": String(ts), "X-Coco-Signature": sig ?? "sha256=" + createHmac("sha256", secret).update(ts + "." + raw).digest("hex") } }), env);
  };
  return { kv, calls, env, send };
}
const t = () => Math.floor(Date.now() / 1000);

test("webhook: stores once, builds once, twice is harmless", async () => {
  const s = site();
  assert.equal((await s.send(body)).status, 200);
  assert.deepEqual(JSON.parse(s.kv.get("profile")), body);
  assert.deepEqual(s.calls, ["https://hook.example/x POST"]);
  assert.equal((await s.send(body, { ts: t() + 1 })).status, 200);
  assert.equal(s.calls.length, 1);
  const next = clone(); next.profile.pages[0].headline = "New";
  assert.equal((await s.send(next, { ts: t() - 100 })).status, 200);      // an older message does not win
  assert.equal(s.calls.length, 1);
  assert.equal((await s.send(next, { ts: t() + 2 })).status, 200);
  assert.equal(s.calls.length, 2);
});
test("webhook: anything wrong changes nothing", async () => {
  const s = site();
  for (const [o, status] of [[{ secret: "other" }, 401], [{ ts: t() - 301 }, 401], [{ ts: t() + 302 }, 401], [{ sig: "" }, 401], [{ sig: "sha256=zz" }, 401], [{ sig: "sha256=" + "0".repeat(64) }, 401], [{ ts: "x" }, 401], [{ method: "GET" }, 405]])
    assert.equal((await s.send(body, o)).status, status, JSON.stringify(o));
  assert.equal((await s.send("{nope")).status, 400);
  assert.equal((await s.send({ event: "profile", profile: {} })).status, 400);
  assert.equal((await s.send({ ...body, version: 2 })).status, 400);
  assert.equal((await s.send({ event: "other" })).status, 200);
  assert.equal((await s.send("x".repeat(10 * 1024 * 1024 + 1))).status, 413);
  delete s.env.COCO_WEBHOOK_SECRET;
  assert.equal((await s.send(body, { secret: "x" })).status, 503);
  assert.deepEqual([s.kv.size, s.calls.length], [0, 0]);
});
test("cron: builds again only when the site is behind, and gives up in the end", async () => {
  const s = site("old");
  await catchUp(s.env); assert.equal(s.calls.length, 0);
  await s.send(body);
  await catchUp(s.env); assert.equal(s.calls.length, 1);      // too early
  const status = (x) => JSON.parse(x.kv.get("status")), age = (x) => x.kv.set("status", JSON.stringify({ ...status(x), tried: status(x).tried - 600 })), late = () => age(s);
  for (let i = 0; i < 10; i++) { late(); await catchUp(s.env); }
  assert.equal(s.calls.length, 6);
  const ok = site(status(s).hash); await ok.send(body);
  age(ok); await catchUp(ok.env); assert.equal(ok.calls.length, 1);
});
