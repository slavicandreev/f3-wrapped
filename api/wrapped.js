import { rpc } from "../lib/db.js";
import { html, requireSession, allowed, ip } from "../lib/http.js";
import { wrappedPage, plainPage } from "../lib/page.js";
export default async function handler(req, res) {
  if (!requireSession(req, res)) return;
  if (!(await allowed(`wrapped:${ip(req)}`, 3600, 60))) return html(res, 429, plainPage({ title: "Slow down", body: "<h1>Slow<br><em>down.</em></h1><p>Too many Wrappeds opened in the last hour. Try again later.</p>" }));
  const id = Number.parseInt(req.query.id, 10);
  const data = Number.isFinite(id) ? await rpc("wrapped_get", { p_user_id: id }) : null;
  if (!data) return html(res, 404, plainPage({ title: "Not found", body: `<h1>No tape<br><em>found.</em></h1><p>That PAX has no 2026 posts in F3 Legacy.</p><p><a class="control" href="/">Find a PAX</a></p>` }));
  const { userId, shareToken, ...rest } = data;
  html(res, 200, wrappedPage({ data: rest, mode: "owner", userId, shareToken }));
}
