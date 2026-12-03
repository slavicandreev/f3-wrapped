import { rpc } from "../lib/db.js";
import { json, hasSession, allowed, ip } from "../lib/http.js";
export default async function handler(req, res) {
  if (!hasSession(req)) return json(res, 401, { error: "login required" });
  if (!(await allowed(`search:${ip(req)}`, 3600, 300))) return json(res, 429, { error: "slow down" });
  const q = String(req.query.q || "").slice(0, 40);
  json(res, 200, await rpc("wrapped_search", { p_q: q }));
}
