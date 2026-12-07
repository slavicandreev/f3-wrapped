// Daily refresh, run by Vercel Cron (vercel.json "crons") at 09:00 UTC = 3 AM Central.
// Counts workouts through yesterday (Central time). The Jan 1 run picks up Dec 31; after that it does nothing,
// so the 2026 Wrapped stays fixed.
// Vercel sends "Authorization: Bearer <CRON_SECRET>"; without CRON_SECRET set the job refuses to run.
import { rpc } from "../lib/db.js";
import { sync, centralDate, addDays, YEAR } from "../lib/sync.js";

const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return send(res, 503, { error: "CRON_SECRET is not set" });
  if (req.headers.authorization !== `Bearer ${secret}`) return send(res, 401, { error: "unauthorized" });
  const asOf = addDays(centralDate(), -1);
  if (asOf > `${YEAR}-12-31`) return send(res, 200, { skipped: `${YEAR} is over; stats are final through Dec 31` });
  try {
    const { stats } = await sync({ asOf, log: m => console.log(m) });
    send(res, 200, stats);
  } catch (e) {
    console.error(e);
    await rpc("sync_log", { p_status: "error", p_stats: { asOf }, p_error: String(e.message || e).slice(0, 500) }).catch(() => {});
    send(res, 500, { error: "sync failed", asOf });
  }
}
