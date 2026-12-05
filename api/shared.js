import { rpc } from "../lib/db.js";
import { html, esc, allowed, ip } from "../lib/http.js";
import { wrappedPage, plainPage, head } from "../lib/page.js";
const CARD_TITLES = { intro: "2026 F3 Wrapped", posts: "Showing up", welcome: "Welcome to F3", years: "Years in F3", rank: "The field", streak: "The streak", rhythm: "The weekly rhythm",
  ao: "Home ground", q: "Taking the Q", shield: "Who had your six", exercises: "The beatdown", photos: "The contact sheet",
  f2: "2nd F / Fellowship", f3: "3rd F / Faith", persona: "Your F3 persona", summary: "The year on one card", dare: "2027 goals" };
const gone = () => plainPage({ title: "Link expired", body: `<h1>This tape<br><em>is gone.</em></h1><p>This share link has expired or was turned off by its owner.</p><p class="foot">F3 Legacy · Wrapped 2026</p>` });

export default async function handler(req, res) {
  if (!(await allowed(`shared:${ip(req)}`, 60, 30))) return html(res, 429, plainPage({ title: "Slow down", body: "<h1>Slow<br><em>down.</em></h1><p>Try again in a minute.</p>" }));
  const token = String(req.query.token || "");
  if (!/^[A-Za-z0-9_-]{20,24}$/.test(token)) return html(res, 404, gone());
  const data = await rpc("share_get", { p_token: token });
  if (!data) return html(res, 404, gone());
  const { userId, shareToken, ...rest } = data;
  const card = String(req.query.card || "");
  // link previews (Facebook, iMessage, WhatsApp, Instagram DMs): big image with his photo and numbers
  // preview links stay on the domain that was shared (each host has its own robots.txt standing with Facebook)
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase();
  const site = /^(f3-wrapped\.vercel\.app|[a-z0-9-]+\.f3legacydfw\.com)$/.test(host) ? `https://${host}` : (process.env.SITE_URL || "https://f3-wrapped.vercel.app").replace(/\/$/, "");
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const og = {
    image: `${site}/s/${token}/og.png`,
    title: `${rest.name}'s ${rest.year} F3 Wrapped`,
    description: `${plural(rest.posts, "post")}, ${plural(rest.qs || 0, "Q")} led, a ${rest.streak}-week streak. See ${rest.name}'s year in ${rest.region || "F3"}.`,
  };
  if (card) {
    // link-preview page for one chapter, then on to the story
    const name = CARD_TITLES[card] || "F3 Wrapped";
    const target = `/s/${token}${CARD_TITLES[card] ? `#${card}` : ""}`;
    return html(res, 200, `${head({ title: `${rest.name}'s F3 Wrapped: ${name}`, description: og.description, og: { ...og, title: `${rest.name}'s F3 Wrapped: ${name}`, url: `${site}/s/${token}/c/${card}` } })}
<body><p style="padding:24px">Opening <a href="${esc(target)}">${esc(rest.name)}'s Wrapped</a>…</p><script>location.replace(${JSON.stringify(target)})</script></body></html>`, { "cache-control": "public, max-age=300" });
  }
  html(res, 200, wrappedPage({ data: rest, mode: "shared", userId: null, shareToken, og: { ...og, url: `${site}/s/${token}` } }));
}
