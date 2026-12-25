/* The cigarette in the ashtray (The Work, interrogation room): a thin thread of smoke that leaves the ember straight, then
   wavers, curls and spreads as it climbs, leaning with a slow draught. A small canvas (#wSmoke) over the table, blended with
   `screen`, so it dims and brightens with the room's lamp like everything else under it.
   Cheap by design: one soft sprite, ~100 particles whose positions are computed from their age, a canvas of a few hundred
   pixels. It only runs while the room is on screen and the tab is visible; on a phone it runs at 30 fps with fewer puffs; for
   prefers-reduced-motion / data saver it is one still frame. */
(() => {
  "use strict";
  const cv = document.getElementById("wSmoke");
  const pin = document.getElementById("workPin");
  if (!cv || !pin || !cv.getContext) return;
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const phone = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)");
  const conn = navigator.connection;
  const calm = () => reduce.matches || !!(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "")));
  const rand = (a, b) => a + Math.random() * (b - a);

  // one soft puff, drawn once, stretched and tinted per particle by alpha only
  const spr = document.createElement("canvas");
  spr.width = spr.height = 64;
  {
    const c = spr.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, "rgba(255,240,222,1)");
    g.addColorStop(.35, "rgba(255,230,205,.55)");
    g.addColorStop(1, "rgba(255,222,196,0)");
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  }

  let W = 0, H = 0, t = 0, last = 0, acc = 0, gust = 0, gustTo = 0, nextGust = 0;
  const P = [];
  const size = () => {
    const r = cv.getBoundingClientRect();
    const dpr = phone.matches ? 1 : Math.min(1.5, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (w === W && h === H) return;
    W = w; H = h; cv.width = W; cv.height = H;
  };
  const spawn = () => P.push({ age: 0, life: rand(3.4, 5.2), o: Math.random() * 2 - 1, ph: Math.random() * 6.28, sz: rand(.8, 1.25), pk: rand(.7, 1) });

  const frame = (dt) => {
    t += dt;
    if (t > nextGust) { gustTo = rand(-1, 1); nextGust = t + rand(5, 11); }
    gust += (gustTo - gust) * Math.min(1, dt * .35);
    acc += dt * (phone.matches ? 18 : 28);
    while (acc > 1) { acc -= 1; if (P.length < (phone.matches ? 90 : 160)) spawn(); }
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, base = H * .985, rise = H * .94, unit = W / 2.4;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) { P.splice(i, 1); continue; }
      const y01 = 1 - Math.pow(1 - k, 1.7);                              // quick off the ember, slowing as it cools and spreads
      // straight thread at the bottom, then the waver, curls and the draught grow with height
      const wob = Math.pow(y01, 1.05);
      const x = cx + unit * (
        wob * (Math.sin(y01 * 8.6 - t * 1.25 + p.ph * .15) * .62 + Math.sin(y01 * 3.7 + t * .55 + 1.7) * .5 + Math.sin(y01 * 15 - t * 2.1 + p.ph) * .12 * y01)
        + gust * Math.pow(y01, 1.4) * 1.1
        + p.o * (.015 + y01 * y01 * .3));
      const y = base - y01 * rise;
      const r = unit * (.045 + y01 * .26) * p.sz;
      const a = Math.min(1, k / .05) * Math.pow(1 - k, 1.25) * (.42 - .13 * y01) * p.pk;
      ctx.globalAlpha = a;
      ctx.drawImage(spr, x - r, y - r * 1.5, r * 2, r * 3);              // taller than wide: puffs smear into wisps
    }
    ctx.globalAlpha = 1;
  };

  let visible = true, raf = 0, skip = false;
  const running = () => visible && !document.hidden && !calm();
  const loop = (now) => {
    raf = 0;
    if (!running()) { last = 0; return; }
    raf = requestAnimationFrame(loop);
    if (phone.matches) { skip = !skip; if (skip) return; }            // 30 fps on a phone
    const dt = last ? Math.min(.066, (now - last) / 1000) : .016;
    last = now;
    frame(dt);
  };
  const kick = () => { if (!raf && running()) raf = requestAnimationFrame(loop); };

  let stillDone = false;
  const setup = () => {
    size();
    if (calm()) {                                                      // reduced motion / data saver: one frame, run ahead
      if (!stillDone) { stillDone = true; for (let i = 0; i < 330; i++) frame(.033); }
      return;
    }
    stillDone = false;
    kick();
  };
  if ("IntersectionObserver" in window) new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) kick(); }, { rootMargin: "100px" }).observe(pin);
  document.addEventListener("visibilitychange", kick);
  reduce.addEventListener && reduce.addEventListener("change", setup);
  phone.addEventListener && phone.addEventListener("change", () => { P.length = 0; size(); });
  if ("ResizeObserver" in window) new ResizeObserver(() => { size(); if (calm() && stillDone) { P.length = 0; stillDone = false; setup(); } }).observe(cv);
  else addEventListener("resize", size);
  document.readyState === "complete" ? setup() : addEventListener("load", setup, { once: true });
})();
