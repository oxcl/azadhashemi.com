/* The descent (the evidence wall between the collage and the room). See the .desc section in index.html and css/descent.css.
   It sets --sy (how far the section has been scrolled, px) for the parallax of the far / near layers, reveals the things on the
   wall as they come into view, draws the red string as you scroll, and fetches the pictures when the section is near.
   It also copies the room's --seam onto the descent's last layer (--sm) so the two always meet in the same colours (see .d-bot in css/descent.css).
   Pictures are fetched late and by distance: not before the page itself has loaded (unless the section is already on screen), then only
   what is within a screen of the viewport, at low priority, and the phone gets the smaller pictures where there are any (data-src-m).
   The page scrolls normally; nothing here moves the scroll. */
(() => {
  "use strict";
  const d = document.getElementById("desc");
  if (!d) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mob = () => matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)").matches;
  const strings = () => [...d.querySelectorAll((mob() ? ".str-m" : ".str-d") + " .sm-p")];
  const far = d.querySelector(".d-far"), near = d.querySelector(".d-near"), bot = d.querySelector(".d-bot");
  const pin = document.querySelector(".work-pin");
  // the veil on the top of the room (css/descent.css, .d-veil)
  const work = document.getElementById("work");
  let veil = null;
  if (work) { veil = document.createElement("i"); veil.className = "d-veil"; veil.setAttribute("aria-hidden", "true"); veil.innerHTML = "<b></b>"; work.insertBefore(veil, work.firstChild); }
  let tick = false, on = false, strs = [], sm = "", gate = false;

  const draw = (sy, vh) => {
    // a string is drawn from its top to its bottom as the bottom of the screen passes down along it
    const H = d.offsetHeight, reach = sy + vh * .92;
    strs.forEach((p) => {
      const y0 = +p.dataset.y0 * H, y1 = +p.dataset.y1 * H;
      const t = 1 || reduce ? 1 : Math.min(1, Math.max(0, (reach - y0) / Math.max(1, y1 - y0 + vh * .25)));
      p.style.strokeDashoffset = (1 - t).toFixed(4);
    });
  };

  /* ---- the rig (phones): every thing on the wall sits at its own depth, so as you scroll each one slides a little against the others, its
          pins ride on it and the red string between pins is redrawn every frame. Only 'translate' of ~10 elements and the d of ~8 paths change per
          frame (no layout, no filters), so it stays on the compositor's side of the budget. ---- */
  const rig = { on: false, items: [], pins: [], chains: [], top: 0, dirty: false };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const buildRig = () => {
    rig.on = false;
    if (!mob() || reduce) return;
    const mid = d.querySelector(".d-mid"); if (!mid) return;
    const its = [...d.querySelectorAll(".it[data-k]")].filter((e) => e.offsetParent !== null);
    rig.items = its.map((e) => ({ e, id: e.id, k: +e.dataset.k, cy: e.offsetTop + e.offsetHeight / 2, off: 0 }));
    const byId = new Map(rig.items.map((o) => [o.id, o]));
    const f = mid.offsetWidth / 390;
    rig.pins = [...d.querySelectorAll(".pin.pm")].map((p) => ({ p, o: byId.get(p.dataset.for), id: p.dataset.pid, x: +p.dataset.x * f, y: +p.dataset.y * f, off: 0 }));
    const byPid = new Map(rig.pins.map((q) => [q.id, q]));
    const spare = [...d.querySelectorAll(".cord")];        // kept across rebuilds: a new cord would fade in again
    let ci = 0;
    rig.chains = [...d.querySelectorAll(".str-m g[data-c]")].map((g) => {
      const pts = g.dataset.c.split(",").map((i) => byPid.get(i)).filter(Boolean), segs = [];
      for (let i = 1; i < pts.length; i++) for (let h = 0; h < 1; h++) { let n = spare[ci++]; if (n) n._k = ""; else { n = document.createElement("i"); n.className = "cord"; n.setAttribute("aria-hidden", "true"); mid.appendChild(n); } segs.push(n); }
      return { pts, segs, last: "" };
    });
    spare.slice(ci).forEach((n) => n.remove());
    rig.dirty = true;
    rig.w = innerWidth;
    rig.top = d.getBoundingClientRect().top + scrollY;
    rig.on = rig.items.length > 0;
  };
  const rigTick = () => {
    if (!rig.on) return;
    const vh = innerHeight, rel = rig.top - scrollY;
    let moved = false;
    rig.items.forEach((o) => {
      const off = o.k * clamp(vh / 2 - (rel + o.cy), -vh, vh);
      if (Math.abs(off - o.off) > .15) { o.off = off; moved = true; o.e.style.translate = "-50% calc(-50% + " + off.toFixed(1) + "px)"; }
    });
    if (!moved && !rig.dirty) return;
    rig.dirty = false;
    rig.pins.forEach((q) => {      // pins sit on their paper's top layer (above the cords), so they are moved with it
      const off = q.o ? q.o.off : 0;
      if (Math.abs(off - q.off) > .15) { q.off = off; q.p.style.translate = "calc(var(--hx) * -1) calc(var(--hy) * -1 + " + off.toFixed(1) + "px)"; }
    });
    rig.chains.forEach((c) => {
      // a cord is one picture laid straight between two pins, like a string pulled tight; only 'transform' changes
      for (let i = 1; i < c.pts.length; i++) {
        const A = c.pts[i - 1], B = c.pts[i], ao = A.o ? A.o.off : 0, bo = B.o ? B.o.off : 0;
        const key = ao.toFixed(1) + "|" + bo.toFixed(1), n = c.segs[i - 1];
        if (n._k === key) continue;
        n._k = key;
        const x0 = A.x, y0 = A.y + ao, x1 = B.x, y1 = B.y + bo;
        n.style.transform = "translate(" + x0.toFixed(1) + "px," + y0.toFixed(1) + "px) rotate(" + Math.atan2(y1 - y0, x1 - x0).toFixed(4) + "rad) scaleX(" + (Math.hypot(x1 - x0, y1 - y0) / 100).toFixed(4) + ")";
        if (!n._on) { n._on = 1; n.classList.add("on"); }
      }
    });
  };
  const update = () => {
    tick = false;
    rigTick();
    const sy = scrollY - (rig.on ? rig.top : d.getBoundingClientRect().top + scrollY), v = sy.toFixed(1) + "px";
    // --sy only on the two layers that read it (on the whole section every one of its ~330 nodes would be restyled each frame); the far
    // layer is empty on a phone
    if (!mob() && far) far.style.setProperty("--sy", v);
    if (near) near.style.setProperty("--sy", v);
    const m = (pin && pin.style.getPropertyValue("--seam").trim()) || "0";
    if (m !== sm) { sm = m; if (bot) bot.style.setProperty("--sm", m); if (veil) veil.style.setProperty("--sm", m); }
    if (!mob()) draw(sy, innerHeight);
  };
  const onScroll = () => { if (on && !tick) { tick = true; requestAnimationFrame(update); } };
  addEventListener("scroll", onScroll, { passive: true });

  const fonts = () => {
    if (!document.querySelector('link[href*="fonts-work.css"]')) {
      const v = VER;
      const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/fonts-work.css" + (v ? "?v=" + v : "");
      document.head.appendChild(l);
    }
  };
  // an element's pictures; the ones that are not displayed at this size (the desktop-only things on a phone) are skipped
  const done = new Set();
  // phones get their own, smaller files (assets/desc2/m/*.avif, made from the ones named in the html)
  const SMALL = new Set("mb-arrest mb-nmost mb-nbook mb-nship mb-n600 mb-esp mb-bkeys mb-usb mb-vr mb-sc3 tape-a tape-d tape-b-m mtape-l tape-c-m edge-rim".split(" "));
  let avif = false;
  const small = (u) => { const m = /^(assets\/desc2\/)([\w-]+)\.webp(.*)$/.exec(u); return avif && m && mob() && SMALL.has(m[2]) ? m[1] + "m/" + m[2] + ".avif" + m[3] : u; };
  const fetchPic = (i) => { const u = (mob() && i.dataset.srcM) || i.dataset.src, s = small(u); if (s !== u) i.addEventListener("error", () => { i.src = u; }, { once: true }); i.src = s; };
  const load = (el) => (el.matches("img[data-src]") ? [el] : el.querySelectorAll("img[data-src]")).forEach((i) => {
    if (i.src || i.offsetParent === null) return;
    i.fetchPriority = "low";
    fetchPic(i);
    if (mob() && i.decode) i.decode().catch(() => {});      // decoded off the main thread now, not when it first scrolls into view
  });
  const pinsOf = (id) => d.querySelectorAll('.pin[data-for="' + id + '"]');
  const show = (e) => { e.classList.add("in"); if (e.id) pinsOf(e.id).forEach((p) => p.classList.add("in")); };
  const all = [...d.querySelectorAll(".it, .ct, .ci")];
  // the loading screen (main.js) asks for everything in this section up front and waits until it is decoded
  const VER = (/[?&]v=([^&]+)/.exec(document.querySelector('script[src*="descent.js"]').src) || [])[1] || "";
  window.__descWarm = async () => {
    avif = await window.__avif;
    const jobs = (document.fonts && document.fonts.load ? ['400 16px "Rock Salt"'].concat(mob() ? [] : ['700 16px "Caveat"']) : []).map((f) => document.fonts.load(f).catch(() => {}));
    d.querySelectorAll("img[data-src]").forEach((i) => {
      if (i.offsetParent === null) return;
      if (!i.src) { i.fetchPriority = "auto"; fetchPic(i); }
      jobs.push(new Promise((r) => { if (i.complete) r(); else { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); } }).then(() => (i.decode ? i.decode().catch(() => {}) : 0)));
    });
    ["cord", "edge-mask", "edge-rim", "paper-a"].forEach((n) => jobs.push(new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = small("assets/desc2/" + n + ".webp?v=" + VER); })));
    return Promise.all(jobs);
  };
  const first = () => { fonts(); load(d.querySelector(".d-seam")); load(near); load(d.querySelector(".d-pins")); };

  addEventListener("resize", () => { strs = strings(); if (innerWidth !== rig.w) { buildRig(); rigTick(); } onScroll(); if (gate) { if (on) first(); done.forEach(load); } }, { passive: true });
  strs = strings();

  all.forEach(show); d.querySelectorAll(".pin").forEach((p) => p.classList.add("in"));
  if (reduce || !("IntersectionObserver" in window)) all.forEach(show), d.querySelectorAll(".pin").forEach((p) => p.classList.add("in"));
  if (!("IntersectionObserver" in window)) { gate = true; fonts(); load(d); buildRig(); update(); return; }

  // the section is "near" a screen or so ahead; the pictures follow, nearest first (the observers report in page order, which is top down)
  const margin = "70% 0px 70% 0px";
  const sec = new IntersectionObserver((es) => es.forEach((e) => { on = e.isIntersecting; if (on) { if (gate) first(); update(); } }), { rootMargin: margin });
  const nearIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { done.add(e.target); load(e.target); nearIO.unobserve(e.target); } }), { rootMargin: margin });
  const open = () => { if (gate) return; gate = true; if (on) first(); if (mob()) { all.forEach((c) => { done.add(c); load(c); }); } else all.forEach((c) => nearIO.observe(c)); };
  sec.observe(d);
  // the gate: not before the page itself has loaded (the first screen comes first), or earlier only if the section is already on screen
  new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); open(); } }, { rootMargin: "0px 0px -12% 0px" }).observe(d);
  const later = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(open, { timeout: 2500 }) : open()), 1200);
  window.__shown.then(later);
  update();
  buildRig(); rigTick();
  addEventListener("load", () => { buildRig(); rigTick(); }, { once: true });
})();
