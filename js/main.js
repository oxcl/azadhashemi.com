/* First load. The collage is held back (css/style.css) until the pieces that make up the first screen are in, then it
   appears in one go instead of assembling itself piece by piece over a slow connection. Decorative extras ([data-late])
   and the two texture layers (grunge, dust) fade in by themselves as they arrive. Never blocks for long: after 6 s it only waits for the photo and the name; 25 s is the hard stop (set in the <head>). */
/* window.__avif: does this browser show AVIF pictures? The phone versions of the big pictures are AVIF (a third of the weight); older browsers get the WebP ones. */
window.__avif = new Promise((r) => { const i = new Image(); i.onload = () => r(i.width === 2); i.onerror = () => r(false); i.src = "data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAABoAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAibWRhdBIACgc4ADaQENBpMg0cQmLk4AAWAACQNY41"; });
/* window.__shown: resolves once the loading screen has lifted. Everything further down the page waits for it before it fetches anything. */
let shownGo; window.__shown = new Promise((r) => { shownGo = r; setTimeout(r, 25000); });
(() => {
  "use strict";
  const de = document.documentElement, hero = document.querySelector(".hero"), boot = document.getElementById("boot");
  if (!hero || !de.classList.contains("js")) return shownGo();
  const imgs = [...hero.querySelectorAll("img")];
  const settled = (img) => img.complete && (img.naturalWidth > 0 || !img.currentSrc)
    ? Promise.resolve()
    : new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); });
  const decoded = (img) => settled(img).then(() => (img.decode ? img.decode().catch(() => {}) : 0));

  // decorative extras: fetched only once the first screen has been shown (so they never compete with it), each fades in when it arrives
  const late = imgs.filter((i) => i.hasAttribute("data-late"));
  let lateGo = false;
  const loadLate = () => {
    if (lateGo) return; lateGo = true;
    document.querySelectorAll("source.nav-m").forEach((s) => s.remove());      // the phone menu is closed: its pictures come after the first screen
    late.forEach((i) => {
      i.src = i.dataset.src;
      const on = () => i.classList.add("is-in");
      (i.decode ? i.decode() : Promise.reject()).then(on, () => settled(i).then(on));
    });
  };

  let shown = false;
  const reveal = () => { if (shown) return; shown = true; de.classList.add("ready"); setTimeout(shownGo, 100); setTimeout(() => boot && boot.remove(), 900); setTimeout(loadLate, 60); };

  // the stylesheets load without blocking the "pulling the file" screen: wait for them first, the layout decides what is on screen
  const sheetDone = (l) => (l.sheet && l.media !== "print") ? Promise.resolve()
    : new Promise((r) => { l.addEventListener("load", r, { once: true }); l.addEventListener("error", r, { once: true }); });
  const cssReady = Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(sheetDone));

  let tex = false, crit = [];
  const layer = (pseudo, cls) => {
    const u = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(hero, pseudo).backgroundImage);
    if (!u) { hero.classList.add(cls); return; }
    const im = new Image();
    return new Promise((r) => { im.onload = im.onerror = () => { hero.classList.add(cls); r(); }; im.src = u[1]; });
  };
  // the two texture layers over the collage: their pictures are only attached (css) once the first screen is in; each fades in when it has arrived
  const textures = () => {
    if (tex) return; tex = true;
    hero.classList.add("go-tex");
    return Promise.all([layer("::before", "has-g"), layer("::after", "has-o")]);
  };
  setTimeout(textures, 7500);

  cssReady.then(() => {
    // the pieces that make up the first screen (not the ones that are display:none at this size, like the menu on a phone)
    crit = imgs.filter((i) => !i.hasAttribute("data-late") && !i.currentSrc.startsWith("data:") && i.getClientRects().length);
    let done = 0, total = crit.length + 4;
    const bump = () => { done++; if (boot) boot.style.setProperty("--p", Math.max(.06, done / total).toFixed(3)); };
    // the two button pictures are css backgrounds, and the type is a webfont: both are waited for by hand
    const bgs = ["assets/img/btn-red.webp?v=20261212hp", "assets/img/btn-cream.webp?v=20261212hp"].map((u) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = u; }).then(bump));
    const fonts = ["400", "700"].map((w) => (document.fonts && document.fonts.load ? document.fonts.load(w + ' 16px "Courier Prime"').catch(() => {}) : Promise.resolve()));
    const all = Promise.all([...crit.map((i) => decoded(i).then(bump)), ...bgs, ...fonts]);
    // the transition section ("the descent") is part of the first load too: its pictures are fetched and decoded before the page is shown (10 s at most)
    const warm = () => new Promise((r) => {
      const go = () => { try { Promise.race([window.__descWarm ? window.__descWarm() : 0, new Promise((x) => setTimeout(x, 10000))]).then(r, r); } catch (e) { r(); } };
      document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go, { once: true }) : go();
    });
    // both at once, so the connection is never idle; then the two texture layers: a fast connection has them within a blink, a slow one shows the page without waiting for them
    const full = Promise.all([all, warm()]);
    full.then(() => Promise.race([textures(), new Promise((r) => setTimeout(r, performance.now() > 2200 ? 0 : 300))])).then(reveal, reveal);
    // on a really slow connection do not wait for every last piece: once he and his name are in, show it (the rest fades in as it arrives)
    const core = Promise.all(crit.filter((i) => i.matches(".photo img, .title")).map(decoded));
    setTimeout(() => core.then(reveal), 14000);
  });
})();

