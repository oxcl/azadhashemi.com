/* Counts a visit: which page, for how long, which parts, what was clicked. No cookie and nothing is stored in the browser; what is kept,
   and for how long, is written on /privacy. Browsers that ask not to be tracked (Global Privacy Control) are left alone, and so is the copy
   of the site inside the officer's computer. The server's side is worker/visits.js. */
(function () {
  if (window !== window.top || navigator.globalPrivacyControl) return;
  var id = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  var $ = document, q = new URLSearchParams(location.search), t0 = performance.now(), moved = t0, active = 0, depth = 0, seen = {}, acts = [], human = false, n = 0;
  var sec = function () { return Math.round((performance.now() - t0) / 1000); };
  var clean = function (s) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, 80); };
  var parts = [["home", "First screen"], ["desc", "Evidence wall"], ["work", "Resume"], ["haul", "Projects"], ["contact", "Contact"]].map(function (p) { return [$.getElementById(p[0]), p[1]]; }).filter(function (p) { return p[0]; });
  function where() {
    var mid = innerHeight / 2, name = "Post", i, r, h;
    for (i = 0; i < parts.length; i++) {
      r = parts[i][0].getBoundingClientRect();
      if (r.top > mid || r.bottom <= mid) continue;
      name = parts[i][1];
      if (name === "Resume") for (h = $.querySelectorAll("#workFlow h3"), i = 0; i < h.length; i++) { if (h[i].getBoundingClientRect().top < mid) name = "Resume: " + clean(h[i].textContent); }
      else if (name === "Projects") { h = ((window.__resume || {}).projects || [])[parseInt(parts[i][0].getAttribute("data-step"), 10) - 1]; if (h) name = "Project: " + clean(h.name); }
      break;
    }
    return name;
  }
  function send() {
    var body = { id: id, n: ++n, page: location.pathname, link: q.get("for") || "", from: $.referrer, tag: q.get("utm_source") || "", w: screen.width, touch: navigator.maxTouchPoints > 0, lang: navigator.language, tz: "", active: active, total: sec(), depth: depth, parts: seen, acts: acts, human: human, robot: !!navigator.webdriver };
    try { body.tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
    fetch("/api/visit", { method: "POST", body: JSON.stringify(body), keepalive: true, headers: { "Content-Type": "application/json" } }).catch(function () {});
  }
  function act(kind, what) {
    if (acts.length < 40) acts.push([sec(), kind, clean(what)]);
    send();
  }
  ["pointermove", "pointerdown", "touchstart", "wheel", "keydown", "scroll"].forEach(function (e) {
    addEventListener(e, function (ev) { if (ev.isTrusted) { moved = performance.now(); if (e !== "scroll") human = true; } }, { passive: true, capture: true });
  });
  // a second counts while the page is in front and something happened in the last half minute
  setInterval(function () {
    if ($.hidden || performance.now() - moved > 30000) return;
    var d = $.documentElement, w = where();
    active++; seen[w] = (seen[w] || 0) + 1;
    depth = Math.max(depth, Math.min(100, Math.round((scrollY + innerHeight) / d.scrollHeight * 100)));
    if (active === 2 || (active < 60 ? active % 5 === 0 : active % 30 === 0)) send();   // often: on some phones the last report, on leaving, gets lost
  }, 1000);
  addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("a,button"), h, name;
    if (!el || !e.isTrusted) return;
    h = el.getAttribute("href") || ""; name = el.getAttribute("aria-label") || el.textContent;
    if (/resume\.pdf/.test(h)) act("resume", "Resume PDF");
    else if (/^mailto:/.test(h)) act("contact", "Email");
    else if (/linkedin\.com/.test(h)) act("contact", "LinkedIn");
    else if (/^https?:/.test(h)) act("link", h.replace(/^https?:\/\/(www\.)?/, ""));
    else if (/^\/blog\/?./.test(h)) act("link", h);
    else if (/^Meet /.test(name) || /^Open (Browser|Media|Snake|Dino)/.test(name)) act("play", name);
  }, true);
  $.addEventListener("copy", function () { act("copy", "Copied text"); });
  addEventListener("beforeprint", function () { act("resume", "Printed the page"); });
  $.addEventListener("visibilitychange", function () { if ($.hidden) send(); });
  addEventListener("pagehide", send);
})();
