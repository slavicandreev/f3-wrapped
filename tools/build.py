# Inject a user's Wrapped JSON into the template -> dist/<name>-<year>.html
# Shared 2nd F / 3rd F pictures: drop images into assets/f2 and assets/f3 (same for everyone).
# If a folder is empty, the region's own 2nd F / 3rd F backblast photos are used instead.
import json, sys, pathlib, shutil
root = pathlib.Path(__file__).resolve().parent.parent
data = json.loads(pathlib.Path(sys.argv[1]).read_text())
IMG = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
data["shared"] = {}
for k in ("f2", "f3"):
    src = root / "assets" / k; src.mkdir(parents=True, exist_ok=True)
    files = sorted(f for f in src.iterdir() if f.suffix.lower() in IMG)
    if files:
        dst = root / "dist" / "assets" / k; dst.mkdir(parents=True, exist_ok=True)
        for f in files: shutil.copy2(f, dst / f.name)
        data["shared"][k] = [f"assets/{k}/{f.name}" for f in files]
    else:
        data["shared"][k] = data.get(k, {}).get("photos", [])
html = (root / "template.html").read_text().replace("/*__DATA__*/null", json.dumps(data).replace("</", "<\\/"))
out = root / "dist" / f"{data['name'].lower()}-{data['year']}.html"; out.write_text(html); print(out, {k: len(v) for k, v in data["shared"].items()})
