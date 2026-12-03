import { rpc } from "../lib/db.js";
import { json, hasSession, allowed, ip } from "../lib/http.js";
export default async function handler(req, res) {
  if (!hasSession(req)) return json(res, 401, { error: "Log in to share." });
  const userId = Number.parseInt(req.body?.userId, 10);
  if (!Number.isFinite(userId)) return json(res, 400, { error: "Missing PAX." });
  if (req.method === "POST") {
    if (!(await allowed(`share:${ip(req)}`, 3600, 20))) return json(res, 429, { error: "Too many share links. Try again later." });
    return json(res, 200, { token: await rpc("share_create", { p_user_id: userId }) });
  }
  if (req.method === "DELETE") { await rpc("share_revoke", { p_user_id: userId }); return json(res, 200, { ok: true }); }
  json(res, 405, { error: "method" });
}
