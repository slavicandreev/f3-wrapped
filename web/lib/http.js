import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { rpc } from "./db.js";

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const ip = req => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
export function cookies(req) {
  return Object.fromEntries(String(req.headers.cookie || "").split(";").map(c => c.trim().split(/=(.*)/s)).filter(p => p[0]).map(([k, v]) => [k, decodeURIComponent(v || "")]));
}
const sign = v => createHmac("sha256", process.env.SESSION_SECRET).update(v).digest("base64url");
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export function sessionCookie() {
  const v = `${process.env.SESSION_VERSION || "1"}.${Date.now()}`;
  return `fw_session=${v}.${sign(v)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${90 * 86400}`;
}
export function hasSession(req) {
  const raw = cookies(req).fw_session || "";
  const i = raw.lastIndexOf("."); if (i < 0) return false;
  const v = raw.slice(0, i), sig = raw.slice(i + 1);
  return v.split(".")[0] === (process.env.SESSION_VERSION || "1") && same(sig, sign(v));
}
export function checkPassword(pw) {
  const h = createHash("sha256").update(String(pw || "")).digest("hex");
  return same(h, process.env.SITE_PASSWORD_SHA256 || "x");
}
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
export function requireSession(req, res) {
  if (hasSession(req)) return true;
  res.writeHead(302, { location: `/login?next=${encodeURIComponent(req.url.startsWith("/api/") ? "/" : req.url)}` });
  res.end();
  return false;
}
