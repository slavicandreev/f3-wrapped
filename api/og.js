// Link-preview image (1200x630 PNG) for a shared Wrapped: /s/<token>/og.png
// Only exists for share links that are still on, so nobody's stats are public unless he shared them.
import { readFileSync } from "node:fs";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { rpc } from "../lib/db.js";

const file = name => readFileSync(new URL(`../lib/og/${name}`, import.meta.url));
const FONTS = [
  { name: "Barlow", data: file("barlow-condensed-latin-900-normal.woff"), weight: 900, style: "normal" },
  { name: "Barlow", data: file("barlow-condensed-latin-700-normal.woff"), weight: 700, style: "normal" },
  { name: "Inter", data: file("inter-latin-500-normal.woff"), weight: 500, style: "normal" },
  { name: "Inter", data: file("inter-latin-700-normal.woff"), weight: 700, style: "normal" },
];
const LOGO = `data:image/png;base64,${file("logo.png").toString("base64")}`;
const PHOTO_HOSTS = [/^https:\/\/storage\.googleapis\.com\/f3-public-images\/event_instance_images\/[\w.-]+$/, /^https:\/\/slackblast-images\.s3\.amazonaws\.com\/[\w.-]+$/];
const INK = "#141310", CREAM = "#f6efe2", SIGNAL = "#ff6746", MUTED = "#b9ad9c";

const h = (type, style, children) => ({ type, props: { style: { display: "flex", ...style }, children } });

// cover photo: latest photo at his home AO (same pick as the Wrapped's first card), as a data URI
async function coverPhoto(d) {
  const photos = (d.photos || []).filter(p => !/\.heic$/i.test(p.src) && PHOTO_HOSTS.some(re => re.test(p.src)));
  const home = d.topAos?.[0]?.[0];
  const pick = photos.filter(p => p.ao === home).at(-1) || photos.at(-1);
  if (!pick) return null;
  try {
    const r = await fetch(pick.src, { signal: AbortSignal.timeout(4000) });
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !/^image\/(jpeg|png)$/.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length < 8e6 ? `data:${type};base64,${buf.toString("base64")}` : null;
  } catch { return null; }
}

function card(d, photo) {
  const name = String(d.name || "PAX").toUpperCase();
  const nameSize = name.length <= 8 ? 132 : name.length <= 12 ? 104 : name.length <= 16 ? 82 : 64;
  const stat = (value, label) => h("div", { flexDirection: "column", marginRight: 44 }, [
    h("div", { fontFamily: "Barlow", fontWeight: 900, fontSize: 92, lineHeight: 1, color: CREAM }, String(value)),
    h("div", { fontFamily: "Inter", fontWeight: 700, fontSize: 19, letterSpacing: 2, color: MUTED, marginTop: 8 }, label.toUpperCase()),
  ]);
  const left = h("div", { flexDirection: "column", justifyContent: "space-between", width: 660, height: 630, boxSizing: "border-box", paddingTop: 50, paddingBottom: 50, paddingLeft: 60 }, [
    h("div", { alignItems: "center" }, [
      { type: "img", props: { src: LOGO, width: 72, height: 77, style: { marginRight: 18 } } },
      h("div", { fontFamily: "Inter", fontWeight: 700, fontSize: 22, letterSpacing: 3, color: SIGNAL }, `${d.year} F3 WRAPPED`),
    ]),
    h("div", { flexDirection: "column" }, [
      h("div", { fontFamily: "Barlow", fontWeight: 900, fontSize: nameSize, lineHeight: 0.95, color: SIGNAL }, name),
      h("div", { fontFamily: "Inter", fontWeight: 500, fontSize: 26, color: MUTED, marginTop: 14 }, `${d.region || "F3"} · ${d.year} year in review`),
    ]),
    h("div", {}, [stat(d.posts, "Posts"), stat(d.qs ?? 0, "Qs led"), stat(d.streak ?? 0, "Week streak")]),
  ]);
  const right = photo
    ? h("div", { position: "relative", width: 540, height: 630 }, [
        { type: "img", props: { src: photo, width: 540, height: 630, style: { objectFit: "cover" } } },
        h("div", { position: "absolute", left: 0, top: 0, width: 540, height: 630, backgroundImage: `linear-gradient(90deg, ${INK} 0%, rgba(20,19,16,0.35) 30%, rgba(20,19,16,0) 60%)` }, []),
      ])
    : h("div", { width: 540, height: 630, alignItems: "center", justifyContent: "center", backgroundColor: SIGNAL }, [
        { type: "img", props: { src: LOGO, width: 300, height: 322 } },
      ]);
  return h("div", { width: 1200, height: 630, backgroundColor: INK }, [left, right]);
}

// home page card: no PAX data, just the invite
function homeCard() {
  const left = h("div", { flexDirection: "column", justifyContent: "space-between", width: 660, height: 630, boxSizing: "border-box", paddingTop: 50, paddingBottom: 50, paddingLeft: 60, paddingRight: 30 }, [
    h("div", { alignItems: "center" }, [
      { type: "img", props: { src: LOGO, width: 72, height: 77, style: { marginRight: 18 } } },
      h("div", { fontFamily: "Inter", fontWeight: 700, fontSize: 18, letterSpacing: 2, color: SIGNAL }, "F3 LEGACY · FRISCO · BLACKLANDS"),
    ]),
    h("div", { flexDirection: "column" }, [
      h("div", { fontFamily: "Barlow", fontWeight: 900, fontSize: 118, lineHeight: 0.92, color: CREAM }, "YOUR 2026"),
      h("div", { fontFamily: "Barlow", fontWeight: 900, fontSize: 118, lineHeight: 0.92, color: SIGNAL }, "F3 WRAPPED"),
    ]),
    h("div", { fontFamily: "Inter", fontWeight: 500, fontSize: 26, lineHeight: 1.35, color: MUTED }, "Posts, Qs, streaks and the AOs that made your year."),
  ]);
  const right = h("div", { width: 540, height: 630, alignItems: "center", justifyContent: "center", backgroundColor: SIGNAL }, [
    { type: "img", props: { src: LOGO, width: 300, height: 322 } },
  ]);
  return h("div", { width: 1200, height: 630, backgroundColor: INK }, [left, right]);
}

export default async function handler(req, res) {
  const token = String(req.query.token || "");
  if (!token) {
    const svg = await satori(homeCard(), { width: 1200, height: 630, fonts: FONTS });
    res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=3600, s-maxage=86400" });
    return res.end(new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng());
  }
  const data = /^[A-Za-z0-9_-]{20,24}$/.test(token) ? await rpc("share_get", { p_token: token }).catch(() => null) : null;
  if (!data) { res.writeHead(404, { "cache-control": "no-store" }); return res.end(); }
  const svg = await satori(card(data, await coverPhoto(data)), { width: 1200, height: 630, fonts: FONTS });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
  res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=3600, s-maxage=86400" });
  res.end(png);
}
