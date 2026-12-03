// Nightly: refresh recent F3 Legacy workouts from the F3 Nation API, recompute every Wrapped.
import { rpc } from "../lib/db.js";
import { listInstances, fetchInstance, pool } from "../lib/f3.js";
import { computeAll } from "../lib/compute.js";
const YEAR = 2026, REGION = 48563;
export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) { res.writeHead(401); return res.end(); }
  const started = Date.now(), today = new Date().toISOString().slice(0, 10) > `${YEAR}-12-31` ? `${YEAR}-12-31` : new Date().toISOString().slice(0, 10);
  const stats = { today };
  try {
    if (process.env.F3_API_KEY) {
      const list = (await listInstances(REGION, `${YEAR}-01-01`, `${YEAR}-12-31`)).filter(i => i.startDate <= today);
      const known = new Map((await rpc("raw_index", { p_year: YEAR })).map(r => [Number(r.id), r]));
      const recent = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10);
      const weekAgo = Date.now() - 7 * 864e5;
      const todo = list.filter(i => !known.has(i.id) || i.startDate >= recent || Date.parse(known.get(i.id).fetched_at) < weekAgo).slice(0, 400);
      const fetched = await pool(todo, 6, row => fetchInstance(row, REGION));
      for (let i = 0; i < fetched.length; i += 100) {
        const chunk = fetched.slice(i, i + 100);
        await rpc("raw_upsert", { p_instances: chunk.map(c => c.instance), p_attendance: chunk.flatMap(c => c.attendance) });
      }
      Object.assign(stats, { listed: list.length, fetched: fetched.length });
    } else stats.skippedIngest = "F3_API_KEY not set";
    const raw = await rpc("raw_dump", { p_year: YEAR });
    const instances = raw.instances.map(i => ({ ...i, date: String(i.date).slice(0, 10) }));
    const { wrapped } = computeAll({ instances, attendance: raw.attendance, year: YEAR, today });
    const rows = [...wrapped].map(([user_id, data]) => ({ user_id, f3_name: data.name, data }));
    let n = 0;
    for (let i = 0; i < rows.length; i += 40) n += await rpc("wrapped_upsert", { p_rows: rows.slice(i, i + 40) });
    Object.assign(stats, { wrapped: n, seconds: Math.round((Date.now() - started) / 1000) });
    await rpc("sync_log", { p_status: "ok", p_stats: stats, p_error: null });
    res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(stats));
  } catch (e) {
    await rpc("sync_log", { p_status: "failed", p_stats: stats, p_error: String(e.message || e) }).catch(() => {});
    res.writeHead(500, { "content-type": "application/json" }); res.end(JSON.stringify({ error: String(e.message || e) }));
  }
}
