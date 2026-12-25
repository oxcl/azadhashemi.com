/* The contact section's yard. Everybody has a loop and a clock of their own: long pauses, then one small thing happens.
   A character is a box over the picture; the picture holds the resting pose, the other poses are faded in on top of it.
   Positions are in the pixels of the desktop picture (2560x1440); the phone's taller picture holds the same yard, so both share them.
   Nothing is fetched until the section is near, nothing runs off screen, and with reduced motion the picture stays still. */
(() => {
  "use strict";
  const root = document.getElementById("contact"), band = document.getElementById("yardBand"), sky = document.getElementById("yardBirds");
  if (!root || !band || !sky || !("IntersectionObserver" in window)) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const V = "?v=20261212hq", W = 2560, H = 1440;
  const rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* box: x, y, width, height; f: pose -> file */
  const CAST = {
    wash: { box: [1093, 656, 163, 117], f: { wind: "wash-wind" } },
    whale: { box: [1045, 656, 86, 165], f: { down: "whale-down" } },
    gnu: { box: [1025, 773, 227, 173], f: { up: "gnu-up", mid: "gnu-mid", low: "gnu-down" } },
    ele: { box: [1341, 692, 131, 115], f: { look: "seat-look" } },
    snake: { box: [1460, 712, 105, 81], f: { look: "seat-snake" } },
    cat: { box: [1940, 774, 79, 81], f: { shot: "court-throw" } },
    pen: { box: [1535, 931, 133, 75], f: { move: "chess-a" } },
    goph: { box: [1682, 893, 100, 101], f: { think: "chess-b" } },
    man: { box: [2247, 677, 225, 238], f: { low: "man-low", dial: "man-dial", look: "man-look" } },
  };
  const place = (el, [x, y, w, h]) => { el.style.cssText = `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%`; };
  const picture = (file) => { const i = new Image(); i.alt = ""; i.draggable = false; i.src = "assets/yard/" + file + ".webp" + V; return i; };
  const crab = document.getElementById("yardCrab");

  let live = false, built = null, run = 0;
  /* a pause that ends early, by throwing, when the section leaves the screen */
  const wait = (ms, r) => new Promise((ok, no) => setTimeout(() => (r === run ? ok() : no(0)), ms));

  /* ---- a pose: the new one fades in over the old one, then the old one goes ---- */
  const to = async (c, name, ms, r) => {
    const next = name ? c.el[name] : null, old = c.cur;
    if (next === old) return;
    if (next) { next.style.zIndex = ++c.z; next.style.transition = `opacity ${ms}ms ease-in-out`; next.style.opacity = 1; }
    else if (old) { old.style.transition = `opacity ${ms}ms ease-in-out`; old.style.opacity = 0; }
    c.cur = next;
    await wait(ms + 30, r);
    if (next && old) { old.style.transition = "none"; old.style.opacity = 0; }
  };

  const LOOPS = {
    /* the lift: a set of two to four, then a long rest */
    async gnu(c, r) {
      await wait(rand(9000, 17000), r);
      await to(c, "up", 320, r); await wait(700, r);
      for (let n = Math.round(rand(2, 4)); n--;) {
        await to(c, "mid", 130, r); await wait(70, r); await to(c, "low", 130, r); await wait(rand(350, 600), r);
        await to(c, "mid", 150, r); await wait(110, r); await to(c, "up", 150, r); await wait(rand(500, 1000), r);
      }
      await to(c, "", 420, r);
    },
    async whale(c, r) { await wait(rand(8000, 15000), r); await to(c, "down", 520, r); await wait(rand(5000, 9000), r); await to(c, "", 520, r); },
    async wash(c, r) {
      await wait(rand(3500, 9000), r);
      for (let n = Math.round(rand(1, 3)); n--;) { await to(c, "wind", 1300, r); await wait(rand(200, 700), r); await to(c, "", 1500, r); await wait(rand(100, 500), r); }
    },
    async ele(c, r) { await wait(rand(11000, 20000), r); await to(c, "look", 480, r); await wait(rand(2500, 5000), r); await to(c, "", 480, r); },
    async snake(c, r) { await wait(rand(9000, 18000), r); await to(c, "look", 420, r); await wait(rand(2500, 6000), r); await to(c, "", 420, r); },
    async pen(c, r) { await wait(rand(12000, 22000), r); await to(c, "move", 420, r); await wait(rand(1200, 2200), r); await to(c, "", 420, r); },
    async goph(c, r) { await wait(rand(7000, 14000), r); await to(c, "think", 460, r); await wait(rand(4000, 9000), r); await to(c, "", 460, r); },
    /* him: waits, looks at the sky, or gives up on the call and dials again */
    async man(c, r) {
      await wait(rand(5000, 9000), r);
      if (Math.random() < .5) { await to(c, "look", 380, r); await wait(rand(2500, 4500), r); await to(c, "", 380, r); return; }
      await to(c, "low", 380, r); await wait(rand(1600, 2600), r);
      await to(c, "dial", 380, r); await wait(rand(1500, 2400), r);
      await to(c, "", 380, r);
    },
    async cat(c, r) {
      await wait(rand(8000, 16000), r);
      to(c, "shot", 90, r).catch(() => {});
      await shoot(r);
      await to(c, "", 220, r);
      ball.style.opacity = 0;
    },
  };

  /* ---- the ball: out of his hand, up, in (or off the rim), down, a few bounces, back to his feet ---- */
  let ball = null;
  const shoot = async (r) => {
    const k = band.clientWidth / W, hit = Math.random() < .7;
    const P = [], x0 = 1954, y0 = 786, rim = [hit ? 1839 : 1853, 731], floor = 862, home = 1968;
    const arc = (ax, ay, bx, by, top, ms) => { for (let i = P.length ? 1 : 0; i <= 14; i++) { const t = i / 14, y = (1 - t) * (1 - t) * ay + 2 * t * (1 - t) * top + t * t * by; P.push([ax + (bx - ax) * t, y, ms / 14]); } };
    arc(x0, y0, rim[0], rim[1], 640, 900);
    if (hit) arc(rim[0], rim[1], 1840, floor, 760, 480); else arc(rim[0], rim[1], 1880, floor, 660, 640);
    const fx = P[P.length - 1][0];
    arc(fx, floor, fx + (home - fx) * .45, floor, 800, 560);
    arc(fx + (home - fx) * .45, floor, fx + (home - fx) * .75, floor, 836, 400);
    arc(fx + (home - fx) * .75, floor, home, floor, floor, 620);
    const total = P.reduce((s, p) => s + p[2], 0); let at = 0;
    const kf = P.map((p, i) => { if (i) at += p[2]; return { offset: Math.min(1, at / total), transform: `translate(${(p[0] * k).toFixed(1)}px,${(p[1] * k).toFixed(1)}px) rotate(${Math.round(-at / 4)}deg)` }; });
    kf[kf.length - 1].offset = 1;
    ball.style.opacity = 1;
    ball.animate(kf, { duration: total, fill: "forwards" });
    await wait(total + 60, r);
  };

  /* ---- the crab: a few sideways steps, a stop, and some time later back again ---- */
  let crabX = 0;
  const crabLoop = async (r) => {
    await wait(rand(7000, 15000), r);
    const k = band.clientWidth / W, goal = crabX > 60 ? rand(0, 20) : rand(80, 190), n = Math.max(4, Math.round(Math.abs(goal - crabX) / 9)), kf = [];
    for (let i = 0; i <= n; i++) kf.push({ transform: `translate(${((crabX + (goal - crabX) * i / n) * k).toFixed(1)}px,${(i % 2 && i < n ? -1.6 * k : 0).toFixed(1)}px) rotate(${i === n || !i ? 0 : i % 2 ? 2.5 : -2.5}deg)` });
    crab.animate(kf, { duration: n * 190, fill: "forwards" });
    crabX = goal;
    await wait(n * 190, r);
  };

  /* ---- birds: a loose handful, far away, behind the tower and the leaves ---- */
  const birds = async (r) => {
    await wait(rand(4000, 12000), r);
    const k = band.clientWidth / W, tall = root.clientHeight > root.clientWidth, n = Math.round(rand(2, 5)), left = Math.random() < .5;
    const y0 = tall ? rand(-260, 120) : rand(60, 260), rise = rand(-70, 30), a = 860, b = 2480, ms = rand(24000, 34000);
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span"), z = tall ? 1.9 : 1, size = rand(20, 30) * z * k;
      s.className = "yard-bird";
      s.innerHTML = '<svg viewBox="0 0 40 20"><path d="M20 13Q13 2 1 6Q12 6 20 16Q28 6 39 6Q27 2 20 13Z"/></svg>';
      s.style.width = size + "px"; s.style.setProperty("--flap", rand(.75, 1.15).toFixed(2) + "s");
      const dx = (rand(-34, 34) + i * 42) * z, dy = (rand(-22, 22) + (i % 2 ? 1 : -1) * i * 9) * z, x = (t) => ((left ? a + (b - a) * t - dx : b - (b - a) * t + dx) * k).toFixed(1) + "px";
      sky.appendChild(s);
      s.animate([0, .3, .6, 1].map((t, j) => ({ transform: `translate(${x(t)},${((y0 + dy + rise * t + (j % 2 ? 14 : 0)) * k).toFixed(1)}px)` })), { duration: ms, fill: "both" }).onfinish = () => s.remove();
    }
    await wait(ms + rand(8000, 22000), r);
  };

  const forever = async (fn, r) => { try { while (r === run) await fn(r); } catch (e) { if (e) throw e; } };

  const build = () => built || (built = (async () => {
    const list = [], jobs = [];
    for (const [id, d] of Object.entries(CAST)) {
      const box = document.createElement("div"), c = { id, box, el: {}, cur: null, z: 1 };
      box.className = "yard-one"; box.dataset.who = id; place(box, d.box);
      for (const [pose, file] of Object.entries(d.f)) { const i = picture(file); c.el[pose] = i; box.appendChild(i); jobs.push(i.decode()); }
      band.insertBefore(box, crab); list.push(c);
    }
    ball = picture("ball"); ball.className = "yard-ball"; band.appendChild(ball); jobs.push(ball.decode());
    await Promise.all(jobs);
    return list;
  })());

  const still = (list) => {
    list.forEach((c) => { Object.values(c.el).forEach((i) => { i.style.transition = "none"; i.style.opacity = 0; }); c.cur = null; });
    ball.getAnimations().forEach((a) => a.cancel()); ball.style.opacity = 0;
    sky.textContent = "";
  };
  const sync = async (near) => {
    const on = live && !document.hidden && !reduce.matches;
    root.classList.toggle("is-live", on);
    if (!on) { run++; return; }
    const r = ++run; let list;
    try { list = await build(); } catch (e) { return; }      // a picture did not arrive: the yard simply stays still
    if (r !== run) return;
    still(list);
    list.forEach((c) => forever((q) => LOOPS[c.id](c, q), r));
    forever(crabLoop, r); forever(birds, r);
  };
  new IntersectionObserver((e) => { const v = e[e.length - 1].isIntersecting; if (v !== live) { live = v; sync(); } }, { threshold: .05 }).observe(root);
  document.addEventListener("visibilitychange", () => sync());
  reduce.addEventListener("change", () => sync());
  // a new size: positions of whatever is travelling are in pixels, so start those over
  let rt = 0, w0 = innerWidth;
  addEventListener("resize", () => { if (innerWidth === w0) return; w0 = innerWidth; clearTimeout(rt); rt = setTimeout(() => { crab.getAnimations().forEach((a) => a.cancel()); crabX = 0; if (live) sync(); }, 300); });
})();
