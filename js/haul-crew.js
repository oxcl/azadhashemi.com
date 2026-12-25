/* THE HAUL - crew easter egg.
   window.HaulCrew = { mount(stageEl, manifest), open(id), close() }
   - hover/focus a mascot behind the glass => it is un-faded and glows (clipped copy of the plate, drawn above the plate, below the man)
   - click / tap / Enter => anime-style character intro (full viewport)
   Hit testing is done from pointer coordinates (point in polygon) minus the man's/officer's opaque pixels, so the man always wins. */
(() => {
  "use strict";
  if (window.HaulCrew) return;

  const me = document.currentScript;
  const VQ = (() => { try { return (new URL(me.src, document.baseURI).search.match(/[?&](v=[^&]+)/) || [])[1] || ""; } catch (e) { return ""; } })();
  const vq = (u) => (VQ && u.indexOf("?") < 0 ? u + "?" + VQ : u);
  const BASE = (() => { try { return new URL("assets/haul/", document.baseURI).href; } catch (e) { return "assets/haul/"; } })();
  const reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const NS = "http://www.w3.org/2000/svg";

  let extra = null, extraP = null;
  const loadExtra = () => extraP || (extraP = fetch(vq(BASE + "crew-extra.json")).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => (extra = j || {})));

  let cur = null; // mounted instance

  /* ---------------- geometry ---------------- */
  const inPoly = (p, x, y) => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const bbox = (p) => {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    p.forEach(([x, y]) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); });
    return { x: a, y: b, w: c - a, h: d - b, cx: (a + c) / 2, cy: (b + d) / 2 };
  };
  const el = (tag, cls, attrs) => { const e = document.createElement(tag); if (cls) e.className = cls; if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  /* ---------------- stage layer ---------------- */
  function mount(stage, manifest) {
    if (!stage || !manifest || !manifest.crew || !manifest.crew.length) return;
    if (stage.__hc) stage.__hc.destroy();
    const inst = new Crew(stage, manifest);
    stage.__hc = inst; cur = inst;
    return inst;
  }

  function Crew(stage, m) {
    const self = this;
    const crew = m.crew.filter((c) => c.poly && c.poly.length > 2);
    const low = el("div", "haul-crew", { role: "group", "aria-label": "Crew behind the glass" });
    const top = el("div", "haul-crew-top", { "aria-hidden": "true" });
    const frontUrl = m.front ? vq(BASE + m.front) : "";
    const items = new Map();
    let dwell = 0, hover = null, destroyed = false, mask = null, io = null, down = null;
    const cleanups = [];
    const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanups.push(() => t.removeEventListener(ev, fn, o)); };

    /* z-order: low layer right after the plate, top layer right after the counter strip, when B tags them; otherwise z-index vars decide */
    const plateEl = stage.querySelector("[data-layer=plate], .haul-plate");
    const frontEl = stage.querySelector("[data-layer=front], .haul-front");
    if (plateEl && plateEl.parentNode === stage) stage.insertBefore(low, plateEl.nextSibling); else stage.insertBefore(low, stage.firstChild);
    if (frontEl && frontEl.parentNode === stage) stage.insertBefore(top, frontEl.nextSibling); else stage.appendChild(top);

    crew.forEach((c) => {
      const b = bbox(c.poly);
      if (c.box) { b.x = c.box[0]; b.y = c.box[1]; b.w = c.box[2]; b.h = c.box[3]; }
      const rel = c.poly.map(([x, y]) => ((x - b.x) / b.w * 100).toFixed(2) + "% " + ((y - b.y) / b.h * 100).toFixed(2) + "%").join(",");
      const onFront = !!frontUrl && (c.id === "rust" || c.front === true);
      const hl = el("div", "hc-hl"); const inner = el("i");      // the lit character with its glow, baked into one image (the glow is kept off whoever stands next to it)
      hl.style.cssText = "left:" + c.hl[0] + "%;top:" + c.hl[1] + "%;width:" + c.hl[2] + "%;height:" + c.hl[3] + "%";
      hl.appendChild(inner); (onFront ? top : low).appendChild(hl);
      const btn = el("button", "hc-btn", { type: "button", "aria-label": "Meet " + c.name, tabindex: "0" });
      btn.style.cssText = "left:" + b.x + "%;top:" + b.y + "%;width:" + b.w + "%;height:" + b.h + "%;clip-path:polygon(" + rel + ")";
      low.appendChild(btn);
      const it = { c, b, hl, btn, lit: () => { it.lit = () => {}; inner.style.cssText = "background:url(" + vq(BASE + "crew/hl/" + c.id + ".webp") + ") 0 0/100% 100% no-repeat"; } };      // lit(): the glow picture, fetched when a mouse first moves over the booth
      items.set(c.id, it);
      on(btn, "focus", () => { if (btn.matches(":focus-visible")) setHover(c.id); });
      on(btn, "blur", () => { if (hover === c.id) setHover(null); });
      on(btn, "click", () => open(c.id, btn));
      if (c.id === "gnu" && c.smoke) {
        const s = el("div", "hc-smoke"); s.style.cssText = "left:" + c.smoke.x + "%;top:" + c.smoke.y + "%";
        s.innerHTML = "<s></s><s></s><s></s>"; low.appendChild(s);
      }
    });

    function setHover(id) {
      if (hover === id) return;
      if (hover) { const o = items.get(hover); o.hl.classList.remove("on"); }
      hover = id;
      if (id) { items.get(id).lit(); items.get(id).hl.classList.add("on"); }
      stage.classList.toggle("hc-hover", !!id && !!hoverPointer);
      clearTimeout(dwell); if (id) dwell = setTimeout(() => warm(id), 140);      // only when the mouse rests on someone, not when it passes by
    }
    let hoverPointer = false;

    /* opaque pixels of the man / the officer, sampled on a tiny canvas: crew hit areas are dead there */
    const maskSrc = [];
    const poses = m.poses || {};
    if (poses.idle && poses.idle.file) maskSrc.push([poses.idle.file, poses.idle.crop]);
    if (m.officer && !document.querySelector(".hl-desk-mode")) maskSrc.push([m.officer]);
    const MW = 120, MH = Math.round(120 * ((m.stage && m.stage.h) || 1) / ((m.stage && m.stage.w) || 1));
    const layersLoaded = [];
    maskSrc.forEach(([f, c = [0, 0, 100, 100]]) => {
      const take = (im) => {
        if (destroyed) return;
        try {
          const cv = document.createElement("canvas"); cv.width = MW; cv.height = MH;
          const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(im, c[0] / 100 * MW, c[1] / 100 * MH, c[2] / 100 * MW, c[3] / 100 * MH);
          const d = cx.getImageData(0, 0, MW, MH).data; const a = new Uint8Array(MW * MH);
          for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
          layersLoaded.push(a);
          const u = new Uint8Array(MW * MH);
          layersLoaded.forEach((l) => { for (let i = 0; i < u.length; i++) if (l[i] > u[i]) u[i] = l[i]; });
          mask = u;
        } catch (e) { /* tainted or unsupported: no mask */ }
      };
      const old = () => { const im = new Image(); im.onload = () => take(im); im.src = vq(BASE + f); };
      if (window.createImageBitmap) fetch(vq(BASE + f)).then((r) => r.blob()).then((b) => createImageBitmap(b)).then(take).catch(old); else old();      // decoded off the main thread: no hitch while scrolling
    });
    const solid = (x, y) => {
      if (!mask) return false;
      const ix = Math.min(MW - 1, Math.max(0, Math.floor(x / 100 * MW))), iy = Math.min(MH - 1, Math.max(0, Math.floor(y / 100 * MH)));
      return mask[iy * MW + ix] > 110;
    };

    function hitAt(cx, cy, tap) {
      const r = stage.getBoundingClientRect();
      if (!r.width || cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
      const x = (cx - r.left) / r.width * 100, y = (cy - r.top) / r.height * 100;
      if (solid(x, y)) return null;
      let best = null;
      items.forEach((it) => { if (it.b.x <= x && x <= it.b.x + it.b.w && it.b.y <= y && y <= it.b.y + it.b.h && inPoly(it.c.poly, x, y)) best = it; });
      if (best || !tap) return best && best.c.id;
      /* finger tolerance: a tap close to a small character (centre within ~26 px) counts */
      let bd = 26;
      items.forEach((it) => {
        const dx = (it.b.cx - x) / 100 * r.width, dy = (it.b.cy - y) / 100 * r.height;
        const hw = it.b.w / 200 * r.width, hh = it.b.h / 200 * r.height;
        const d = Math.hypot(Math.max(0, Math.abs(dx) - hw), Math.max(0, Math.abs(dy) - hh));
        if (d < bd) { bd = d; best = it; }
      });
      return best && best.c.id;
    }

    let raf = 0, lx = 0, ly = 0;
    on(stage, "pointermove", (e) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      lx = e.clientX; ly = e.clientY; if (!hoverPointer) items.forEach((it) => it.lit()); hoverPointer = true;
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; const id = hitAt(lx, ly, false); setHover(id || null); stage.classList.toggle("hc-hover", !!id); });
    }, { passive: true });
    on(stage, "pointerleave", () => { hoverPointer = false; stage.classList.remove("hc-hover"); if (!document.activeElement || !document.activeElement.classList || !document.activeElement.classList.contains("hc-btn")) setHover(null); });
    on(stage, "pointerdown", (e) => { const id = hitAt(e.clientX, e.clientY, e.pointerType === "touch"); if (id) { warm(id); loadIntro().catch(() => {}); } down = { x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType }; });
    on(stage, "pointercancel", () => { down = null; });
    on(stage, "pointerup", (e) => {
      const d = down; down = null;
      if (!d || e.button > 0) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.t > 600) return;
      const id = hitAt(e.clientX, e.clientY, e.pointerType === "touch");
      if (id) { e.preventDefault && e.cancelable && e.preventDefault(); open(id, items.get(id).btn); }
    });

    /* gnu smoke etc. only run while the stage is on screen */
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(([en]) => { const off = !en.isIntersecting; if (!off) (window.requestIdleCallback || setTimeout)(() => loadIntro().catch(() => {})); low.classList.toggle("hc-off", off); top.classList.toggle("hc-off", off); }, { rootMargin: "80px 0px" });
      io.observe(stage);
    }

    this.items = items;
    this.manifest = m;
    this.open = (id) => open(id, null);
    this.destroy = () => {
      destroyed = true; cleanups.forEach((f) => f()); if (io) io.disconnect(); if (raf) cancelAnimationFrame(raf);
      low.remove(); top.remove(); stage.classList.remove("hc-hover"); if (stage.__hc === self) stage.__hc = null; if (cur === self) cur = null;
      if (api.closeIntro) api.closeIntro(true);
    };
    function open(id, from) { const it = items.get(id) || [...items.values()].find((i) => i.c.id === id); if (it) { warm(it.c.id); loadIntro().then(() => api.intro(it.c, from), () => {}); } }
    loadExtra();
  }

  /* ---------------- image warm-up ---------------- */
  const warmed = {};
  function posesOf(c) {
    const x = (extra && extra[c.id] && extra[c.id].poses) || null;
    const list = x || (c.poses && c.poses.length ? c.poses : [c.portrait]);
    return list.map((f) => vq(/^(https?:)?\/\//.test(f) || f[0] === "/" ? f : BASE + f));
  }
  function warm(id) {
    if (warmed[id]) return; warmed[id] = 1;
    loadExtra().then(() => { const it = cur && cur.items.get(id); if (it) posesOf(it.c).slice(0, 1).forEach((u) => { const i = new Image(); i.decoding = "async"; i.src = u; }); });
    ensureFonts();
  }
  let fontsP = null;
  function ensureFonts() {
    if (fontsP) return fontsP;
    if (!document.querySelector('link[href*="fonts-work.css"]')) {
      const l = el("link"); l.rel = "stylesheet"; l.href = new URL("css/fonts-work.css", document.baseURI).href + (VQ ? "?" + VQ : ""); document.head.appendChild(l);
    }
    const f = document.fonts && document.fonts.load ? ["400 1em \"Caveat Brush\"", "400 1em \"Permanent Marker\"", "700 1em \"Caveat\""].map((s) => document.fonts.load(s, "Aa").catch(() => {})) : [];
    return (fontsP = Promise.race([Promise.all(f), new Promise((r) => setTimeout(r, 900))]));
  }

  /* the intro (full-screen introduction of a character) is a file of its own: fetched when the booth is on the screen and the browser is idle, or on the first tap.
     If it does not arrive it is tried again once, and again on the next tap. */
  let introP = null;
  const introOnce = () => new Promise((ok, no) => { const s = document.createElement("script"); s.src = "js/haul-crew-intro.js" + (VQ ? "?" + VQ : ""); s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.appendChild(s); });
  const loadIntro = () => introP || (introP = introOnce().catch(() => new Promise((r) => setTimeout(r, 600)).then(introOnce)).catch((e) => { introP = null; throw e; }));
  const api = window.HaulCrew = { mount, open: (id) => { if (cur) cur.open(id); }, close: () => { if (api.closeNow) api.closeNow(); }, _: { reduce, BASE, el, posesOf, loadExtra, ensureFonts, get extra() { return extra; } } };
})();
