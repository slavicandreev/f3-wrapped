// One-time load: push the locally pulled F3 Legacy data (data/legacy.db) into Supabase,
// compute every Wrapped with lib/compute.js and upload them.
// usage: NODE_USE_ENV_PROXY=1 node tools/load.mjs [--dry]
// There is no automatic sync: rerun this after pulling fresh data with tools/pull.py.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { computeAll } from "../lib/compute.js";
const env = Object.fromEntries(readFileSync(new URL("../.secrets/supabase.env", import.meta.url), "utf8").trim().split("\n").map(l => l.split(/=(.*)/s).slice(0, 2)));
process.env.SUPABASE_URL = env.SUPABASE_URL; process.env.SUPABASE_KEY = env.SUPABASE_KEY;
process.env.APP_SECRET = readFileSync(new URL("../.secrets/app_secret", import.meta.url), "utf8").trim();
const { rpc } = await import("../lib/db.js");
const dry = process.argv.includes("--dry");
// Data cutoff: workouts through Dec 4, 2026 count.
const YEAR = 2026, TODAY = process.env.TODAY || "2026-12-04", REGION = 48563;

const db = new DatabaseSync(new URL("../data/legacy.db", import.meta.url).pathname);
const instances = db.prepare("select i.id, i.ao_id, i.ao_name, i.date, i.name, i.pax_count, i.fng_count, d.raw from instances i left join detail d on d.id = i.id where i.date like '2026%'").all()
  .map(r => { const d = r.raw ? JSON.parse(r.raw) : {}; const m = d.meta || {};
    return { id: r.id, region_id: REGION, ao_id: r.ao_id, ao_name: r.ao_name, date: r.date, title: d.name ?? r.name,
      pax_count: d.paxCount ?? r.pax_count, fng_count: d.fngCount ?? r.fng_count, event_types: (d.eventTypes || []).map(t => t.eventTypeName),
      backblast: d.backblast || null, photos: m.low_res_files?.length ? m.low_res_files : m.files || [] }; });
const ids = new Set(instances.map(i => i.id));
const attendance = db.prepare("select instance_id, user_id, f3_name, types as type from attendance").all().filter(a => ids.has(a.instance_id));
console.log("instances", instances.length, "attendance", attendance.length);

// New in 2026 (data/pax-created.json: F3 profile created date, start-date override, EH'd by, 2025 posts).
// A profile start date decides; otherwise new = no 2025 posts and profile created after January
// (January creation dates are mostly the bulk migration, so they don't count).
const profiles = new Map(JSON.parse(readFileSync(new URL("../data/pax-created.json", import.meta.url), "utf8")).map(p => [p.user_id, {
  newThisYear: p.start ? String(p.start).startsWith("2026") : !p.n25 && p.created >= "2026-02-01",
  broughtBy: p.brought_by ? Number(p.brought_by) : null,
}]));
const { wrapped } = computeAll({ instances, attendance, year: YEAR, today: TODAY, profiles });
console.log("wrapped", wrapped.size);
writeFileSync(new URL("../data/eruzione-js.json", import.meta.url), JSON.stringify(wrapped.get(51695), null, 1));
if (dry) process.exit(0);

for (let i = 0; i < instances.length; i += 100) {
  const chunk = instances.slice(i, i + 100), cids = new Set(chunk.map(c => c.id));
  await rpc("raw_upsert", { p_instances: chunk, p_attendance: attendance.filter(a => cids.has(a.instance_id)) });
}
const rows = [...wrapped].map(([user_id, data]) => ({ user_id, f3_name: data.name, data }));
let n = 0;
for (let i = 0; i < rows.length; i += 40) n += await rpc("wrapped_upsert", { p_rows: rows.slice(i, i + 40) });
await rpc("sync_log", { p_status: "ok", p_stats: { source: "initial-load", instances: instances.length, wrapped: n }, p_error: null });
console.log("uploaded wrapped", n);
