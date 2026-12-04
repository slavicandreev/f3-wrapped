import { rpc } from "../lib/db.js";
import { html, esc, allowed, ip } from "../lib/http.js";
import { wrappedPage, plainPage, head } from "../lib/page.js";
const CARD_TITLES = { intro: "The Gloom Tapes", posts: "Showing up", welcome: "Welcome to F3", years: "Years in F3", rank: "The field", streak: "The streak", rhythm: "The weekly rhythm",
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
  if (card) {
    // link-preview page for one chapter, then on to the story
    const name = CARD_TITLES[card] || "F3 Wrapped";
    const target = `/s/${token}${CARD_TITLES[card] ? `#${card}` : ""}`;
    return html(res, 200, `${head({ title: `${rest.name}'s F3 Wrapped: ${name}`, description: `${rest.name}'s ${rest.year} F3 Legacy year in review: ${name}.` })}
<body><p style="padding:24px">Opening <a href="${esc(target)}">${esc(rest.name)}'s Wrapped</a>…</p><script>location.replace(${JSON.stringify(target)})</script></body></html>`, { "cache-control": "public, max-age=300" });
  }
  html(res, 200, wrappedPage({ data: rest, mode: "shared", userId: null, shareToken }));
}
