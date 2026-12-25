/* The resume as a PDF for every page, made from the same profile as the page itself.
   scripts/cv/src holds the files that draw the CVs in Coco Jobs (workers/jobs/src: cv/pdf.ts, cv/content.ts, emphasis.ts), unchanged, so that both
   look the same: when the design changes there, copy them again. Only cv/selection.ts is the website's own.
   No phone number is ever on it: Coco Jobs doesn't send one here, and none is passed on. */
import { mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { address } from "./coco.mjs";

const SITE = "https://azadhashemi.com";
async function load() {
  const { outputFiles } = await build({
    stdin: { contents: 'export { renderCv } from "./src/cv/pdf.ts"; export { cvContent } from "./src/cv/content.ts";', resolveDir: "scripts/cv", loader: "ts" },
    bundle: true, write: false, platform: "node", target: "node20", format: "esm", packages: "external", loader: { ".ttf": "binary" }, logLevel: "error",
  });
  const at = "node_modules/.cache/cv.mjs";
  await mkdir("node_modules/.cache", { recursive: true }); await writeFile(at, outputFiles[0].contents);
  return import(new URL("../" + at, import.meta.url).href);
}

/** { path of the page: the PDF }. A page whose PDF can't be made is not in it, and the site is built without that one. */
export async function resumes(body, at = Date.now()) {
  const made = {};
  try {
    const { renderCv, cvContent } = await load(), { name, location, links, languages, pages } = body.profile;
    const basics = { name, location, links: links || [], languages: languages || [], phone: "" };
    for (const v of pages) {
      const path = address(v.path), alias = address(v.alias);
      if (path === null || made[path]) continue;
      try {
        const page = { headline: "", intro: "", sections: [], ...v, entries: (v.entries || []).map((x) => ({ data: {}, bullets: [], ...x })), skillGroups: (v.skills || []).map((g) => ({ name: g.group, items: g.items })) };
        const drawn = await renderCv(cvContent(page, { basics }, { email: v.email || "", website: SITE + (path && "/" + path) }, at));
        if (drawn.problem) throw new Error(drawn.problem);
        made[path] = drawn.file; if (alias) made[alias] = drawn.file;
      } catch (e) { console.warn("no resume PDF for /" + path + ":", e.message); }
    }
  } catch (e) { console.warn("no resume PDFs:", e.message); }
  return made;
}
