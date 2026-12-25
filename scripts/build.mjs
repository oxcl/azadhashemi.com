/* Builds the static site into dist/ (runs by itself on `wrangler deploy`, see wrangler.jsonc).
   The text comes from the profile Coco Jobs sent last (kept in Cloudflare KV by worker/index.js). Every page gets its text baked in;
   the browser fetches nothing.
     node scripts/build.mjs                    what goes live
     node scripts/build.mjs --profile x.json   with a profile from a file (`npm run sample`: with the made-up one of the tests) */
import { cp, mkdir, readdir, readFile, rm, writeFile, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import vm from "node:vm";
import { transform } from "esbuild";
import { parseHTML } from "linkedom";
import { pagesFrom } from "./coco.mjs";
import { resumes } from "./cv.mjs";
import { buildBlog } from "./blog.mjs";

process.chdir(new URL("..", import.meta.url).pathname);
const OUT = "dist", arg = process.argv.indexOf("--profile"), file = arg > 0 ? process.argv[arg + 1] : "";
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const read = (raw) => ({ hash: createHash("sha256").update(raw.trim()).digest("hex").slice(0, 24), body: JSON.parse(raw) });   // the same hash as in worker/index.js; wrangler adds a line break
async function stored() {
  if (file) return read(await readFile(file, "utf8"));
  if (!process.env.CLOUDFLARE_API_TOKEN) throw new Error("no access to the stored profile here (CLOUDFLARE_API_TOKEN). To see the site with made-up data: npm run sample");
  try {
    const { stdout } = await promisify(execFile)("npx", ["wrangler", "kv", "key", "get", "profile", "--binding", "PROFILE", "--remote", "--text"], { maxBuffer: 5e7, timeout: 60000 });
    if (/^\s*Value not found\s*$/i.test(stdout)) return null;
    return read(stdout);
  } catch (e) {
    const out = String(e.stdout || "") + String(e.stderr || "");
    if (/404|not found/i.test(out)) return null;
    throw new Error("could not read the stored profile: " + (out || e.message).slice(0, 600));
  }
}

/** Company, school and project logos are copied into the site, so visitors load nothing from anywhere else. */
const TYPES = { "image/png": "png", "image/webp": "webp", "image/jpeg": "jpg", "image/svg+xml": "svg" }, logos = new Map();
async function logo(url) {
  if (!/^https:/.test(url || "")) return url || "";
  if (!logos.has(url)) logos.set(url, (async () => {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) }), ext = TYPES[(r.headers.get("content-type") || "").split(";")[0]];
      const buf = Buffer.from(await r.arrayBuffer());
      if (!r.ok || !ext || !buf.length || buf.length > 1e6) throw new Error(r.status + " " + r.headers.get("content-type") + " " + buf.length);
      const name = "assets/logos/" + createHash("sha256").update(buf).digest("hex").slice(0, 16) + "." + ext;
      await mkdir(OUT + "/assets/logos", { recursive: true });
      await writeFile(OUT + "/" + name, buf);
      return name;
    } catch (e) { console.warn("logo left out:", url, e.message); return ""; }
  })());
  return logos.get(url);
}
async function prepare(d) {
  for (const e of [...d.experience, ...d.projects, ...(d.volunteering || []), ...d.education]) if (e.logo) e.logo = await logo(e.logo);
  for (const g of d.skills) for (const [name, slug] of Object.entries(g.icons || {}))
    await access("assets/skills/" + slug + ".svg").catch(() => { delete g.icons[name]; console.warn("no icon for", name, "(" + slug + ")"); });
  return d;
}

