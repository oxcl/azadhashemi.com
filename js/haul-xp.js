/* The Haul monitor as a Windows XP desktop: taskbar + start menu, the WordPad window (the scrolling projects text, moved in here untouched) and two easter-egg
   windows, Snake and a Dino runner (canvas, original drawing). Loaded by js/haul.js buildDesk() in desk mode only. Styles: css/haul-xp.css.
   Loops (requestAnimationFrame) only run while the game window is shown, the tab is visible and the Haul section is on screen. No keys are captured unless a game window has focus. */
(() => {
  "use strict";
  const VER = (document.currentScript && document.currentScript.src.split("?v=")[1]) || "";
  const scr = document.querySelector(".hl-desk-scr"), win = document.getElementById("haulWin"), sb = scr && scr.querySelector(".hl-xpsb");
  if (!scr || !win || scr.querySelector(".xp")) return;
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const rm = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---- icons: simple original SVG ---- */
  const IC = {
    wp: '<svg viewBox="0 0 24 24"><path d="M5 2h10l5 5v15H5z" fill="#fff" stroke="#4d6185"/><path d="M15 2v5h5" fill="#cfe0f5" stroke="#4d6185"/><path d="M8 11h9M8 14h9M8 17h6" stroke="#3a6ea5" stroke-width="1.6"/></svg>',
    sn: '<svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="3" fill="#bfe08a" stroke="#4a7a1e"/><path d="M5 17h9a3 3 0 0 0 0-6H9a2.2 2.2 0 0 1 0-4.4h8" fill="none" stroke="#2e5d1e" stroke-width="3" stroke-linecap="round"/><circle cx="17.5" cy="6.6" r="1.1" fill="#fff"/></svg>',
    di: '<svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="3" fill="#f7f5ee" stroke="#8a8a8a"/><path d="M13 5h6v4h-3v2h2v2h-3v2h-2v3h-2v-3H9v-2H7v-2H5V8h2v2h2V8h4z" fill="#535353"/><path d="M3 20h18" stroke="#8a8a8a" stroke-width="1.5"/></svg>',
    flag: '<svg viewBox="0 0 20 20"><path d="M2 4c2.5-1.3 4.5-1.3 7 0v6c-2.5-1.3-4.5-1.3-7 0z" fill="#e8553a"/><path d="M10 4c2.5 1.3 4.5 1.3 7 0v6c-2.5 1.3-4.5 1.3-7 0z" fill="#6cbf3a"/><path d="M2 11c2.5-1.3 4.5-1.3 7 0v6c-2.5-1.3-4.5-1.3-7 0z" fill="#3b8ee8"/><path d="M10 11c2.5 1.3 4.5 1.3 7 0v6c-2.5 1.3-4.5 1.3-7 0z" fill="#f4c430"/></svg>',
    min: '<svg viewBox="0 0 10 10"><path d="M1.5 7.5h5" stroke="#fff" stroke-width="2.2"/></svg>',
    max: '<svg viewBox="0 0 10 10"><path d="M1.5 1.5h7v7h-7z" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M1.5 2h7" stroke="#fff" stroke-width="2.2"/></svg>',
    x: '<svg viewBox="0 0 10 10"><path d="M2 2l6 6M8 2L2 8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
    br: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#2f7ae5" stroke="#1b4ec2"/><path d="M2.5 12h19M12 2.5c3.5 3 3.5 16 0 19M12 2.5c-3.5 3-3.5 16 0 19" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M4.5 7.5h15M4.5 16.5h15" stroke="#fff" stroke-width="1"/></svg>',
    mp: '<svg viewBox="0 0 24 24"><rect x="1.5" y="3.5" width="21" height="17" rx="3" fill="#1d2b4a" stroke="#0b1530"/><circle cx="12" cy="12" r="6" fill="#f08a24"/><path d="M10.2 8.8v6.4L15.6 12z" fill="#fff"/></svg>',
    tray: '<svg viewBox="0 0 16 16"><path d="M2 6h3l4-3v10l-4-3H2z" fill="#fff"/><path d="M11 5.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="#fff" stroke-width="1.3"/></svg>',
  };
  const APPS = { wp: { t: "Document - WordPad", s: "WordPad", ic: IC.wp }, sn: { t: "Snake", s: "Snake", ic: IC.sn }, di: { t: "Dino Run", s: "Dino Run", ic: IC.di }, br: { t: "Browser - azadhashemi.com", s: "Browser", ic: IC.br }, mp: { t: "Media Player - rickroll.gif", s: "Media Player", ic: IC.mp } };
  const IDS = ["wp", "sn", "di", "br", "mp"];

  const xp = el("div", "xp xp-bare");
  const bg = el("div", "xp-bg"), icons = el("div", "xp-icons");
  xp.appendChild(bg); xp.appendChild(icons);

  /* ---- windows ---- */
  const st = {}, order = ["mp", "br", "sn", "di", "wp"];      // order: last = on top
  const mkWin = (id, body, menu, status) => {
    const w = el("div", "xp-w xp-" + id); w.tabIndex = -1; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", APPS[id].t);
    const t = el("div", "xp-t", APPS[id].ic); t.appendChild(el("span", "xp-tt", APPS[id].t));
    const mn = el("button", "xp-tbn", IC.min), mx = el("button", "xp-tbn dis", IC.max), cl = el("button", "xp-tbn x", IC.x);
    mn.setAttribute("aria-label", "Minimize"); mx.setAttribute("aria-label", "Maximize"); mx.tabIndex = -1; cl.setAttribute("aria-label", "Close");
    t.appendChild(mn); t.appendChild(mx); t.appendChild(cl); w.appendChild(t);
    if (menu) w.appendChild(el("div", "xp-m", menu.map((m) => "<span>" + m + "</span>").join("")));
    w.appendChild(body);
    let msg = null;
    if (status) { const sbar = el("div", "xp-sbar"); msg = el("span", "msg"); const sc = el("span", "", "<b>Score:</b> 0"); const bs = el("span", "", "<b>Best:</b> 0"); sbar.appendChild(msg); sbar.appendChild(sc); sbar.appendChild(bs); w.appendChild(sbar); msg.sc = sc; msg.bs = bs; }
    xp.appendChild(w);
    mn.addEventListener("click", () => minimize(id)); cl.addEventListener("click", () => close(id));
    st[id] = { w, open: id === "wp", min: false, msg };
    return w;
  };

  // WordPad: the text window and its scrollbar move in here
  const wpBody = el("div", "xp-body");
  wpBody.appendChild(win);
  if (sb) { sb.insertBefore(el("div", "xp-sa u"), sb.firstChild); sb.appendChild(el("div", "xp-sa d")); wpBody.appendChild(sb); }
  mkWin("wp", wpBody, ["File", "Edit", "View", "Insert", "Format", "Help"], false);

  /* ---- games ---- */
  const games = {};
  const key = (e) => { const k = e.key; return k.length === 1 ? k.toLowerCase() : k; };

  function mkSnake() {
    const COLS = 20, ROWS = 14;
    const body = el("div", "xp-body"), g = el("div", "xp-g"), cv = el("canvas"), ctx = cv.getContext("2d");
    const dp = el("div", "xp-dp", '<button class="u" aria-label="Up">\u25B2</button><button class="l" aria-label="Left">\u25C0</button><button class="r" aria-label="Right">\u25B6</button><button class="d" aria-label="Down">\u25BC</button>');
    g.appendChild(cv); g.appendChild(dp); body.appendChild(g);
    const w = mkWin("sn", body, null, true), S = st.sn;
    let state = "ready", run = false, raf = 0, last = 0, acc = 0, cell = 10, dpr = 1, snake, dir, queue, food, score = 0, best = 0, step = 150, over = "";
    const reset = () => { snake = [{ x: 6, y: 7 }, { x: 5, y: 7 }, { x: 4, y: 7 }]; dir = { x: 1, y: 0 }; queue = []; food = { x: 11, y: 7 }; score = 0; step = 150; };
    const say = (m) => { S.msg.textContent = m; S.msg.sc.innerHTML = "<b>Score:</b> " + score; S.msg.bs.innerHTML = "<b>Best:</b> " + best; };
    const size = () => {
      const bw = g.clientWidth, bh = g.clientHeight; if (!bw || !bh) return;
      cell = Math.max(6, Math.floor(Math.min(bw / COLS, bh / ROWS))); dpr = Math.min(devicePixelRatio || 1, 2);
      cv.style.width = cell * COLS + "px"; cv.style.height = cell * ROWS + "px"; cv.width = Math.round(cell * COLS * dpr); cv.height = Math.round(cell * ROWS * dpr); draw();
    };
    const spawn = () => { for (let n = 0; n < 200; n++) { const f = { x: (Math.random() * COLS) | 0, y: (Math.random() * ROWS) | 0 }; if (!snake.some((s) => s.x === f.x && s.y === f.y)) return f; } return { x: 0, y: 0 }; };
    const tick = () => {
      if (queue.length) { const d = queue.shift(); if (!(d.x === -dir.x && d.y === -dir.y)) dir = d; }
      const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS || snake.some((s, i) => i < snake.length - 1 && s.x === h.x && s.y === h.y)) { state = "over"; best = Math.max(best, score); say("Game over. Click or press Space to play again."); return; }
      snake.unshift(h);
      if (h.x === food.x && h.y === food.y) { score++; best = Math.max(best, score); food = spawn(); step = Math.max(70, step - 4); say("Eat the red apples."); } else snake.pop();
    };
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const c = cell;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { ctx.fillStyle = (x + y) & 1 ? "#b7d98c" : "#aad17e"; ctx.fillRect(x * c, y * c, c, c); }
      ctx.fillStyle = "#d9442a"; ctx.beginPath(); ctx.arc((food.x + .5) * c, (food.y + .55) * c, c * .38, 0, 6.3); ctx.fill(); ctx.fillStyle = "#3f7f1e"; ctx.fillRect((food.x + .5) * c - 1, food.y * c + c * .06, 2, c * .2);
      snake.forEach((s, i) => { ctx.fillStyle = i ? "#2e6f2a" : "#1f5a1c"; const p = c * .06; ctx.beginPath(); (ctx.roundRect ? ctx.roundRect(s.x * c + p, s.y * c + p, c - 2 * p, c - 2 * p, c * .3) : ctx.rect(s.x * c + p, s.y * c + p, c - 2 * p, c - 2 * p)); ctx.fill(); });
      const hd = snake[0]; ctx.fillStyle = "#fff"; const ex = dir.x ? .22 : .0, ey = dir.y ? .22 : 0; [-1, 1].forEach((k) => { ctx.beginPath(); ctx.arc((hd.x + .5 + (dir.x ? dir.x * .2 : k * .2)) * c, (hd.y + .5 + (dir.y ? dir.y * .2 : k * .2)) * c, c * .1, 0, 6.3); ctx.fill(); });
      if (state !== "play") { ctx.fillStyle = "rgba(255,255,255,.72)"; ctx.fillRect(0, ROWS * c / 2 - c * 1.5, COLS * c, c * 3); ctx.fillStyle = "#1c3f77"; ctx.textAlign = "center"; ctx.font = "700 " + Math.max(10, c * .85) + "px Tahoma, Verdana, sans-serif";
        ctx.fillText(state === "over" ? "Game over - score " + score : state === "pause" ? "Paused" : "Snake", COLS * c / 2, ROWS * c / 2 - c * .2); ctx.font = "400 " + Math.max(9, c * .6) + "px Tahoma, Verdana, sans-serif"; ctx.fillText(state === "pause" ? "Click to continue" : "Click, tap or press an arrow key", COLS * c / 2, ROWS * c / 2 + c * .8); }
      ctx.textAlign = "left";
    };
    const frame = (t) => {
      raf = 0; if (state !== "play" || !run) return;
      if (!last) last = t; acc = Math.min(acc + t - last, 600); last = t;
      while (acc >= step && state === "play") { acc -= step; tick(); }
      draw(); if (state === "play") raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (state === "play" && run && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
    const start = () => { if (state === "over") reset(); if (state === "ready" || state === "over") { reset(); food = { x: 11, y: 7 }; } state = "play"; say("Eat the red apples."); draw(); kick(); };
    const turn = (dx, dy) => { const d = { x: dx, y: dy }, ref = queue.length ? queue[queue.length - 1] : dir; if (d.x === ref.x && d.y === ref.y) return; if (d.x === -ref.x && d.y === -ref.y) return; if (queue.length < 2) queue.push(d); if (state !== "play") start(); };
    const input = (dx, dy) => { if (state === "play") turn(dx, dy); else { start(); if (!(dx === -1)) turn(dx, dy); } };
    w.addEventListener("keydown", (e) => {
      const k = key(e), m = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k];
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (m) { e.preventDefault(); input(m[0], m[1]); } else if (k === " " || k === "Enter") { e.preventDefault(); if (state !== "play") start(); } else if (k === "p") { e.preventDefault(); if (state === "play") { state = "pause"; say("Paused. Click or press Space."); draw(); } else if (state === "pause") start(); }
    });
    cv.addEventListener("pointerdown", () => { w.focus({ preventScroll: true }); if (state !== "play") start(); });
    dp.addEventListener("pointerdown", (e) => { const b = e.target.closest("button"); if (!b) return; e.preventDefault(); w.focus({ preventScroll: true }); const m = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[b.className]; if (m) input(m[0], m[1]); });
    new ResizeObserver(size).observe(g);
    reset(); say("Click, tap or press an arrow key to start."); draw();
    return { setRun(on) { run = on; if (!on && state === "play") { state = "pause"; say("Paused. Click or press Space."); draw(); } if (on) { size(); kick(); } }, info: () => ({ state, score, best }), steer: input };
  }

  function mkDino() {
    const W = 600, H = 170, GY = 140;
    const body = el("div", "xp-body"), g = el("div", "xp-g"), cv = el("canvas"), ctx = cv.getContext("2d");
    cv.width = W * 2; cv.height = H * 2; cv.style.width = "100%"; cv.style.maxWidth = (W * 1.6) + "px"; cv.style.aspectRatio = W + " / " + H;
    g.appendChild(cv); body.appendChild(g);
    const w = mkWin("di", body, null, true), S = st.di;
    const SPR = ["........XXXXXXX", "........XX.XXXX", "........XXXXXXX", "........XXXXXXX", "........XXXX...", "X.......XXXXXX.", "X......XXXXXXX.", "XX....XXXXXXXXX", "XXX..XXXXXXXXX.", ".XXXXXXXXXXXXX.", "..XXXXXXXXXXX..", "...XXXXXXXXX...", "....XXX..XXX...", "....XX...XX...."], P = 3, DW = 15 * P, DH = SPR.length * P;
    let state = "ready", run = false, raf = 0, last = 0, y = 0, vy = 0, speed = 250, dist = 0, score = 0, best = 0, obs = [], nextGap = 0, clouds = [], leg = 0, legT = 0, over = false;
    const say = (m) => { S.msg.textContent = m; S.msg.sc.innerHTML = "<b>Score:</b> " + score; S.msg.bs.innerHTML = "<b>Best:</b> " + best; };
    const reset = () => { y = 0; vy = 0; speed = 250; dist = 0; score = 0; obs = []; nextGap = 380; clouds = [{ x: 120, y: 30 }, { x: 380, y: 55 }, { x: 560, y: 22 }]; };
    const jump = () => { if (y === 0) vy = -640; };
    const hit = (o) => { const dx0 = 44 + 6, dx1 = 44 + DW - 8, dy0 = GY - DH - y + 4, dy1 = GY - y - 2; return dx1 > o.x + 2 && dx0 < o.x + o.w - 2 && dy1 > GY - o.h + 2 && dy0 < GY; };
    const step = (dt) => {
      speed = Math.min(620, speed + 9 * dt); dist += speed * dt; score = Math.floor(dist / 12);
      if (y > 0 || vy < 0) { vy += 1900 * dt; y -= vy * dt; if (y <= 0) { y = 0; vy = 0; } }
      legT += dt; if (legT > .09) { legT = 0; leg ^= 1; }
      obs.forEach((o) => { o.x -= speed * dt; }); obs = obs.filter((o) => o.x > -60);
      clouds.forEach((c) => { c.x -= speed * dt * .15; if (c.x < -50) { c.x = W + 20; c.y = 15 + Math.random() * 60; } });
      const lastX = obs.length ? obs[obs.length - 1].x : -1e3;
      if (W - lastX > nextGap) { const n = 1 + (Math.random() * (score > 150 ? 3 : 2) | 0), h = 28 + Math.random() * 20 | 0; obs.push({ x: W + 10, w: 13 * n + 2 * (n - 1), h, n }); nextGap = 230 + Math.random() * 280 + speed * .45; }
      if (obs.some(hit)) { state = "over"; best = Math.max(best, score); say("Game over. Click, tap or press Space to run again."); }
      else say("Jump the cacti.");
    };
    const rect = (x, yy, w2, h2) => ctx.fillRect(Math.round(x), Math.round(yy), w2, h2);
    const draw = () => {
      ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#e4e4e4"; clouds.forEach((c) => { rect(c.x, c.y, 36, 8); rect(c.x + 8, c.y - 6, 20, 6); });
      ctx.fillStyle = "#535353"; rect(0, GY, W, 2); ctx.fillStyle = "#9a9a9a"; for (let i = 0; i < 14; i++) rect(((i * 97 - dist * .9) % W + W) % W, GY + 8 + (i * 7) % 12, 6 + i % 3 * 3, 2);
      ctx.fillStyle = "#535353";
      obs.forEach((o) => { for (let i = 0; i < o.n; i++) { const x = o.x + i * 15; rect(x + 5, GY - o.h, 5, o.h); rect(x, GY - o.h * .65, 4, 4); rect(x, GY - o.h * .65, 2, -9); rect(x + 11, GY - o.h * .5, 4, 4); rect(x + 13, GY - o.h * .5, 2, -9); rect(x, GY - o.h * .5 + 2, 8, 3); rect(x + 7, GY - o.h * .4, 8, 3); } });
      const dx = 44, dy = GY - DH - y;
      SPR.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === "X") { if (r >= 12 && y === 0 && state === "play") { const lg = (c < 7) ? 0 : 1; if (lg === leg && r === 13) continue; } ctx.fillStyle = r === 1 && c === 10 ? "#fff" : "#535353"; rect(dx + c * P, dy + r * P, P, P); } });
      ctx.fillStyle = "#535353"; ctx.font = "700 14px Tahoma, Verdana, sans-serif"; ctx.textAlign = "right"; ctx.fillText("HI " + String(best).padStart(5, "0") + "  " + String(score).padStart(5, "0"), W - 10, 20);
      if (state !== "play") { ctx.textAlign = "center"; ctx.font = "700 20px Tahoma, Verdana, sans-serif"; ctx.fillStyle = "#535353"; ctx.fillText(state === "over" ? "G A M E   O V E R" : state === "pause" ? "Paused" : "Dino Run", W / 2, 70); ctx.font = "400 13px Tahoma, Verdana, sans-serif"; ctx.fillText(state === "pause" ? "Click or press Space to continue" : state === "over" ? "Click or press Space to restart" : "Click, tap or press Space to start", W / 2, 92); }
      ctx.textAlign = "left";
    };
    const frame = (t) => { raf = 0; if (state !== "play" || !run) return; if (!last) last = t; const dt = Math.min(.05, (t - last) / 1000); last = t; step(dt); draw(); if (state === "play") raf = requestAnimationFrame(frame); };
    const kick = () => { if (state === "play" && run && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
    const act = () => { if (state === "ready" || state === "over") { reset(); state = "play"; say("Jump the cacti."); kick(); jump(); draw(); } else if (state === "pause") { state = "play"; say("Jump the cacti."); kick(); } else jump(); };
    w.addEventListener("keydown", (e) => { const k = key(e); if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === " " || k === "ArrowUp" || k === "w") { e.preventDefault(); act(); } else if (k === "ArrowDown" || k === "s") { e.preventDefault(); if (y > 0) vy = Math.max(vy, 700); } else if (k === "Enter") { e.preventDefault(); if (state !== "play") act(); } });
    g.addEventListener("pointerdown", () => { w.focus({ preventScroll: true }); act(); });
    reset(); say("Click, tap or press Space to start."); draw();
    return { setRun(on) { run = on; if (!on && state === "play") { state = "pause"; say("Paused. Click or press Space."); draw(); } if (on) kick(); }, info: () => ({ state, score, best }), act };
  }
  /* ---- browser: opens this same site in an iframe; that copy has its own monitor with its own browser, so it nests ---- */
  const depth = (() => { let d = 0, w = window; try { while (w !== w.parent && d < 20) { d++; w = w.parent; } } catch (e) { d = 20; } return d; })();
  const brBody = el("div", "xp-body xp-brb");
  const home = location.origin + "/";
  brBody.innerHTML = '<div class="xp-bt"><button class="b" aria-label="Back">&#9664;</button><button class="f" aria-label="Forward">&#9654;</button><button class="r" aria-label="Refresh">&#10227;</button><button class="h" aria-label="Home">&#8962;</button><label>Address</label><input readonly aria-label="Address" value="' + home + '"></div>';
  const frWrap = el("div", "xp-fw"); brBody.appendChild(frWrap);
  // a browser refuses to load a page inside itself when an ancestor has exactly the same address: every level gets its own (?inside=1, 2, 3 ...)
  const inner = home + "?inside=" + (depth + 1);
  let fr = null;
  const loadBr = () => {
    if (fr || frWrap.firstChild) return;
    if (depth >= 7) { frWrap.innerHTML = '<div class="xp-err"><b>The page cannot be displayed</b><br>There are too many browsers inside browsers here.<br><br>Please close one of them and try again.</div>'; return; }
    fr = el("iframe"); fr.title = "azadhashemi.com"; fr.src = inner; frWrap.appendChild(fr);
    // zoomed out: the page lays itself out as on a 1440 px wide screen, then is scaled down to fit the window
    const fit = () => { if (!fr) return; const w = frWrap.clientWidth, h = frWrap.clientHeight; if (!w || !h) return; const k = Math.min(1, w / 1440); fr.style.width = (w / k) + "px"; fr.style.height = (h / k) + "px"; fr.style.transform = "scale(" + k + ")"; fr.style.transformOrigin = "0 0"; fr.style.inset = "auto"; fr.style.left = fr.style.top = "0"; };
    fit(); if (loadBr.fit) loadBr.fit = fit; else if ((loadBr.fit = fit) && window.ResizeObserver) new ResizeObserver(() => loadBr.fit()).observe(frWrap); else addEventListener("resize", fit);
  };
  const endBr = () => { frWrap.textContent = ""; fr = null; };       // a closed browser must not keep a second copy of the site running
  const frDo = (f) => { try { f(fr.contentWindow); } catch (e) {} };
  brBody.querySelector(".b").addEventListener("click", () => fr && frDo((w) => w.history.back()));
  brBody.querySelector(".f").addEventListener("click", () => fr && frDo((w) => w.history.forward()));
  brBody.querySelector(".r").addEventListener("click", () => fr && frDo((w) => w.location.reload()));
  brBody.querySelector(".h").addEventListener("click", () => { if (fr) fr.src = inner; });
  mkWin("br", brBody, ["File", "Edit", "View", "Favorites", "Tools", "Help"], false);

  /* ---- media player: plays a short silent video (loaded only when the window is first opened) ---- */
  const mpBody = el("div", "xp-body xp-mpb");
  mpBody.innerHTML = '<div class="xp-mpv"><video width="320" height="240" muted loop playsinline preload="none" disablepictureinpicture tabindex="-1"></video></div><div class="xp-mpc"><button class="pp" aria-label="Pause"></button><div class="trk"><i></i></div><span class="tm">0:00 / 3:33</span></div>';
  const mpImg = mpBody.querySelector("video"), mpPP = mpBody.querySelector(".pp"), mpBar = mpBody.querySelector(".trk i"), mpTm = mpBody.querySelector(".tm");
  mkWin("mp", mpBody, ["File", "View", "Play", "Tools", "Help"], false);
  games.mp = (() => {
    let want = true, on = false, t = 0, timer = 0;
    const SRC = "assets/haul/xp/rickroll.mp4?v=" + VER, DUR = 213;
    const fmt = (x) => ((x / 60) | 0) + ":" + String((x % 60) | 0).padStart(2, "0");
    const paint = () => { mpBar.style.width = (t / DUR * 100) + "%"; mpTm.textContent = fmt(t) + " / " + fmt(DUR); mpPP.classList.toggle("is-paused", !want); mpPP.setAttribute("aria-label", want ? "Pause" : "Play"); };
    // fetched whole and played from memory: Safari only streams a video from a server that answers range requests, and this one does not
    let got = null;
    const warm = () => got || (got = fetch(SRC).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => { mpImg.muted = true; mpImg.src = URL.createObjectURL(b); }).catch(() => { got = null; }));
    const apply = () => {
      if (want && on) {
        warm().then(() => { if (want && on && mpImg.src) { const p = mpImg.play(); if (p) p.catch(() => {}); } });
        if (!timer) timer = setInterval(() => { t = (t + .25) % DUR; paint(); }, 250);
      } else {
        if (timer) { clearInterval(timer); timer = 0; }
        mpImg.pause();
      }
      paint();
    };
    let opened = 0;
    const toggle = () => { if (performance.now() - opened < 900) return; want = !want; apply(); };      // the second click of a double click on the icon lands on the video: it must not pause it
    mpPP.addEventListener("click", toggle);
    mpBody.querySelector(".xp-mpv").addEventListener("click", toggle);
    xp.addEventListener("keydown", (e) => { if (e.key !== " " || !on || (e.target.closest && e.target.closest("button"))) return; e.preventDefault(); toggle(); });      // space = pause / play, not "scroll the page"
    paint();
    /* always plays when it is opened, from the start if it was closed; the file is fetched as soon as a pointer comes near an icon */
    return { warm, play(fresh) { opened = performance.now(); want = true; if (fresh) { t = 0; if (mpImg.src) mpImg.currentTime = 0; } }, setRun(v) { on = v; apply(); } };
  })();

  games.sn = mkSnake(); games.di = mkDino();
  Object.keys(games).forEach((k) => { window.__haulXP = window.__haulXP || {}; window.__haulXP[k] = games[k]; });

  /* ---- window manager (three windows, always maximised above the taskbar) ---- */
  const active = () => { for (let i = order.length - 1; i >= 0; i--) { const s = st[order[i]]; if (s.open && !s.min) return order[i]; } return null; };
  let visible = true;
  const sync = () => {
    const a = active();
    IDS.forEach((id) => { const on = id === a; st[id].w.classList.toggle("on", on); st[id].w.setAttribute("aria-hidden", on ? "false" : "true"); st[id].w.inert = !on; btn[id].classList.toggle("has", st[id].open); btn[id].classList.toggle("act", on); });
    xp.classList.toggle("xp-bare", !a);
    const go = visible && !document.hidden;
    Object.keys(games).forEach((k) => games[k].setRun(go && a === k));
  };
  const front = (id) => { order.splice(order.indexOf(id), 1); order.push(id); };
  const open = (id) => { if (id === "br") loadBr(); if (id === "mp") games.mp.play(!st[id].open); st[id].open = true; st[id].min = false; front(id); menu(false); sync(); if (games[id]) st[id].w.focus({ preventScroll: true }); };
  const minimize = (id) => { st[id].min = true; order.splice(order.indexOf(id), 1); order.unshift(id); sync(); };
  const close = (id) => { if (id === "br") endBr(); st[id].open = false; st[id].min = false; order.splice(order.indexOf(id), 1); order.unshift(id); sync(); };

  /* ---- taskbar ---- */
  const tk = el("div", "xp-tk"), start = el("button", "xp-st", IC.flag + "<span>start</span>");
  start.setAttribute("aria-label", "Start menu"); start.setAttribute("aria-expanded", "false");
  const ql = el("div", "xp-ql"), tl = el("div", "xp-tl"), btn = {};
  ["br", "mp", "sn", "di"].forEach((id) => { const b = el("button", "", APPS[id].ic); b.title = APPS[id].s; b.dataset.app = id; b.setAttribute("aria-label", "Open " + APPS[id].s); b.addEventListener("click", () => open(id)); ql.appendChild(b); });
  IDS.forEach((id) => { const b = el("button", "xp-b", APPS[id].ic + "<span>" + APPS[id].s + "</span>"); b.addEventListener("click", () => { if (active() === id) minimize(id); else open(id); }); btn[id] = b; tl.appendChild(b); });
  const tr = el("div", "xp-tr", IC.tray), ck = el("span", "xp-ck"); tr.appendChild(ck);
  tk.appendChild(start); tk.appendChild(ql); tk.appendChild(tl); tk.appendChild(tr); xp.appendChild(tk);
  const clock = () => { ck.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
  clock(); setInterval(clock, 10000);

  /* ---- start menu ---- */
  const sm = el("div", "xp-sm"); sm.innerHTML = '<div class="xp-sh"><i></i><span>Programs</span></div>';
  const sl = el("div", "xp-sl"); IDS.forEach((id) => { const b = el("button", "", APPS[id].ic + "<span>" + APPS[id].s + "</span>"); b.dataset.app = id; b.addEventListener("click", () => open(id)); sl.appendChild(b); });
  sm.appendChild(sl); sm.appendChild(el("div", "xp-sf", "Games and other things are hidden in here")); xp.appendChild(sm);
  const menu = (on) => { sm.classList.toggle("on", on); start.classList.toggle("on", on); start.setAttribute("aria-expanded", on ? "true" : "false"); };
  start.addEventListener("click", (e) => { e.stopPropagation(); menu(!sm.classList.contains("on")); });
  xp.addEventListener("pointerdown", (e) => { if (sm.classList.contains("on") && !sm.contains(e.target) && !start.contains(e.target)) menu(false); });
  xp.addEventListener("keydown", (e) => { if (e.key === "Escape") menu(false); });

  /* ---- desktop icons ---- */
  IDS.forEach((id) => { const b = el("button", "xp-ic", APPS[id].ic + "<span>" + APPS[id].s + "</span>"); b.dataset.app = id; b.addEventListener("click", () => open(id)); icons.appendChild(b); });
  xp.addEventListener("pointerover", (e) => { if (e.target.closest("[data-app=mp]")) games.mp.warm(); }, { passive: true });      // the video: only once a pointer is on one of the player's icons

  /* ---- go ---- */
  scr.appendChild(xp);
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; sync(); }).observe(scr);
  document.addEventListener("visibilitychange", sync);
  sync();
  dispatchEvent(new Event("haul:measure"));      // the text window got its new (smaller) size: let js/haul.js measure again
})();
