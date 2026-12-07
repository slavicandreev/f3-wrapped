// Daily refresh of the 2026 Wrappeds (api/cron.js):
//  1. re-pull the last DAYS days of events in Legacy, Frisco and Blacklands (catches late and edited backblasts),
//     and drop events that were deleted in F3 Nation;
//  2. fetch F3 profiles for PAX seen for the first time;
//  3. recompute every Wrapped from the whole year in the database and save it.
import { rpc } from "./db.js";
import { computeAll } from "./compute.js";
import { listInstances, fetchInstance, fetchProfile, pool } from "./f3.js";
import { REGIONS, eventRegion, homeName } from "./regions.js";

export const YEAR = 2026;
const DAYS = 10, MAX_DELETES = 15, MAX_PROFILES = 150;
const iso = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
// calendar date in Central time
export const centralDate = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(now);

// asOf: last day whose workouts count (YYYY-MM-DD). pull=false skips the F3 API; save=false computes without writing.
export async function sync({ asOf, pull = true, save = true, log = () => {} }) {
  const stats = { asOf };
  if (pull) {
    const start = [addDays(asOf, -(DAYS - 1)), `${YEAR}-01-01`].sort().at(-1);
    const listed = [];
    for (const r of REGIONS) listed.push(...(await listInstances(r.id, start, asOf)).map(row => ({ row, regionId: r.id })));
    const live = listed.filter(x => x.row.startDate >= start && x.row.startDate <= asOf);
    const fetched = await pool(live, 4, x => fetchInstance(x.row, x.regionId));
    for (let i = 0; i < fetched.length; i += 50) {
      const chunk = fetched.slice(i, i + 50);
      await rpc("raw_upsert", { p_instances: chunk.map(f => f.instance), p_attendance: chunk.flatMap(f => f.attendance) });
    }
    // events in the window that F3 Nation no longer lists were deleted there
    const ids = new Set(listed.map(x => Number(x.row.id)));
    const gone = (await rpc("raw_index", { p_year: YEAR })).filter(i => i.date >= start && i.date <= asOf && !ids.has(Number(i.id))).map(i => i.id);
    if (gone.length > MAX_DELETES) log(`skipped deleting ${gone.length} events (more than ${MAX_DELETES}; check by hand)`);
    else if (gone.length) await rpc("raw_delete", { p_ids: gone });
    Object.assign(stats, { window: `${start}..${asOf}`, events: fetched.length, deleted: gone.length > MAX_DELETES ? 0 : gone.length });
    log(`pulled ${fetched.length} events ${start}..${asOf}, deleted ${stats.deleted}`);
  }

  const raw = await rpc("raw_dump", { p_year: YEAR });
  const instances = raw.instances.map(i => ({ ...i, date: String(i.date).slice(0, 10), region: eventRegion(i.region_id, String(i.date).slice(0, 10)) }))
    .sort((a, b) => a.date.localeCompare(b.date) || Number(a.id) - Number(b.id)); // stable photo picks day to day
  const attendance = raw.attendance;

  let pax = await rpc("pax_dump");
  if (pull) {
    // profiles for PAX seen for the first time (new posters, FNGs)
    const known = new Map(pax.map(p => [p.user_id, p]));
    const dateOf = new Map(instances.map(i => [Number(i.id), i.date]));
    const posted = new Set(attendance.filter(a => dateOf.get(Number(a.instance_id)) <= asOf).map(a => a.user_id));
    const missing = [...posted].filter(u => !known.get(u)?.profile_at).slice(0, MAX_PROFILES);
    if (missing.length) {
      const rows = (await pool(missing, 4, u => fetchProfile(u).catch(() => null))).filter(Boolean);
      if (rows.length) await rpc("pax_upsert", { p_rows: rows });
      pax = await rpc("pax_dump");
    }
    stats.newProfiles = missing.length;
    log(`profiles fetched ${missing.length}`);
  }

  // Same rules as the initial load: a profile start date decides; otherwise new = no 2025 posts and profile created
  // after January (January creation dates are mostly the bulk migration).
  const profiles = new Map(pax.map(p => [p.user_id, {
    newThisYear: p.start ? String(p.start).startsWith(String(YEAR)) : !p.n25 && Boolean(p.created) && p.created >= `${YEAR}-02-01`,
    broughtBy: p.brought_by ?? null,
    started: p.start || null,
  }]));
  const homeRegion = new Map(pax.filter(p => homeName(p.home)).map(p => [p.user_id, homeName(p.home)]));
  const { wrapped } = computeAll({ instances, attendance, year: YEAR, today: asOf, profiles, regionOf: i => i.region, homeRegion });
  stats.wrapped = wrapped.size;

  if (save) {
    const rows = [...wrapped].map(([user_id, data]) => ({ user_id, f3_name: data.name, data }));
    let n = 0;
    for (let i = 0; i < rows.length; i += 40) n += await rpc("wrapped_upsert", { p_rows: rows.slice(i, i + 40) });
    stats.saved = n;
    await rpc("sync_log", { p_status: "ok", p_stats: stats, p_error: null });
  }
  log(`wrapped ${wrapped.size}${save ? ` saved ${stats.saved}` : ""}`);
  return { stats, wrapped };
}
