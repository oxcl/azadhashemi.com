/* What is made of one visit: the untrusted report of js/seen.js in, a clean row out. No storage here, so it can be tested on its own. */
const text = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n) : "");
const num = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
export const slug = (v) => text(v, 200).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const KINDS = new Set(["resume", "contact", "link", "play", "copy"]);

export const isBot = (ua) => !ua || /bot\b|bot\/|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|embed|curl|wget|python|java\/|go-http|okhttp|axios|node|headless|lighthouse|pagespeed|monitor|scan|proofpoint|barracuda|mimecast/i.test(ua);
/** Networks of data centres: mail scanners and link checkers open pages from there, people hardly ever (a VPN now and then). */
const HOSTING = /amazon|aws|google|microsoft|azure|digitalocean|ovh|hetzner|linode|akamai|cloudflare|oracle|alibaba|tencent|contabo|vultr|choopa|leaseweb|m247|datacamp|proofpoint|barracuda|mimecast|zscaler|forcepoint|censys|hosting|data ?cent|server/i;

export function device(ua, touch) {
  const os = /iPhone|iPod/.test(ua) ? "iPhone" : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "";
  const app = /LinkedInApp/.test(ua) ? "LinkedIn app" : /Instagram|FBAN|FBAV/.test(ua) ? "Facebook/Instagram app" : /Edg/.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "";
  const kind = os === "iPhone" || (os === "Android" && /Mobile/.test(ua)) ? "phone" : os === "iPad" || os === "Android" ? "tablet" : os ? "computer" : "";
  return { kind, name: [os, app].filter(Boolean).join(", ") };
}
export function source(from, tag, host) {
  if (text(tag, 60)) return text(tag, 60);
  let h = ""; try { h = new URL(from).hostname.replace(/^www\./, ""); } catch { return ""; }
  if (h === host || h.endsWith("." + host)) return "";
  const known = [[/^(t\.co|x\.com|twitter\.com)$/, "X"], [/(^|\.)linkedin\.|^lnkd\.in$|linkedin\.android/, "LinkedIn"], [/(^|\.)github\.(com|io)$/, "GitHub"], [/(^|\.)google\./, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/duckduckgo\.com$/, "DuckDuckGo"], [/^dev\.to$/, "dev.to"], [/(^|\.)reddit\.com$/, "Reddit"], [/ycombinator\.com$/, "Hacker News"], [/mail\.|outlook\.|(^|\.)office\.com$/, "Webmail"]];
  return (known.find(([re]) => re.test(h)) || [0, h])[1].slice(0, 60);
}

/** body: the parsed report. net: { ua, cf, host, visitor }. Returns null for something that is no report. */
export function read(body, net) {
  if (!body || typeof body !== "object" || !/^[0-9a-f]{24}$/.test(body.id)) return null;
  const page = text(body.page, 160).replace(/\/+$/, "").replace(/\.html$/, "") || "/";
  if (!/^\/[A-Za-z0-9/_.%-]*$/.test(page)) return null;
  const cf = net.cf || {}, d = device(net.ua || "", body.touch === true), parts = {};
  let left = 40;
  if (body.parts && typeof body.parts === "object") for (const [k, v] of Object.entries(body.parts)) { const name = text(k, 100), s = num(v, 86400); if (name && s && left-- > 0) parts[name] = s; }
  const acts = (Array.isArray(body.acts) ? body.acts : []).slice(0, 40).filter((a) => Array.isArray(a) && KINDS.has(a[1])).map((a) => [num(a[0], 86400), a[1], text(a[2], 80)]);
  const active = num(body.active, 86400), org = text(cf.asOrganization, 80), human = body.human === true;
  // sure: a robot by name. likely: from a data centre, and nobody touched anything
  const robot = body.robot === true || isBot(net.ua) || (HOSTING.test(org) && !human && active < 60);
  return { id: body.id, n: num(body.n, 1e6), page, link: slug(body.link), source: source(body.from, body.tag, net.host), visitor: net.visitor || "",
    country: text(cf.country, 2), city: text(cf.city, 60), region: text(cf.region, 60), org, hosting: HOSTING.test(org) ? 1 : 0, device: d.kind, browser: d.name, lang: text(body.lang, 16), tz: text(body.tz, 40), screen: num(body.w, 20000),
    active, total: num(body.total, 604800), depth: num(body.depth, 100), parts, acts, robot: robot ? 1 : 0 };
}

/** How interested: 3 took the resume or got in touch, 2 read it, 1 had a look. */
export function level(v) {
  const kinds = new Set(v.acts.map((a) => a[1]));
  if (kinds.has("resume") || kinds.has("contact")) return 3;
  return v.active >= 45 || kinds.has("link") || kinds.has("copy") ? 2 : 1;
}
