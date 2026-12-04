// Compute every PAX's Wrapped from raw instances + attendance.
// instances: [{id, ao_name, date:'YYYY-MM-DD', title, pax_count, fng_count, event_types:[], backblast, photos:[]}]
// attendance: [{instance_id, user_id, f3_name, type:'pax'|'q'|'co_q'}]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const EXERCISES = {
  "Merkins": /merkin/g, "Burpees": /burpee/g, "SSH": /\bssh\b|side straddle/g, "Squats": /squat/g, "Lunges": /lunge/g,
  "LBCs": /\blbc/g, "Flutter Kicks": /flutter/g, "Mountain Climbers": /mountain climb/g, "Imperial Walkers": /imperial walker/g,
  "Bear Crawls": /bear crawl/g, "Monkey Humpers": /monkey hump/g, "Dips": /\bdips?\b/g, "Plank": /plank/g,
  "American Hammers": /american hammer/g, "Box Jumps": /box jump/g, "Carolina Dry Docks": /dry dock/g, "Peter Parkers": /peter parker/g,
  "Freddie Mercury": /freddie mercur/g, "Curls": /\bcurls?\b/g, "Sprints": /sprint/g, "Big Boy Sit-ups": /big boy|bbs\b/g,
  "Low Slow Squats": /low slow/g, "Hand Release Merkins": /hand release|hrm/g, "Windmills": /windmill/g, "Hillbillies": /hillbill/g,
  "Bobby Hurley": /bobby hurley/g, "Al Gore": /al gore/g, "Abe Vigoda": /abe vigoda/g, "Moroccan Night Clubs": /moroccan/g, "Dora": /\bdora\b/g,
};

