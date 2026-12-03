# Read-only pull of one region's event instances + actual attendance into SQLite.
import json, sqlite3, sys, time, urllib.request, urllib.parse
REGION, START, END, DB = int(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
BASE = "https://api.f3nation.com/v1"
def get(path, **q):
    url = BASE + path + ("?" + urllib.parse.urlencode(q, doseq=True) if q else "")
    for i in range(5):
        try:
            req = urllib.request.Request(url, headers={"Client": "f3-wrapped-pilot", "Authorization": "Bearer proxy-injected"})
            with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)
        except Exception as e:
            print("retry", url, e, file=sys.stderr); time.sleep(2 ** i)
    raise SystemExit("failed " + url)
db = sqlite3.connect(DB)
db.executescript("""
create table if not exists instances(id integer primary key, ao_id int, ao_name text, region text, date text, start_time text,
  name text, pax_count int, fng_count int, event_type text, raw json);
create table if not exists attendance(instance_id int, user_id int, f3_name text, types text, primary key(instance_id,user_id));
create table if not exists detail(id integer primary key, raw json);
""")
page = 0; ids = []
while True:
    d = get("/event-instance", regionOrgId=REGION, startDate=START, startDateTo=END, pageSize=100, pageIndex=page)
    for e in d["eventInstances"]:
        db.execute("insert or replace into instances values(?,?,?,?,?,?,?,?,?,?,?)", (e["id"], e["orgId"], e["aoName"], e["regionName"],
            e["startDate"], e["startTime"], e["name"], e["paxCount"], e["fngCount"], (e.get("meta") or {}).get("Event Type"), json.dumps(e)))
        ids.append(e["id"])
    page += 1
    if page * 100 >= d["totalCount"]: break
db.commit(); print("instances", len(ids))
done = {r[0] for r in db.execute("select distinct instance_id from attendance")} | {r[0] for r in db.execute("select id from detail")}
for n, i in enumerate(ids):
    if i in done: continue
    a = get(f"/attendance/event-instance/{i}", isPlanned="false")
    for r in a["attendance"]:
        types = r.get("attendanceType") or ",".join(t["type"] for t in r.get("attendanceTypes", []))
        db.execute("insert or replace into attendance values(?,?,?,?)", (i, r["userId"], (r.get("user") or {}).get("f3Name"), types))
    db.execute("insert or replace into detail values(?,?)", (i, json.dumps(get(f"/event-instance/id/{i}"))))
    if n % 50 == 0: db.commit(); print(n, file=sys.stderr)
    time.sleep(0.1)
db.commit(); print("done")
