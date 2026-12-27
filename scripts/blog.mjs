/* The blog: every content/blog/*.md becomes a plain static page at /blog/<file name>, plus the list at /blog and a feed at /blog/feed.xml.
   Forgiving on purpose: a post with something missing is still published, it never stops the rest of the site from building.
   How to write one: content/blog/README.md */
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { Marked } from "marked";
import hljs from "highlight.js";

const SITE = "https://azadhashemi.com", DIR = "content/blog";
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugOf = (t) => t.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
const strip = (html) => html.replace(/<[^>]*>/g, "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** One markdown file -> a post. Title, date and description may stand at the top between --- lines; what is missing is worked out. */
export function parsePost(file, raw) {
  let body = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const meta = {}, head = /^\s*---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(body);
  if (head) {
    body = body.slice(head[0].length);
    for (const line of head[1].split("\n")) { const m = /^(\w+)\s*:\s*(.*?)\s*$/.exec(line); if (m) meta[m[1].toLowerCase()] = m[2].replace(/^(["'])(.*)\1$/, "$2"); }
  }
  const h1 = /^\s*#\s+(.+?)\s*#*\s*(?:\n|$)/.exec(body);   // a "# Title" first line is the title, not part of the text
  if (h1) body = body.slice(h1[0].length);
  const name = file.replace(/\.md$/i, ""), dated = /^(\d{4}-\d{2}-\d{2})-?(.*)$/.exec(name);
  const slug = slugOf(dated && dated[2] ? dated[2] : name);
  const day = [meta.date, dated && dated[1]].map((d) => (/^\d{4}-\d{2}-\d{2}/.exec(d || "") || [""])[0]).find((d) => d && !isNaN(new Date(d))) || "";

  const seen = {}, md = new Marked({ gfm: true });
  const top = Math.min(6, ...md.lexer(body).filter((t) => t.type === "heading").map((t) => t.depth));   // the biggest heading used in the text becomes an h2
  md.use({ renderer: {
    heading({ tokens, depth }) {
      const inner = this.parser.parseInline(tokens); let id = slugOf(strip(inner)) || "part";
      seen[id] = (seen[id] || 0) + 1; if (seen[id] > 1) id += "-" + seen[id];
      const d = Math.min(6, Math.max(2, depth - top + 2));            // the page has one h1: the title
      return `<h${d} id="${esc(id)}">${inner}</h${d}>\n`;
    },
    code({ text, lang }) {
      const l = (lang || "").trim().split(/\s/)[0], ok = l && hljs.getLanguage(l);
      return `<pre tabindex="0"><code>${ok ? hljs.highlight(text, { language: l }).value : esc(text)}</code></pre>\n`;
    },
    image({ href, title, text }) {
      const src = /^(?:https?:|\/|data:)/.test(href) ? href : "/blog/" + href.replace(/^\.\//, "");
      return `<img src="${esc(src)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ""} loading="lazy" decoding="async">`;
    },
  } });
  const html = md.parse(body).replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, "</table></div>");
  const text = strip(html.replace(/<pre[\s\S]*?<\/pre>/g, " ")), first = strip((/<p>([\s\S]*?)<\/p>/.exec(html) || ["", ""])[1]);
  return {
    slug, date: day, html, draft: /^(true|yes)$/i.test(meta.draft || ""),
    title: meta.title || (h1 ? strip(md.parseInline(h1[1])) : name),
    subtitle: meta.subtitle || "",
    description: meta.description || meta.subtitle || (first.length > 180 ? first.slice(0, 177).replace(/\s+\S*$/, "") + "…" : first),
    minutes: Math.max(1, Math.round(text.split(/\s+/).length / 220)),
  };
}

const nice = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const when = (p) => (p.date ? `<time datetime="${p.date}">${nice(p.date)}</time> · ` : "") + p.minutes + " min read";

// light or dark as the device says, or as the visitor chose with the button (remembered in their browser)
const THEME = `(function(){var r=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)"),s=null;
try{s=localStorage.getItem("theme")}catch(e){}
function show(){if(s==="dark"||s==="light")r.dataset.theme=s;else delete r.dataset.theme;document.querySelectorAll('meta[name="theme-color"]').forEach(function(m,i){var d=s?s==="dark":i===1;m.content=d?"#191411":"#eadbc8"})}
show();window.switchTheme=function(){s=(s?s==="dark":q.matches)?"light":"dark";if((s==="dark")===q.matches)s=null;try{s?localStorage.setItem("theme",s):localStorage.removeItem("theme")}catch(e){}show()}})()`;

function page({ v, path, title, description, type, main, head = "", projects }) {
  const at = path === "/blog";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#eadbc8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#191411" media="(prefers-color-scheme: dark)">
<script>${THEME}</script>
<link rel="canonical" href="${SITE}${esc(encodeURI(path))}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${SITE}${esc(encodeURI(path))}">
<meta property="og:site_name" content="Azad Hashemi">
<meta property="og:image" content="${SITE}/assets/img/share.jpg?v=${v}">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="Azad Hashemi — Blog" href="/blog/feed.xml">
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/fraunces-700.woff2?v=${v}" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/source-serif-4-400.woff2?v=${v}" crossorigin>
<link rel="stylesheet" href="/css/fonts-work.css?v=${v}">
<link rel="stylesheet" href="/css/blog.css?v=${v}">
<script src="/js/seen.js?v=${v}" defer></script>
${head}</head>
<body>
<a class="skip" href="#main">Skip to the text</a>
<div class="sky" aria-hidden="true"><i class="stars"></i><i class="sun"></i><i class="birds"></i><i class="far"></i><i class="near"></i><i class="edge"><i class="town"></i></i></div>
<div class="city" aria-hidden="true"><i class="town"></i></div>
<header class="top">
  <a class="brand" href="/"><picture><source type="image/avif" srcset="/assets/img/title-m.avif?v=${v}"><img src="/assets/img/title-600.webp?v=${v}" width="893" height="566" alt="Azad Hashemi, home"></picture></a>
  <nav aria-label="Main">
    ${projects ? '<a href="/#projects">Projects</a>\n    ' : ""}<a href="/#about">About</a>
    <a href="/blog"${at ? ' aria-current="page"' : ' class="here"'}>Blog</a>
    <a href="/#contact">Contact</a>
  </nav>
  <a class="gh" href="https://github.com/oxcl/azadhashemi.com" target="_blank" rel="noopener" aria-label="The code of this website on GitHub"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M12 .5C5.650 .5 .5 5.650 .5 12c0 5.080 3.290 9.390 7.860 10.910.575.105.785-.25.785-.555 0-.275-.010-1-.015-1.965-3.200.695-3.875-1.540-3.875-1.540-.525-1.330-1.280-1.685-1.280-1.685-1.045-.715.080-.700.080-.700 1.155.080 1.765 1.185 1.765 1.185 1.030 1.760 2.700 1.250 3.355.955.105-.745.400-1.250.730-1.540-2.555-.290-5.240-1.275-5.240-5.685 0-1.255.450-2.285 1.185-3.090-.120-.290-.515-1.460.110-3.045 0 0 .965-.310 3.165 1.180a11.010 11.010 0 0 1 5.760 0c2.200-1.490 3.165-1.180 3.165-1.180.625 1.585.230 2.755.115 3.045.735.805 1.180 1.835 1.180 3.090 0 4.420-2.690 5.390-5.255 5.675.415.355.780 1.055.780 2.130 0 1.535-.015 2.775-.015 3.150 0 .305.205.665.790.555A11.510 11.510 0 0 0 23.500 12C23.500 5.650 18.350 .5 12 .5z"/></svg></a>
  <button class="theme" type="button" aria-label="Switch between light and dark" onclick="switchTheme()"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="moon" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.500 10.500z"/><g class="sun"><circle cx="12" cy="12" r="4.300"/><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800"/></g></svg></button>
</header>
<main id="main">
${main}
</main>
<footer class="end">
  <p>Written by <a href="/">Azad Hashemi</a>. <a href="/#contact">Say hello</a> or follow by <a href="/blog/feed.xml">RSS</a>. <a href="/privacy">Privacy</a>.</p>
</footer>
</body>
</html>
`;
}

/** Writes the blog into `out`. `v` is the version tag every asset address carries. */
export async function buildBlog(out, v, projects = true) {
  const files = (await readdir(DIR).catch(() => [])).filter((f) => /\.md$/i.test(f) && !/^readme\.md$/i.test(f)).sort();
  const posts = [], used = new Set();
  for (const f of files) {
    const p = parsePost(f, await readFile(DIR + "/" + f, "utf8"));
    if (p.draft) { console.log("draft, not published:", f); continue; }
    if (!p.slug || p.slug === "images" || used.has(p.slug)) { console.warn("post left out, its address is empty or taken:", f); continue; }
    if (!p.date) console.warn("post without a date:", f);
    used.add(p.slug); posts.push(p);
  }
  posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  await mkdir(out + "/blog", { recursive: true });
  await cp(DIR + "/images", out + "/blog/images", { recursive: true }).catch((e) => { if (e.code !== "ENOENT") throw e; });

  const url = (p) => "/blog/" + p.slug, link = (p, rel, word) => (p ? `<a rel="${rel}" href="${esc(url(p))}"><small>${word}</small>${esc(p.title)}</a>` : "<span></span>");
  await Promise.all(posts.map((p, i) => writeFile(`${out}/blog/${p.slug}.html`, page({
    v, projects, path: url(p), title: p.title + " — Azad Hashemi", description: p.description, type: "article",
    head: p.date ? `<meta property="article:published_time" content="${p.date}">\n` : "",
    main: `<article>
<header class="head">
  <h1 dir="auto">${esc(p.title)}</h1>${p.subtitle ? `\n  <p class="sub" dir="auto">${esc(p.subtitle)}</p>` : ""}
  <p class="meta">${when(p)}</p>
</header>
<div class="text">
${p.html}</div>
</article>
${posts.length > 1 ? `<nav class="more" aria-label="Other posts">${link(posts[i + 1], "prev", "Older")}${link(posts[i - 1], "next", "Newer")}</nav>` : '<p class="more"><a href="/blog">All posts</a></p>'}`,
  }))));
  await writeFile(out + "/blog.html", page({
    v, projects, path: "/blog", title: "Blog — Azad Hashemi", description: "Notes on software by Azad Hashemi.", type: "website",
    main: `<h1 class="word"><img src="/assets/img/nav-blog.webp?v=${v}" width="354" height="165" alt="Blog"></h1>
${posts.length ? `<ol class="list">
${posts.map((p) => `  <li><a href="${esc(url(p))}"><h2 dir="auto">${esc(p.title)}</h2><p dir="auto">${esc(p.description)}</p></a><p class="meta">${when(p)}</p></li>`).join("\n")}
</ol>` : "<p>Nothing here yet.</p>"}`,
  }));
  await writeFile(out + "/blog/feed.xml", `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0"><channel><title>Azad Hashemi — Blog</title><link>${SITE}/blog</link><description>Notes on software by Azad Hashemi.</description><language>en</language>
${posts.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}${esc(encodeURI(url(p)))}</link><guid>${SITE}${esc(encodeURI(url(p)))}</guid>${p.date ? `<pubDate>${new Date(p.date + "T00:00:00Z").toUTCString()}</pubDate>` : ""}<description>${esc(p.description)}</description></item>`).join("\n")}
</channel></rss>
`);
  const privacy = await readFile("content/privacy.md", "utf8").catch(() => "");
  if (privacy) await writeFile(out + "/privacy.html", page({ v, projects, path: "/privacy", title: "Privacy — Azad Hashemi", description: "What this site keeps about a visit.", type: "website",
    main: `<article>\n<header class="head">\n  <h1>Privacy</h1>\n</header>\n<div class="text">\n${parsePost("privacy.md", privacy).html}</div>\n</article>` }));
  return posts;
}
