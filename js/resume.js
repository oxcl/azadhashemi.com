/* Writes the text of The Work from the page's own data (<script id="resume-data">, put there by scripts/build.mjs). The build runs this
   file once per page, so a visitor's browser finds the paper already written, sees that by its data-sig, and leaves it alone; it
   only hands the data to js/haul.js. Nothing is fetched. */
(function () {
  var src = document.getElementById("resume-data");
  if (!src) return;
  var data = JSON.parse(src.textContent), path = src.getAttribute("data-path") || "";
  // an address without a page of its own gets the main page's file: go to the main page
  if (location.pathname.replace(/^\/+|\/+$|\.html$/g, "").replace(/^index$/, "") !== path) { location.replace("/"); return; }

  var flow = document.getElementById("workFlow");

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function years(o) {
    if (!o || !o.start) return "";
    var a = o.start.slice(0, 4), b = o.end === "present" ? "Now" : o.end.slice(0, 4);
    return a === b ? a : a + " – " + b;
  }
  var METRIC = /\b\d[\d.,]*\s?[x×%](?:\s[a-z-]+)?/i;
  /** A paragraph with the hand-drawn marks: the first metric ("600x performance") circled, the first top skill highlighted. */
  function para(text, terms) {
    var p = el("p"), rest = text, m = METRIC.exec(rest), hit = null;
    for (var i = 0; i < terms.length && !hit; i++) {
      var k = rest.indexOf(terms[i]);
      if (k >= 0 && (!m || k + terms[i].length <= m.index || k >= m.index + m[0].length)) hit = { at: k, len: terms[i].length, cls: "mark" };
    }
    if (m) {
      var cand = { at: m.index, len: m[0].length, cls: "circle" };
      if (!hit) hit = cand;
      else { var parts = [hit, cand].sort(function (a, b) { return a.at - b.at; }); return marked(p, rest, parts); }
    }
    return marked(p, rest, hit ? [hit] : []);
  }
  function marked(p, text, hits) {
    var pos = 0;
    hits.forEach(function (h) {
      p.appendChild(document.createTextNode(text.slice(pos, h.at)));
      p.appendChild(el(h.cls === "mark" ? "mark" : "span", h.cls === "mark" ? "" : "circle", text.slice(h.at, h.at + h.len)));
      pos = h.at + h.len;
    });
    p.appendChild(document.createTextNode(text.slice(pos)));
    return p;
  }
  /** Rich text. The data marks what matters with **double stars** (optionally **text**{hl|ul|circle|b} to pick the pen); the page
      turns each into a bold run drawn with a different pen (highlighter, red underline, circle, plain bold). Text that carries no
      stars gets the same treatment automatically: metrics and the skills named in it. */
  var TERMS = [];
  var PENS = ["hl", "b", "ul"];
  var AUTO_N = /~?\b\d[\d.,]*\s?(?:[×x%]|ms|s|k|M)(?![A-Za-z])|\b(?:Tripled|Doubled|Halved|zero)\b/g;
  function escRe(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function autoMarks(text) {
    var hits = [], m, i;
    AUTO_N.lastIndex = 0;
    while ((m = AUTO_N.exec(text))) hits.push({ at: m.index, len: m[0].length, pen: "ul" });
    for (i = 0; i < TERMS.length; i++) {
      var re = new RegExp("(^|[^A-Za-z0-9.])(" + escRe(TERMS[i]) + ")(?![A-Za-z0-9])", "g");
      while ((m = re.exec(text))) hits.push({ at: m.index + m[1].length, len: TERMS[i].length, pen: "" });
    }
    hits.sort(function (a, b) { return a.at - b.at || b.len - a.len; });
    var out = [], end = -1;
    hits.forEach(function (h) { if (h.at >= end && out.length < 3 && (!out.length || h.at - end > 24)) { out.push(h); end = h.at + h.len; } });
    return out;
  }
  function parseStars(text) {
    var out = [], re = /\*\*(.+?)\*\*(?:\{(hl|ul|circle|b)\})?/g, m;
    while ((m = re.exec(text))) out.push({ at: m.index, len: m[0].length, text: m[1], pen: m[2] || "" });
    return out;
  }
  /** Text into sentences. "Next.js" and "3.5x" are not sentence ends, and a mark is never cut in two. */
  function sentences(text) {
    var out = [], from = 0, hit, re = /[.!?](?:\*\*(?:\{(?:hl|ul|circle|b)\})?)?\s+(?=\*{0,2}[A-Z0-9])/g;
    while ((hit = re.exec(text))) {
      var end = hit.index + hit[0].replace(/\s+$/, "").length;
      if (text.slice(0, end).split("**").length % 2 === 0) continue;   // inside a mark
      out.push(text.slice(from, end).trim()); from = re.lastIndex;
    }
    out.push(text.slice(from).trim());
    return out.filter(Boolean);
  }
  /** own: the text this is a part of has marks of its own, so nothing is added to them */
  function rich(node, text, own) {
    var hits = parseStars(text), explicit = hits.length > 0, pos = 0, k = 0;
    if (!explicit && !own) hits = autoMarks(text).map(function (h) { return { at: h.at, len: h.len, text: text.substr(h.at, h.len), pen: h.pen }; });
    hits.forEach(function (h) {
      node.appendChild(document.createTextNode(text.slice(pos, h.at)));
      var pen = h.pen || PENS[k++ % PENS.length];
      node.appendChild(el("strong", "em em-" + pen, h.text));
      pos = h.at + h.len;
    });
    node.appendChild(document.createTextNode(text.slice(pos)));
    return node;
  }
  var STARS = /\*\*(.+?)\*\*(?:\{(?:hl|ul|circle|b)\})?/g;
  function plain(t) { return String(t).replace(STARS, "$1"); }
  var ICONS = [
    '<path d="M3 8h18v11H3zM9 8V5h6v3M3 13h18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'
  ];
  function svg(inner, vb, w, h) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", vb); s.setAttribute("aria-hidden", "true");
    if (w) { s.setAttribute("width", w); s.setAttribute("height", h); }
    s.innerHTML = inner;   // our own constant markup, never data
    return s;
  }
  function yearsOfWork(jobs) {
    var lo = null, hi = null, now = new Date().toISOString().slice(0, 7);
    jobs.forEach(function (j) { if (!lo || j.start < lo) lo = j.start; var e = j.end === "present" ? now : j.end; if (!hi || e > hi) hi = e; });
    if (!lo) return 0;
    var m = (+hi.slice(0, 4) - +lo.slice(0, 4)) * 12 + (+hi.slice(5) - +lo.slice(5));
    return Math.round(m / 12);
  }

  /** The summary as a case-file "profile", not a paragraph: the first sentence is the lead, the numbers become stat cards, the stack
      becomes a row of tags, and every further sentence is one ticked line. All of it is derived from the same bio text and the same
      skills / experience, so any variant works unchanged. */
  function articleSummary(d) {
    var a = el("article", "chunk"), top = d.skills[0] ? d.skills[0].items.slice(0, 6) : [];
    a.appendChild(el("p", "ex")); a.appendChild(el("h3", "", "Summary"));
    var parts = sentences(d.bio), own = parseStars(d.bio).length > 0;   // with marks in it, exactly those are drawn; without, the summary picks its own
    d = Object.assign({}, d, { bio: plain(d.bio) });
    var lead = own ? rich(el("p"), parts[0], true) : para(parts[0], []); lead.className = "lead"; a.appendChild(lead);

    // the stat cards: years in the field, the biggest "Nx" claim, the throughput; counts only as a fallback
    var stats = [], said = /\b(\d+)\+?\s+years?\b/i.exec(d.bio), yrs = said ? +said[1] : yearsOfWork(d.experience);   // the bio's own claim wins over the computed one
    if (yrs) stats.push([String(yrs), "years shipping"]);
    // then the strongest facts this page itself states (nothing is written here that the page does not say)
    var facts = [d.bio].concat.apply([d.bio], d.experience.map(function (e) { return e.bullets.map(function (b) { return plain(b.text); }); })), all = facts.join("\n");
    var fast = 0; facts.forEach(function (t) { if (/perform|faster|runtime|speed/i.test(t)) t.replace(/(\d[\d,]*)\s?[x\u00d7](?![a-z])/gi, function (m, n) { fast = Math.max(fast, +n.replace(/,/g, "")); }); });
    if (fast > 1) stats.push([fast + "x", "faster"]);
    var thr = /\b(tripl|doubl|quadrupl)\w+\b[^.;]{0,30}\bthroughput/i.exec(all);
    if (thr) stats.push([{ tripl: 3, doubl: 2, quadrupl: 4 }[thr[1].toLowerCase()] + "x", "the throughput"]);
    if (/replac\w+ a fully manual deployment/i.test(all)) stats.push(["0", "manual deploys"]);
    // a page without such facts: counts, but only ones worth showing
    if (d.projects.length > 2) stats.push([String(d.projects.length), "projects built"]);
    var orgs = {}; d.experience.forEach(function (j) { if (j.company) orgs[j.company.trim().toLowerCase()] = 1; });
    if (Object.keys(orgs).length > 2) stats.push([String(Object.keys(orgs).length), "organizations worked with"]);
    var tools = 0; d.skills.forEach(function (g) { tools += g.items.length; });
    if (tools > 9) stats.push([String(tools), "tools on the belt"]);
    if (stats.length) {
      var row = el("div", "stats");
      stats.slice(0, 3).forEach(function (t) { var c = el("div", t[0].length > 3 ? "stat wide" : "stat"); c.appendChild(el("b", "", t[0])); c.appendChild(el("span", "", t[1])); row.appendChild(c); });
      a.appendChild(row);
    }

    // one ticked line per remaining sentence (the first clause is bolded: "Specialized in", "Proven track record of"...)
    var rest = parts.slice(1);
    if (rest.length) {
      var ul = el("ul", "picks");
      rest.forEach(function (t) {
        var li = el("li"), pp = own ? rich(el("p"), t, true) : para(t, top);
        while (pp.firstChild) li.appendChild(pp.firstChild);
        ul.appendChild(li);
      });
      a.appendChild(ul);
    }
    if (top.length) {
      var tags = el("ul", "chips"); tags.setAttribute("aria-label", "Main tools");
      top.forEach(function (n) { tags.appendChild(el("li", "", n)); });
      a.appendChild(tags);
    }
    return a;
  }
  /** The company as a sticker: its logo (a round sticker with a white edge) next to the name in marker, and a hand-drawn arrow
      pointing at a note about it. `j.logo` is an image URL (https, or a path on this site); without one, the initials. */
  // until the resume data carries a `logo` field of its own, known organisations are matched here by their id or name; "pad" = a transparent logo that needs room
  var LOGOS = { "alfa-niroo-aria": "assets/work/logo-alfa-niroo-aria.webp?v=20261212hp", "payame-noor": "pad:assets/work/logo-payame-noor.svg?v=20261212hp", "payame-noor-university": "pad:assets/work/logo-payame-noor.svg?v=20261212hp" };
  /** The head of a job or a degree: round logo sticker | name, the arrow note, then a line with the role and its dates. */
  function head(o) {
    var box = el("div", "jobhead"), logo = el("span", "logo"), src = o.logo || LOGOS[o.id] || LOGOS[o.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")] || "";
    if (src.indexOf("pad:") === 0) { src = src.slice(4); logo.className = "logo pad"; }
    if (src && /^(https:\/\/|assets\/)/.test(src)) {
      var im = el("img"); im.setAttribute("loading", "lazy"); im.src = src; im.alt = ""; im.width = 64; im.height = 64; im.decoding = "async"; logo.appendChild(im);
    } else {
      logo.className = "logo mono"; logo.textContent = o.name.split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase();
    }
    box.appendChild(logo);
    var txt = el("div", "co-t"); txt.appendChild(el("b", "co-n", o.name));
    if (o.note) {
      var note = el("p", "co-note");
      note.appendChild(svg('<path d="M6 4 C 4 18, 14 26, 34 28 M34 28 L 24 22 M34 28 L 25 35" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>', "0 0 42 40"));
      note.appendChild(el("span", "", o.note));
      txt.appendChild(note);
    }
    var row = el("p", "rolerow"); row.appendChild(el("span", "role", o.role)); row.appendChild(el("b", "stamp", o.when));
    txt.appendChild(row);
    box.appendChild(txt);
    return box;
  }
  function company(j) { return head({ id: j.id, logo: j.logo, name: j.company, note: [j.about, j.location].filter(Boolean).join(" · "), role: j.role, when: years(j) }); }
  function articleJob(j, first, heading) {
    var a = el("article", "chunk"); a.appendChild(el("p", "ex"));
    if (first) a.appendChild(el("h3", "sec", heading || "Work experience"));   // one heading for the whole run of jobs, same level as "Summary"
    a.appendChild(company(j));
    if (j.summary) a.appendChild(rich(el("p"), j.summary));
    if (j.bullets.length) { var ul = el("ul"); j.bullets.forEach(function (b) { ul.appendChild(rich(el("li"), b.text)); }); a.appendChild(ul); }
    return a;
  }
  function articleWriting(list) {
    var a = el("article", "chunk"); a.appendChild(el("p", "ex")); a.appendChild(el("h3", "", "Writing"));
    var ul = el("ul");
    list.forEach(function (w) {
      var li = el("li"), t = el(w.url ? "a" : "b", "", w.title);
      if (w.url) { t.href = w.url; t.target = "_blank"; t.rel = "noopener"; }
      li.appendChild(t); if (w.date) li.appendChild(document.createTextNode(" \u2014 " + w.date.slice(0, 4))); ul.appendChild(li);
    });
    a.appendChild(ul); return a;
  }
  function articleEducation(e, first) {
    var a = el("article", "chunk"); a.appendChild(el("p", "ex"));
    if (first) a.appendChild(el("h3", "sec", "Education"));
    a.appendChild(head({ id: e.id, logo: e.logo, name: e.school, note: e.location, role: e.degree, when: years(e) }));
    if (e.notes) a.appendChild(rich(el("p"), e.notes));
    if (e.coursework && e.coursework.length) {
      a.appendChild(el("p", "course", "Relevant coursework"));
      var tags = el("ul", "chips"); e.coursework.forEach(function (c) { tags.appendChild(el("li", "", c)); }); a.appendChild(tags);
    }
    return a;
  }
  /** Logo slugs (simple-icons names). The data's own `icons` (group.icons[name]) wins; this map covers data that has none yet. */
  var SKILL_ICONS = { "JavaScript": "javascript", "TypeScript": "typescript", "C/C++": "cplusplus", "C#": "dotnet", "Go": "go", "Java": "openjdk", "Lua": "lua", "Bash": "gnubash", "Python": "python", "React 19": "react", "React": "react", "Next.js": "nextdotjs", "Vite": "vite", "Storybook": "storybook", "NestJS": "nestjs", "Express.js": "express", "Java Spring Boot": "spring", "GraphQL": "graphql", "OpenAPI": "openapiinitiative", "Swagger": "swagger", "PostgreSQL": "postgresql", "MySQL": "mysql", "MongoDB": "mongodb", "SQLite": "sqlite", "Docker": "docker", "GitHub Actions": "githubactions", "Nix/NixOS": "nixos", "NixOS": "nixos", "Proxmox": "proxmox", "Cloudflare Edge": "cloudflare", "Vercel": "vercel", "Coolify": "coolify", "VMware ESXi": "vmware", "Terraform": "terraform", "Ansible": "ansible", "Kubernetes": "kubernetes", "RabbitMQ": "rabbitmq", "Prometheus": "prometheus", "Grafana": "grafana", "Git": "git", "Linux": "linux", "ESP32": "espressif", "OpenWrt": "openwrt", "QMK Firmware": "qmk" };
  /** Skills with no brand logo get a plain line icon (Lucide, ISC licence); these win over whatever the data says. */
  var SKILL_LINE = { "SQL": "sql", "CI/CD": "ci-cd", "Serverless": "serverless", "REST APIs": "rest", "HIDAPI & USB Communication": "usb", "Unit Testing": "testing", "System Administration": "sysadmin", "Computer Networks": "network", "TCP/IP & Network Stack": "tcpip" };
  var SKILL_V = "20261212hp";
  function skillCard(name, slug, i) {
    var li = el("li", "sk n" + (i % 3));
    if (slug) {
      var im = new Image(); im.src = "assets/skills/" + encodeURIComponent(slug) + ".svg?v=" + SKILL_V; im.alt = ""; im.width = 44; im.height = 44;
      im.decoding = "async"; im.setAttribute("loading", "lazy"); im.className = "sk-logo"; li.appendChild(im);
    } else {
      li.appendChild(el("span", "sk-logo mono", name.replace(/[^A-Za-z0-9+#]/g, "").slice(0, 2)));
    }
    li.appendChild(el("span", "sk-n", name));
    return li;
  }
  function articleSkills(groups) {
    var a = el("article", "chunk"); a.appendChild(el("p", "ex")); a.appendChild(el("h3", "sec", "Skills"));
    var k = 0;
    groups.forEach(function (g) {
      a.appendChild(el("h4", "skg", g.group));
      var row = el("ul", "skrow"); row.tabIndex = 0; row.setAttribute("aria-label", g.group);
      g.items.forEach(function (name) { row.appendChild(skillCard(name, SKILL_LINE[name] || (g.icons && g.icons[name]) || SKILL_ICONS[name] || "", k++)); });
      a.appendChild(row);
    });
    return a;
  }
  function articleLanguages(list) {
    var a = el("article", "chunk"); a.appendChild(el("p", "ex")); a.appendChild(el("h3", "", "Languages"));
    var ul = el("ul", "langs"); list.forEach(function (l) { var li = el("li"); li.appendChild(el("b", "", l.name)); li.appendChild(document.createTextNode(" \u2014 " + l.level)); ul.appendChild(li); }); a.appendChild(ul);
    return a;
  }

  /** The poses (the man at the desk) follow the text. Every exhibit is a place where the pose can change: the first one is the
      opening pose, the last two are the reading poses (card in hand), the ones in between cycle through the desk poses. A job also
      offers its 2nd-4th bullet as places, so a long job gets more scenes. */
  var MIDDLE = ["p2", "p3", "p8", "p9", "p11"];
  function assignPoses(articles) {
    var anchors = [];
    articles.forEach(function (a) {
      anchors.push(a);
      if (a.getAttribute("data-kind") === "job") [].slice.call(a.querySelectorAll("li")).slice(1, 4).forEach(function (li) { anchors.push(li); });
    });
    var n = anchors.length, k = 0;
    anchors.forEach(function (x, i) {
      var pose = i === 0 ? "p1" : i === n - 1 && n > 1 ? (n > 2 ? "p5" : "p4") : i === n - 2 && n > 2 ? "p4" : MIDDLE[k++ % MIDDLE.length];
      x.setAttribute("data-pose", pose);
    });
  }

  function sig(d) { var s = "r4" + JSON.stringify(d), h = 5381;   // "r4": bump when the markup the renderer makes changes, or pages that already show the old markup keep it
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); }

  // the projects have their own section now (js/haul.js builds it from this data): hand it over, whether or not this paper changes
  function publish(d) {
    window.__resume = d;
    try { window.dispatchEvent(new CustomEvent("resume:data", { detail: d })); } catch (e) {}
  }
  // helpers for js/haul.js (same pens, same text rules)
  window.ResumeText = { rich: rich, sentences: sentences, plain: plain, terms: function () { return TERMS.slice(); } };
  // the baked page still carries a projects chunk until the first render replaces it: it does not belong on this paper any more
  if (flow) [].slice.call(flow.querySelectorAll('[data-kind="projects"]')).forEach(function (n) { n.remove(); });

  function render(d) {
    TERMS = [];
    (d.skills || []).forEach(function (g) { g.items.forEach(function (n) { if (n.length > 2 && TERMS.indexOf(n) < 0 && !/^(?:Other|REST APIs|Serverless)$/.test(n)) TERMS.push(n); }); });
    TERMS.sort(function (a, b) { return b.length - a.length; });
    publish(d);
    if (!flow) return;
    var s = sig(d);
    if (flow.getAttribute("data-sig") === s) return;   // the page already shows exactly this
    var verdict = flow.querySelector("[data-verdict]");
    [].slice.call(flow.querySelectorAll("[data-gen]")).forEach(function (n) { n.remove(); });
    var made = [], letter = 0;
    var add = function (a, kind) { a.setAttribute("data-gen", ""); a.setAttribute("data-kind", kind); a.querySelector(".ex").textContent = "Exhibit " + String.fromCharCode(65 + letter++); made.push(a); };
    (d.sections || []).forEach(function (sec) {
      if (sec === "bio" && d.bio) add(articleSummary(d), "bio");
      if (sec === "experience") d.experience.forEach(function (j, i) { add(articleJob(j, i === 0), "job"); });
      // projects are not on this paper any more: js/haul.js shows them (section "The Haul")
      if (sec === "volunteering") (d.volunteering || []).forEach(function (j, i) { add(articleJob(j, i === 0, "Volunteering"), "job"); });
      if (sec === "writing" && (d.writing || []).length) add(articleWriting(d.writing), "writing");
      if (sec === "education") d.education.forEach(function (e, i) { add(articleEducation(e, i === 0), "education"); });
      if (sec === "skills" && d.skills.length) add(articleSkills(d.skills), "skills");
      if (sec === "languages" && d.languages.length) add(articleLanguages(d.languages), "languages");
    });
    assignPoses(made);
    made.forEach(function (a) { flow.insertBefore(a, verdict); });
    flow.setAttribute("data-sig", s);
    window.dispatchEvent(new Event("resume:updated"));   // js/work.js re-measures the scroll scenes
  }

  render(data);
})();
