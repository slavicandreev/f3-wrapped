# Build data/pax-created.json for everyone who posted in 2026 (Legacy, Frisco, Blacklands):
# 2025 / 2026 post counts across all three regions, first post, and F3 profile created date,
# start-date override, who brought him out and home region. Profiles already in the file are reused.
# usage: python3 -I tools/profiles.py [TODAY]
import json, sqlite3, sys, time, urllib.request, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
TODAY = sys.argv[1] if len(sys.argv) > 1 else "2026-12-04"
OUT = ROOT / "data" / "pax-created.json"

def get(path):
    req = urllib.request.Request("https://api.f3nation.com/v1" + path, headers={"Client": "f3-wrapped-pilot", "Authorization": "Bearer proxy-injected"})
    for i in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)
        except Exception as e:
            print("retry", path, e, file=sys.stderr); time.sleep(2 ** i)
    raise SystemExit("failed " + path)

posts = {}  # user_id -> {instance_id: date}
for name in ["legacy.db", "frisco.db", "blacklands.db"]:
    db = sqlite3.connect(ROOT / "data" / name)
    for uid, iid, date in db.execute("select a.user_id, a.instance_id, i.date from attendance a join instances i on i.id = a.instance_id where i.date <= ?", (TODAY,)):
        posts.setdefault(uid, {})[iid] = date

old = {p["user_id"]: p for p in json.loads(OUT.read_text())} if OUT.exists() else {}
rows = []
for uid, ps in posts.items():
    dates = sorted(ps.values())
    n26 = sum(d.startswith("2026") for d in dates)
    if not n26: continue
    p = old.get(uid)
    if not p or "home" not in p:
        u = get(f"/user/id/{uid}").get("user", {})
        m = u.get("meta") or {}
        p = {"created": (u.get("created") or "")[:10], "meta": "|".join(m.keys()), "start": m.get("start_date_override"), "brought_by": m.get("brought_by"), "home": u.get("homeRegionId")}
        time.sleep(0.1)
    rows.append({"user_id": uid, "first": dates[0], "n25": sum(d.startswith("2025") for d in dates), "n26": n26,
                 "created": p["created"], "meta": p["meta"], "start": p["start"], "brought_by": p["brought_by"], "home": p["home"]})
OUT.write_text(json.dumps(rows))
print("profiles", len(rows), "new", sum(r["user_id"] not in old for r in rows))