(() => {
  "use strict";

  /* Mobile menu. (All motion has been removed for now; it will be added back piece by piece.) */
  const menuBtn = document.querySelector(".menu-btn");
  const nav = document.getElementById("nav");
  if (!menuBtn || !nav) return;

  const setOpen = (open) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  };
  menuBtn.addEventListener("click", () =>
    setOpen(menuBtn.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".menu-btn, .nav")) setOpen(false);
  });
})();

/* Mugshot expressions.
   The head is a stack of full-opacity layers (assets/img/ph-*.webp) over the static body. Occasionally a different
   expression is crossfaded in and then back to the default one: an idle wink / smirk / glance, and sometimes a look
   toward the mouse. Opacity only; loaded after the page is idle; skipped for reduced motion / data saver.
   Blinking is separate: a tiny eyes-closed patch (assets/img/ph-blink.webp) sits over the default head and flashes every
   few seconds, always on, but only while the default face is showing (never over a wink, smirk or glance). */
(() => {
  "use strict";
  const mug = document.getElementById("mug");
  const base = mug && mug.querySelector('[data-f="main"]');
  if (!base) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const conn = navigator.connection;
  if (reduce.matches || (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "")))) return;

  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const layers = { main: base };
  let cur = "main", busy = false, z = 2, mode = "";
  let holdT = 0, idleT = 0, noticeT = 0, quietUntil = 0, lastIdle = "";
  let inView = true, sector = "center", mx = 0, my = 0, raf = 0;

  const active = () => !document.hidden && inView && !reduce.matches;

  /* ---- blink: the eyelids close for a split second, every few seconds, forever ---- */
  let blinkEl = null, blinking = false, blinkT = 0;
  const loadBlink = () => new Promise((done) => {
    const img = new Image();
    img.className = "ph-blink";
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.src = "assets/img/ph-blink.webp?v=20261212hp";
    img.decode().then(() => { mug.appendChild(img); blinkEl = img; done(); }, done);
  });
  const blinkNow = (then) => {
    blinking = true;
    const closeMs = 55, holdMs = rand(40, 75), openMs = 95;
    blinkEl.style.transition = `opacity ${closeMs}ms linear`;
    blinkEl.style.opacity = 1;
    setTimeout(() => {
      blinkEl.style.transition = `opacity ${openMs}ms linear`;
      blinkEl.style.opacity = 0;
      setTimeout(() => { blinking = false; if (then) then(); }, openMs + 10);
    }, closeMs + holdMs);
  };
  const canBlink = () => blinkEl && !blinking && active() && cur === "main" && !busy;
  const blinkTick = () => {
    if (canBlink()) {
      // now and then a quick double blink
      blinkNow(() => { if (Math.random() < .16) setTimeout(() => { if (canBlink()) blinkNow(); }, 140); });
    }
    blinkT = setTimeout(blinkTick, rand(2400, 6000));
  };

  /* ---- load the expressions without competing with the first paint ---- */
  const load = (name) => new Promise((done) => {
    const img = new Image();
    img.className = "ph-top";
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    img.dataset.f = name;
    img.width = 1112; img.height = 660;
    img.sizes = base.sizes;
    img.srcset = `assets/img/ph-${name}-600.webp?v=20261212hp 600w, assets/img/ph-${name}.webp?v=20261212hp 1112w`;
    img.src = `assets/img/ph-${name}.webp?v=20261212hp`;
    img.decode().then(() => { mug.appendChild(img); layers[name] = img; done(); }, done);
  });
  const boot = async () => {
    await loadBlink();
    if (blinkEl) blinkT = setTimeout(blinkTick, rand(1500, 3000));
    for (const n of ["smirk", "wink", "left"]) await load(n);
    scheduleIdle(rand(2200, 3600));
    if (finePointer) {
      for (const n of ["up", "right", "down"]) await load(n);
      addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", () => { sector = "center"; clearTimeout(noticeT); if (mode === "gaze") home(260); });
    }
  };
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
  const start = () => idle(boot, { timeout: 4000 });
  window.__shown.then(start);

  /* ---- crossfade: the new head fades in over the old one, then the old one is cleared ---- */
  const swap = (to, inMs) => {
    if (busy || to === cur || !layers[to]) return false;
    busy = true;
    if (blinkEl) { blinkEl.style.transition = "none"; blinkEl.style.opacity = 0; }
    const n = layers[to], p = layers[cur], outMs = Math.min(90, inMs), lag = Math.round(inMs * .7);
    n.style.zIndex = ++z;
    n.style.transition = `opacity ${inMs}ms cubic-bezier(.3,0,.2,1)`;
    p.style.transition = `opacity ${outMs}ms linear ${lag}ms`;       // the old head goes once the new one nearly covers it
    void n.offsetWidth;
    n.style.opacity = 1;
    p.style.opacity = 0;
    cur = to;
    setTimeout(() => { busy = false; }, lag + outMs + 40);
    return true;
  };
  const home = (ms) => {
    clearTimeout(holdT);
    if (cur === "main") { mode = ""; return; }
    if (!swap("main", ms)) { holdT = setTimeout(() => home(ms), 100); return; }
    if (mode === "gaze") quietUntil = performance.now() + rand(3500, 7000);
    mode = "";
  };
  const show = (name, inMs, holdMs, outMs, m) => {
    if (!swap(name, inMs)) return false;
    mode = m;
    clearTimeout(holdT);
    holdT = setTimeout(() => home(outMs), inMs + holdMs);
    return true;
  };

  /* ---- idle: a quiet wink, smirk or sideways glance every so often ---- */
  const scheduleIdle = (ms) => { clearTimeout(idleT); idleT = setTimeout(idleTick, ms || rand(5000, 10000)); };
  const idleTick = () => {
    if (active() && cur === "main" && !busy && performance.now() > quietUntil) {
      const pool = [["smirk", 4], ["wink", 3], ["left", 3]].filter(([n]) => layers[n] && n !== lastIdle);
      let r = rand(0, pool.reduce((s, [, w]) => s + w, 0)), pick = pool[0] && pool[0][0];
      for (const [n, w] of pool) { if ((r -= w) <= 0) { pick = n; break; } }
      if (pick) {
        lastIdle = pick;
        if (pick === "wink") show(pick, 100, rand(380, 560), 120, "idle");
        else if (pick === "smirk") show(pick, 240, rand(1500, 2600), 260, "idle");
        else show(pick, 220, rand(1100, 2000), 240, "idle");
      }
    }
    scheduleIdle();
  };

  /* ---- mouse: sometimes glance toward the cursor, then go back to the camera ---- */
  const onPointer = (e) => {
    if (e.pointerType === "touch") return;
    mx = e.clientX; my = e.clientY;
    if (!raf) raf = requestAnimationFrame(track);
  };
  const track = () => {
    raf = 0;
    if (!active()) return;
    const r = mug.getBoundingClientRect();
    if (!r.width) return;
    const dx = mx - (r.left + r.width * .49), dy = my - (r.top + r.height * .29);
    let s = "center";
    if (Math.hypot(dx, dy) / r.width > .34) s = Math.abs(dx) * 1.1 > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
    if (s === sector) return;
    sector = s;
    clearTimeout(noticeT);
    noticeT = setTimeout(() => notice(s), s === "center" ? rand(500, 1000) : rand(350, 850));
  };
  const notice = (s) => {
    if (sector !== s || !active()) return;
    if (s === "center") { if (mode === "gaze") home(260); return; }
    if (mode === "gaze") {                       // already looking at the cursor: follow it most of the time
      if (Math.random() < .65 && layers[s]) { swap(s, 200); clearTimeout(holdT); holdT = setTimeout(() => home(260), rand(1400, 2400)); }
      else home(260);
      return;
    }
    if (cur !== "main" || busy || performance.now() < quietUntil || Math.random() > .5 || !layers[s]) return;
    show(s, 230, rand(1500, 2800), 260, "gaze");
  };

  /* ---- stay quiet when nobody can see it ---- */
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => { inView = en.isIntersecting; mug.classList.toggle("is-still", !inView || document.hidden); if (!inView) { clearTimeout(holdT); home(140); } }).observe(mug);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { clearTimeout(holdT); home(0); } });
  reduce.addEventListener && reduce.addEventListener("change", () => { if (reduce.matches) { clearTimeout(holdT); home(0); } });
})();

