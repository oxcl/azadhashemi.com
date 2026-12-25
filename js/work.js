/* The Work section.
   - Desktop choreography (scroll-scrubbed, reversible): the room scrolls in from the bottom and locks; then the lamp drops in on its
     cord (time-based spring, the light comes up with it); only then does the paper rise from the bottom of the screen, and only after
     that does the text start to move. Mobile and reduced motion skip all of it (the room is simply there, lamp on, paper in place).
   - Sizes the scroll track to the text, so the pinned room lasts exactly as long as there is text to read.
   - Moves the text 1:1 with the page scroll (no easing, so it feels like ordinary scrolling).
   - Swaps the man's pose to follow the text: the last [data-pose] element above the reading line wins.
   - Brings the room to life: a lamp that flickers AND swings on its cord (light, beam, dust, shadows and the light on his
     face move with it), steam off the mug, dust drifting through the beam, him breathing, swaying and blinking.
     All of that is opacity / transform / canvas only, pauses when the room is off screen or the tab is hidden, and is
     reduced to a still picture for prefers-reduced-motion and data saver. */
(() => {
  "use strict";
  const pin = document.getElementById("workPin");
  const track = document.getElementById("workTrack");
  const win = document.getElementById("workWin");
  const flow = document.getElementById("workFlow");
  const poses = document.getElementById("wPoses");
  if (!pin || !track || !win || !flow || !poses) return;

  const rand = (a, b) => a + Math.random() * (b - a);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const conn = navigator.connection;
  const calm = () => reduce.matches || !!(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "")));

  /* ======================================================================
     Text + pose
     ====================================================================== */
  const stage = pin.querySelector(".w-stage");
  const card = document.getElementById("wCard");
  const wall = document.getElementById("wWall");
  const imgs = [...poses.querySelectorAll(".w-pose")];
  const byName = Object.fromEntries(imgs.map((i) => [i.dataset.pose, i]));
  imgs.forEach((i) => { i._hx = parseFloat(getComputedStyle(i).getPropertyValue("--hx")) || .45; i._hy = parseFloat(i.dataset.hy) || .28; });
  const headOf = (el) => [el.offsetLeft + el._hx * el.offsetWidth, el.offsetTop + el._hy * el.offsetHeight];
  const prog = pin.querySelector(".paper-prog");
  const IN_MS = 210;                       // the new pose fades in quickly; the old one only goes once it is nearly covered

  const HELD = new Set(["p4", "p5", "p13", "p14"]);          // poses where the card is in his hand
  const SEAT = new Set(["p3", "p4", "p5", "p6", "p7", "p8", "p9", "p10", "p11", "p12", "p13", "p14"]);   // these all share one armchair, pixel for pixel: it must never slide
  const MUG = new Set(["p6", "p7", "p8", "p9", "p10"]);      // poses where the mug is in his hand
  let winH = 0, winW = 0, maxShift = 0, marks = [], lastHeld = -1, current = null, tick = false, z = 2;

  /* ---- choreography state (desktop only). s = how far the page has scrolled into the track: 0 is the moment the room has locked.
          [0, hold]: the lamp drops in. [hold, hold + rise]: the paper rises. After that (s - intro) is the text's own scroll. ---- */
  const mobileQ = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)");
  const paperWrap = document.getElementById("paperWrap");
  let choreo = false, intro = 0, hold = 0, rise = 0, tail = 0, seam = -1, paperE = -1, fadePx = -1;
  let lampTarget = 1, lampInit = false;
  const lifeHooks = { wake() {}, active() { return false; }, snap() {} };   // filled in by the lamp code below
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  const root = pin.closest(".work") || pin.parentElement;
  let vh = 0;
  // The scene is as tall as the LARGE viewport (address bar hidden) on a phone and stays that tall: when the bar comes back it simply covers
  // the bottom of the paper, instead of the whole scene being resized (which jumped and flickered). Desktop: the window height.
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  const phone = matchMedia("(pointer: coarse)");
  const seen = { w: 0, h: 0 };
  const sceneH = () => {
    if (!phone.matches) return innerHeight;
    if (seen.w !== innerWidth) { seen.w = innerWidth; seen.h = 0; }     // a rotation starts over
    seen.h = Math.max(seen.h, innerHeight, probe.offsetHeight);          // 100lvh where supported, else the tallest height seen so far
    return seen.h;
  };
  const setVh = () => { vh = sceneH(); root.style.setProperty("--vh", vh + "px"); };
  setVh();

  const measure = () => {
    setVh();
    winH = win.clientHeight;
    winW = innerWidth;
    // desktop: the closing "Let's talk" exhibit takes one full height of the paper and sits above the middle of it: more room under the button than over the title
    const vd = flow.querySelector("[data-verdict]");
    // after it the text keeps scrolling until the button has left over the top: an empty sheet, held for a moment, and only then the next scene
    tail = vd ? Math.round(winH * (mobileQ.matches ? 1.6 : 1.15)) : 0;
    if (vd) {
      vd.style.minHeight = vd.style.paddingTop = vd.style.boxSizing = ""; flow.style.paddingBottom = "";
      if (!mobileQ.matches && !calm()) {
        const h = vd.offsetHeight, pad = Math.max(0, Math.round((winH - h) / 2));
        vd.style.boxSizing = "border-box"; vd.style.paddingTop = Math.round(pad * .6) + "px"; vd.style.minHeight = winH + "px"; flow.style.paddingBottom = tail + "px";
      } else {          // phone: no full-height section
        flow.style.paddingBottom = tail + "px";
      }
    }
    maxShift = Math.max(0, flow.offsetHeight - winH);
    track.style.setProperty("--range", maxShift + "px");
    const was = choreo;
    choreo = !mobileQ.matches && !calm() && !!paperWrap;
    hold = choreo ? Math.round(vh * .02) : 0;     // the paper starts rising the moment the room has locked: no dead scroll
    rise = choreo ? Math.round(vh * .85) : 0;
    intro = hold + rise;
    track.style.setProperty("--intro", intro + "px");
    root.classList.toggle("w-choreo", choreo);
    if (was !== choreo) { seam = paperE = -1; lampInit = false; }
    // the order of the scenes comes from the [data-pose] marks in the text; how long each one lasts does not: every scene gets
    // an equal share of the scroll, whatever the text between the marks looks like
    marks = [];
    flow.querySelectorAll("[data-pose]").forEach((el) => { if (!marks.length || marks[marks.length - 1] !== el.dataset.pose) marks.push(el.dataset.pose); });
    lastHeld = marks.reduce((a, m, i) => (HELD.has(m) ? i : a), -1);
    update();
  };

  /* Changing pose: the new one fades in fast and the old one is dropped right behind it. While that happens both slide, by
     the distance between the two heads, so the head seems to travel (a lean, a reach) instead of teleporting. */
  // his shadow on the wall takes the shape (and the place) of the current pose (once that pose's picture is in)
  const wallFor = (el) => {
    const wim = el.querySelector(".w-img");
    if (!wall || !wim || !el._ok) return;
    wall.style.setProperty("--wm", 'url("' + wim.currentSrc + '")');
    wall.style.setProperty("--w", el.style.getPropertyValue("--w"));
    wall.style.setProperty("--hx", el.style.getPropertyValue("--hx"));
    wall.style.setProperty("--ar", wim.getAttribute("width") + " / " + wim.getAttribute("height"));
  };
  const TWEEN_MS = 400;
  let poseAt = 0;
  const applyPose = (name) => {
    const next = byName[name];
    if (!next || next === current) return;
    const prev = current, fast = calm();
    imgs.forEach((i) => { if (i !== next && i !== prev) { i.style.transition = "none"; i.style.opacity = 0; i.style.translate = "0 0"; } });
    next.style.zIndex = ++z;
    let dx = 0, dy = 0;
    if (prev && !fast && !(SEAT.has(prev.dataset.pose) && SEAT.has(name))) {
      const a = headOf(prev), b = headOf(next);
      dx = Math.max(-90, Math.min(90, a[0] - b[0])) * .8;
      dy = Math.max(-16, Math.min(16, (a[1] - b[1]) * .3));
    }
    const ease = "cubic-bezier(.22,.7,.2,1)";
    next.style.transition = "none";
    next.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
    if (prev) {
      prev.style.transition = "none";
      prev.style.opacity = 1;
      prev.style.translate = "0 0";
      prev.style.zIndex = z - 1;
    }
    void stage.offsetWidth;
    next.style.transition = `opacity ${fast ? 0 : IN_MS}ms cubic-bezier(.3,0,.2,1), translate ${fast ? 0 : TWEEN_MS}ms ${ease}`;
    next.style.opacity = 1;
    next.style.translate = "0 0";
    if (prev) {
      prev.style.transition = `opacity 90ms linear ${fast ? 0 : Math.round(IN_MS * .72)}ms, translate ${fast ? 0 : TWEEN_MS}ms ${ease}`;
      prev.style.opacity = 0;
      prev.style.translate = `${(-dx).toFixed(1)}px ${(-dy).toFixed(1)}px`;
    }
    current = next;
    poseAt = performance.now();
    wallFor(next);
    // the card lies on the table until he picks it up (the reading pose, then the "think" pose), and goes back when he puts it down
    if (card) card.classList.toggle("is-off", HELD.has(name));
  };

  /* pace: a scene stays up for at least this long (desktop), so a quick scroll does not fly through the poses: the latest one wanted wins when the time is up */
  const DWELL = 650;
  let poseChg = 0, poseWant = "", poseTimer = 0;
  const setPose = (name) => {
    poseWant = name;
    const cur = current ? current.dataset.pose : "";
    if (name === cur) { if (poseTimer) { clearTimeout(poseTimer); poseTimer = 0; } return; }
    const now = performance.now();
    if (!cur || calm() || mobileQ.matches || now - poseChg >= DWELL) { if (poseTimer) { clearTimeout(poseTimer); poseTimer = 0; } poseChg = now; applyPose(name); return; }
    if (!poseTimer) poseTimer = setTimeout(() => { poseTimer = 0; poseChg = performance.now(); if (poseWant !== (current ? current.dataset.pose : "")) applyPose(poseWant); }, DWELL - (now - poseChg));
  };
  /* the room's own entrance: the paper's rise (scrubbed), the soft edge that melts the room into the wall above it while it slides
     in, and whether the lamp should be down. Only touches the DOM when a value changes. */
  const choreograph = (top, s) => {
    if (!paperWrap) return;
    let e = 1, sm = 0, tgt = 1;
    if (choreo) {
      const x = clamp01((s - hold) / rise);
      e = x * x * (3 - 2 * x);
      sm = clamp01(top / (vh * .45));
      tgt = lampTarget ? (top > vh * .3 ? 0 : 1) : (top <= vh * .05 ? 1 : 0);   // a little hysteresis: it neither drops nor lifts on the edge
    }
    e = Math.round(e * 1e4) / 1e4; sm = Math.round(sm * 100) / 100;
    if (e !== paperE) {
      paperE = e;
      paperWrap.style.transform = e >= 1 ? "" : `translate3d(0,${((1 - e) * vh * 1.06).toFixed(1)}px,0) rotate(${((1 - e) * 1.4).toFixed(2)}deg)`;
    }
    if (sm !== seam) { seam = sm; pin.style.setProperty("--seam", sm); }
    // while the room is still arriving its top edge melts away over up to 160px (nothing is cut off by a hard line); it is gone at the moment it locks
    const fd = choreo && top > 0 ? Math.round(160 * clamp01(top / 70)) : 0;
    if (fd !== fadePx) { fadePx = fd; pin.style.setProperty("--fade", fd + "px"); pin.classList.toggle("is-fade", fd > 0); }
    // the lamp is scrubbed by the scroll like the paper: it comes down while the room arrives and the light comes up over the second half
    if (choreo) {
      const q = Math.round(clamp01((vh * .3 - top) / (vh * .3 + rise * .6)) * 1e3) / 1e3;
      if (q !== dropPos || !lampInit) { lampInit = true; dropPos = q; dropVel = 0; dropBusy = false; lampTarget = q >= 1 ? 1 : 0; landed = q >= 1; applyDrop(); }
      return;
    }
    if (!lampInit) { lampInit = true; lampTarget = tgt; lifeHooks.snap(); }
    else if (tgt !== lampTarget) { lampTarget = tgt; if (lifeHooks.active()) lifeHooks.wake(); else lifeHooks.snap(); }
  };

  let ranOnce = false, roomOn = false;
  const update = () => {
    tick = false;
    const top = track.getBoundingClientRect().top;
    // far above the room (the descent is on screen) nothing here can have changed: every value is clamped by then. Skipping the frame keeps
    // the main thread free for the wall above.
    const isNear = top < innerHeight * .55;               // the room is in the middle of the screen: its life (lamp, swing, steam) may run
    if (isNear !== roomOn) { roomOn = isNear; if (isNear && lifeHooks.kickLoop) lifeHooks.kickLoop(); }
    if (ranOnce && top > innerHeight * 1.5) return;
    ranOnce = true;
    const s = -top;
    const p = maxShift ? clamp01((s - intro) / maxShift) : 0;
    choreograph(top, s);
    const shift = p * maxShift;
    flow.style.transform = "translate3d(0," + (-shift).toFixed(2) + "px,0)";
    if (prog) prog.style.setProperty("--p", p.toFixed(4));
    const q = maxShift > tail ? clamp01((s - intro) / (maxShift - tail)) : p;      // the scenes follow the text, not the empty paper after it: the last pose stays for that
    const at = marks.length ? Math.min(marks.length - 1, Math.floor(q * marks.length)) : 0;
    let name = marks.length ? marks[at] : "p1";
    // a scene whose picture has not arrived yet (slow connection) waits: the previous one stays until it is in
    if (byName[name] && !byName[name]._ok) name = current ? current.dataset.pose : (byName.p1 && byName.p1._ok ? "p1" : name);
    // once he has put the card down again (any block after the last "think" pose) it lies somewhere else, at another angle
    if (card) card.classList.toggle("is-b", at > lastHeld);
    stage.classList.toggle("is-tea", MUG.has(name));   // the mug is in his hand
    setPose(name);
  };

  // During a hard flick the phone has its hands full painting the text, so the room's ambient motion (lamp, steam) takes a
  // short break instead of competing with it; it carries on a moment after the page settles.
  let lastY = scrollY, lastYT = performance.now(), calmAt = 0;
  const onScroll = () => {
    const now = performance.now(), y = scrollY;
    if (now > lastYT && Math.abs(y - lastY) / (now - lastYT) > 1.3) calmAt = now + 180;
    lastY = y; lastYT = now;
    if (!tick) { tick = true; requestAnimationFrame(update); }
  };

  // The mobile address bar grows and shrinks the viewport while scrolling and fires `resize` each time; the layout does
  // not depend on that height (see work.css), so only re-measure when the width, or the reading window itself, changed.
  const onResize = () => { if (innerWidth !== winW || sceneH() !== vh) measure(); };

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onResize);
  addEventListener("resume:updated", measure);          // js/resume.js changed some text: the scenes are re-measured
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(flow);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  /* ---- Loading. Nothing in this section is fetched until the first screen is done (the room's pictures are data-src in the
          html, the paper and the fonts are attached from here). Then: the paper and fonts, the room with the first pose, and
          the other poses in the order the text reaches them (poses no scene uses are never fetched). If someone scrolls
          down early it all starts as they get near. ---- */
  const idleCb = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const fetchImg = (img) => new Promise((done) => {
    const pic = img.parentElement;
    if (pic && pic.tagName === "PICTURE") pic.querySelectorAll("source[data-srcset]").forEach((s) => { s.srcset = s.dataset.srcset; });
    if (img.dataset.src) img.src = img.dataset.src;
    (img.decode ? img.decode() : Promise.resolve()).then(done, done);
  });
  const loadPose = (name) => {
    const el = byName[name];
    if (!el || el._loading) return Promise.resolve();
    el._loading = true;
    const own = [...el.querySelectorAll("img[data-src]")];
    return Promise.all(own.map(fetchImg)).then(() => {
      const main = el.querySelector(".w-img"), rl = el.querySelector(".w-rl");
      if (rl && main) { rl.style.setProperty("--pm", 'url("' + main.currentSrc + '")'); rl.classList.add("on"); }
      el._ok = true;
      if (current === el) wallFor(el);
      update();
    });
  };
  // the room and his first pose come before everything else of this section
  const roomFirst = () => {
    const room = [...root.querySelectorAll("img[data-src]")].filter((i) => !i.closest(".w-pose") && !(mobileQ.matches && i.closest(".w-back")));   // the wall to the right of the room is desktop only
    room.forEach((i) => { i.fetchPriority = "high"; });
    return Promise.all([...room.map(fetchImg), loadPose("p1")]);
  };
  let started = false;
  const loadWork = async () => {
    if (started) return;
    started = true;
    const roomP = roomFirst(); window.__roomIn = roomP;
    await Promise.race([roomP, new Promise((r) => setTimeout(r, 4000))]);
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = "css/fonts-work.css?v=20261212hp";
    document.head.appendChild(l);
    root.classList.add("w-go");                                   // attaches the paper (css)
    const sheet = root.querySelector(".paper-back");
    const u = sheet && /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(sheet).backgroundImage);
    const showPaper = () => root.classList.add("w-paper");
    if (u) { const im = new Image(); im.onload = im.onerror = showPaper; im.src = u[1]; } else showPaper();
    const order = [...new Set(["p1", ...(marks.length ? marks : imgs.map((i) => i.dataset.pose))])];
    await Promise.all([roomP, loadPose(order[0])]);
    const rest = order.slice(1);
    const lane = async () => { while (rest.length) await loadPose(rest.shift()); };
    await Promise.all([lane(), lane()]);
  };
  const go = () => idleCb(loadWork, { timeout: 1500 });
  window.__shown.then(go);
  // scrolled toward the room before the page finished? Then start now
  const near = () => {
    if (started) return removeEventListener("scroll", near);
    if (scrollY > 40 && root.getBoundingClientRect().top < innerHeight * 1.5) { removeEventListener("scroll", near); loadWork(); }
  };
  addEventListener("scroll", near, { passive: true });

  /* ======================================================================
     Life: lamp, steam, dust
     ====================================================================== */
  let visible = true;
  const running = () => visible && roomOn && !document.hidden && !calm();

  /* ---- the lamp: a steady hum, now and then a flutter, a stutter or a brown-out ---- */
  let lamp = 1, on = 1;
  // --flk is the flicker alone, --on how far the lamp has come on (it is dropped in and lit from the scroll), --lamp the two together
  // set on the parts that use them (every rule in css/work.css that reads one), not on the whole section: a flicker must not restyle the text
  const LIT = [...pin.querySelectorAll(".wb-beam, .w-ext, .w-rl, .w-wallshadow, .w-contact, .w-glow, .w-beam, .w-motes, .w-bulb, .w-shade, .w-pool, .w-smoke, .w-steam")];
  const litNow = {};
  const lit = (k, v) => { v = (Math.round(v * 250) / 250).toFixed(3); if (litNow[k] === v) return; litNow[k] = v; LIT.forEach((e) => e.style.setProperty(k, v)); };
  const setLamp = (v) => { lamp = v; lit("--flk", v); lit("--lamp", v * on); };

  /* ---- the lamp's entrance: it hangs from the cord above the screen and drops in when the room has locked (a soft spring with a little
          overshoot), the light comes up over the last part of the way, and the cord's swing gets its first push as it settles. Scrolling
          back up lifts it out again. It runs on its own clock, not the scroll's. ---- */
  let dropPos = 1, dropVel = 0, dropBusy = false, landed = true;
  const applyDrop = () => {
    const q = clamp01(dropPos);
    on = choreo ? q < .5 ? 0 : (q - .5) * 2 : 1;
    on = on * on * (3 - 2 * on);
    stage.style.setProperty("--ld", (choreo ? -(1 - dropPos) * geo.D : 0).toFixed(1) + "px");
    lit("--on", on);
    lit("--lamp", lamp * on);
  };
  const dropSnap = () => {
    dropPos = choreo ? lampTarget : 1; dropVel = 0; dropBusy = false; landed = !!lampTarget;
    applyDrop();
  };
  const dropTick = (dt) => {
    const w = lampTarget ? 6.4 : 9.5, zeta = lampTarget ? .66 : 1;
    const n = Math.max(2, Math.ceil(dt / .012));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      dropVel += (w * w * (lampTarget - dropPos) - 2 * zeta * w * dropVel) * h;
      dropPos += dropVel * h;
    }
    if (lampTarget && !landed && dropPos >= .97) { landed = true; om += (Math.random() < .5 ? -1 : 1) * rand(5, 6.5); }
    if (!lampTarget) landed = false;
    if (Math.abs(lampTarget - dropPos) < .0006 && Math.abs(dropVel) < .004) { dropPos = lampTarget; dropVel = 0; dropBusy = false; }
    applyDrop();
  };

  const bursts = {
    flutter() {                         // a handful of quick dips
      const s = [], n = Math.round(rand(3, 6));
      for (let i = 0; i < n; i++) { s.push([rand(25, 70), rand(.4, .76)]); s.push([rand(25, 80), rand(.82, 1)]); }
      s.push([60, 1]);
      return s;
    },
    stutter() {                         // goes dim, hangs there, then catches
      return [[40, rand(.42, .55)], [rand(180, 380), rand(.45, .58)], [35, .92], [45, rand(.4, .6)], [30, 1], [60, .8], [90, 1]];
    },
    brownout() {                        // a slow sag and recovery
      const lo = rand(.6, .76);
      return [[rand(380, 560), lo, "lin"], [rand(200, 400), lo - .03, "lin"], [rand(500, 800), 1, "lin"]];
    },
  };
  let seg = null, segStart = 0, segFrom = 1, queue = [], nextBurst = 0;

  const lampTick = (now) => {
    if (!seg && queue.length) { seg = queue.shift(); segStart = now; segFrom = lamp; }
    if (seg) {
      const [dur, to, mode] = seg, k = Math.min(1, (now - segStart) / dur);
      setLamp(mode === "lin" ? segFrom + (to - segFrom) * k : segFrom + (to - segFrom) * Math.min(1, k * 2.2));
      if (k >= 1) seg = null;
    } else {
      // idle hum: tiny irregular wobble
      setLamp(1 - .016 * (Math.sin(now * .0071) * .5 + Math.sin(now * .0173 + 1.3) * .5 + 1) / 2 * (Math.sin(now * .0009) * .5 + .5));
      if (now > nextBurst) {
        const r = Math.random();
        queue = (r < .5 ? bursts.flutter : r < .8 ? bursts.stutter : bursts.brownout)();
        nextBurst = now + rand(3200, 9500);
      }
    }
  };

  /* ---- the swing: the lamp hangs on a cord and drifts like a slow pendulum; now and then something nudges it.
          The lamp layer, the beam, the dust and the glow all rotate about the cord's fixed end; --bx (where the bulb is)
          drives the wash of light on him, the vignette and the shadows, which shift as it moves. ---- */
  const lampEls = [".w-lamp", ".w-beam", ".w-motes", ".w-glow", ".w-bulb"].map((q) => stage.querySelector(q)).filter(Boolean);
  const geo = { L: 0, W: 1, lx: 36, D: 400 };
  const setSw = (deg) => stage.style.setProperty("--sw", deg.toFixed(3) + "deg");
  const measureSwing = () => {
    const cs = getComputedStyle(stage), num = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
    const r = stage.getBoundingClientRect();
    if (!r.width) return;
    const px = r.left + num("--pvx") / 100 * r.width, py = r.top + num("--pvy") / 100 * r.height;
    const keep = stage.style.getPropertyValue("--sw"), keepLd = stage.style.getPropertyValue("--ld");
    stage.style.setProperty("--sw", "0deg");
    stage.style.setProperty("--ld", "0px");           // the rects below must be taken with the lamp in its place
    lampEls.forEach((el) => {
      el.style.transformOrigin = "0 0";
      const b = el.getBoundingClientRect();
      el.style.transformOrigin = `${(px - b.left).toFixed(1)}px ${(py - b.top).toFixed(1)}px`;
    });
    const lampImg = stage.querySelector(".w-lamp"), pr = pin.getBoundingClientRect();
    if (lampImg) geo.D = Math.max(0, lampImg.getBoundingClientRect().bottom - pr.top + 24);   // how far it hangs above the screen before it drops
    if (keep) stage.style.setProperty("--sw", keep);
    if (keepLd) stage.style.setProperty("--ld", keepLd);
    geo.L = (num("--ly") - num("--pvy")) / 100 * r.height; geo.W = r.width; geo.lx = num("--lx");
    applyDrop();                                    // (the distance it hangs above the screen may have changed)
  };
  let th = 3, om = 0, nextKick = 0, lastSx = 99;
  const swingTick = (now, dt) => {
    const w0 = 2 * Math.PI / 5.8, damp = .028;            // a 5.8 s period, barely damped
    for (let i = 0; i < 2; i++) {
      const h = dt / 2;
      om += (-w0 * w0 * th - 2 * damp * w0 * om + rand(-1, 1) * 1.1) * h;
      th += om * h;
    }
    if (now > nextKick) { om += (Math.random() < .5 ? -1 : 1) * rand(4, 7.5); nextKick = now + rand(4500, 10000); }
    th = 0; om = 0;   // no swinging: the lamp hangs still
    setSw(th);
    const sin = Math.sin(th * Math.PI / 180);
    stage.style.setProperty("--bx", (geo.lx - geo.L * sin / geo.W * 100).toFixed(3));
    const sx = Math.round((2 + th * .55) * 2) / 2;       // the soft shadow leans away from the lamp (only touched in half-pixel steps)
    if (sx !== lastSx) { lastSx = sx; stage.style.setProperty("--sx", sx + "px"); }
  };

  /* ---- him: breathing, a slight sway of weight, and the blink (a patch of closed eyes over the open ones) ---- */
  let phase = 0, bt = 0;
  const bodyTick = (dt) => {
    bt += dt;
    phase = (phase + dt / (4.7 + .6 * Math.sin(bt * .05))) % 1;
    const br = phase < .4 ? Math.sin(phase / .4 * Math.PI / 2) : Math.cos((phase - .4) / .6 * Math.PI / 2);   // in quickly, out slowly
    stage.style.setProperty("--br", 0);
    stage.style.setProperty("--sway", 0);
  };
  let blinkT = 0;
  const blinkNow = () => {
    const el = current && current.querySelector(".w-lids");
    if (!el || !running() || performance.now() - poseAt < 700) return;
    el.style.transition = "opacity 45ms linear";
    el.style.opacity = 1;
    setTimeout(() => { el.style.transition = "opacity 85ms linear"; el.style.opacity = 0; }, 125);
  };
  const blinkLoop = () => {
    blinkNow();
    if (Math.random() < .16) setTimeout(blinkNow, 330);
    blinkT = setTimeout(blinkLoop, rand(2300, 6200));
  };

  /* ---- the interrogator: now and then he reacts to what he hears: leans in, nods, glances up, cocks his head, thinks, shifts in his chair. His head is four pictures of the same head
          (rest / nod / up / cocked) that are cross-faded, so it can never come apart at the neck.
          Nothing to do with the scroll: its own clock, transform and opacity only. ---- */
  const inter = document.getElementById("wInter");
  const ihead = inter && inter.querySelector(".w-ihead");
  const faces = {};
  if (ihead) ihead.querySelectorAll(".w-ih").forEach((i) => { faces[i.dataset.s] = i; });
  let reactT = 0, face = "rest";
  const timers = new Set();
  const at = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const setFace = (name) => {                              // the new picture fades in over the old one, then the old one goes
    if (name === face || !faces[name]) return;
    const old = faces[face], nu = faces[name];
    nu.style.transitionDuration = (name === "nod" || face === "nod") ? ".12s" : ".22s";   // a nod is quick
    face = name;
    Object.values(faces).forEach((f) => { if (f !== old && f !== nu) f.classList.remove("on", "was"); });
    old.classList.remove("on"); old.classList.add("was");
    nu.classList.remove("was"); nu.classList.add("on");
    at(260, () => { if (faces[face] !== old) old.classList.remove("was"); });
  };
  const play = (el, frames, ms, easing, iterations) => el.animate(frames, { duration: ms, easing: easing || "ease-in-out", iterations: iterations || 1 });
  const T = (t, o) => ({ transform: t, offset: o });
  const O = (op, t, o) => ({ opacity: op, transform: t, offset: o });
  const lean = (ms, x, r) => play(inter, [T("none", 0), T(`translateX(${x}%) rotate(${r}deg)`, .3), T(`translateX(${x}%) rotate(${r}deg)`, .78), T("none", 1)], ms);
  const dip = (ms, y) => play(inter, [T("none", 0), T(`translateY(${y}%)`, .2), T(`translateY(${y}%)`, .85), T("none", 1)], ms);

  const reactions = [
    { w: 3, ms: 4600, go(ms) {                                               // leans in, interested
      lean(ms, 1.7, 1.3); at(ms * .18, () => setFace("tilt")); at(ms * .7, () => setFace("rest")); } },
    { w: 3, ms: 2300, go(ms) {                                               // nods, twice
      dip(ms, .45);
      [0, .26, .5, .72].forEach((f, i) => at(ms * f, () => setFace(i % 2 ? "rest" : "nod")));
      at(ms * .92, () => setFace("rest")); } },
    { w: 2, ms: 2800, go(ms) {                                               // settles back in his chair
      play(inter, [T("none", 0), T("translate(-.7%, -.6%) scale(1.01, 1.012)", .45), T("none", 1)], ms);
      at(ms * .3, () => setFace("up")); at(ms * .7, () => setFace("rest")); } },
    { w: 2, ms: 3600, go(ms) {                                               // chin up, thinking about the answer
      setFace("up"); at(ms - 500, () => setFace("rest")); } },
    { w: 2, ms: 3400, go(ms) {                                               // cocks his head: not convinced yet
      setFace("tilt"); lean(ms, .6, .5); at(ms - 500, () => setFace("rest")); } },
  ];
  let last = null;
  const pickReaction = () => {
    const pool = reactions.filter((x) => x !== last);
    let r = Math.random() * pool.reduce((s, x) => s + x.w, 0);
    return (last = pool.find((x) => (r -= x.w) < 0) || pool[0]);
  };
  const react = () => {
    reactT = 0;
    if (!inter || !ihead || !inter.animate) return;
    if (!running()) { reactT = setTimeout(react, 1500); return; }
    const r = pickReaction();
    r.go(r.ms);
    reactT = setTimeout(react, r.ms + rand(2200, 6500));
  };
  const startReactions = () => { if (!reactT && inter && ihead && !calm()) reactT = setTimeout(react, rand(1800, 3500)); };

  /* ---- steam: a few strands of soft puffs carried by a slowly changing flow ---- */
  const cv = document.getElementById("wSteam");
  const steam = (() => {
    if (!cv || !cv.getContext) return null;
    const ctx = cv.getContext("2d");
    let W = 0, H = 0;
    const spr = document.createElement("canvas");
    spr.width = spr.height = 64;
    {
      const c = spr.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 31);
      g.addColorStop(0, "rgba(255,244,230,1)");
      g.addColorStop(.4, "rgba(255,238,220,.5)");
      g.addColorStop(1, "rgba(255,232,210,0)");
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    }
    const P = [];
    let spawnAcc = 0, last = 0, t = 0;
    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      if (w === W && h === H) return;
      W = w; H = h; cv.width = W; cv.height = H;
    };
    const STR = 3;                                  // a few strands that curl on their own and drift together
    const spawn = () => {
      P.push({
        age: 0, life: rand(2.6, 4),
        s: (Math.random() * STR) | 0,
        sx: (Math.random() - .5) * .3,              // where on the rim it leaves (fraction of the rim width)
        o: Math.random() * 2 - 1,                   // sideways scatter inside the strand
        sz: rand(.75, 1.2), pk: rand(.6, 1),
      });
    };
    const flowX = (y01, tt, s) =>                   // the sideways push at a given height (0 rim … 1 top), per strand
      Math.pow(y01, 1.05) * (Math.sin(y01 * 8.4 - tt * 1.5 + s * 2.1) * .5 + Math.sin(y01 * 3.6 + tt * .7 + s * 1.3) * .5 + Math.sin(tt * .23 + s) * .55);
    const frame = (now) => {
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; t += dt;
      if (!W) size();
      spawnAcc += dt * 17;
      while (spawnAcc > 1) { spawnAcc -= 1; if (P.length < 100) spawn(); }
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, base = H * .96, rise = H * .8, unit = W / 3.2;      // unit ≈ rim width in px
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.age += dt;
        const k = p.age / p.life;
        if (k >= 1) { P.splice(i, 1); continue; }
        const y01 = 1 - Math.pow(1 - k, 1.5);                                  // quick off the rim, slowing as it thins
        const x = cx + p.sx * unit * (1 - k) + flowX(y01, t, p.s) * unit * .55 + p.o * unit * (.04 + k * .3);
        const y = base - y01 * rise;
        const r = unit * (.05 + k * .18) * p.sz;
        const a = Math.min(1, k / .1) * Math.pow(1 - k, 1.4) * .21 * p.pk;     // a faint breath of steam: appears at once, fades slowly
        ctx.globalAlpha = a;
        ctx.drawImage(spr, x - r, y - r * 1.5, r * 2, r * 3);                  // taller than wide: puffs smear into wisps
      }
      ctx.globalAlpha = 1;
    };
    return {
      size, frame,
      still() { for (let i = 0; i < 260; i++) { frame(last + 33); } },   // run it ahead and leave one frame for reduced motion
    };
  })();

  /* ---- dust in the beam: slow motes that drift and twinkle (CSS animation, positions chosen here) ---- */
  const motes = document.getElementById("wMotes");
  if (motes) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 26; i++) {
      const y = rand(6, 96), half = 13.2 + 36.8 * y / 100;                    // stay inside the cone
      const m = document.createElement("i");
      m.style.cssText = `--x:${(50 + rand(-.9, .9) * half).toFixed(1)}%;--y:${y.toFixed(1)}%;--s:${rand(1.4, 3.4).toFixed(1)}px;` +
        `--o:${rand(.28, .8).toFixed(2)};--dx:${rand(-34, 34).toFixed(0)}px;--dy:${rand(-46, 22).toFixed(0)}px;` +
        `--t:${rand(9, 22).toFixed(1)}s;--d:${(-rand(0, 20)).toFixed(1)}s`;
      frag.appendChild(m);
    }
    motes.appendChild(frag);
  }

  /* ---- one loop for the lamp and the steam, only while the room can be seen ---- */
  let raf = 0, stillDone = false, lastT = 0, skipF = 0;
  const loop = (now) => {
    raf = 0;
    if (!running()) { lastT = 0; return; }
    const raw = lastT ? Math.min(.12, (now - lastT) / 1000) : .016, dt = Math.min(.05, raw);
    if (dropBusy) dropTick(raw);                  // (on its own clock: a slow frame does not make it slow)                   // the lamp's entrance carries on even while the page is being flicked
    if (now < calmAt) { lastT = dropBusy ? now : 0; raf = requestAnimationFrame(loop); return; }
    // on a phone the room's ambient motion runs at half rate: it is slow, soft motion, and every tick rewrites variables on the whole stage
    if (mobileQ.matches && (skipF ^= 1)) { raf = requestAnimationFrame(loop); return; }
    lastT = now;
    lampTick(now);
    swingTick(now, dt);
    bodyTick(dt);
    if (steam) steam.frame(now);
    raf = requestAnimationFrame(loop);
  };
  lifeHooks.wake = () => { dropBusy = true; kick(); };
  lifeHooks.kickLoop = () => kick();
  lifeHooks.active = () => !!raf;
  lifeHooks.snap = dropSnap;
  const kick = () => { if (!raf && running()) { nextBurst = Math.max(nextBurst, performance.now() + rand(1500, 3500)); raf = requestAnimationFrame(loop); } };

  const setup = () => {
    roomOn = track.getBoundingClientRect().top < innerHeight * .55;
    if (steam) { steam.size(); if (calm() && !stillDone) { stillDone = true; steam.still(); } }
    measureSwing();
    dropSnap();
    if (calm()) {
      setLamp(1); setSw(0);
      stage.style.setProperty("--bx", geo.lx); stage.style.setProperty("--br", 0); stage.style.setProperty("--sway", 0);
    } else { if (!blinkT) blinkT = setTimeout(blinkLoop, rand(1500, 3000)); startReactions(); }
    kick();
  };
  if ("IntersectionObserver" in window) {
    // the lamp, steam and swing loop (each frame it rewrites variables on the whole stage) only runs once the room is well into the screen, not while a sliver of it shows under the descent
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) kick(); }, { rootMargin: "-32% 0px -6% 0px" }).observe(pin);
  }
  document.addEventListener("visibilitychange", kick);
  reduce.addEventListener && reduce.addEventListener("change", () => { measure(); setup(); });
  mobileQ.addEventListener && mobileQ.addEventListener("change", () => { measure(); measureSwing(); dropSnap(); });
  // a phone's address bar fires resize too: only a real change of the room's size counts
  let swK = "";
  addEventListener("resize", () => { const k = innerWidth + "x" + stage.offsetWidth + "x" + stage.offsetHeight + "x" + pin.offsetHeight; if (k === swK) return; swK = k; if (steam) steam.size(); measureSwing(); });
  if ("ResizeObserver" in window) new ResizeObserver(measureSwing).observe(stage);
  measure();
  dropSnap();                                       // before the first paint of the room: the lamp is up (or, without the choreography, in place)
  document.readyState === "complete" ? setup() : addEventListener("load", setup, { once: true });
})();
