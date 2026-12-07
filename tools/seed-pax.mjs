// One-time: fill app.pax (used by the daily sync) from the local pulls: 2025 post counts for everyone in
// data/*.db and the F3 profile facts in data/pax-created.json.
// usage: NODE_USE_ENV_PROXY=1 node tools/seed-pax.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const env = Object.fromEntries(readFileSync(new URL("../.secrets/supabase.env", import.meta.url), "utf8").trim().split("\n").map(l => l.split(/=(.*)/s).slice(0, 2)));
process.env.SUPABASE_URL = env.SUPABASE_URL; process.env.SUPABASE_KEY = env.SUPABASE_KEY;
process.env.APP_SECRET = readFileSync(new URL("../.secrets/app_secret", import.meta.url), "utf8").trim();
const { rpc } = await import("../lib/db.js");

const posts25 = new Map(); // user_id -> Set(instance_id)
for (const f of ["legacy.db", "frisco.db", "blacklands.db"]) {
  const db = new DatabaseSync(new URL(`../data/${f}`, import.meta.url).pathname);
  for (const r of db.prepare("select a.user_id, a.instance_id from attendance a join instances i on i.id = a.instance_id where i.date like '2025%'").all()) {
    if (!posts25.has(r.user_id)) posts25.set(r.user_id, new Set());
    posts25.get(r.user_id).add(r.instance_id);
  }
}
const prof = new Map(JSON.parse(readFileSync(new URL("../data/pax-created.json", import.meta.url), "utf8")).map(p => [p.user_id, p]));
const now = new Date().toISOString();
const ids = new Set([...posts25.keys(), ...prof.keys()]);
const rows = [...ids].map(u => {
  const p = prof.get(u);
  return { user_id: u, n25: posts25.get(u)?.size || 0, created: p?.created || null, start: p?.start || null,
    brought_by: p?.brought_by ?? null, home: p?.home ?? null, profile_at: p ? now : null };
});
// check: n25 here must match what the initial load used
const off = rows.filter(r => prof.has(r.user_id) && prof.get(r.user_id).n25 !== r.n25);
console.log("rows", rows.length, "with profile", prof.size, "n25 mismatches", off.length);
let n = 0;
for (let i = 0; i < rows.length; i += 200) n += await rpc("pax_upsert", { p_rows: rows.slice(i, i + 200) });
console.log("upserted", n);