/* Cinematic light sweep: stop it while the collage is off screen (the grade itself is static CSS). */
(() => {
  "use strict";
  const hero = document.querySelector(".hero");
  if (!hero || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(([en]) => hero.classList.toggle("is-off", !en.isIntersecting), { threshold: 0 }).observe(hero);
})();

/* Every section only animates while it is (nearly) on screen: an animation keeps the browser restyling and repainting the page on every
   frame even when nobody can see it, which is what makes a fast scroll drop frames and show blank tiles. */
(() => {
  "use strict";
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("idle", !e.isIntersecting)), { rootMargin: "60px 0px 60px 0px" });
  document.querySelectorAll(".hero, .desc, .work").forEach((s) => io.observe(s));
})();

/* Dragging: no ghost copies of pictures, links or text. A press on anything that is not selectable text clears what was selected before (Chrome keeps it otherwise) */
(() => {
  "use strict";
  const field = (t) => t && t.closest && t.closest("input, textarea");
  document.addEventListener("dragstart", (e) => { if (!field(e.target)) e.preventDefault(); });
  document.addEventListener("pointerdown", (e) => {
    if (e.shiftKey || e.button || field(e.target)) return;
    const s = getSelection(); if (!s || s.isCollapsed) return;
    if (getComputedStyle(e.target).userSelect === "none") s.removeAllRanges();
  }, true);
})();

