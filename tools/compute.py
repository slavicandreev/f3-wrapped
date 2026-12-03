# Build the Wrapped JSON for one user from legacy.db
import sqlite3, json, sys, re, collections, datetime as dt
DB, YEAR, UID, OUT = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
TODAY = "2026-12-03"
db = sqlite3.connect(DB)
clean = lambda n: re.sub(r"\s*\(.*?\)\s*", "", n or "").strip() or n
rows = db.execute("""select a.user_id,a.f3_name,a.types,i.id,i.date,i.ao_name,i.fng_count,i.pax_count,i.name,d.raw
  from attendance a join instances i on i.id=a.instance_id left join detail d on d.id=i.id
  where substr(i.date,1,4)=? and i.date<=?""", (YEAR, TODAY)).fetchall()
by_user = collections.defaultdict(dict); by_inst = collections.defaultdict(set); names = {}
for u,n,t,iid,date,ao,fng,pc,title,raw in rows:
    by_user[u][iid] = dict(type=t,date=date,ao=ao,fng=fng or 0,pax=pc or 0,title=title,raw=json.loads(raw) if raw else {})
    by_inst[iid].add(u); names[u] = clean(n)
posts = {u: len(v) for u,v in by_user.items()}
mine = by_user[UID]; n = posts[UID]
rank = 1 + sum(p > n for p in posts.values())
prev = db.execute("select count(*) from attendance a join instances i on i.id=a.instance_id where a.user_id=? and substr(i.date,1,4)=?", (UID,str(int(YEAR)-1))).fetchone()[0]
dates = sorted({dt.date.fromisoformat(v["date"]) for v in mine.values()})
weeks = sorted({d.isocalendar()[:2] for d in dates}); wk = [dt.date.fromisocalendar(y,w,1) for y,w in weeks]
best=cur=1; best_end=wk[0] if wk else None
for a,b in zip(wk,wk[1:]):
    cur = cur+1 if (b-a).days==7 else 1
    if cur>best: best, best_end = cur, b
aos = collections.Counter(v["ao"] for v in mine.values())
qs = [v for v in mine.values() if v["type"] in ("q","co_q")]
partners = collections.Counter(p for i in mine for p in by_inst[i] if p!=UID)
types = collections.Counter(t["eventTypeName"] for v in mine.values() for t in (v["raw"].get("eventTypes") or []))
EX = {"Merkins":r"merkin", "Burpees":r"burpee", "SSH":r"\bssh\b|side straddle", "Squats":r"squat", "Lunges":r"lunge",
 "LBCs":r"\blbc", "Flutter Kicks":r"flutter", "Mountain Climbers":r"mountain climb", "Imperial Walkers":r"imperial walker",
 "Bear Crawls":r"bear crawl", "Monkey Humpers":r"monkey hump", "Dips":r"\bdips?\b", "Plank":r"plank",
 "American Hammers":r"american hammer", "Box Jumps":r"box jump", "Carolina Dry Docks":r"dry dock", "Peter Parkers":r"peter parker",
 "Freddie Mercury":r"freddie mercur", "Curls":r"\bcurls?\b", "Sprints":r"sprint", "Big Boy Sit-ups":r"big boy|bbs\b",
 "Low Slow Squats":r"low slow", "Hand Release Merkins":r"hand release|hrm", "Windmills":r"windmill", "Hillbillies":r"hillbill",
 "Bobby Hurley":r"bobby hurley", "Al Gore":r"al gore", "Abe Vigoda":r"abe vigoda", "Moroccan Night Clubs":r"moroccan", "Dora":r"\bdora\b"}
ex = collections.Counter(); photos = []
for i,v in sorted(mine.items(), key=lambda kv: kv[1]["date"]):
    bb = (v["raw"].get("backblast") or "").lower()
    for k,p in EX.items(): ex[k] += len(re.findall(p, bb))
    for f in (v["raw"].get("meta") or {}).get("low_res_files") or (v["raw"].get("meta") or {}).get("files") or []:
        photos.append({"src": f, "date": v["date"], "ao": v["ao"]})
q_titles = [re.sub(r"(?i)^backblast!?\s*", "", v["title"] or "").strip(' "') for v in sorted(qs, key=lambda v: v["date"])]
monthly = [0]*12
for d in dates: monthly[d.month-1]+=1
region_monthly_avg = None
data = {
 "name": names[UID], "region": "F3 Legacy", "year": int(YEAR), "asOf": TODAY,
 "posts": n, "rank": rank, "regionPax": len(posts), "topPct": max(1, round(100*rank/len(posts))),
 "regionAvg": round(sum(posts.values())/len(posts),1),
 "first": dates[0].isoformat(), "last": dates[-1].isoformat(), "dates": [d.isoformat() for d in dates], "monthly": monthly,
 "qs": sum(v["type"]=="q" for v in qs), "coQs": sum(v["type"]=="co_q" for v in qs),
 "paxLed": sum(v["pax"] for v in qs), "fngsAtQs": sum(v["fng"] for v in qs), "qTitles": [t for t in q_titles if t and len(t) > 6 and t.lower().replace("-"," ") not in {a.lower().replace("-"," ") for a in aos}][:8],
 "topAos": aos.most_common(5), "distinctAos": len(aos), "regionAos": len({v["ao"] for u in by_user.values() for v in u.values()}),
 "streak": best, "streakEnd": best_end.isoformat() if best_end else None,
 "bestMonth": collections.Counter(d.strftime("%B") for d in dates).most_common(1)[0],
 "weekdays": [sum(d.weekday()==k for d in dates) for k in range(7)],
 "shieldLock": [[names.get(p,str(p)), c] for p,c in partners.most_common(5)], "uniquePartners": len(partners),
 "types": types.most_common(5), "exercises": [e for e in ex.most_common(10) if e[1]>0],
 "photos": photos[-60:], "fngsSeen": sum(v["fng"] for v in mine.values()),
}
def kind(v):
    et = {t["eventTypeName"] for t in (v["raw"].get("eventTypes") or [])}
    if "3rd F Gathering" in et or v["ao"].startswith("3rd F"): return "3f"
    if "2nd F Gathering" in et or v["ao"].startswith("2nd F"): return "2f"
allv = {iid: v for u in by_user.values() for iid, v in u.items()}
for k in ("2f", "3f"):
    ev = {i for i, v in allv.items() if kind(v) == k}
    titles = []
    for i in sorted(ev, key=lambda i: allv[i]["date"]):
        t = re.sub(r"(?i)^backblast!?\s*", "", allv[i]["title"] or "").strip(' "-')
        if len(t) > 6 and t not in titles: titles.append(t)
    data["f" + k[0]] = {"mine": sum(kind(v) == k for v in mine.values()), "events": len(ev),
        "attendees": len({u for i in ev for u in by_inst[i]}), "checkins": sum(len(by_inst[i]) for i in ev), "titles": titles[:12],
        "photos": [f for i in ev for f in (lambda m: m.get("low_res_files") or m.get("files") or [])(allv[i]["raw"].get("meta") or {})
                   if re.search(r"\.(jpe?g|png|webp|gif)$", f, re.I)][:8]}
json.dump(data, open(OUT,"w"), indent=1)
print(json.dumps({k:v for k,v in data.items() if k not in ("dates","photos")}, indent=None)[:3000]); print("photos", len(photos))
