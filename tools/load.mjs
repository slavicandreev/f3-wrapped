// One-time load: push the locally pulled data (data/legacy.db, frisco.db, blacklands.db) into Supabase,
// compute every Wrapped with lib/compute.js and upload them.
// usage: NODE_USE_ENV_PROXY=1 node tools/load.mjs [--dry]
// Daily updates are done by api/cron.js (lib/sync.js); this script was the initial load.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { computeAll } from "../lib/compute.js";
const env = Object.fromEntries(readFileSync(new URL("../.secrets/supabase.env", import.meta.url), "utf8").trim().split("\n").map(l => l.split(/=(.*)/s).slice(0, 2)));
process.env.SUPABASE_URL = env.SUPABASE_URL; process.env.SUPABASE_KEY = env.SUPABASE_KEY;
process.env.APP_SECRET = readFileSync(new URL("../.secrets/app_secret", import.meta.url), "utf8").trim();
const { rpc } = await import("../lib/db.js");
const dry = process.argv.includes("--dry");
// Data cutoff: workouts through Dec 4, 2026 count.
const YEAR = 2026, TODAY = process.env.TODAY || "2026-12-04";
// Frisco and Blacklands split from Legacy mid-year and took AOs with them; the F3 API now files those AOs' whole
// history under the new region. Their workouts before the split count as Legacy; after it, as the new region.
const SOURCES = [
  { file: "legacy.db", id: 48563, region: () => "F3 Legacy" },
  { file: "frisco.db", id: 52389, region: date => date < "2026-05-22" ? "F3 Legacy" : "F3 Frisco" },
  { file: "blacklands.db", id: 52081, region: date => date < "2026-04-05" ? "F3 Legacy" : "F3 Blacklands" },
];

const instances = [], attendance = [];
for (const src of SOURCES) {
  const db = new DatabaseSync(new URL(`../data/${src.file}`, import.meta.url).pathname);
  const rows = db.prepare("select i.id, i.ao_id, i.ao_name, i.date, i.name, i.pax_count, i.fng_count, d.raw from instances i left join detail d on d.id = i.id where i.date like '2026%'").all()
    .map(r => { const d = r.raw ? JSON.parse(r.raw) : {}; const m = d.meta || {};
      return { id: r.id, region_id: src.id, region: src.region(r.date), ao_id: r.ao_id, ao_name: r.ao_name, date: r.date, title: d.name ?? r.name,
        pax_count: d.paxCount ?? r.pax_count, fng_count: d.fngCount ?? r.fng_count, event_types: (d.eventTypes || []).map(t => t.eventTypeName),
        backblast: d.backblast || null, photos: m.low_res_files?.length ? m.low_res_files : m.files || [] }; });
  const ids = new Set(rows.map(i => i.id));
  instances.push(...rows);
  attendance.push(...db.prepare("select instance_id, user_id, f3_name, types as type from attendance").all().filter(a => ids.has(a.instance_id)));
}
console.log("instances", instances.length, "attendance", attendance.length);

// New in 2026 (data/pax-created.json: F3 profile created date, start-date override, EH'd by, 2025 posts).
// A profile start date decides; otherwise new = no 2025 posts and profile created after January
// (January creation dates are mostly the bulk migration, so they don't count).
const profiles = new Map(JSON.parse(readFileSync(new URL("../data/pax-created.json", import.meta.url), "utf8")).map(p => [p.user_id, {
  newThisYear: p.start ? String(p.start).startsWith("2026") : !p.n25 && p.created >= "2026-02-01",
  broughtBy: p.brought_by ? Number(p.brought_by) : null,
  started: p.start || null,
}]));
// Every workout in the three regions counts toward a PAX's own numbers. Rank, averages and 2nd F / 3rd F compare him
// with PAX who have the same home region on their F3 profile; if that is none of the three, with where most of his posts were.
const REGION_NAMES = Object.fromEntries(SOURCES.map(s => [s.id, s.region("9999")]));
const homeRegion = new Map(JSON.parse(readFileSync(new URL("../data/pax-created.json", import.meta.url), "utf8"))
  .filter(p => REGION_NAMES[p.home]).map(p => [p.user_id, REGION_NAMES[p.home]]));
const { wrapped } = computeAll({ instances, attendance, year: YEAR, today: TODAY, profiles, regionOf: i => i.region, homeRegion });
const byRegion = {}; for (const w of wrapped.values()) byRegion[w.region] = (byRegion[w.region] || 0) + 1;
console.log("by home region", JSON.stringify(byRegion));
console.log("wrapped", wrapped.size);
writeFileSync(new URL("../data/eruzione-js.json", import.meta.url), JSON.stringify(wrapped.get(51695), null, 1));
if (dry) { writeFileSync(new URL("../data/wrapped-dry.json", import.meta.url), JSON.stringify([...wrapped])); process.exit(0); }

for (let i = 0; i < instances.length; i += 100) {
  const chunk = instances.slice(i, i + 100).map(({ region, ...rest }) => rest), cids = new Set(chunk.map(c => c.id));
  await rpc("raw_upsert", { p_instances: chunk, p_attendance: attendance.filter(a => cids.has(a.instance_id)) });
}
const rows = [...wrapped].map(([user_id, data]) => ({ user_id, f3_name: data.name, data }));
let n = 0;
for (let i = 0; i < rows.length; i += 40) n += await rpc("wrapped_upsert", { p_rows: rows.slice(i, i + 40) });
await rpc("sync_log", { p_status: "ok", p_stats: { source: "initial-load", instances: instances.length, wrapped: n }, p_error: null });
console.log("uploaded wrapped", n);
