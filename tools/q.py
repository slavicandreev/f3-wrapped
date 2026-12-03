import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
for q in sys.stdin.read().split(";"):
    q = q.strip()
    if not q: continue
    cur = db.execute(q); print("\n#", q[:90].replace("\n"," ")); print(" | ".join(c[0] for c in cur.description))
    for r in cur.fetchall(): print(" | ".join(str(x) for x in r))