/* The pinned scenes are clipped boxes that must never scroll themselves. Tab (focus on something further down) or selecting text past the edge makes the browser do it anyway,
   and the whole picture stays shifted: put the box back, and for the text of The Work pass the distance on to the page, which is what moves that text */
(() => {
  "use strict";
  let busy = false;
  document.addEventListener("scroll", (e) => {
    const t = e.target; if (busy || !t || t.nodeType !== 1 || !(t.scrollTop || t.scrollLeft)) return;
    const o = getComputedStyle(t); if (!/hidden|clip/.test(o.overflowY)) return;
    const d = t.scrollTop; busy = true; t.scrollTop = 0; t.scrollLeft = 0; busy = false;
    if (t.id === "workWin" && d) window.scrollBy({ top: d, behavior: "instant" });
  }, true);
  // coming from far above, the sheet is not pinned yet while the browser scrolls: look again once things have settled, and bring the focused thing on to the screen
  const flow = document.getElementById("workFlow");
  if (flow) flow.addEventListener("focusin", (e) => {
    const t = e.target; if (!t.matches || !t.matches(":focus-visible")) return;
    let n = 0; const look = () => {
      if (document.activeElement !== t) return;
      const r = t.getBoundingClientRect(); if (r.top < 40 || r.bottom > innerHeight - 40) window.scrollBy({ top: r.top + r.height / 2 - innerHeight * .5, behavior: "instant" });
      if (++n < 3) setTimeout(look, 90);
    };
    setTimeout(look, 60);
  });
})();
