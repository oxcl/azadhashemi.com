/* The crew's introductions; js/haul-crew.js loads this file when it is needed. */
(() => {
  "use strict";
  const H = window.HaulCrew._, { reduce, BASE, el, posesOf, loadExtra, ensureFonts } = H;
  /* per-character defaults; assets/haul/crew-extra.json overrides any field.
     side = which edge it enters from (it should face the middle of the screen); beats = [time ms, pose index, tilt deg, hop vh, zoom, flip] */
  const DEF = {
    postgres: { accent: "#2f5f8f", side: "l", sfx: "ACID!", beats: [[760, 1, -4, 4, 1.05, 0], [1480, 2, 3, 3, 1.08, 0], [2250, 0, 0, 2, 1.03, 0]] },
    python:   { accent: "#d6a516", side: "l", sfx: "sssss", noflip: 1, beats: [[700, 1, -5, 3, 1.06, 0], [1400, 2, 4, 5, 1.1, 0], [2200, 0, 0, 2, 1.03, 0]] },
    go:       { accent: "#3aa6c4", side: "r", sfx: "go go go!", noflip: 1, beats: [[700, 1, 5, 6, 1.07, 0], [1400, 2, -4, 3, 1.05, 0], [2200, 0, 0, 3, 1.03, 0]] },
    tux:      { accent: "#c78a1d", side: "r", sfx: "cool.", beats: [[800, 1, -3, 3, 1.05, 0], [1500, 2, 3, 4, 1.09, 0], [2300, 0, 0, 2, 1.03, 0]] },
    docker:   { accent: "#2d79c7", side: "l", sfx: "ship it!", props: "box", beats: [[700, 1, -4, 5, 1.06, 0], [1400, 2, 3, 3, 1.05, 0], [2200, 0, 0, 3, 1.03, 0]] },
    octocat:  { accent: "#6b4a8a", side: "l", sfx: "merge!", beats: [[650, 1, 6, 6, 1.07, 0], [1350, 2, -5, 4, 1.1, 0], [2200, 0, 0, 3, 1.03, 0]] },
    gnu:      { accent: "#8a6a3b", side: "r", sfx: "free!", props: "puff", beats: [[800, 1, -3, 3, 1.05, 0], [1550, 2, 3, 4, 1.1, 0], [2300, 0, 0, 2, 1.03, 0]] },
    rust:     { accent: "#d2541c", side: "l", sfx: "SNAP!!", props: "star", beats: [[650, 1, -6, 7, 1.08, 0], [1300, 2, 8, 3, 1.1, 0], [2100, 0, 0, 5, 1.04, 0]] }
  };
  /* how much bigger a character is drawn on a wide screen, so that all of them fill about the same area: the pictures are equally high, but the crab is three times as wide as GNU.
     The tallest ones run off the bottom edge, like a shot from the knees up. Second number: the same for phones */
  const SIZE = { gnu: [1.62, 1.18], docker: [1.4, 1.1], postgres: [1.42, 1.1], tux: [1.32, 1.06], octocat: [1.34, 1.06], go: [1.32, 1.06], python: [1.12, 1], rust: [1, 1] };
  /* ---------------- the intro ---------------- */
  let pre = null, ov = null, anims = [], timers = [], lastFocus = null, closing = false, scrollGuards = [];
  const T = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const A = (node, kf, o) => { try { const a = node.animate(kf, Object.assign({ fill: "both" }, o)); anims.push(a); return a; } catch (e) { return null; } };
  const EASE_OUT = "cubic-bezier(.16,1,.3,1)";
  const SPRING = "cubic-bezier(.34,1.56,.64,1)";

  function cfgOf(c) {
    const d = Object.assign({}, DEF[c.id] || { accent: "#b3262b", side: "l", wob: "", sfx: "", beats: DEF.postgres.beats });
    const x = (H.extra && H.extra[c.id]) || {};
    for (const k in x) if (k !== "poses") d[k] = x[k];
    return d;
  }

  function intro(c, from) {
    if (ov) return;
    closing = false; lastFocus = from || document.activeElement;
    if (pre) return;
    ensureFonts();
    // the screen dims at once if the pictures are not there yet, so a tap is always answered; tapping again cancels
    const p0 = pre = el("div", "hc-ov hc-pre"); pre.innerHTML = '<div class="hc-dim"></div>'; let off = false;
    pre.addEventListener("click", () => { off = true; p0.remove(); pre = null; });
    const pt = setTimeout(() => { if (pre === p0) { document.body.appendChild(p0); p0.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, fill: "both" }); } }, 90);
    const go = () => { clearTimeout(pt); if (off) return false; if (pre === p0) pre = null; setTimeout(() => p0.remove(), 60); return true; };
    loadExtra().then(() => {
      if (ov) return;
      const cfg = cfgOf(c), urls = posesOf(c), rm = reduce.matches;
      const first = new Image(); first.decoding = "async"; first.src = urls[0];
      const rest = urls.slice(1).map((u) => { const i = new Image(); i.decoding = "async"; i.src = u; return i; });
      const ready = first.decode ? first.decode().catch(() => {}) : Promise.resolve();
      Promise.all([ready, ensureFonts()]).then(() => { if (go() && !ov) build(c, cfg, first, rest, rm); });
    });
  }


  /* ======================================================================
     Intro extras: logo stickers, the faint close-up behind, flowing particles
     ====================================================================== */
  const LOGO = { postgres: "postgresql", python: "python", go: "go", tux: "linux", docker: "docker", octocat: "github", gnu: "gnu", rust: "rust" };
  const THEME = {
    postgres: { g: ["cyl", "table", "t:SELECT", "t:ACID", "t:{ }", "cyl", "t:rows"], ang: -1.25, sp: 1, wave: .5 },
    python:   { g: ["t:def", "t:import", "t:[ ]", "t:0 1", "t:()", "t:#", "t:self", "t:lambda"], ang: -.35, sp: 1.15, wave: 1.7 },
    go:       { g: ["t:go", "t:<-", "t:chan", "t:{ }", "t:func", "t::=", "t:go"], ang: -.05, sp: 1.9, wave: .25 },
    tux:      { g: ["flake", "t:$", "t:sudo", "t:~/", "t:ls -la", "t:chmod", "flake"], ang: .95, sp: .8, wave: .9 },
    docker:   { g: ["box", "box", "t:FROM", "box", "t:docker", "box", "bub"], ang: -.12, sp: .85, wave: .6 },
    octocat:  { g: ["node", "branch", "t:PR", "t:git", "t:merge", "node", "t:commit"], ang: -1.1, sp: 1, wave: .8 },
    gnu:      { g: ["t:GNU", "t:(", "t:)", "t:\u03bb", "t:GNU", "t:*", "t:/"], ang: -1.3, sp: .9, wave: .7, smoke: true },
    rust:     { g: ["gear", "spark", "t:fn", "t:&mut", "t:::", "spark", "gear", "t:unsafe"], ang: -1.0, sp: 1.2, wave: 1, sparks: true }
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function sprite(spec, h, ink) {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    const font = (px) => "400 " + px + "px " + (spec.startsWith("t:") && /^[a-z(){}\[\]<>=:&$~#*\/\-\s0-9]*$/i.test(spec.slice(2)) ? "'IBM Plex Mono', ui-monospace, monospace" : "'Permanent Marker', 'Caveat Brush', cursive");
    ink = ink || "rgba(255,238,206,1)";
    g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = ink;
    if (spec.startsWith("t:")) {
      const s = spec.slice(2); g.font = font(h * .62); const w = Math.ceil(g.measureText(s).width) + 14;
      c.width = w; c.height = h; g.font = font(h * .62); g.textBaseline = "middle"; g.textAlign = "center"; g.fillStyle = ink; g.fillText(s, w / 2, h / 2 + 2); return c;
    }
    c.width = c.height = h; const m = h / 2, u = h / 64; g.lineWidth = 3.2 * u;
    if (spec === "cyl") { g.beginPath(); g.ellipse(m, 16 * u, 17 * u, 7 * u, 0, 0, 6.3); g.moveTo(m - 17 * u, 16 * u); g.lineTo(m - 17 * u, 46 * u); g.ellipse(m, 46 * u, 17 * u, 7 * u, 0, Math.PI, 0, true); g.lineTo(m + 17 * u, 16 * u); g.moveTo(m - 17 * u, 31 * u); g.ellipse(m, 31 * u, 17 * u, 7 * u, 0, Math.PI, 0, true); g.stroke(); }
    else if (spec === "table") { g.strokeRect(10 * u, 14 * u, 44 * u, 36 * u); g.beginPath(); for (let i = 1; i < 3; i++) { g.moveTo(10 * u, 14 * u + i * 12 * u); g.lineTo(54 * u, 14 * u + i * 12 * u); } g.moveTo(26 * u, 14 * u); g.lineTo(26 * u, 50 * u); g.stroke(); }
    else if (spec === "box") { g.strokeRect(10 * u, 20 * u, 44 * u, 26 * u); g.beginPath(); for (let i = 1; i < 5; i++) { g.moveTo(10 * u + i * 8.8 * u, 20 * u); g.lineTo(10 * u + i * 8.8 * u, 46 * u); } g.stroke(); g.strokeRect(14 * u, 12 * u, 10 * u, 8 * u); }
    else if (spec === "bub") { g.beginPath(); g.arc(m, m, 10 * u, 0, 6.3); g.stroke(); g.beginPath(); g.arc(m - 3 * u, m - 3 * u, 3 * u, 3.4, 4.7); g.stroke(); }
    else if (spec === "node") { g.beginPath(); g.moveTo(14 * u, 48 * u); g.lineTo(32 * u, 32 * u); g.lineTo(50 * u, 16 * u); g.stroke(); [[14, 48], [32, 32], [50, 16]].forEach((p) => { g.beginPath(); g.arc(p[0] * u, p[1] * u, 6 * u, 0, 6.3); g.fillStyle = "#1b140e"; g.fill(); g.stroke(); }); }
    else if (spec === "branch") { g.beginPath(); g.moveTo(20 * u, 52 * u); g.lineTo(20 * u, 14 * u); g.moveTo(20 * u, 40 * u); g.bezierCurveTo(20 * u, 26 * u, 44 * u, 34 * u, 44 * u, 20 * u); g.stroke(); [[20, 52], [20, 14], [44, 20]].forEach((p) => { g.beginPath(); g.arc(p[0] * u, p[1] * u, 5 * u, 0, 6.3); g.fillStyle = ink; g.fill(); }); }
    else if (spec === "flake") { g.lineWidth = 2.6 * u; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a), y = Math.sin(a); g.moveTo(m, m); g.lineTo(m + x * 22 * u, m + y * 22 * u); g.moveTo(m + x * 13 * u, m + y * 13 * u); g.lineTo(m + Math.cos(a + .6) * 19 * u, m + Math.sin(a + .6) * 19 * u); g.moveTo(m + x * 13 * u, m + y * 13 * u); g.lineTo(m + Math.cos(a - .6) * 19 * u, m + Math.sin(a - .6) * 19 * u); } g.stroke(); }
    else if (spec === "gear") { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 17 * u : 23 * u; g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } g.closePath(); g.stroke(); g.beginPath(); g.arc(m, m, 7 * u, 0, 6.3); g.stroke(); }
    else if (spec === "spark") { g.beginPath(); g.moveTo(m, 6 * u); g.lineTo(m + 5 * u, m - 5 * u); g.lineTo(58 * u, m); g.lineTo(m + 5 * u, m + 5 * u); g.lineTo(m, 58 * u); g.lineTo(m - 5 * u, m + 5 * u); g.lineTo(6 * u, m); g.lineTo(m - 5 * u, m - 5 * u); g.closePath(); g.fill(); }
    return c;
  }
  function glow(col, r) { const c = document.createElement("canvas"); c.width = c.height = r * 2; const g = c.getContext("2d"), q = g.createRadialGradient(r, r, 0, r, r, r); q.addColorStop(0, col); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, r * 2, r * 2); return c; }
  function rgba(hex, a) { const n = parseInt(hex.replace("#", ""), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; }

  let fxStop = null;
  function fxStart(cv, id, acc, rm) {
    const th = THEME[id] || THEME.postgres, ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    const size = () => { dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
    size();
    const sprites = th.g.map((s) => sprite(s, 64));
    const mote = glow(rgba(acc, .9), 32), moteW = glow("rgba(255,240,210,.8)", 32), smoke = glow("rgba(210,204,192,.5)", 64), flame = glow("rgba(255,150,60,.95)", 24);
    const big = W * H > 520000, nG = big ? 40 : 24, nM = big ? 56 : 30;
    const P = [];
    for (let i = 0; i < nG; i++) P.push({ k: "g", s: sprites[i % sprites.length], x: rnd(0, W), y: rnd(0, H), z: rnd(.25, 1), r: rnd(-.6, .6), vr: rnd(-.5, .5), ph: rnd(0, 9) });
    for (let i = 0; i < nM; i++) P.push({ k: "m", s: i % 3 ? mote : moteW, x: rnd(0, W), y: rnd(0, H), z: rnd(.2, 1), r: 0, vr: 0, ph: rnd(0, 9) });
    if (th.smoke) for (let i = 0; i < 9; i++) P.push({ k: "s", s: smoke, x: rnd(0, W), y: rnd(H * .3, H), z: rnd(.5, 1), r: 0, vr: 0, ph: rnd(0, 9) });
    if (th.sparks) for (let i = 0; i < 22; i++) P.push({ k: "f", s: flame, x: rnd(0, W), y: rnd(0, H), z: rnd(.3, 1), r: 0, vr: 0, ph: rnd(0, 9) });
    P.sort((a, b) => a.z - b.z);
    const unit = () => Math.max(24, Math.min(W, H) * .056);
    let raf = 0, t0 = performance.now(), last = t0, alive = true;
    const step = (now) => {
      if (!alive) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
      const fade = Math.min(1, t / .9);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const u = unit();
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        const n = Math.sin(p.x * .0035 + t * .35 + p.ph) * .6 + Math.sin(p.y * .0049 - t * .27 + p.ph) * .5 + Math.sin((p.x + p.y) * .002 + t * .5) * .3;
        let a = th.ang + n * 1.05 * th.wave, sp = (p.k === "m" ? 16 : p.k === "s" ? 12 : p.k === "f" ? 58 : 34) * (.4 + p.z) * th.sp;
        if (p.k === "s") a = -1.45 + n * .3;
        if (p.k === "f") a = -1.2 + n * .9;
        p.x += Math.cos(a) * sp * dt; p.y += Math.sin(a) * sp * dt; p.r += p.vr * dt;
        const mg = 90; if (p.x < -mg) p.x = W + mg * .5; else if (p.x > W + mg) p.x = -mg * .5; if (p.y < -mg) p.y = H + mg * .5; else if (p.y > H + mg) p.y = -mg * .5;
        let al, sc;
        if (p.k === "g") { al = (.12 + .5 * p.z) * fade; sc = u / 64 * (.5 + .95 * p.z); }
        else if (p.k === "m") { al = (.18 + .5 * Math.abs(Math.sin(t * .8 + p.ph))) * p.z * fade; sc = u / 64 * (.35 + .7 * p.z) * .9; }
        else if (p.k === "s") { al = .1 * fade; sc = u / 64 * (3.2 + 2.2 * p.z); }
        else { al = (.35 + .6 * Math.abs(Math.sin(t * 9 + p.ph * 3))) * .8 * fade; sc = u / 64 * (.35 + .5 * p.z); }
        ctx.globalAlpha = al; ctx.globalCompositeOperation = p.k === "g" || p.k === "s" ? "source-over" : "lighter";
        const w = p.s.width * sc, h = p.s.height * sc;
        if (p.k === "g") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + n * .25); ctx.drawImage(p.s, -w / 2, -h / 2, w, h); ctx.restore(); }
        else ctx.drawImage(p.s, p.x - w / 2, p.y - h / 2, w, h);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (!rm) raf = requestAnimationFrame(step);
    };
    const onR = () => size();
    addEventListener("resize", onR);
    if (rm) { last = t0 - 600; step(t0 + 900); } else raf = requestAnimationFrame(step);
    return () => { alive = false; cancelAnimationFrame(raf); removeEventListener("resize", onR); };
  }

  function stickers(c, cfg, tagEl, strip, rm) {
    const slug = LOGO[c.id]; if (!slug) return;
    const url = BASE + "logos/" + slug + ".svg";
    const sl = strip.offsetLeft, sw = strip.offsetWidth, st = strip.offsetTop, sh = strip.offsetHeight;
    const tr = tagEl.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const specs = [
      { s: 1.0, x: sl - sh * .98 + rnd(-.08, .08) * sh, y: st - sh * .42 + rnd(-.1, .1) * sh, r: rnd(-16, -7), br: "50%", d: 1130, peel: 1, edge: "up" },
      { s: .6, x: sl + sw - sh * .35 + rnd(-.1, .1) * sh, y: st - sh * .82 + rnd(-.08, .08) * sh, r: rnd(9, 20), br: "24%", d: 1260, peel: 0 },
      { s: .38, x: sl + sw * rnd(.22, .5), y: st - sh * rnd(.95, 1.3), r: rnd(-24, 24), br: "50%", d: 1390, peel: 1 },
      { s: .28, x: sl + sw * rnd(.55, .75), y: st - sh * rnd(1.25, 1.6), r: rnd(-30, 30), br: "42% 58% 52% 48% / 50% 44% 56% 50%", d: 1500, peel: 0 }
    ];
    if (cfg.side === "r" && !window.matchMedia("(max-width:760px), (max-aspect-ratio:1/1)").matches) {     // he stands on the right: the speech bubble hangs over the strip's right end, the logos keep to the left of it
      specs[1].x = sl - sh * .08; specs[1].y = st - sh * 1.2; specs[1].r = -rnd(6, 14);
      specs[2].x = sl - sh * .95; specs[2].y = st - sh * 1.02;
      specs[3].x = sl - sh * 1.35; specs[3].y = st - sh * .62;
    }
    specs.forEach((p, i) => {
      const px = p.s * sh;
      let x = p.x, y = p.y;
      if (p.edge === "up" && x < 8 - tr.left) y = st - px * .9;               // no room on the left (a phone): it sits on top of the strip instead of hiding the first letter
      x = Math.max(8 - tr.left, Math.min(x, vw - 8 - tr.left - px));          // keep it on the screen
      y = Math.max(8 - tr.top, Math.min(y, vh - 8 - tr.top - px));
      const o = el("div", "hc-st" + (p.peel ? " peel" : ""));
      o.style.cssText = "left:" + x.toFixed(1) + "px;top:" + y.toFixed(1) + "px;width:" + px.toFixed(1) + "px;height:" + px.toFixed(1) + "px;font-size:" + px.toFixed(1) + "px;--r:" + p.r.toFixed(1) + "deg;--br:" + p.br;
      const inn = el("div", "hc-st-in"), im = new Image(); im.alt = ""; im.draggable = false; im.decoding = "async"; im.src = url;
      inn.appendChild(im); o.appendChild(inn); tagEl.appendChild(o);
      if (rm) return;
      A(inn, [{ transform: "scale(0) rotate(" + -p.r * 2 + "deg)", opacity: 0 }, { transform: "scale(1.28) rotate(" + p.r * .3 + "deg)", opacity: 1, offset: .55 }, { transform: "scale(.94) rotate(0)", offset: .8 }, { transform: "scale(1) rotate(0)", opacity: 1 }], { duration: 480, delay: p.d, easing: "cubic-bezier(.2,.8,.3,1)" });
      A(o, [{ translate: "0 0", rotate: "0deg" }, { translate: "0 " + (-px * .07).toFixed(1) + "px", rotate: (i % 2 ? 2.6 : -2.6) + "deg" }], { duration: rnd(2300, 3400), delay: p.d + 600, direction: "alternate", iterations: Infinity, easing: "ease-in-out", fill: "none" });
    });
  }

  function build(c, cfg, firstImg, restImgs, rm) {
    const side = cfg.side === "r" ? "r" : "l", dir = side === "l" ? -1 : 1; // dir = which way off-screen the character comes from
    ov = el("div", "hc-ov side-" + side, { role: "dialog", "aria-modal": "true", "aria-label": c.name + " - intro", tabindex: "-1" });
    ov.style.setProperty("--acc", cfg.accent || "#b3262b");
    ov.style.setProperty("--bx", side === "l" ? "27%" : "73%");
    const traits = (c.traits && c.traits.length ? c.traits : []).slice(0, 5);
    ov.innerHTML =
      '<div class="hc-dim"></div><div class="hc-bg"><img alt="" decoding="async"></div><div class="hc-ray"><i></i><i></i></div><canvas class="hc-fx" aria-hidden="true"></canvas><div class="hc-burst"></div>' +
      '<div class="hc-shake">' +
      '<div class="hc-char"><div class="hc-body"><div class="hc-flip"></div></div></div>' +
      '<div class="hc-sfx" aria-hidden="true"></div>' +
      '<div class="hc-tag"><span class="hc-strip"><b></b></span><span class="hc-strip2"></span><span class="hc-line"></span></div>' +
      '</div><div class="hc-flash"></div>' +
      '<button type="button" class="hc-x" aria-label="Close">\u00d7</button>';
    const q = (s) => ov.querySelector(s);
    const shake = q(".hc-shake"), charW = q(".hc-char"), body = q(".hc-body"), flip = q(".hc-flip"), tag = q(".hc-tag"), strip = q(".hc-strip"), strip2 = q(".hc-strip2"), line = q(".hc-line"), sfx = q(".hc-sfx");
    strip.firstChild.textContent = c.name;
    strip2.innerHTML = traits.length ? traits.map((t) => "<span>" + String(t).replace(/[<>&]/g, "") + "</span>").join(" <u>\u00b7</u> ") : "";
    if (!traits.length) strip2.hidden = true;
    line.textContent = c.tagline || ""; if (!c.tagline) line.hidden = true;
    sfx.textContent = cfg.sfx || ""; if (!cfg.sfx) sfx.hidden = true;
    const imgs = [firstImg].concat(restImgs);
    imgs.forEach((im, i) => { im.alt = i ? "" : c.name; im.draggable = false; if (i === 0) im.classList.add("cur"); flip.appendChild(im); });
    if (rm) body.className = "hc-body";
    // longer names get a smaller strip
    { const z = SIZE[c.id] || [1, 1]; ov.style.setProperty("--k", z[0]); ov.style.setProperty("--km", z[1]); if (z[0] > 1.2) ov.style.setProperty("--oy", "28%"); }      // tall ones zoom from the chest, so that their heads stay on the screen
    const L = c.name.length; ov.style.setProperty("--fs", L > 9 ? "min(11.5vw, 15vh)" : L > 6 ? "min(13vw, 18vh)" : "min(15vw, 22vh)");
    if (window.matchMedia("(max-width:760px), (max-aspect-ratio:1/1)").matches) ov.style.setProperty("--fs", L > 9 ? "min(12.5vw, 10vh)" : L > 6 ? "min(15vw, 11vh)" : "min(19vw, 14vh)");
    document.body.appendChild(ov);
    if (side === "l" && strip2.offsetWidth > tag.clientWidth + 2) {     // a long line of words: a bit smaller, and it grows towards the character instead of off the screen
      strip2.style.fontSize = ".205em"; strip2.style.marginLeft = Math.min(0, tag.clientWidth - strip2.offsetWidth) + "px";
    }
    { const bg = q(".hc-bg"), bi = bg.firstChild; bi.onerror = () => { bg.hidden = true; }; bi.src = BASE + "crew/" + c.id + "-bg.webp"; }
    fxStop = fxStart(q(".hc-fx"), c.id, cfg.accent || "#b3262b", rm);
    // scroll lock while open (wheel / touch / keys), page stays scrollable afterwards
    const stop = (e) => { if (e.cancelable) e.preventDefault(); };
    const keyStop = (e) => { if (e.key === "Escape") { close(); e.preventDefault(); } else if (e.key === "Tab") { e.preventDefault(); q(".hc-x").focus(); } else if ([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) >= 0) e.preventDefault(); };
    scrollGuards = [["wheel", stop, { passive: false }], ["touchmove", stop, { passive: false }], ["keydown", keyStop, true]];
    scrollGuards.forEach(([t, f, o]) => (t === "keydown" ? document : ov).addEventListener(t, f, o));
    const born = performance.now();
    ov.addEventListener("click", () => { if (performance.now() - born > 380) close(); });
    q(".hc-x").addEventListener("click", (e) => { e.stopPropagation(); close(); });
    ov.focus({ preventScroll: true });
    document.documentElement.classList.add("hc-open");

    if (rm) {
      A(q(".hc-dim"), [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      A(charW, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100 }); charWSet(charW, side);
      A(tag, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 250 });
      A(q(".hc-bg"), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 100 });
      stickers(c, cfg, tag, strip, true);
      ov.classList.add("live");
      T(() => close(), 3400);
      return;
    }
    charWSet(charW, side);
    const D = dir * 118; // vw
    // (a) flash + shake + dim + speed lines
    A(q(".hc-flash"), [{ opacity: .95 }, { opacity: .55, offset: .25 }, { opacity: 0 }], { duration: 230 });
    A(shake, [{ transform: "translate(0,0)" }, { transform: "translate(-1.4vmin,.8vmin)", offset: .12 }, { transform: "translate(1.2vmin,-1vmin)", offset: .26 }, { transform: "translate(-.9vmin,.5vmin)", offset: .42 }, { transform: "translate(.6vmin,-.4vmin)", offset: .6 }, { transform: "translate(-.3vmin,.2vmin)", offset: .8 }, { transform: "translate(0,0)" }], { duration: 420 });
    A(q(".hc-dim"), [{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
    const ray = q(".hc-ray"), ri = ray.querySelectorAll("i");
    A(ray, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)", offset: .3 }, { opacity: .55, transform: "scale(1)" }], { duration: 500, easing: "ease-out" });
    A(ri[0], [{ transform: "rotate(0deg) scale(1)" }, { transform: "rotate(" + 14 * dir + "deg) scale(1.25)" }], { duration: 3800, easing: "linear" });
    A(ri[1], [{ transform: "rotate(0deg) scale(1.1)" }, { transform: "rotate(" + -10 * dir + "deg) scale(.85)" }], { duration: 3800, easing: "linear" });
    A(q(".hc-burst"), [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1)", offset: .2 }, { opacity: .8, transform: "scale(1.08)" }], { duration: 2800, easing: EASE_OUT });
    // (b) the character pops out, springy overshoot
    A(charW, [
      { transform: "translateX(" + D + "vw) rotate(" + 16 * dir + "deg) scale(.86)", opacity: 1 },
      { transform: "translateX(" + -4 * dir + "vw) rotate(" + -3 * dir + "deg) scale(1.04)", offset: .62 },
      { transform: "translateX(" + 1.4 * dir + "vw) rotate(" + 1 * dir + "deg) scale(.99)", offset: .82 },
      { transform: "translateX(0) rotate(0) scale(1)", opacity: 1 }
    ], { duration: 640, delay: 90, easing: "cubic-bezier(.2,.7,.25,1)" });
    // poses: hop + tilt + punch zoom, swap images at the top of the hop
    let flipped = false;
    (cfg.beats || []).forEach((b) => {
      const [t, pi, rot, hop, zoom, fl] = b;
      const idx = pi % imgs.length;
      A(charW, [
        { transform: "translateY(0) rotate(0) scale(1)" },
        { transform: "translateY(" + -hop + "vh) rotate(" + rot + "deg) scale(" + zoom + ")", offset: .38, easing: "ease-out" },
        { transform: "translateY(0) rotate(" + rot * .3 + "deg) scale(" + (1 + (zoom - 1) * .5) + ")", offset: .78 },
        { transform: "translateY(0) rotate(0) scale(1)" }
      ], { duration: 460, delay: t, composite: "add", easing: "ease-in-out" });
      T(() => {
        const im = imgs[idx]; if (!im || !(im.complete && im.naturalWidth)) return;
        imgs.forEach((o) => o.classList.toggle("cur", o === im));
        if (fl && !cfg.noflip) { flipped = !flipped; flip.style.transform = flipped ? "scaleX(-1)" : ""; }
      }, t + 160);
    });
    // (c) strips slide in from the opposite side
    const S = -dir * 120;
    A(strip, [{ transform: "translateX(" + S + "vw) skewX(" + 22 * dir + "deg)" }, { transform: "translateX(" + 2.2 * dir + "vw) skewX(" + -5 * dir + "deg)", offset: .66 }, { transform: "translateX(0) skewX(0)" }], { duration: 560, delay: 430, easing: "cubic-bezier(.2,.7,.25,1)" });
    A(strip2, [{ transform: "translateX(" + S + "vw) skewX(" + 22 * dir + "deg)" }, { transform: "translateX(" + 1.4 * dir + "vw) skewX(" + -4 * dir + "deg)", offset: .7 }, { transform: "translateX(0) skewX(0)" }], { duration: 520, delay: 640, easing: "cubic-bezier(.2,.7,.25,1)" });
    A(line, [{ opacity: 0, transform: "translateY(2vh) scale(.94)" }, { opacity: 1, transform: "translateY(0) scale(1)" }], { duration: 420, delay: 980, easing: EASE_OUT });
    // strip punch when the name lands
    A(strip, [{ scale: 1 }, { scale: 1.07, offset: .35 }, { scale: 1 }], { duration: 300, delay: 1000 });
    // (d) per-character extras
    const sfxEl = sfx;
    A(sfxEl, [{ opacity: 0, transform: "scale(.2) rotate(-20deg)" }, { opacity: 1, transform: "scale(1.25) rotate(4deg)", offset: .55 }, { opacity: 1, transform: "scale(1) rotate(0)" }], { duration: 380, delay: 900, easing: "ease-out" });
    A(sfxEl, [{ translate: "0 0" }, { translate: "0 -1vmin" }, { translate: "0 0" }], { duration: 700, delay: 1300, iterations: 3, easing: "ease-in-out" });
    { const bg = q(".hc-bg"); A(bg, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 160, easing: "ease-out" }); A(bg.firstChild, [{ transform: "scale(1.14)" }, { transform: "scale(1)" }], { duration: 4200, easing: "cubic-bezier(.2,.7,.3,1)" }); A(q(".hc-fx"), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 120 }); }
    stickers(c, cfg, tag, strip, false);
    props(cfg, c, side);
    ov.classList.add("live");
    // (e) exit
    T(() => close(), 3600);
  }
  function charWSet() { /* positional classes are CSS; hook kept for symmetry */ }

  function props(cfg, c, side) {
    const kind = cfg.props; if (!kind) return;
    const sx = side === "l" ? 1 : -1; // direction towards the middle
    const mk = (cls) => { const p = el("div", "hc-prop " + cls); ov.querySelector(".hc-shake").appendChild(p); return p; };
    const place = (p, x, y) => { p.style[side === "l" ? "left" : "right"] = x + "vw"; p.style.top = y + "vh"; };
    if (kind === "puff") {
      for (let i = 0; i < 6; i++) {
        const p = mk("puff"); place(p, 24 + (i % 3) * 2, 26 - (i % 2) * 2);
        A(p, [{ opacity: 0, transform: "translate(0,0) scale(.3)" }, { opacity: .9, offset: .2 }, { opacity: 0, transform: "translate(" + 3 * sx + "vw," + -16 + "vh) scale(2.6)" }], { duration: 1700, delay: 800 + i * 380, iterations: 1, easing: "ease-out" });
      }
    } else if (kind === "box") {
      for (let i = 0; i < 4; i++) {
        const p = mk("box"); if (window.matchMedia("(max-width:760px), (max-aspect-ratio:1/1)").matches) place(p, 8 + i * 5, 11 + (i % 2) * 5); else place(p, 37 + i * 5, 83 + (i % 2) * 5);      // wide screen: stacked on the floor next to him, not on his head
        A(p, [{ opacity: 0, transform: "translateY(4vh) rotate(0)" }, { opacity: 1, transform: "translateY(-2vh) rotate(" + (i % 2 ? 10 : -10) + "deg)", offset: .35 }, { opacity: 1, transform: "translateY(0) rotate(0)", offset: .55 }, { opacity: 1, transform: "translateY(-1.2vh) rotate(" + (i % 2 ? -6 : 6) + "deg)", offset: .8 }, { opacity: 1, transform: "translateY(0) rotate(0)" }], { duration: 1500, delay: 900 + i * 110, easing: "ease-out" });
      }
    } else if (kind === "star") {
      for (let i = 0; i < 5; i++) {
        const p = mk("star"); place(p, 26 + i * 4, 18 + (i % 2) * 14);
        A(p, [{ opacity: 0, transform: "scale(0) rotate(0)" }, { opacity: 1, transform: "scale(1.3) rotate(45deg)", offset: .4 }, { opacity: 0, transform: "scale(.2) rotate(90deg)" }], { duration: 650, delay: 800 + i * 260, easing: "ease-out" });
      }
    }
  }

  function closeIntro(now) {
    if (!ov) return;
    const o = ov; ov = null;
    if (fxStop) { fxStop(); fxStop = null; }
    timers.forEach(clearTimeout); timers = [];
    anims.forEach((a) => { try { a.cancel(); } catch (e) { /* gone */ } }); anims = [];
    scrollGuards.forEach(([t, f, opt]) => (t === "keydown" ? document : o).removeEventListener(t, f, opt)); scrollGuards = [];
    document.documentElement.classList.remove("hc-open");
    o.remove();
    const lf = lastFocus; lastFocus = null;
    if (lf && lf.focus && document.contains(lf)) { try { lf.focus({ preventScroll: true }); } catch (e) { /* ok */ } }
  }
  function close() {
    if (!ov || closing) return;
    closing = true;
    const o = ov;
    timers.forEach(clearTimeout); timers = [];
    if (reduce.matches) { closeIntro(); return; }
    const ch = o.querySelector(".hc-char"), tg = o.querySelector(".hc-tag");
    const dir = o.classList.contains("side-l") ? -1 : 1;
    try {
      ch.animate([{ transform: "translateX(0)" }, { transform: "translateX(" + dir * 115 + "vw) rotate(" + dir * 10 + "deg)" }], { duration: 260, easing: "cubic-bezier(.5,0,.9,.4)", fill: "forwards", composite: "replace" });
      tg.animate([{ transform: "translateX(0)", opacity: 1 }, { transform: "translateX(" + -dir * 115 + "vw)", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.5,0,.9,.4)", fill: "forwards" });
      o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-in", fill: "forwards" });
    } catch (e) { closeIntro(); return; }
    setTimeout(() => { closing = false; if (ov === o) closeIntro(); }, 290);
  }

  Object.assign(window.HaulCrew, { intro, closeIntro, closeNow: close });
})();