export const cleanName = n => (n || "").replace(/\s*\(.*?\)\s*/g, " ").trim() || n || "PAX";
const stripTitle = t => (t || "").replace(/^backblast!?\s*/i, "").replace(/^["'\s-]+|["'\s-]+$/g, "").trim();
const iso = d => d.toISOString().slice(0, 10);
const utc = s => new Date(`${s}T00:00:00Z`);
// ISO week key (year, week) and the Monday of that week
function weekMonday(d) { const m = new Date(d); m.setUTCDate(m.getUTCDate() - ((m.getUTCDay() + 6) % 7)); return iso(m); }
const top = (counter, n) => [...counter.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n);
const inc = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v);

function kind(inst) {
  const t = new Set(inst.event_types || []), ao = inst.ao_name || "";
  if (t.has("3rd F Gathering") || ao.startsWith("3rd F")) return "f3";
  if (t.has("2nd F Gathering") || ao.startsWith("2nd F")) return "f2";
  return null;
}

// profiles (optional): Map user_id -> {newThisYear: bool, broughtBy: user_id|null} from F3 Nation profiles.
// First year in F3: when they started and who brought them out (if that PAX posted in Legacy this year).
// Returning PAX with a start date on their F3 profile get startedF3 ('YYYY-MM-DD') for the "years in F3" card.
function newcomer(profile, firstRow, names) {
  if (!profile?.newThisYear) {
    const s = String(profile?.started || "");
    return /^(19|20)\d\d-\d\d/.test(s) ? { newThisYear: false, startedF3: s.slice(0, 10) } : { newThisYear: false };
  }
  return { newThisYear: true, joined: { date: firstRow.date, ao: firstRow.ao_name }, broughtBy: names.get(profile.broughtBy) || null };
}

// regionOf (optional): instance -> region name. Every post counts toward a PAX's own numbers; rank, averages,
// AO count and 2nd F / 3rd F totals compare him only with PAX from his home region: homeRegion.get(user_id)
// (the home region on his F3 profile) when given, otherwise the region where most of his posts were.
export function computeAll({ instances, attendance, year, today, region = "F3 Legacy", regionOf = () => region, homeRegion = new Map(), profiles = new Map() }) {
  const inst = new Map(instances.filter(i => i.date.startsWith(String(year)) && i.date <= today).map(i => [Number(i.id), i]));
  const byUser = new Map(), byInst = new Map(), names = new Map();
  for (const a of attendance) {
    const i = inst.get(Number(a.instance_id)); if (!i) continue;
    if (!byUser.has(a.user_id)) byUser.set(a.user_id, new Map());
    byUser.get(a.user_id).set(i.id, a.type || "pax");
    if (!byInst.has(i.id)) byInst.set(i.id, new Set());
    byInst.get(i.id).add(a.user_id);
    names.set(a.user_id, cleanName(a.f3_name));
  }
  const posts = new Map([...byUser].map(([u, m]) => [u, m.size]));
  const home = new Map();
  for (const [u, m] of byUser) {
    const by = new Map(); for (const id of m.keys()) inc(by, regionOf(inst.get(id)));
    home.set(u, homeRegion.get(u) || [...by].sort((a, b) => b[1] - a[1] || (a[0] === region ? -1 : b[0] === region ? 1 : 0))[0][0]);
  }

  // per-region comparisons: PAX by home region, AOs and 2nd F / 3rd F by where the event was
  const regions = new Map();
  for (const r of new Set(home.values())) {
    const counts = [...home].filter(([, h]) => h === r).map(([u]) => posts.get(u));
    const ids = [...byInst.keys()].filter(id => regionOf(inst.get(id)) === r);
    const pillars = {};
    for (const k of ["f2", "f3"]) {
      const ev = ids.filter(id => kind(inst.get(id)) === k).sort((a, b) => inst.get(a).date.localeCompare(inst.get(b).date));
      const titles = [];
      for (const id of ev) { const t = stripTitle(inst.get(id).title); if (t.length > 6 && !titles.includes(t)) titles.push(t); }
      pillars[k] = {
        events: ev.length, attendees: new Set(ev.flatMap(id => [...byInst.get(id)])).size,
        checkins: ev.reduce((s, id) => s + byInst.get(id).size, 0), titles: titles.slice(0, 12),
      };
    }
    regions.set(r, {
      counts, regionPax: counts.length, regionAvg: Math.round(counts.reduce((a, b) => a + b, 0) / counts.length * 10) / 10,
      // AOs: every AO in the data, since a PAX's own AO count includes workouts in any region
      regionAos: new Set([...byInst.keys()].map(id => inst.get(id).ao_name)).size, pillars,
    });
  }

  const out = new Map();
  for (const [u, mine] of byUser) {
    const rows = [...mine].map(([id, type]) => ({ ...inst.get(id), type })).sort((a, b) => a.date.localeCompare(b.date));
    const n = rows.length, myRegion = home.get(u), { counts, regionPax, regionAvg, regionAos, pillars } = regions.get(myRegion);
    const rank = 1 + counts.filter(p => p > n).length;
    const dates = [...new Set(rows.map(r => r.date))].sort();
    const weeks = [...new Set(dates.map(d => weekMonday(utc(d))))].sort();
    let best = weeks.length ? 1 : 0, cur = 1, bestEnd = weeks[0] || null;
    for (let i = 1; i < weeks.length; i++) {
      cur = (utc(weeks[i]) - utc(weeks[i - 1])) === 7 * 864e5 ? cur + 1 : 1;
      if (cur > best) { best = cur; bestEnd = weeks[i]; }
    }
    const aos = new Map(); rows.forEach(r => inc(aos, r.ao_name));
    const qs = rows.filter(r => r.type === "q" || r.type === "co_q");
    const partners = new Map();
    for (const r of rows) for (const p of byInst.get(r.id)) if (p !== u) inc(partners, p);
    const types = new Map(); rows.forEach(r => (r.event_types || []).forEach(t => inc(types, t)));
    const ex = new Map();
    for (const r of rows) {
      const bb = (r.backblast || "").toLowerCase();
      for (const [k, re] of Object.entries(EXERCISES)) { const m = bb.match(re); if (m) inc(ex, k, m.length); }
    }
    const allPhotos = rows.flatMap(r => (r.photos || []).filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f)).map(src => ({ src, date: r.date, ao: r.ao_name })));
    const step = Math.max(1, allPhotos.length / 12);
    const photos = allPhotos.length <= 12 ? allPhotos : Array.from({ length: 12 }, (_, i) => allPhotos[Math.min(allPhotos.length - 1, Math.round(i * step + step / 2))]);
    const monthly = Array(12).fill(0), weekdays = Array(7).fill(0), monthCount = new Map();
    for (const d of dates) { const t = utc(d); monthly[t.getUTCMonth()]++; weekdays[(t.getUTCDay() + 6) % 7]++; inc(monthCount, MONTHS[t.getUTCMonth()]); }
    const qTitles = qs.map(r => stripTitle(r.title))
      .filter(t => t && t.length > 6 && ![...aos.keys()].some(a => a.toLowerCase().replace(/-/g, " ") === t.toLowerCase().replace(/-/g, " ")))
      .slice(0, 8);
    const mineKind = k => rows.filter(r => kind(r) === k && regionOf(r) === myRegion).length;
    out.set(u, {
      name: names.get(u), region: myRegion, year, asOf: today,
      posts: n, rank, regionPax, topPct: Math.max(1, Math.round(100 * rank / regionPax)), regionAvg,
      first: dates[0], last: dates.at(-1), dates, monthly,
      qs: qs.filter(r => r.type === "q").length, coQs: qs.filter(r => r.type === "co_q").length,
      paxLed: qs.reduce((s, r) => s + (r.pax_count || 0), 0), fngsAtQs: qs.reduce((s, r) => s + (r.fng_count || 0), 0), qTitles,
      topAos: top(aos, 5), distinctAos: aos.size, regionAos,
      streak: best, streakEnd: bestEnd, bestMonth: top(monthCount, 1)[0],
      weekdays, shieldLock: top(partners, 5).map(([p, c]) => [names.get(p) || String(p), c]), uniquePartners: partners.size,
      types: top(types, 5), exercises: top(ex, 10).filter(e => e[1] > 0), photos,
      fngsSeen: rows.reduce((s, r) => s + (r.fng_count || 0), 0),
      f2: { mine: mineKind("f2"), ...pillars.f2 }, f3: { mine: mineKind("f3"), ...pillars.f3 },
      ...newcomer(profiles.get(u), rows[0], names),
    });
  }
  return { wrapped: out, names };
}
