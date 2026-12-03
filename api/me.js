// The private link from the email: sign this browser in as that PAX and open their Wrapped.
import { rpc } from "../lib/db.js";
import { html, ip, allowed, redirect, sessionCookie } from "../lib/http.js";
import { plainPage } from "../lib/page.js";

const expired = () => plainPage({ title: "Link expired", body: `<h1>That link<br><em>didn't work.</em></h1><p>It may be mistyped or expired. Get a fresh one sent to your email.</p><a class="control big-cta" href="/">Get a new link</a>` });

export default async function handler(req, res) {
  if (!(await allowed(`me:${ip(req)}`, 600, 20))) return html(res, 429, plainPage({ title: "Slow down", body: "<h1>Slow<br><em>down.</em></h1><p>Try again in a few minutes.</p>" }));
  const token = String(req.query.token || "");
  const userId = /^[A-Za-z0-9_-]{30,40}$/.test(token) ? await rpc("login_use", { p_token: token }) : null;
  if (!userId) return html(res, 404, expired());
  redirect(res, `/w/${userId}`, { "set-cookie": sessionCookie(userId) });
}
