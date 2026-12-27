/* Turns the profile Coco Jobs sends (webhook version 3) into what the pages are built from: { "": main page, "backend": …, … },
   plus `extra`: { path: { listed, canonical } } for the addresses that must not be found by anyone who was not given them.
   Every page arrives already put together, in the order to show. Unknown fields, types and sections are ignored; anything missing
   is simply not shown. All text stays plain text here. */
const str = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const strs = (v) => arr(v).map(str).filter(Boolean);
export const https = (v) => { try { const u = new URL(str(v)); return u.protocol === "https:" ? u.href : ""; } catch { return ""; } };
const email = (v) => (/^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(str(v)) ? str(v) : "");
const date = (v) => (/^\d{4}(-\d{2}){0,2}$/.test(str(v)) ? str(v) : "");
const LEVELS = { native: "Native", c2: "Fluent - C2", c1: "Advanced - C1", b2: "Upper intermediate - B2", b1: "Intermediate - B1", a2: "Elementary - A2", a1: "Beginner - A1" };
/** Their section names -> ours. */
const SECTIONS = { intro: "bio", experience: "experience", projects: "projects", volunteering: "volunteering", education: "education", writing: "writing", skills: "skills", languages: "languages" };
const REPO = /^https:\/\/(www\.)?(github|gitlab|codeberg|bitbucket)\./;

function skillGroups(v) {
  return arr(v).map(obj).map((g) => {
    const items = [], icons = {};
    for (const s of arr(g.items).map(obj)) {
      const name = str(s.name), icon = str(s.icon);
      if (!name || items.includes(name)) continue;
      items.push(name);
      if (/^[a-z0-9-]+$/.test(icon)) icons[name] = icon;
    }
    return { group: str(g.group), items, icons };
  }).filter((g) => g.group && g.items.length);
}

const MAKE = {
  job(d, base, bullets) {
    const start = date(d.start), end = date(d.end) || (start ? "present" : "");
    return str(d.organization) && { ...base, company: str(d.organization), role: str(d.title), about: str(d.about), location: str(d.location), start, end, summary: str(d.summary), bullets };
  },
  project(d, base, bullets) {
    const links = arr(d.links).map(obj).map((l) => ({ url: https(l.url), kind: str(l.kind) })).filter((l) => l.url);
    const repo = (links.find((l) => l.kind === "source") || links.find((l) => !l.kind && REPO.test(l.url)) || { url: "" }).url;
    const site = (links.find((l) => l.kind === "live") || links.find((l) => !l.kind && l.url !== repo) || { url: "" }).url;
    return str(d.title) && { ...base, name: str(d.title), url: site || repo || (links[0] || { url: "" }).url, repo, site, note: str(d.note), tags: strs(d.tags),
      summary: [str(d.summary), ...bullets.map((b) => b.text)].filter(Boolean).map((t) => t.replace(/([^.!?*}])$/, "$1.")).join(" ") };
  },
  education(d, base) {
    const degree = str(d.degree), field = str(d.field), start = date(d.start), end = date(d.end);
    return str(d.school) && { ...base, school: str(d.school), location: str(d.location), start: start || end, end: end || start,
      degree: field && !degree.toLowerCase().includes(field.toLowerCase()) ? [degree, field].filter(Boolean).join(" in ") : degree, notes: str(d.notes), coursework: strs(d.coursework) };
  },
  writing(d, base) { return str(d.title) && { ...base, title: str(d.title), url: https(d.link), date: date(d.date) }; }
};
MAKE.volunteer = MAKE.job;

function page(p, v) {
  const of = (type) => arr(v.entries).map(obj).filter((e) => e.type === type).map((e) => {
    const d = obj(e.data), bullets = arr(e.bullets).map(obj).map((b) => ({ id: str(b.id), text: str(b.text) })).filter((b) => b.text);
    return MAKE[type](d, { id: str(e.id), logo: https(d.logo) }, bullets);
  }).filter(Boolean);
  return {
    name: str(p.name), headline: str(v.headline), email: email(v.email), location: str(p.location),
    links: arr(p.links).map(obj).map((l) => ({ label: str(l.label), url: https(l.url) })).filter((l) => l.url),
    bio: str(v.intro), experience: of("job"), projects: of("project"), volunteering: of("volunteer"), education: of("education"), writing: of("writing"),
    skills: skillGroups(v.skills),
    languages: arr(p.languages).map(obj).map((l) => ({ name: str(l.language), level: LEVELS[str(l.level).toLowerCase()] || str(l.level) })).filter((l) => l.name),
    sections: strs(v.sections).map((s) => (Object.hasOwn(SECTIONS, s) ? SECTIONS[s] : "")).filter(Boolean)
  };
}

export const address = (v) => {
  const s = str(v), path = s.replace(/^\/+|\/+$/g, "");
  if (path === "") return s === "/" ? "" : null;
  return /^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(path) && !/^(api|assets|css|js|index|next|built|blog|for|dashboard|privacy)(\/|$)/.test(path) ? path : null;
};
export function pagesFrom(body) {
  const p = obj(obj(body).profile), pages = {}, extra = {};
  let left = 0;
  for (const v of arr(p.pages).map(obj)) {
    const path = address(v.path), alias = address(v.alias);
    if (path === null || Object.hasOwn(pages, path)) { left++; continue; }
    pages[path] = page(p, v);
    extra[path] = { listed: path === "" || v.listed === true, canonical: "" };
    if (alias && !Object.hasOwn(pages, alias)) { pages[alias] = pages[path]; extra[alias] = { listed: false, canonical: v.listed === true ? "/" + path : "" }; }
  }
  if (left) console.warn(left + " page(s) left out: unusable or double address");
  if (!pages[""]) throw new Error("the profile has no main page");
  return { pages, extra };
}
