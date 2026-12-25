/* The Haul: the projects as a customs booth.
   One project per scroll step. The man behind the counter pats down a different pocket (body language only), then hands over a
   comically oversized folder carrying that project's round logo and name; the folder drops into the scanner tray, the tray fills up
   and, a few projects later, overflows onto the counter. A torn paper beside / under the scene scrolls the text of the same project.

   - The whole scene is a pure function of the scroll position (scrubbing backwards works): the paper moves 1:1 with the page scroll, the
     exhibit at the reading line decides the step, how far the reading line is into the exhibit decides the phase (search, hand over,
     hold, drop, settle).
   - Data: the same resume data as js/resume.js (`resume:data` event, window.__resume); a page without projects has no Haul (scripts/build.mjs). Layers: assets/haul/manifest.json (see the contract in that file), all stage-sized transparent images.
   - Only transform / opacity move. The scene is paused off screen and for prefers-reduced-motion everything snaps instead of tweening. */
(() => {
  "use strict";
  const V = "20261212hq";
  const BASE = "assets/haul/";


  const pin = document.getElementById("haulPin");
  const track = document.getElementById("haulTrack");
  const win = document.getElementById("haulWin");
  const flow = document.getElementById("haulFlow");
  const scene = document.getElementById("haulScene");
  const stage = document.getElementById("haulStage");
  const wrap = document.getElementById("haulWrap");
  if (!pin || !track || !win || !flow || !scene || !stage || !wrap) return;
  const root = pin.closest(".haul") || pin.parentElement;
  const prog = pin.querySelector(".hl-prog");
  /* ?desk=a|b|c: the text shows on the monitor of the officer's desk (a painted panel under / beside the scene) as a slowly scrolling column */
  const DESKV = (() => { const q = (new URLSearchParams(location.search).get("desk") || "a").toLowerCase(); return /^[abc]$/.test(q) ? q : "";/* default: the beige monitor; ?desk=off brings back the plain cards */ })();
  const deskMode = !!DESKV;
  if (deskMode) root.classList.add("hl-desk-mode", "hl-desk-" + DESKV);
  /* ?lay=1|2|3 (desktop only, experiment): one wide room instead of desk panel + scene. The counter runs the full width (the painted room is carried on to both sides),
     the monitor is a cut-out standing in the room. 1 = monitor on the counter, room on the right; 2 = room centred, small monitor in the foreground; 3 = big monitor behind the counter. */
  const LAY = (() => { const q = new URLSearchParams(location.search).get("lay"); return deskMode && /^[0123]$/.test(q || "") ? +q : deskMode ? 1 : 0; })();
  const LV = V;
  if (LAY) {
    root.classList.add("hl-lay", "hl-lay-" + LAY);
    const lk = document.createElement("link"); lk.rel = "stylesheet"; lk.href = "css/haul-lay.css?v=" + LV; document.head.appendChild(lk);
  }

  /* What this section fetches, and when:
     picsGo: the room, the monitor, the officer. When the browser has nothing left to do after The Work has its room (not on a slow or metered connection),
             or as soon as the section is near;
     near:   the poses, the tray, the crew. Within five screens, or on the first sign that a link to the projects is about to be used. */
  const idleCb = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const pics = []; let picsOn = false;
  const later = (i, src) => { if (picsOn) i.src = src; else pics.push([i, src]); };
  const picsGo = () => { if (picsOn) return; picsOn = true; pics.splice(0).forEach(([i, src]) => { i.src = src; }); };
  const near = new Promise((res) => {
    if (!("IntersectionObserver" in window)) return res();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); res(); } }, { rootMargin: "500% 0px" });
    io.observe(root);
    document.querySelectorAll('a[href$="#projects"]').forEach((a) => ["pointerenter", "touchstart", "focus"].forEach((ev) => a.addEventListener(ev, () => { start(); res(); }, { once: true, passive: true })));
  });
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const roomIn = () => Promise.race([window.__roomIn || 0, pause(6000)]);       // The Work comes first on the page, so its room is fetched first
  near.then(roomIn).then(picsGo);
  window.__shown.then(() => pause(2500)).then(roomIn).then(() => {
    const c = navigator.connection;
    if (c && (c.saveData || /(^|-)[23]g$/.test(c.effectiveType || ""))) return;
    idleCb(picsGo, { timeout: 4000 });
  });

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const clamp01 = (x) => clamp(x, 0, 1);
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const conn = navigator.connection;
  const calm = () => reduce.matches || !!(conn && conn.saveData);
  const mobileQ = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)");
  const layOn = () => !!LAY && !mobileQ.matches;
  if (LAY) mobileQ.addEventListener("change", () => location.reload());
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svgNS = "http://www.w3.org/2000/svg";
  const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t;
  const easeOutBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const seeded = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ======================================================================
     Viewport: the pin is as tall as the LARGE viewport on a phone (the address bar hides while scrolling; it then simply covers the
     bottom of the paper instead of the whole scene being resized), the window height on a desktop. Same trick as js/work.js.
     ====================================================================== */
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  const phone = matchMedia("(pointer: coarse)");
  const seen = { w: 0, h: 0 };
  const sceneH = () => {
    if (!phone.matches) return innerHeight;
    if (seen.w !== innerWidth) { seen.w = innerWidth; seen.h = 0; }
    seen.h = Math.max(seen.h, innerHeight, probe.offsetHeight);
    return seen.h;
  };
  let vh = 0;
  const setVh = () => { vh = sceneH(); root.style.setProperty("--vh", vh + "px"); };
  setVh();

  /* ======================================================================
     Data
     ====================================================================== */
  const readData = () => window.__resume || null;
  const normalize = (p) => ({
    id: String(p.id || p.name || "project"), name: String(p.name || p.id || "Project"), url: p.url || "", note: p.note || "",
    summary: String(p.summary || ""), logo: p.logo || "", repo: p.repo || p.source || "", site: p.site || p.website || p.homepage || p.demo_url || "", tags: Array.isArray(p.tags) ? p.tags.filter(Boolean).map(String) : []
  });
  const projectsOf = (d) => ((d && d.projects) || []).filter((p) => p && (p.name || p.id)).map(normalize);

  /* ======================================================================
     The paper: an opening exhibit, one exhibit per project, a closing one with the oversized "Get in touch".
     ====================================================================== */
  const T = () => window.ResumeText;
  const STAR = /\*\*(.+?)\*\*(?:\{(?:hl|ul|circle|b)\})?/g;
  const plainText = (t) => (T() ? T().plain(t) : String(t).replace(STAR, "$1"));
  const PENS = ["hl", "ul", "hl"];
  const richInto = (node, text, own) => {
    if (T()) return T().rich(node, text, own);
    let pos = 0, k = 0, m;                               // fallback: the same ** marks, without the auto-emphasis
    STAR.lastIndex = 0;
    while ((m = STAR.exec(text))) {
      node.appendChild(document.createTextNode(text.slice(pos, m.index)));
      node.appendChild(el("strong", "em em-" + PENS[k++ % PENS.length], m[1]));
      pos = m.index + m[0].length;
    }
    node.appendChild(document.createTextNode(text.slice(pos)));
    return node;
  };
  const sentences = (text) => (T() ? T().sentences(text) : [text]);
  const monogram = (name) => name.split(/[\s\-_.]+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase() || "?";
  const logoEl = (p) => {
    const l = el("span", "hl-logo"), src = p.logo || "";
    if (src && /^(https:\/\/|assets\/)/.test(src)) {
      const im = new Image(); im.src = src; im.alt = ""; im.width = 64; im.height = 64; im.decoding = "async"; im.loading = "lazy";
      im.onerror = () => { l.appendChild(el("span", "", monogram(p.name))); l.classList.add("mono"); im.remove(); };
      l.appendChild(im);
    } else { l.className = "hl-logo mono"; l.appendChild(el("span", "", monogram(p.name))); }
    return l;
  };
  const skillTerms = (d) => {
    const out = [];
    ((d && d.skills) || []).forEach((g) => (g.items || []).forEach((n) => { if (n.length > 1 && out.indexOf(n) < 0 && !/^(?:Other|REST APIs|Serverless)$/.test(n)) out.push(n); }));
    return out.sort((a, b) => b.length - a.length);
  };
  const tagsOf = (p, terms) => {
    if (p.tags.length) return p.tags.slice(0, 6);
    const text = plainText(p.summary), hit = [];
    terms.forEach((t) => {
      const re = new RegExp("(^|[^A-Za-z0-9.])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9])");
      if (re.test(text) && !hit.some((h) => h.indexOf(t) >= 0 || t.indexOf(h) >= 0)) hit.push(t);
    });
    return hit.slice(0, 6);
  };
  const arrowSvg = (d, w, h) => {
    const s = document.createElementNS(svgNS, "svg");
    s.setAttribute("viewBox", "0 0 42 40"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    s.innerHTML = '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
    return s;
  };
  const btn = (cls, href, label, icon, external) => {
    const a = el("a", "btn " + cls); a.href = href;
    if (external) { a.target = "_blank"; a.rel = "noopener"; }
    a.appendChild(el("span", "btn-bg"));
    const l = el("span", "btn-label"); l.appendChild(document.createTextNode(label));
    const s = document.createElementNS(svgNS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", "22"); s.setAttribute("height", "22"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    s.innerHTML = '<path d="' + icon + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    l.appendChild(s); a.appendChild(l);
    return a;
  };
  const ARROW = "M3 12h17M14 5.5 20.5 12 14 18.5";
  const ICON_SRC = "M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16", ICON_LIVE = "M7 17 17 7M8 7h9v9";
  const isHttps = (u) => /^https:\/\//.test(u || "");
  const REPO_HOST = /^https:\/\/(?:www\.)?(?:github\.com|gitlab\.com|codeberg\.org|bitbucket\.org|sr\.ht|git\.sr\.ht)\//;
  /** The buttons of a project: the source and the live site. A project that has only one link gets only that button; */
  const actionsOf = (p) => {
    let repo = isHttps(p.repo) ? p.repo : "", site = isHttps(p.site) ? p.site : "";
    if (isHttps(p.url)) { if (REPO_HOST.test(p.url)) repo = repo || p.url; else site = site || p.url; }
    const out = [];
    if (repo) out.push({ href: repo, key: "A", label: "Source", cls: "src", icon: ICON_SRC });
    if (site) out.push({ href: site, key: "B", label: "Live site", cls: "live", icon: ICON_LIVE });
    return out;
  };

  let projects = [], sigNow = "", exes = [], curCard = -1;
  /** reveal(node, at): the node shows once the exhibit's own progress t has reached `at` (the card is a screen that fills up while the folder changes hands). */
  const reveal = (card, node, at) => { node.classList.add("rv"); node.dataset.at = String(at); (card._rv = card._rv || []).push(node); return node; };
  const buildPaper = (list, d) => {
    flow.textContent = "";
    exes = [];
    const terms = skillTerms(d), n = list.length;

    const intro = el("article", "hl-ex hl-intro");
    if (!deskMode) {
    intro.appendChild(reveal(intro, el("p", "hl-no", "X-ray scan / manifest"), 0));
    const h = el("h3", "hl-big", "The Haul"); intro.appendChild(reveal(intro, h, .02));
    const lead = el("p", "hl-lead");
    richInto(lead, "Everything I have built, **declared at the counter**, one folder at a time. Keep scrolling and see what comes out of the pockets.");
    intro.appendChild(reveal(intro, lead, .08));
    const hint = el("p", "hl-hint"); hint.appendChild(el("span", "", n + (n === 1 ? " item to declare" : " items to declare"))); hint.appendChild(arrowSvg("M6 4 C 4 18, 14 26, 34 28 M34 28 L 24 22 M34 28 L 25 35"));
    intro.appendChild(reveal(intro, hint, .2));
    }
    flow.appendChild(intro); exes.push(intro);

    list.forEach((p, i) => {
      const tpl = deskMode ? "classic" : ["metric", "radar", "term", "nodes"][i % 4];
      const a = el("article", "hl-ex hl-proj t-" + tpl); a.setAttribute("data-k", String(i));
      const no = reveal(a, el("p", "hl-no", "Item " + String(i + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0")), 0);
      a.appendChild(el("span", "hl-ghost", String(i + 1).padStart(2, "0")));
      const head = el("div", "hl-head"); head.appendChild(logoEl(p));
      const ttl = el("div", "hl-ttl"); ttl.appendChild(el("h3", "", p.name));
      if (p.note) ttl.appendChild(el("b", "hl-stamp", p.note.replace(/^\((.*)\)$/, "$1")));
      head.appendChild(ttl); reveal(a, head, .01);
      const s = sentences(p.summary), own = p.summary.includes("**");   // marks of its own: nothing is added to them
      const mm = /\*\*(.+?)\*\*/.exec(p.summary), metric = mm ? mm[1] : "";
      let lead = null, finds = [];
      if (s.length) {
        lead = el("p", "hl-lead"); richInto(lead, s[0], own); reveal(a, lead, .05);
        s.slice(1, 4).forEach((t, j) => {
          const f = el("div", "hl-find f" + (j + 1)); f.appendChild(el("span", "hl-find-k", "Finding " + String(j + 1).padStart(2, "0")));
          const tx = el("p"); richInto(tx, t, own); f.appendChild(tx); finds.push(reveal(a, f, .16 + j * .12));
        });
      }
      const tags = tagsOf(p, terms);
      let chips = null;
      if (tags.length) { chips = el("ul", "hl-chips"); chips.setAttribute("aria-label", "Tools"); tags.forEach((t) => chips.appendChild(el("li", "", t))); reveal(a, chips, .5); }
      const acts = actionsOf(p);
      let actEl = null;
      if (acts.length) {
        actEl = el("div", "hl-acts");
        acts.forEach((x) => {
          const b = el(x.href ? "a" : "span", "hl-act " + x.cls + (x.href ? "" : " off"));
          if (x.href) { b.href = x.href; b.target = "_blank"; b.rel = "noopener"; } else b.setAttribute("aria-disabled", "true");
          b.appendChild(el("span", "hl-act-k", x.key));
          b.appendChild(el("span", "hl-act-t", x.label));
          const sv = document.createElementNS(svgNS, "svg"); sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("aria-hidden", "true"); sv.setAttribute("focusable", "false");
          sv.innerHTML = '<path d="' + x.icon + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
          b.appendChild(sv); actEl.appendChild(b);
        });
        reveal(a, actEl, .6);
      }
      const add = (...xs) => xs.forEach((x) => x && a.appendChild(x));
      const rnd = seeded(hash(p.id));
      if (tpl === "classic") {
        const ul = el("ul", "hl-picks");
        finds.forEach((f) => { const li = el("li"); const tx = f.querySelector("p"); while (tx.firstChild) li.appendChild(tx.firstChild); ul.appendChild(li); });
        add(no, head, lead, finds.length ? ul : null, chips, actEl);
      } else if (tpl === "metric") {
        const m = el("div", "hl-metric"); m.appendChild(el("span", "hl-metric-k", "Key figure"));
        m.appendChild(el("strong", "hl-metric-v", metric || p.name));
        const eq = el("div", "hl-eq"); for (let q = 0; q < 14; q++) { const bar = el("i"); bar.style.setProperty("--d", (rnd() * 1.4).toFixed(2) + "s"); bar.style.setProperty("--h", (30 + rnd() * 70).toFixed(0) + "%"); eq.appendChild(bar); }
        m.appendChild(eq); reveal(a, m, .04);
        const fg = el("div", "hl-finds"); finds.forEach((f) => fg.appendChild(f));
        add(no, head, m, lead, finds.length ? fg : null, chips, actEl);
      } else if (tpl === "radar") {
        const sv = document.createElementNS(svgNS, "svg"); sv.setAttribute("viewBox", "0 0 200 200"); sv.setAttribute("class", "hl-radar"); sv.setAttribute("aria-hidden", "true");
        let h = '<g fill="none" stroke="currentColor" stroke-width="1" opacity=".55"><circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="62"/><circle cx="100" cy="100" r="32"/><path d="M100 6v188M6 100h188" stroke-dasharray="3 5"/></g><g class="hl-sweep"><path d="M100 100 L100 8 A92 92 0 0 1 178 54 Z" fill="url(#rg)"/><path d="M100 100 L100 8" stroke="currentColor" stroke-width="2"/></g><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffb02e" stop-opacity="0"/><stop offset="1" stop-color="#ffb02e" stop-opacity=".5"/></linearGradient></defs>';
        tags.slice(0, 5).forEach((t, q) => { const ang = (q / Math.max(tags.length, 1)) * 6.283 + rnd() * .8, rad = 28 + rnd() * 52, x = 100 + Math.cos(ang) * rad, y = 100 + Math.sin(ang) * rad; h += '<g class="hl-blip" style="animation-delay:' + (q * .9).toFixed(1) + 's"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.2" fill="#7dff9b"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="9" fill="none" stroke="#7dff9b" opacity=".6"/><text x="' + (x + 11).toFixed(1) + '" y="' + (y + 3).toFixed(1) + '" font-size="9" fill="currentColor" style="font-family:monospace">' + t.replace(/[<>&]/g, "") + '</text></g>'; });
        sv.innerHTML = h; reveal(a, sv, .02);
        const row = el("div", "hl-rrow"); const col = el("div", "hl-rcol"); col.appendChild(head); if (lead) col.appendChild(lead); row.appendChild(sv); row.appendChild(col);
        const fg = el("div", "hl-finds"); finds.forEach((f) => fg.appendChild(f));
        add(no, row, finds.length ? fg : null, actEl);
      } else if (tpl === "term") {
        const w = el("div", "hl-term"); const bar = el("div", "hl-term-bar"); bar.innerHTML = "<i></i><i></i><i></i>"; bar.appendChild(el("span", "", "scan.sh \u2014 " + p.name)); w.appendChild(bar);
        const body = el("div", "hl-term-body"); w.appendChild(body);
        const ln = (cls, prefix, node, at) => { const d = el("div", "hl-ln " + cls); d.appendChild(el("span", "hl-pr", prefix)); d.appendChild(node); reveal(a, d, at); body.appendChild(d); return d; };
        ln("cmd", "$", el("span", "", "scan --item " + p.id), .02);
        if (lead) ln("out", ">", lead, .06);
        finds.forEach((f, j) => { const t = f.querySelector("p"); ln("ok", "[ok]", t, .16 + j * .12); });
        if (tags.length) ln("cmd", "$", el("span", "", "deps --list  \u2192  " + tags.join(", ")), .5);
        if (actEl) { const d = el("div", "hl-ln cmd"); d.appendChild(el("span", "hl-pr", "$")); d.appendChild(actEl); reveal(a, d, .6); body.appendChild(d); }
        const hd = el("div", "hl-term-head"); hd.appendChild(logoEl(p)); hd.appendChild(ttl); reveal(a, hd, .0);
        add(no, hd, w);
      } else {
        const lay = el("div", "hl-nodes");
        const mid = el("div", "hl-nmid"); mid.appendChild(head); lay.appendChild(mid);
        finds.forEach((f) => lay.appendChild(f));
        add(no, lead, lay, chips, actEl);
      }
      flow.appendChild(a); exes.push(a); if (deskMode) typify(a);
    });

    const end = el("article", "hl-ex hl-end");
    end.appendChild(reveal(end, el("p", "hl-no", "Nothing else to declare"), 0));
    end.appendChild(reveal(end, el("h3", "", "That is the lot"), .02));
    const lp = el("p", "hl-lead"); richInto(lp, (n < 4 ? "The pockets are **empty**. If" : "The tray is **full**, the counter is a mess and the coat is empty. If") + " you have a **hard problem**, I would like to hear about it.");
    end.appendChild(reveal(end, lp, .08));
    const cta = el("div", "hl-acts hl-cta"); const cb = el("a", "hl-act live big"); cb.href = "#contact"; cb.appendChild(el("span", "hl-act-k", "\u23CE")); cb.appendChild(el("span", "hl-act-t", "Get in touch")); const cs = document.createElementNS(svgNS, "svg"); cs.setAttribute("viewBox", "0 0 24 24"); cs.setAttribute("aria-hidden", "true"); cs.innerHTML = '<path d="' + ARROW + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'; cb.appendChild(cs); cta.appendChild(cb); end.appendChild(reveal(end, cta, .16));
    flow.appendChild(end); exes.push(end);
  };

  /** desk mode: every character of a project's text is its own span, shown one after the other as the scroll goes (see monitorFx) */
  const typify = (a) => {
    const tc = [], skip = ".hl-chips, .hl-acts, .hl-ghost, .hl-logo";
    const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
    const nodes = []; for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue && !n.parentElement.closest(skip)) nodes.push(n);
    nodes.forEach((n) => {
      const f = document.createDocumentFragment();
      for (const ch of n.nodeValue) { const sp = document.createElement("span"); sp.className = "tc"; sp.textContent = ch; f.appendChild(sp); tc.push(sp); }
      n.parentNode.replaceChild(f, n);
    });
    a._tc = tc; a._n = 0;
  };
  const typed = (a, f) => {
    const tc = a._tc; if (!tc) return;
    const N = Math.round(clamp01(f) * tc.length);
    if (N !== a._n) {
      if (N > a._n) for (let q = a._n; q < N; q++) { const c = tc[q].classList; c.add("on"); if (N - q <= 9 && N - a._n < 140) c.add("nw"); else c.remove("nw"); }
      else for (let q = N; q < a._n; q++) tc[q].classList.remove("on", "nw");
      a._n = N;
    }
    a.classList.toggle("typing", f > 0); a.classList.toggle("typed", f >= .985);
  };
  let scanEl = null, scanState = "", pieEl = null, pieState = "";
  const buildScan = () => {
    scanEl = el("div", "hl-scan"); scanEl.setAttribute("aria-hidden", "true");
    scanEl.innerHTML = '<div class="sc-card"><div class="sc-ic"><svg viewBox="0 0 64 80"><path d="M6 4h38l14 14v58H6z" fill="#fff" stroke="#3a6ea5" stroke-width="3"/><path d="M44 4v14h14" fill="#dbe7f7" stroke="#3a6ea5" stroke-width="3"/><path d="M16 34h32M16 44h32M16 54h22" stroke="#9db6d6" stroke-width="4"/></svg><i class="sc-ln"></i></div>'
      + '<b class="sc-t"></b><span class="sc-s"></span><div class="sc-bar"><i></i></div><span class="sc-p"></span></div>';
    pieEl = el("div", "hl-pie"); pieEl.setAttribute("aria-hidden", "true"); win.appendChild(pieEl);
    win.appendChild(scanEl);
  };
  /* when the finished page is swapped for the "next document" screen, as a share of a project's scroll; the last project goes on to the closing page instead */
  const SWAP = .95, TYPED = .76;
  /** the little clock in the corner of the page: only there while the finished page is held; it runs empty with the scroll, and when it is empty the next one comes */
  const pieFx = (k, t) => {
    if (!pieEl) return;
    const n = projects.length, end = k < n - 1 ? SWAP : 1, on = k >= 0 && k < n && t >= TYPED && t < end;
    const v = on ? 1 - (t - TYPED) / (end - TYPED) : 0, key = on ? v.toFixed(3) : "";
    if (key === pieState) return;
    pieState = key; pieEl.classList.toggle("on", on); pieEl.style.setProperty("--v", v.toFixed(3));
  };
  /** the monitor, tied to the scene: waiting for the document while he searches, a scan while it changes hands, then the text is typed out while he holds it out */
  const monitorFx = (i, t) => {
    if (!deskMode || !scanEl) return;
    const k = i - 1, n = projects.length, quiet = calm();
    pieFx(k, t);
    exes.forEach((e, j) => { if (!e._tc) return; const f = quiet ? 1 : j < i ? 1 : j > i ? 0 : clamp01((t - PHASES.hold) / (TYPED - PHASES.hold)) ; if (e._f !== f) { e._f = f; typed(e, f); } });
    let st = "off", pct = 0, op = 0;
    const S0 = PHASES.search + .03, S1 = S0 + .15;            // the scan runs while the folder changes hands: quick, but long enough to see
    if (!quiet && k >= -1 && k < n) {
      if (t < S0 || k < 0) { st = "wait"; op = 1; }
      else if (t < S1) { st = "scan"; pct = easeInOut(clamp01((t - S0) / (S1 - S0))); op = 1; }
      else if (t < PHASES.hold + .05) { st = "done"; pct = 1; op = 1 - clamp01((t - PHASES.hold + .02) / .07); }
      else if (t >= SWAP && k < n - 1) { st = "wait"; op = clamp01((t - SWAP) / .05); }   // between TYPED and SWAP nothing happens: the finished page just stays
    }
    if (st === "off") { if (scanState !== "off") { scanEl.style.opacity = "0"; scanEl.style.visibility = "hidden"; scanState = "off"; scanEl._now = ""; } return; }
    const wl = st === "wait" && k <= 0 && t < .5 ? "1" : "";
    if (scanState !== st + ":" + k + wl) {
      scanState = st + ":" + k + wl; const nm = projects[k] && projects[k].name || "document";
      scanEl.dataset.st = st; scanEl.style.visibility = "visible";
      scanEl.querySelector(".sc-t").textContent = st === "wait" ? "Please provide your document" : st === "scan" ? "Scanning document" : "Document accepted";
      scanEl.querySelector(".sc-s").textContent = st === "wait" ? (k <= 0 && t < .5 ? "Waiting for the first folder" : "Waiting for the next folder") : nm;
    }
    const now = op.toFixed(2) + "|" + pct.toFixed(3) + st; if (now === scanEl._now) return; scanEl._now = now;      // nothing is written while nothing changes
    scanEl.style.opacity = op.toFixed(2);
    scanEl.style.setProperty("--p", pct.toFixed(3));
    const tx = st === "wait" ? "" : Math.round(pct * 100) + "%", sp = scanEl._sp || (scanEl._sp = scanEl.querySelector(".sc-p")); if (sp.textContent !== tx) sp.textContent = tx;
  };
  /* ======================================================================
     The officer's desk (?desk=a|b|c): a painted panel with a big monitor whose screen is a hole in the picture; the text column lives
     behind the hole. Phone: the panel is the lower part of the pin. Desktop: it is the left part, the scene moves to the right.
     ====================================================================== */
  let deskSb = null, deskEl = null, deskIn = null, deskScr = null, deskM = null;
  let goDesk = null;
  const buildDesk = () => {
    if (!deskMode) return;
    goDesk = () => {
      const lk = document.createElement("link"); lk.rel = "stylesheet"; lk.href = "css/haul-xp.css?v=" + V; document.head.appendChild(lk);       // Windows XP skin + easter-egg games on the monitor
      const sc = document.createElement("script"); sc.src = "js/haul-xp.js?v=" + V; document.body.appendChild(sc);
    };
    deskEl = el("div", "hl-desk"); deskIn = el("div", "hl-desk-in"); deskScr = el("div", "hl-desk-scr");
    deskScr.appendChild(win); buildScan(); deskScr.appendChild(el("div", "hl-desk-fx"));
    deskSb = el("div", "hl-xpsb"); deskSb.appendChild(el("i")); deskScr.appendChild(deskSb);        // the word processor's scrollbar: its thumb follows the page scroll
    const img = new Image(); img.className = "hl-desk-img"; img.alt = ""; img.decoding = "async";
    deskIn.appendChild(deskScr); deskIn.appendChild(img); deskEl.appendChild(deskIn); pin.appendChild(deskEl);
    const off = new Image(); off.className = "hl-desk-off"; off.alt = ""; off.decoding = "async"; later(off, "assets/haul/desk/officer-" + DESKV + ".webp?v=" + V); off.onerror = () => off.remove(); deskEl.appendChild(off);
    fetch("assets/haul/desk/" + DESKV + ".json?v=" + V).then((r) => r.json()).then((j) => {
      deskM = j; later(img, layOn() ? "assets/haul/desk/lay-mon.webp?v=" + LV : "assets/haul/desk/" + DESKV + ".webp?v=" + V); deskEl.style.setProperty("--top", j.top || "#120c08");
      img.onload = () => { deskEl.classList.add("ready"); measureSoon(); }; layoutDesk(); measureSoon();
    }).catch(() => {});
  };
  let layProps = null, layProps2 = null, layWall = null, layCtr = null, layShd = null;
  /** ?lay: attach the monitor (and its props, glow, shadow) to the stage, so they stand in the room, and carry the painted room on to both sides */
  function layAttach() {
    if (!layOn() || !deskEl) return;
    const mk = (cls, z) => { const d = el("div", "hl-lx " + cls); d.style.zIndex = z; stage.appendChild(d); return d; };
    ["l", "r"].forEach((sd) => {
      const a = new Image(); later(a, BASE + "desk/lay-ext-" + sd + ".webp?v=" + LV); a.alt = ""; a.draggable = false; a.className = "hl-lx hl-lx-" + sd; a.style.zIndex = 10; stage.appendChild(a);
      const f = new Image(); later(f, BASE + "desk/lay-extf-" + sd + ".webp?v=" + LV); f.alt = ""; f.draggable = false; f.className = "hl-lx hl-lx-" + sd; f.style.zIndex = 50; stage.appendChild(f);
    });
    layWall = mk("hl-lx-wall", 44); layCtr = mk("hl-lx-ctr", 53); layShd = mk("hl-lx-shd", 54);
    layProps = new Image(); later(layProps, BASE + "desk/lay-props.webp?v=" + LV); layProps.alt = ""; layProps.draggable = false; layProps.className = "hl-lx hl-lx-props"; layProps.style.zIndex = LAY === 3 ? 56 : 57; stage.appendChild(layProps);
    layProps2 = new Image(); later(layProps2, BASE + "desk/lay-props2.webp?v=" + LV); layProps2.alt = ""; layProps2.draggable = false; layProps2.className = "hl-lx hl-lx-props"; layProps2.style.zIndex = layProps.style.zIndex; if (LAY === 3) layProps2.style.display = "none"; stage.appendChild(layProps2);
    deskEl.style.zIndex = LAY === 3 ? 45 : 56; stage.appendChild(deskEl);
    layoutDesk();
  }
  /** monitor + props geometry in stage px. k = picture px -> stage px; (ox, oy) = where the picture's (0,0) lies. */
  function layLayout() {
    if (!deskM || !layProps || !sw) return;
    const S = deskM.screen, bw0 = scene.clientWidth, bh = scene.clientHeight;
    const bodyL = 62, bodyR = 955, baseY = 1290, propsDy = LAY === 2 ? 140 : 130;   // props (keyboard…) move up so they fit on the counter's depth
    const stL = LAY === 2 ? (bw0 - sw) / 2 : bw0 - sw;                           // stage's left on screen
    const sTop = bh - 4 - sh;                                                      // stage's top on screen
    let k, ky, Yb, ps = 1, kbB;                                                        // Yb: stage y of the monitor's base bottom; ps: props scale; kbB: stage y of the keyboard's bottom
    if (LAY === 2) {            // small, in the foreground, low on the counter's front edge
      Yb = sh * .90; k = Math.min((sw * .185 + stL + 34) / bodyR, (Yb * .62) / (baseY - 465));
    } else if (LAY === 1) {     // on the counter, as big as fits left of the crew
      Yb = sh * .84; k = Math.min((sw * .145 + stL - 14) / (bodyR - bodyL), (Yb + sTop - bh * .04) / (baseY - 465));
      ky = Math.max(k, (Yb + sTop - bh * .015) / (baseY - 465));     // stretched: the monitor rises to the top of the screen
    } else {                    // behind the counter (its top edge hides the lower bezel), big, the left bezel bleeds a bit off the screen
      k = (sw * .15 + stL + bw0 * .025) / bodyR; Yb = sh * .865 + 100 * k;
      k = Math.min(k, (Yb + sTop - bh * .03) / (baseY - 465)); ps = .82; kbB = sh * .93;
    }
    if (kbB == null) kbB = Yb + (1512 - propsDy - baseY) * k;
    // x: LAY 3 lets the bezel run off the left edge; the others keep it in
    const bodyLeftScreen = LAY === 3 ? -bw0 * .025 : LAY === 2 ? 6 : 14;
    const ox = (bodyLeftScreen - stL) - bodyL * k;
    if (!ky) ky = k;
    const oy = Yb - baseY * ky;
    const px = (v) => v.toFixed(1) + "px";
    const box = (e, x, y, w, h) => { e.style.left = px(x); e.style.top = px(y); e.style.width = px(w); e.style.height = px(h); };
    box(deskEl, 0, 0, sw, sh);
    deskIn.style.cssText = "left:" + px(ox) + ";top:" + px(oy) + ";width:" + px(deskM.w * k) + ";height:" + px(deskM.h * ky);
    deskScr.style.cssText = "left:" + px(S.x * k) + ";top:" + px(S.y * ky) + ";width:" + px(S.w * k) + ";height:" + px(S.h * ky) + ";border-radius:" + px((S.r || 0) * k);
    const pk = k * ps;
    box(layProps, ox + 515 * k - 515 * pk, kbB - 1512 * pk, deskM.w * pk, deskM.h * pk);
    box(layProps2, ox + 515 * k - 515 * pk, kbB - 1512 * pk, deskM.w * pk, deskM.h * pk);
    // light of the screen on the wall behind it, and on the counter in front of it; the contact shadow
    const scx = ox + (S.x + S.w / 2) * k, scy = oy + (S.y + S.h / 2) * ky;
    box(layWall, scx - S.w * k * .95, scy - S.h * k * .95, S.w * k * 1.9, S.h * k * 1.9);
    box(layCtr, scx - S.w * k * .85, Yb - sh * .13, S.w * k * 1.7, sh * .22);
    box(layShd, ox + 150 * k, Yb - 38 * k, 800 * k, 120 * k);
    layShd.style.display = LAY === 3 ? "none" : "";
    // the officer sits in front of the keyboard, seen from behind, looking at the screen (head and shoulders come up from the bottom edge)
    const oo = deskEl.querySelector(".hl-desk-off");
    if (oo) {
      if (oo.parentNode !== stage) { stage.appendChild(oo); oo.style.zIndex = 60; }     // in the stage, above the keyboard's layer
      const ow = deskM.w * k * .55; oo.style.cssText = "z-index:60;left:" + px(ox + deskM.w * k * .06) + ";width:" + px(ow) + ";bottom:auto;top:" + px(kbB - ow * .5) + ";max-width:none;display:block;position:absolute";
    }
  }
  function layoutDesk() {
    if (!deskEl || !deskM) return;
    if (layOn()) { layLayout(); return; }
    const pw = deskEl.clientWidth, ph = deskEl.clientHeight, S = deskM.screen, mob = mobileQ.matches;
    // phone: the screen as wide as the panel; desktop: as wide as fits and not taller than the panel
    // the whole monitor AND the keyboard in view: fit from just above the screen down to the bottom of the picture, the picture's bottom on the panel's bottom
    const sy = mob ? 1.3 : 1;                       // phone: the monitor picture is stretched upright a little, so the screen has more lines (the CRT just looks a bit taller)
    const k = Math.min(pw * (mob ? .985 : .88) / S.w, ph / ((deskM.h - S.y + deskM.h * .012) * sy));
    const ky = k * sy;
    const top = ph - deskM.h * ky;
    const left = pw / 2 - (S.x + S.w / 2) * k;
    deskIn.style.cssText = "left:" + left.toFixed(1) + "px;top:" + top.toFixed(1) + "px;width:" + (deskM.w * k).toFixed(1) + "px;height:" + (deskM.h * ky).toFixed(1) + "px";
    deskScr.style.cssText = "left:" + (S.x * k).toFixed(1) + "px;top:" + (S.y * ky).toFixed(1) + "px;width:" + (S.w * k).toFixed(1) + "px;height:" + (S.h * ky).toFixed(1) + "px;border-radius:" + ((S.r || 0) * k).toFixed(1) + "px";
  }
  buildDesk();

  /* ======================================================================
     Scroll geometry: the track is as tall as the pin plus the distance the text has to travel; the text moves 1:1 with the scroll.
     ====================================================================== */
  let shownJ = -1, monH = 0, ftops = [], flowH = 0, winH = 0, winW = 0, maxShift = 0, readLine = 0, tops = [], span = 0, tick = false, ranOnce = false;
  const PHASES = { search: .34, emerge: .46, hold: .60, drop: .80, pile0: .72, pile1: .92 };
  const spot = document.getElementById("projects"); let spotY = 0;
  let fitKey = "", fitRest = [], fitAll = null, fontN = 0, mT = 0, isNear = false;
  near.then(() => { isNear = true; if (fitAll && fitRest.length) { fitAll(); measureSoon(); } });
  /** at most one measurement per frame, however many things ask for it */
  const measureSoon = () => { if (!mT) mT = requestAnimationFrame(() => { mT = 0; measure(); }); };
  const measure = () => {
    if (mT) { cancelAnimationFrame(mT); mT = 0; }
    setVh();
    winH = deskMode ? vh : win.clientHeight; winW = innerWidth;
    readLine = winH * .35;
    span = mobileQ.matches ? Math.max(winH * 1.3, 960) : winH * 1.45;       // how much scroll one project's whole choreography takes
    if (deskMode) {
      layoutDesk(); monH = win.clientHeight;
      flow.style.setProperty("padding-top", mobileQ.matches ? Math.round(monH * .5) + "px" : "", "important");        // phone: the first page starts half a screen down, dead space above it
      ftops = exes.map((e) => e.offsetTop); flowH = flow.offsetHeight;
    }
    // the monitor is not a scrolling document any more: each project's text is a page that types itself in place, so it has to fit the screen; the scroll only drives the animation
    if (deskMode) {
      const gap = Math.round(monH * (mobileQ.matches ? .03 : .05));
      // fitting forces a layout per step, so it is done only when something it depends on has changed; while the section is far away, one page at a time when the browser is idle
      const key = [monH, win.clientWidth, fontN, getComputedStyle(flow).fontSize].join();
      if (key !== fitKey) {
        fitKey = key;
        const avail = monH - gap * 2; fitRest = exes.filter((e) => e._tc);
        const one = (e) => {
          const hd = e.querySelector(".hl-head"), last = e.lastElementChild;
          const H = () => (hd && last ? last.offsetTop + last.offsetHeight - hd.offsetTop : 1);
          let lo = .55, hi = 1, best = .55;                      // largest type size at which the whole page fits the screen (wrapping makes it non-linear, so search)
          for (let q = 0; q < 8; q++) { const m = (lo + hi) / 2; e.style.setProperty("--fit", m.toFixed(3)); if (H() <= avail) { best = m; lo = m; } else hi = m; }
          e.style.setProperty("--fit", best.toFixed(3));
        };
        fitAll = () => { fitRest.splice(0).forEach(one); };
        if (isNear) fitAll();
        else { const mine = fitRest, step = () => { if (mine !== fitRest || !mine.length) return; one(mine.shift()); if (mine.length) idleCb(step, { timeout: 4000 }); else measureSoon(); }; idleCb(step, { timeout: 4000 }); }
      }
      ftops = exes.map((e) => { const hd = e.querySelector(".hl-head"); return Math.max(0, e.offsetTop + (hd ? hd.offsetTop : 0) - gap); }); flowH = flow.offsetHeight;
    }
    tops = exes.map((e, i) => (i === 0 ? 0 : span * .1 + (i - 1) * span) + readLine);
    maxShift = Math.max(0, (tops[tops.length - 1] || 0) - readLine + winH * .8);
    track.style.setProperty("--range", maxShift + "px");
    // links to the projects land where the first one is open and fully written, not on the empty "next document" screen
    if (spot && projects.length) {
      const old = Math.round(spot.getBoundingClientRect().top), to = Math.round(span * .89);        // .1: where the first project begins (tops), .79: the page is written (TYPED) and being held
      if (to !== spotY) { spotY = to; spot.style.top = to + "px"; if (location.hash === "#projects" && Math.abs(old) < 4) spot.scrollIntoView(); }
    }
    layoutStage();
    update(true);
  };

  /* ======================================================================
     The scene
     ====================================================================== */
  let M = null;                                   // manifest
  let sw = 0, sh = 0, ar = 1.137;                 // the stage's size in px
  const L = {};                                   // layers
  const poses = {};                               // name -> {def, el, img, ok}
  let piles = [], pileGeo = [], trayImgs = [], trayIdx = -1, curPose = null, curK = -1, lastKey = "", lastShift = -1;
  const view = () => {
    const v = (M && M.view) || {};
    const d = mobileQ.matches ? v.phone || v.mobile : v.desktop;
    const dflt = deskMode ? (mobileQ.matches ? { fx: .56, zoom: 1, lift: .03 } : { fx: .5, zoom: .9, lift: .0 }) : mobileQ.matches ? { fx: .56, zoom: .9, lift: .1 } : { fx: .55, zoom: .94, lift: -.016 };
    return Object.assign(dflt, d || {});
  };
  /** Cover-fit the stage into the visible part of the scene (desktop: the part the paper does not cover), the man's side first.
      view.fx = which fraction of the stage lies at the middle of the visible part; view.zoom scales the cover size. */
  function layoutStage() {
    const st = (M && M.stage) || { w: 1337, h: 1176 };
    ar = st.w / st.h;
    const bw0 = scene.clientWidth, bh = scene.clientHeight;
    const vis = mobileQ.matches || deskMode ? bw0 : Math.min(bw0, Math.max(300, wrap.offsetLeft + 15));
    const vw = view();
    sw = Math.max(vis, bh * ar) * (vw.zoom || 1); sh = sw / ar;
    let left = clamp(vis / 2 - vw.fx * sw, Math.min(0, Math.min(bw0, vis + 100) - sw), 0);
    if (layOn()) { sh = bh * .9; sw = sh * ar; left = LAY === 2 ? (bw0 - sw) / 2 : bw0 - sw; }      // same size as the desk-mode room, laid out in the whole width      // never show the left edge of the stage, nor leave a gap where the paper is torn
    // the oversized folder hangs below the counter's edge: the stage stands a bit above the bottom of the scene (a phone: above the paper's top edge)
    // so the whole folder shows; the wall and the counter front go on below it (CSS), the top of the stage is cropped if it does not fit
    const floor = (deskMode ? bh - 4 : mobileQ.matches ? Math.min(bh, vh * .575) - 4 : bh - 8) - sh * (vw.lift == null ? .1 : vw.lift);
    // a phone: the painted crew's heads (the elephant's, the GNU's) are at ~13% of the stage; if the stage is so tall that they are cropped, scale it down so they show
    let top = floor - sh;
    if (mobileQ.matches && !layOn() && top < -sh * .09) top = -sh * .09;   // full width as before, just lowered until the heads show (the bottom goes under the counter edge)
    stage.classList.remove("hl-narrow");
    stage.style.width = sw.toFixed(1) + "px"; stage.style.height = sh.toFixed(1) + "px";
    stage.style.left = left.toFixed(1) + "px"; stage.style.top = top.toFixed(1) + "px";
    lastKey = "";
    computePiles();
    if (M) placeLabels();
    if (layOn()) layLayout();
    if (M) update(true);
  }

  const pct = (v, total) => (v / 100) * total;
  const PILE_RX = 52, PERSPECTIVE = 1100;
  const T0 = () => (M && M.tray) || { x: 66, y: 74, w: 16, h: 10, rimY: 76, floorY: 83 };

  /** Where every folder ends up: in the tray (stacked a little higher each time, ending above the rim) or, once it is heaped, on the counter. */
  function computePiles() {
    return;
    const t = T0(), fr = (M.folder && M.folder.ratio) || 1.52;
    const trayCx = t.x + t.w / 2;
    const wP = t.w * .88;                                          // folder width in the tray, % of stage width
    const hPpx = pct(wP, sw) / fr;                                 // its (unfolded) height in px
    const proj = hPpx * Math.cos(PILE_RX * Math.PI / 180);         // its height when it lies in the tray (foreshortened)
    const floorPx = pct(t.floorY, sh), rimPx = pct(t.rimY, sh);
    const lift = Math.max(sh * .006, (floorPx - rimPx) / 2.6);     // a folder lies this much higher than the one before; the 3rd reaches the rim
    const spill = M.tray && M.tray.spill ? M.tray.spill : { x: t.x + t.w * .9, y: t.rimY + 1, w: 18, h: Math.max(5, (100 - t.rimY) * .3) };
    const MAXH = 5;                                                // levels 0..4 are heaped in the tray (3 and 4 above the rim); the rest spill
    pileGeo = projects.map((p, k) => {
      const r = seeded(hash(p.id + ":" + k));
      const g = { k, wP, rx: PILE_RX, spill: k >= MAXH };
      if (!g.spill) {
        g.cx = pct(trayCx + (r() - .5) * t.w * .1, sw); g.rot = (r() - .5) * 12;
        g.bottom = floorPx - k * lift;
        g.top = g.bottom - proj;
        g.hover = Math.min(g.bottom, rimPx - sh * .004);
      } else {
        const j = k - MAXH;                                          // overflow lies to the left of the tray (the crab sits on the right and must stay free)
        const zx = Math.min(spill.w, Math.max(14, (t.x - 4) - spill.x));
        g.cx = pct(spill.x + zx * (.12 + .76 * ((j * .618 + r() * .3) % 1)), sw); g.rot = (r() - .5) * 90;
        g.bottom = pct(spill.y + spill.h * (.3 + .6 * ((j * .37 + r() * .3) % 1)), sh);
        g.top = g.bottom - proj;
        g.hover = pct(t.rimY, sh) - lift * 3.2;
        g.hcx = pct(trayCx, sw);
      }
      g.proj = proj; g.wPpx = pct(wP, sw);
      return g;
    });
    piles.forEach((e, k) => {
      e._v = -1;
      const to = pileGeo[k] && pileGeo[k].spill ? L.spill : L.trayU;
      if (e.parentNode !== to) to.appendChild(e);
    });
  }

  const css3 = (cx, top, rot, rx, ry, s) =>
    "translate3d(" + cx.toFixed(1) + "px," + top.toFixed(1) + "px,0) perspective(" + PERSPECTIVE + "px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) rotate(" + rot.toFixed(2) + "deg) scale(" + s.toFixed(4) + ")";

  /* the 3x3 projective map of a w x h rectangle onto four corners (tl, tr, br, bl), as a CSS matrix3d */
  function homography(w, h, c) {
    const [x0, y0] = c[0], [x1, y1] = c[1], [x2, y2] = c[2], [x3, y3] = c[3];
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
    const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
    const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
    const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1];
    return "matrix3d(" + m.map((v) => v.toFixed(6)).join(",") + ")";
  }
  /* The label (logo + name) on the painted folder of a pose. It is a child of that pose, so it is on the folder whenever the picture shows: nothing
     fades it in. Every pose with a folder is labelled ahead of time for the next project that will use it. */
  function labelEl(p) {
    const lab = el("div", "hl-fl"); lab.appendChild(logoEl(p));
    const nm = el("span", "hl-nm", p.name); nm.style.setProperty("--nf", String(clamp(Math.min(10 / Math.max(p.name.length, 10), 6.5 / Math.max(...p.name.split(/[\s-]+/).map((w) => w.length), 1)), .4, 1))); lab.appendChild(nm);
    return lab;
  }
  const usesPose = (k, name) => giveFor(k) === name || seqFor(k).includes(name);
  function labelPoses(k, wanted) {
    Object.keys(poses).forEach((name) => {
      const po = poses[name]; if (!po.lab || (po === curPose && name !== wanted)) return;      // still on screen for the project before: leave it alone
      let j = -1;
      for (let q = Math.max(0, k); q < projects.length && j < 0; q++) if (usesPose(q, name)) j = q;
      for (let q = Math.min(k, projects.length) - 1; q >= 0 && j < 0; q--) if (usesPose(q, name)) j = q;
      if (j < 0 || po.labK === j) return;
      po.labK = j; po.lab.textContent = ""; po.lab.appendChild(labelEl(projects[j]));
    });
  }
  function placeLabels() {
    Object.keys(poses).forEach((name) => {
      const po = poses[name]; if (!po.lab) return;
      const Q = po.def.quad.map((c) => [pct(c[0], sw), pct(c[1], sh)]);
      const w = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), h = w / ((M.folder && M.folder.ratio) || 1.52), st = po.lab.style;
      st.width = w.toFixed(1) + "px"; st.height = h.toFixed(1) + "px"; st.fontSize = (w * .05).toFixed(2) + "px"; st.transform = homography(w, h, Q);
    });
  }

  const img = (src, cls) => { const i = new Image(); i.className = "hl-img" + (cls ? " " + cls : ""); i.alt = ""; i.decoding = "async"; i.draggable = false; i._src = src; return i; };
  const load = (i) => new Promise((done) => { if (!i._src || i.src) return done(); i.src = i._src; (i.decode ? i.decode() : Promise.resolve()).then(done, done); });
  const layer = (cls) => { const d = el("div", "hl-l " + cls); stage.appendChild(d); return d; };

  /* the order poses are fetched in: the opening pose, then the ones the scroll reaches first */
  /* what he does while he looks for the next project: a pocket, or the wallet (pat, open the coat, hold it, take the folder out) */
  const SEQS = [["idle", "pocket-li"], ["wallet-pat", "wallet-open", "wallet", "wallet-out"], ["idle", "pocket-pr"], ["idle", "pocket-pl"]];
  const seqFor = (k) => SEQS[k % SEQS.length];
  const searchFor = (k, t) => { const q = seqFor(k); return q[Math.min(q.length - 1, Math.floor(Math.max(0, t || 0) / PHASES.search * q.length))]; };
  const giveFor = (k) => ["give-a", "give-b", "give-c", "give-d"][k % 4];

  function buildScene(m) {
    M = m;
    stage.textContent = "";
    Object.keys(poses).forEach((n) => delete poses[n]);
    curPose = null; trayIdx = -1;
    const st = m.stage || { w: 1337, h: 1176 };
    stage.style.aspectRatio = st.w + " / " + st.h;
    stage.appendChild(el("div", "hl-foot")); stage.appendChild(el("div", "hl-topfade")); stage.appendChild(el("div", "hl-offx"));
    const plate = img(BASE + m.plate + "?v=" + V, "hl-plate"); plate.style.position = "absolute"; plate.dataset.layer = "plate"; stage.appendChild(plate);
    L.posesB = layer("hl-posesB"); L.trayU = layer("hl-trayU");
    const front = img(BASE + m.front + "?v=" + V, "hl-front"); front.style.position = "absolute"; front.dataset.layer = "front"; stage.appendChild(front);
    L.trays = layer("hl-trays"); L.posesF = layer("hl-posesF");
    // the tray as painted pictures: empty (the plate itself), then more and more folders, the last one overflowing; they replace the area of the plate
    trayImgs = [];
    const ts = m.trayStates;
    if (ts && ts.files && ts.files.length) {
      ts.files.slice(0, projects.length < 4 ? projects.length : ts.files.length).forEach((f, i) => {      // only the states this many projects can reach
        const im = img(BASE + f + "?v=" + V, "hl-ts"); im.style.cssText = "position:absolute;left:" + ts.box.x + "%;top:" + ts.box.y + "%;width:" + ts.box.w + "%;height:" + ts.box.h + "%;opacity:0";
        im.loading = "eager"; L.trays.appendChild(im); trayImgs.push(im);
        near.then(roomIn).then(() => pause(i * 200)).then(() => { im.src = im._src; });
      });
    }
    const officer = img(BASE + m.officer + "?v=" + V, "hl-officer"); officer.style.position = "absolute"; stage.appendChild(officer);
    // the lantern and the fluorescent tube flicker: small plain overlays (opacity only); positions in stage %, overridable from the manifest
    const gl = m.glow || { x: 82.8, y: 25.5, r: 7 };
    const g = el("div", "hl-glow"); g.style.cssText = "left:" + (gl.x - gl.r) + "%;top:" + (gl.y - gl.r * ar) + "%;width:" + (2 * gl.r) + "%;height:" + (2 * gl.r * ar) + "%";
    stage.appendChild(g);
    const tb = m.tube || { x: 45.5, y: 4.6, w: 31, h: 3.4 };
    const tu = el("div", "hl-tube"); tu.style.cssText = "left:" + tb.x + "%;top:" + tb.y + "%;width:" + tb.w + "%;height:" + tb.h + "%";
    stage.appendChild(tu);
    Object.keys(m.poses || {}).forEach((name) => {
      const def = m.poses[name], d = el("div", "hl-pl"), i = img(BASE + def.file + "?v=" + V);
      if (def.crop) i.style.cssText = "position:absolute;left:" + def.crop[0] + "%;top:" + def.crop[1] + "%;width:" + def.crop[2] + "%;height:" + def.crop[3] + "%";      // the picture is only as big as he is, not as the stage: a third of the memory
      d.appendChild(i);
      let lab = null;
      if (def.quad) { lab = el("div", "hl-onfolder"); if (def.labTop != null) lab.style.setProperty("--lt", def.labTop + "%"); d.appendChild(lab); }
      (def.front ? L.posesF : L.posesB).appendChild(d);
      poses[name] = { name, def, el: d, img: i, ok: false, lab, labK: -1 };
    });
    layoutStage();

    // fetch order: the room first (so something shows), then idle, then the poses in the order the scroll uses them
    const wantOrder = ["idle"];
    projects.forEach((p, k) => { wantOrder.push(...seqFor(k), giveFor(k)); });
    const uniq = [...new Set(wantOrder)].filter((n) => poses[n]);
    // nothing of the Haul is fetched or decoded until the section is within a few screens: every pose is a 1337 x 1176 picture (about 6 MB decoded), and
    // holding all of them while the visitor is still at the top of the page made phones run short of memory (black bands where tiles could not be drawn)
    const showRoom = () => Promise.all([load(plate), load(front), deskMode ? 0 : load(officer)]).then(() => { stage.classList.add("is-in"); });      // at the desk the officer is a picture of his own
    if (picsOn) showRoom(); else pics.push([{ set src(v) { showRoom(); } }, ""]);
    near.then(roomIn).then(() => {
      picsGo();
      const queue = uniq.slice();
      const lane = async () => { while (queue.length) { const n = queue.shift(), po = poses[n]; await load(po.img); po.ok = true; update(true); } };
      Promise.all([lane(), lane(), lane()]).then(() => mountCrew(m));
    });
    layAttach();
  }

  /* the crew behind the glass: script and css come after his poses */
  let crewP = null;
  function mountCrew(m) {
    crewP = crewP || new Promise((ok, no) => {
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/haul-crew.css?v=" + V;
      const sc = document.createElement("script"); sc.src = "js/haul-crew.js?v=" + V;
      let n = 0; const one = () => { if (++n === 2) ok(); };
      l.onload = sc.onload = one; l.onerror = sc.onerror = no;
      document.head.appendChild(l); document.head.appendChild(sc);
    });
    crewP.then(() => { if (M === m && stage.contains(L.trays)) window.HaulCrew.mount(stage, m); }).catch((e) => { crewP = null; console.error(e); });
  }

  /* ---- choreography: (exhibit index, how far into it) -> scene ---- */
  const applyPose = (name) => {
    let po = poses[name];
    if (po && !po.ok) po = curPose && curPose.ok ? curPose : poses.idle && poses.idle.ok ? poses.idle : null;   // a pose whose picture has not arrived waits
    if (!po || po === curPose) return;
    if (curPose) curPose.el.classList.remove("on");
    po.el.classList.add("on");
    curPose = po;
  };
  /* pace: on desktop a pose stays up for at least this long; if the scroll has moved on, the latest pose wanted wins when the time is up */
  const DWELL = 760;
  let poseChg = 0, poseWant = "", poseTimer = 0;
  const setPose = (name) => {
    poseWant = name;
    const cur = curPose ? curPose.name : "";
    if (name === cur) { if (poseTimer) { clearTimeout(poseTimer); poseTimer = 0; } return; }
    const now = performance.now();
    if (!cur || mobileQ.matches || calm() || now - poseChg >= DWELL) { if (poseTimer) { clearTimeout(poseTimer); poseTimer = 0; } poseChg = now; applyPose(name); return; }
    if (!poseTimer) poseTimer = setTimeout(() => { poseTimer = 0; poseChg = performance.now(); applyPose(poseWant); update(true); }, DWELL - (now - poseChg));
  };

  const heldTill = (k) => (k < projects.length - 1 ? SWAP : 1.01);      // the last project is held until the closing page
  function applyScene(i, t, pos) {
    const n = projects.length;
    const k = i >= 1 && i <= n ? i - 1 : -1;
    const landedAll = i > n;                       // the closing exhibit: everything is in the tray
    const quiet = calm();
    let pose = "idle";
    if (k >= 0) {
      if (t < PHASES.search) pose = searchFor(k, t);
      else if (t < heldTill(k)) pose = giveFor(k);      // he keeps holding the folder out while it is scanned, typed and shown; it goes into the tray when the screen asks for the next one
      else pose = "idle";
    }
    labelPoses(i < 1 ? 0 : i - 1, pose);
    setPose(pose);

    // ---- the tray: which painted state it is in (no flying folder: he hands it over, it is simply in the tray afterwards) ----
    if (trayImgs.length) {
      const nP = projects.length, landed = landedAll ? nP : k >= 0 ? k + (t >= heldTill(k) ? 1 : 0) : 0;
      const S = trayImgs.length;                                    // pictures 1..S: the last one is the overflow; a few projects do not fill the tray
      const idx = nP < 4 ? landed : landed <= 0 ? 0 : landed >= nP ? S : Math.max(1, Math.min(S - 1, Math.round(landed * S / nP)));
      if (idx !== trayIdx) {
        trayIdx = idx;
        trayImgs.forEach((im, i) => { im.style.opacity = i < idx ? "1" : "0"; im.style.transitionDuration = quiet ? "0s" : ""; });
      }
    }

    // ---- his body language: a small wobble while he searches, a lean when he reaches out ----
    if (curPose) {
      let r = 0, x = 0, y = 0;
      if (false && !quiet && k >= 0 && !curPose.name.startsWith("give")) {
        const w = t < PHASES.search ? 1 : t < PHASES.emerge ? .45 : t < PHASES.hold ? .18 : 0;
        const big = .8;
        r = Math.sin(pos * .075) * 1.15 * w * big;
        x = Math.sin(pos * .05 + 1) * sw * .0025 * w * big;
        y = Math.abs(Math.sin(pos * .06)) * -sh * .0022 * w * big;
      }
      const tr = r || x || y ? "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) rotate(" + r.toFixed(2) + "deg)" : "";
      if (curPose._w !== tr) { curPose._w = tr; curPose.el.style.transform = tr; }
    }
  }

  /* ======================================================================
     The frame: paper position, progress, and the scene for it
     ====================================================================== */
  function update(force) {
    tick = false;
    if (!exes.length) return;
    const top = track.getBoundingClientRect().top;
    if (!force && ranOnce && ((top > innerHeight * 1.6 && lastShift === 0) || (top + track.offsetHeight < -innerHeight * .6 && lastShift === maxShift))) return;   // far above / below: nothing can have changed
    ranOnce = true;
    const shift = clamp(-top, 0, maxShift);
    lastShift = shift;
    const p = maxShift ? shift / maxShift : 0;
    if (deskMode) {                              // the column on the monitor creeps along, exhibit by exhibit, whatever the scroll speed
      // no scrolling inside the monitor: it shows the page of the exhibit the scroll is in; the swap happens while the prompt covers the screen
      let jj = 0; for (let q = 0; q < tops.length; q++) if (tops[q] <= shift + readLine) jj = q;
      const off = clamp(ftops[jj] || 0, 0, Math.max(0, flowH - monH));
      flow.style.setProperty("transform", "translate3d(0," + (-off).toFixed(1) + "px,0)", "important");
      if (jj !== shownJ) { shownJ = jj; exes.forEach((e, q) => { e.style.visibility = q === jj ? "" : "hidden"; }); }   // only the page on the screen: the next one must not peek in at the bottom
    }
    if (prog) prog.style.setProperty("--p", p.toFixed(4));
    if (deskSb) deskSb.style.setProperty("--p", p.toFixed(4));
    const pos = shift + readLine;
    let i = 0;
    for (let j = 0; j < tops.length; j++) if (tops[j] <= pos) i = j;
    const t = clamp01((pos - tops[i]) / span);
    if (curCard !== i) { exes.forEach((e, j) => e.classList.toggle("act", j === i)); curCard = i; }
    (exes[i]._rv || []).forEach((n) => { const on = i === exes.length - 1 || i === 0 ? t >= +n.dataset.at * .3 : t >= +n.dataset.at; if (n._on !== on) { n._on = on; n.classList.toggle("on", on); } });
    monitorFx(i, t);
    if (!M) return;
    // a project's choreography takes `span` of scroll; after that the scene rests until the next exhibit
    const key = i + ":" + Math.round(t * 800) + ":" + (calm() ? 0 : Math.round(pos / 3));
    if (key === lastKey && !force) return;
    lastKey = key;
    root.dataset.step = i + ":" + t.toFixed(2);
    applyScene(i, t, pos);
  }
  const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(() => update(false)); } };
  // the address bar showing/hiding fires resize on a phone: only a real change of the pin / monitor size re-measures (measure() is ~300ms of forced layout in desk mode)
  const onResize = () => { if (innerWidth !== winW || sceneH() !== vh || Math.abs(win.clientHeight - (deskMode ? monH : winH)) > 2) measure(); else layoutStage(); };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize);
  addEventListener("haul:measure", measureSoon);      // js/haul-xp.js has put the text into its window
  addEventListener("orientationchange", () => setTimeout(measure, 120));
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (flow.offsetHeight) measureSoon(); }).observe(flow);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureSoon);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => { fontN++; measureSoon(); });
  if (mobileQ.addEventListener) mobileQ.addEventListener("change", measure);

  /* ======================================================================
     Building: data + manifest, then the paper and the scene
     ====================================================================== */
  let manifest = null, manifestTried = false, data = null;
  const rebuild = () => {
    const d = data || readData();
    const list = projectsOf(d);
    const sig = JSON.stringify(list.map((p) => [p.id, p.name, p.url, p.note, p.summary, p.logo, p.tags]));
    if (sig === sigNow) return;
    sigNow = sig; projects = list;
    buildPaper(list, d);
    if (manifest) buildScene(manifest);
    curK = -1; lastKey = ""; curCard = -1; fitKey = "";
    measure();
  };
  addEventListener("resume:data", (e) => { data = (e && e.detail) || data; rebuild(); });
  rebuild();

  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    if (!document.querySelector('link[href*="fonts-work.css"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/fonts-work.css?v=" + V; document.head.appendChild(l); }
    root.classList.add("hl-go"); if (goDesk) { goDesk(); goDesk = null; }
    const pm = mobileQ.matches ? "paper-m" : "paper-d";
    const pi = new Image(); pi.onload = pi.onerror = () => { root.classList.add("hl-paper-on"); measureSoon(); }; pi.src = "assets/work/" + pm + ".webp?v=" + V;
    wrap.querySelectorAll("img[data-src]").forEach((i) => { i.src = i.dataset.src; });
    if (!manifestTried) {
      manifestTried = true;
      fetch(BASE + "manifest.json?v=" + V).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((m) => {
        manifest = m; buildScene(m); measureSoon(); }).catch(() => { /* no scene yet: the paper still works */ });
    }
  };
  const go = () => idleCb(start, { timeout: 1800 });
  window.__shown.then(go);
  const onNear = () => {
    if (started) return removeEventListener("scroll", onNear);
    if (scrollY > 40 && root.getBoundingClientRect().top < innerHeight * 2) { removeEventListener("scroll", onNear); start(); }
  };
  addEventListener("scroll", onNear, { passive: true });

  /* off screen = frozen: the animations (breathing, lantern) pause, nothing restyles */
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((es) => es.forEach((e) => root.classList.toggle("idle", !e.isIntersecting)), { rootMargin: "60px 0px 60px 0px" }).observe(root);
  }
})();
