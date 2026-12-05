import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { rpc } from "./db.js";

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const ip = req => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
export function cookies(req) {
  return Object.fromEntries(String(req.headers.cookie || "").split(";").map(c => c.trim().split(/=(.*)/s)).filter(p => p[0]).map(([k, v]) => [k, decodeURIComponent(v || "")]));
}
const sign = v => createHmac("sha256", process.env.SESSION_SECRET).update(v).digest("base64url");
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
// Session cookie: "<version>.<user_id>.<issued ms>.<hmac>". Set when a PAX opens their emailed link.
export function sessionCookie(userId) {
  const v = `${process.env.SESSION_VERSION || "1"}.${Number(userId)}.${Date.now()}`;
  return `fw_session=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${90 * 86400}`;
}
export function sessionUser(req) {
  const raw = cookies(req).fw_session || "";
  const i = raw.lastIndexOf("."); if (i < 0) return null;
  const v = raw.slice(0, i), sig = raw.slice(i + 1), [ver, uid] = v.split(".");
  if (ver !== (process.env.SESSION_VERSION || "1") || !same(sig, sign(v))) return null;
  const n = Number.parseInt(uid, 10);
  return Number.isFinite(n) ? n : null;
}
export const hasSession = req => sessionUser(req) !== null;
// absolute site URL on the domain that was requested (known hosts only), else SITE_URL
export function siteUrl(req) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase();
  return /^(f3-wrapped\.vercel\.app|[a-z0-9-]+\.f3legacydfw\.com)$/.test(host) ? `https://${host}` : (process.env.SITE_URL || "https://f3-wrapped.vercel.app").replace(/\/$/, "");
}
export const sha256 = s => createHash("sha256").update(String(s)).digest("hex");
export async function allowed(key, windowSec, max) {
  try { return await rpc("rate_hit", { p_key: key, p_window: windowSec, p_max: max }); } catch { return true; }
}
export function html(res, status, body, headers = {}) {
  res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", ...headers });
  res.end(body);
}
export function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}
export function redirect(res, location, headers = {}) {
  res.writeHead(302, { location, "cache-control": "no-store", ...headers });
  res.end();
}
