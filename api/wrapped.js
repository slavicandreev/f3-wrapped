import { rpc } from "../lib/db.js";
import { html, redirect, sessionUser } from "../lib/http.js";
import { wrappedPage, plainPage } from "../lib/page.js";
export default async function handler(req, res) {
  const me = sessionUser(req);
  if (!me) return redirect(res, "/");
  if (Number.parseInt(req.query.id, 10) !== me) return redirect(res, `/w/${me}`);
  const data = await rpc("wrapped_get", { p_user_id: me });
  if (!data) return html(res, 404, plainPage({ title: "Not found", body: `<h1>No tape<br><em>found.</em></h1><p>We couldn't find 2026 posts for your profile in F3 Legacy.</p><p><a href="/logout">Sign out</a></p>` }));
  const { userId, shareToken, ...rest } = data;
  html(res, 200, wrappedPage({ data: rest, mode: "owner", userId, shareToken }));
}
