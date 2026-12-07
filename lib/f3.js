// Read-only client for the F3 Nation API, normalizing to the shape compute.js expects.
const BASE = "https://api.f3nation.com/v1";
async function get(path, params = {}) {
  const qs = new URLSearchParams(params).toString();
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}${path}${qs ? `?${qs}` : ""}`, {
      headers: { Authorization: `Bearer ${process.env.F3_API_KEY || "proxy-injected"}`, Client: process.env.F3_CLIENT || "f3-wrapped" },
    });
    if (res.ok) return res.json();
    if (attempt >= 3 || (res.status < 500 && res.status !== 429)) throw new Error(`F3 API ${res.status} ${path}`);
    await new Promise(r => setTimeout(r, 1000 * 2 ** attempt));
  }
}

export async function listInstances(regionId, start, end) {
  const all = [];
  for (let page = 0; ; page++) {
    const d = await get("/event-instance", { regionOrgId: regionId, startDate: start, startDateTo: end, pageSize: 100, pageIndex: page });
    all.push(...d.eventInstances);
    if ((page + 1) * 100 >= d.totalCount) return all;
  }
}

const pickPhotos = meta => (meta?.low_res_files?.length ? meta.low_res_files : meta?.files || []);

// Fetch attendance + detail for one instance and normalize.
export async function fetchInstance(listRow, regionId) {
  const [att, det] = await Promise.all([
    get(`/attendance/event-instance/${listRow.id}`, { isPlanned: "false" }),
    get(`/event-instance/id/${listRow.id}`),
  ]);
  const instance = {
    id: listRow.id, region_id: regionId, ao_id: listRow.orgId, ao_name: listRow.aoName, date: listRow.startDate,
    title: det.name ?? listRow.name, pax_count: det.paxCount ?? listRow.paxCount, fng_count: det.fngCount ?? listRow.fngCount,
    event_types: (det.eventTypes || []).map(t => t.eventTypeName), backblast: det.backblast || null, photos: pickPhotos(det.meta),
  };
  const attendance = att.attendance.map(r => ({
    instance_id: listRow.id, user_id: r.userId, f3_name: r.user?.f3Name ?? null,
    type: r.attendanceType || (r.attendanceTypes || []).map(t => t.type).sort((a, b) => ["q", "co_q", "pax"].indexOf(a) - ["q", "co_q", "pax"].indexOf(b))[0] || "pax",
  }));
  return { instance, attendance };
}

// Run fn over items with limited concurrency.
export async function pool(items, size, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

// Look up an F3 Nation profile by email. Returns {id, f3Name, homeRegionId} or null. The email is not stored.
export async function findUserByEmail(email) {
  const d = await get(`/user/email/${encodeURIComponent(email)}`);
  const u = d?.user;
  return u ? { id: u.id, f3Name: u.f3Name, homeRegionId: u.homeRegionId } : null;
}

// F3 Nation profile facts the Wrapped uses (new this year, years in F3, who brought him out, home region).
export async function fetchProfile(userId) {
  const u = (await get(`/user/id/${userId}`))?.user || {};
  const m = u.meta || {};
  return { user_id: userId, created: (u.created || "").slice(0, 10) || null, start: m.start_date_override || null,
    brought_by: m.brought_by ? Number(m.brought_by) || null : null, home: u.homeRegionId ?? null, profile_at: new Date().toISOString() };
}
