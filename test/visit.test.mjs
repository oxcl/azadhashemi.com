import test from "node:test";
import assert from "node:assert/strict";
import { read, level, slug, isBot, source, device } from "../worker/visit.js";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const net = { ua: UA, host: "example.com", visitor: "m", cf: { country: "DE", city: "Munich", asOrganization: "Some Telecom" } };
const body = (x) => ({ id: "0123456789abcdef01234567", n: 1, page: "/backend", active: 20, total: 30, depth: 40, parts: { Projects: 20 }, acts: [], human: true, ...x });

test("a report becomes a clean row", () => {
  const v = read(body({ link: "Example Company", page: "/backend.html", from: "https://t.co/x", parts: { "A\u0000b": 5, bad: "x" }, acts: [[3, "resume", "Resume PDF"], [1, "evil", "x"], "no"] }), net);
  assert.deepEqual([v.page, v.link, v.source, v.city, v.robot, v.device], ["/backend", "example-company", "X", "Munich", 0, "computer"]);
  assert.deepEqual([v.parts, v.acts], [{ "A b": 5 }, [[3, "resume", "Resume PDF"]]]);
});
test("nonsense is refused or cut", () => {
  for (const b of [null, 1, {}, body({ id: "x" }), body({ page: "javascript:x" }), body({ page: "/<b>" })]) assert.equal(read(b, net), null);
  const v = read(body({ active: 1e99, depth: -5, lang: "x".repeat(999), acts: Array(500).fill([1, "link", "y".repeat(999)]) }), net);
  assert.deepEqual([v.active, v.depth, v.lang.length, v.acts.length, v.acts[0][2].length], [86400, 0, 16, 40, 80]);
});
test("robots", () => {
  for (const ua of ["", "Slackbot-LinkExpanding 1.0", "LinkedInBot/1.0", "facebookexternalhit/1.1", "HeadlessChrome/1"]) assert.ok(isBot(ua), ua);
  assert.ok(!isBot(UA));
  const cloud = { ...net, cf: { asOrganization: "Microsoft Corporation" } };
  assert.equal(read(body({ human: false }), cloud).robot, 1);
  assert.equal(read(body(), cloud).robot, 0);
});
test("interest, names, sources, devices", () => {
  assert.deepEqual([level({ active: 3, acts: [] }), level({ active: 50, acts: [] }), level({ active: 3, acts: [[1, "contact", "Email"]] })], [1, 2, 3]);
  assert.deepEqual([slug("  Müller & Söhne GmbH "), slug("///"), slug("a".repeat(99)).length], ["muller-sohne-gmbh", "", 60]);
  assert.deepEqual([source("https://www.linkedin.com/feed", "", "example.com"), source("https://example.com/blog", "", "example.com"), source("", "newsletter", "x"), source("nope", "", "x")], ["LinkedIn", "", "newsletter", ""]);
  assert.equal(device("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile Safari/604.1", true).kind, "phone");
});
