import { plainPage } from "../lib/page.js";
import { html, esc, ip, allowed, checkPassword, sessionCookie, hasSession } from "../lib/http.js";

const safeNext = n => (typeof n === "string" && /^\/(?!\/)[\w\-/#?=&.%]*$/.test(n) ? n : "/");
const form = (next, error = "") => plainPage({
  title: "F3 Legacy Wrapped 2026",
  body: `<h1>The Gloom<br><em>Tapes.</em></h1><p>F3 Legacy's 2026 Wrapped. Enter the Legacy password to find your year in the gloom.</p>
  <form method="post" action="/login"><input type="hidden" name="next" value="${esc(next)}">
  <label for="pw">Legacy password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
  <button class="action" type="submit">Enter</button><p class="err" role="alert">${esc(error)}</p></form>
  <p class="foot">Ask in the Legacy Slack if you don't have the password.</p>`,
});

export default async function handler(req, res) {
  const next = safeNext(req.query?.next || req.body?.next);
  if (req.method !== "POST") {
    if (hasSession(req)) { res.writeHead(302, { location: next }); return res.end(); }
    return html(res, 200, form(next));
  }
  const who = ip(req);
  if (!(await allowed(`login:${who}`, 600, 5)) || !(await allowed("login:all", 3600, 200)))
    return html(res, 429, form(next, "Too many tries. Wait 10 minutes and try again."));
  if (!checkPassword(req.body?.password)) return html(res, 401, form(next, "That's not the password."));
  res.writeHead(303, { location: next, "set-cookie": sessionCookie() });
  res.end();
}
