import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resumes } from "../scripts/cv.mjs";

const body = JSON.parse(await readFile(new URL("sample.json", import.meta.url)));

test("a PDF for every page and alias, the same for the same profile", async () => {
  const a = await resumes(body, 0), b = await resumes(body, 0);
  assert.deepEqual(Object.keys(a).sort(), ["", "backend", "jh-example", "jh-sample"]);
  for (const k of Object.keys(a)) { assert.equal(Buffer.from(a[k].slice(0, 5)).toString(), "%PDF-"); assert.deepEqual(a[k], b[k]); }
});
test("a phone number in the profile never gets into it", async () => {
  const p = structuredClone(body); p.profile.phone = "+1 555 0100"; p.profile.basics = { phone: "+1 555 0100" }; p.profile.pages.forEach((x) => { x.phone = "+1 555 0100"; });
  assert.deepEqual((await resumes(p, 0))[""], (await resumes(body, 0))[""]);
  assert.doesNotMatch(Buffer.from((await resumes(p, 0))[""]).toString("latin1"), /tel:/);
});
test("a broken page has none, the others do", async () => {
  const p = structuredClone(body); p.profile.pages[1].entries = [];
  const r = await resumes(p, 0); assert.ok(r[""]); assert.equal(r.backend, undefined);
});