const MAIL = /( *<li><a href="mailto:)([^"]+)("[\s\S]*?<\/li>\n?)/;
/** js/resume.js writes the paper; here it runs once, at build time, on the same page. */
async function bake(template, script, path, d, canonical, cv) {
  const { email, ...shown } = d;
  const data = JSON.stringify(shown).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  let html = template.replace("<!--DATA-->", () => '<script type="application/json" id="resume-data" data-path="' + esc(path) + '">' + data + "</script>");
  if (!d.projects.length) html = html.replace(/<!--PROJECTS-->[\s\S]*?<!--\/PROJECTS-->/g, "");   // no projects: no section, no links to it
  const pdf = (path && "/" + path) + "/resume.pdf";
  html = cv ? html.replace(/href="\/resume\.pdf"/g, 'href="' + esc(pdf) + '"') : html.replace(/<!--CV-->[\s\S]*?<!--\/CV-->/g, "");   // no PDF: no link to it
  if (cv) { await mkdir(OUT + pdf.replace(/\/[^/]*$/, ""), { recursive: true }); await writeFile(OUT + pdf, cv); }
  if (email !== undefined) html = html.replace(MAIL, (li, a, old, z) => (email ? a + esc(email) + z : ""));
  const { document } = parseHTML(html);
  const w = { document, console, Event: class {}, CustomEvent: class {}, dispatchEvent() {}, Image: function () { return document.createElement("img"); }, location: { pathname: "/" + path } };
  w.window = w; vm.runInNewContext(script, w);
  const flow = document.getElementById("workFlow"), made = [...flow.querySelectorAll("[data-gen]")];
  if (!made.length) throw new Error("nothing was written for /" + path);
  const part = /(<div class="flow" id="workFlow" data-sig=")[^"]*(">)([\s\S]*?<!--BAKED-->)[\s\S]*?(<!--\/BAKED-->)/;
  if (!part.test(html)) throw new Error("index.html has lost its BAKED markers");
  html = html.replace(part, (m, a, b, c, z) => a + flow.getAttribute("data-sig") + b + c + "\n" + made.map((n) => n.outerHTML).join("\n") + "\n" + z);
  // the page's own job title: in the heading, the tab and the preview of a shared link
  const job = esc(d.headline || "Software Engineer");
  for (const [find, put] of [[/(<span id="headline">)[^<]*/, "$1" + job], [/(<meta property="og:title" content="[^"]*? — )[^"]*/, "$1" + job], [/(<meta property="og:url" content="https:\/\/azadhashemi\.com\/)/, "$1" + esc(path)], ...(path ? [[/(<title>[^<]*? — )[^<]*/, "$1" + job]] : [])]) {
    if (!find.test(html)) throw new Error("index.html has lost " + find);
    html = html.replace(find, put);
  }
  if (path) {
    // in-page links stay on this page (<base href="/"> would send them to the main one)
    html = html.replace(/(<a\b[^>]*?\shref=")#/g, (m, a) => a + "/" + path + "#");
    html = html.replace("</title>", '</title>\n<meta name="robots" content="noindex,nofollow">' + (canonical ? '\n<link rel="canonical" href="https://azadhashemi.com' + esc(canonical) + '">' : ""));
  }
  const at = OUT + "/" + (path || "index") + ".html";
  await mkdir(at.replace(/\/[^/]*$/, ""), { recursive: true });
  await writeFile(at, html);
}

const coco = await stored();
if (!coco) throw new Error("no profile is stored");
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
for (const d of ["assets", "css", "js", "_headers"]) await cp(d, OUT + "/" + d, { recursive: true });
const template = await readFile("index.html", "utf8"), script = await readFile("js/resume.js", "utf8");
if (!template.includes("<!--DATA-->")) throw new Error("index.html has lost its DATA marker");

if (!MAIL.test(template)) throw new Error("index.html has lost its email link");

const { pages, extra } = pagesFrom(coco.body), cvs = await resumes(coco.body);
for (const [path, d] of Object.entries(pages)) await bake(template, script, path, await prepare(d), extra[path].canonical || (extra[path].listed ? "/" : ""), cvs[path]);
const posts = await buildBlog(OUT, /\?v=(\w+)/.exec(template)[1], pages[""].projects.length > 0);
// the visitor's copy of the scripts and stylesheets: without comments and white space (the files in the repository stay readable)
await Promise.all(["js", "css"].map((dir) => readdir(OUT + "/" + dir).then((names) => Promise.all(names.map(async (n) => {
  const f = OUT + "/" + dir + "/" + n;
  await writeFile(f, (await transform(await readFile(f, "utf8"), { loader: dir, minify: true, legalComments: "none" })).code);
})))));
await writeFile(OUT + "/built.json", JSON.stringify({ profile: coco.hash }));
const all = Object.keys(pages), listed = all.filter((p) => extra[p].listed);
console.log("resume PDFs:", Object.keys(cvs).length, "of", all.length);
console.log("blog:", posts.length, "published");
console.log("built:", listed.map((p) => "/" + p).join(" "), "+ " + (all.length - listed.length) + " unlisted");
