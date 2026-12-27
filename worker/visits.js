/* The visits, in the small database of one Durable Object (SQLite). Rows are deleted after a year. The visitor's address (IP) is used for two
   things and never stored: Cloudflare turns it into a city, and a one-way mark is made of it with a secret that is thrown away every 30 days,
   so that two visits in one month can be told to come from the same device. */
import { DurableObject } from "cloudflare:workers";
import { read, level, slug } from "./visit.js";

const DAY = 86400e3, KEEP = 365 * DAY, SALT_FOR = 30 * DAY, MAX_ROWS = 100000, PER_HOUR = 60;
const COLS = ["id", "n", "page", "link", "source", "visitor", "country", "city", "region", "org", "hosting", "device", "browser", "lang", "tz", "screen", "active", "total", "depth", "parts", "acts", "robot"];
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export class Visits extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, at INTEGER NOT NULL, last INTEGER NOT NULL, ${COLS.slice(1).map((c) => c + (/^(n|hosting|screen|active|total|depth|robot)$/.test(c) ? " INTEGER" : " TEXT") + " NOT NULL").join(", ")});
      CREATE INDEX IF NOT EXISTS visits_at ON visits (at);
      CREATE TABLE IF NOT EXISTS links (slug TEXT PRIMARY KEY, name TEXT NOT NULL, page TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS kept (k TEXT PRIMARY KEY, v TEXT NOT NULL, at INTEGER NOT NULL)`);
    this.busy = new Map();                                         // mark -> [hour, new visits, reports]
  }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }

  async mark(ip, ua) {
    let s = this.one("SELECT v, at FROM kept WHERE k = 'salt'");
    if (!s || Date.now() - s.at > SALT_FOR) {
      s = { v: hex(crypto.getRandomValues(new Uint8Array(32))) };
      this.sql.exec("INSERT OR REPLACE INTO kept (k, v, at) VALUES ('salt', ?, ?)", s.v, Date.now());
    }
    return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s.v + "|" + ip + "|" + ua))).slice(0, 16);
  }

  async track(body, net) {
    const visitor = await this.mark(net.ip, net.ua), v = read(body, { ...net, visitor });
    if (!v) return false;
    const now = Date.now(), hour = Math.floor(now / 3600e3), old = this.one("SELECT n, visitor FROM visits WHERE id = ?", v.id);
    let b = this.busy.get(visitor);
    if (!b || b[0] !== hour) { if (this.busy.size > 5000) this.busy.clear(); this.busy.set(visitor, b = [hour, 0, 0]); }
    if (++b[2] > PER_HOUR * 10 || (!old && ++b[1] > PER_HOUR)) return false;
    if (old && (old.n >= v.n || old.visitor !== visitor)) return false;      // an older report that arrived late, or not the same visitor
    if (!old && this.one("SELECT COUNT(*) AS c FROM visits").c >= MAX_ROWS) return false;
    const row = COLS.map((c) => (c === "parts" || c === "acts" ? JSON.stringify(v[c]) : v[c]));
    this.sql.exec(`INSERT INTO visits (at, last, ${COLS.join(", ")}) VALUES (?, ?${", ?".repeat(COLS.length)})
      ON CONFLICT (id) DO UPDATE SET last = excluded.last, ${COLS.slice(1).filter((c) => !["page", "link", "source"].includes(c)).map((c) => c + " = excluded." + c).join(", ")}`, now, now, ...row);
    return true;
  }

  /** Everything the dashboard shows: the visits of the last `days` days, newest first, and every link with what ever happened to it. */
  data(days) {
    const since = days ? Date.now() - days * DAY : 0;
    const out = (r) => { const v = { ...r, parts: JSON.parse(r.parts), acts: JSON.parse(r.acts) }; v.level = level(v); return v; };
    return {
      now: Date.now(), first: (this.one("SELECT MIN(at) AS a FROM visits") || {}).a || 0,
      visits: this.sql.exec("SELECT * FROM visits WHERE at >= ? ORDER BY at DESC LIMIT 3000", since).toArray().map(out),
      tagged: this.sql.exec("SELECT * FROM visits WHERE link <> '' ORDER BY at DESC LIMIT 3000").toArray().map(out),
      links: this.sql.exec("SELECT * FROM links ORDER BY at DESC").toArray()
    };
  }
  link(s) { return this.one("SELECT slug, page FROM links WHERE slug = ?", slug(s)) || null; }
  addLink(name, page) {
    name = String(name || "").replace(/\s+/g, " ").trim().slice(0, 80);
    const s = slug(name);
    if (!s) return "Give it a name with letters or numbers in it.";
    if (this.one("SELECT slug FROM links WHERE slug = ?", s)) return "There is already a link with this name.";
    this.sql.exec("INSERT INTO links (slug, name, page, at) VALUES (?, ?, ?, ?)", s, name, page, Date.now());
    return "";
  }
  dropLink(s) { this.sql.exec("DELETE FROM links WHERE slug = ?", String(s)); }

  /** The lock of the dashboard: { hash, salt, key, used }. key signs the cookies, used is the setup code (its hash) the password was set with. */
  lock() { const r = this.one("SELECT v FROM kept WHERE k = 'lock'"), l = r ? JSON.parse(r.v) : {}; return { key: l.key || "", used: l.used || "" }; }
  async derive(password, salt) {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256);
  }
  async setPassword(password, code) {
    const random = () => hex(crypto.getRandomValues(new Uint8Array(32))), salt = random(), key = random(), hash = hex(await this.derive(password, salt));
    if (this.lock().used === code) return "";                      // a code works once
    this.sql.exec("INSERT OR REPLACE INTO kept (k, v, at) VALUES ('lock', ?, ?)", JSON.stringify({ hash, salt, key, used: code }), Date.now());
    return key;
  }
  async checkPassword(password) {
    const r = this.one("SELECT v FROM kept WHERE k = 'lock'"), l = r ? JSON.parse(r.v) : { hash: "0".repeat(64), salt: "none" };   // no password yet: the same work, never right
    const got = new TextEncoder().encode(hex(await this.derive(password, l.salt)));
    return crypto.subtle.timingSafeEqual(got, new TextEncoder().encode(l.hash));
  }

  /** Wrong passwords and codes: ten in a quarter of an hour from one address, then it has to wait. */
  async tries(ip, failed) {
    const k = "try:" + (await this.mark(ip, "login")), r = this.one("SELECT v, at FROM kept WHERE k = ?", k), fresh = r && Date.now() - r.at < 900e3, n = fresh ? +r.v : 0;
    if (failed) this.sql.exec("INSERT OR REPLACE INTO kept (k, v, at) VALUES (?, ?, ?)", k, String(n + 1), fresh ? r.at : Date.now());
    return n < 10;
  }
  sweep() {
    this.sql.exec("DELETE FROM visits WHERE at < ?", Date.now() - KEEP);
    this.sql.exec("DELETE FROM kept WHERE k LIKE 'try:%' AND at < ?", Date.now() - DAY);
    this.sql.exec("DELETE FROM kept WHERE k = 'salt' AND at < ?", Date.now() - SALT_FOR);
  }
}
