// POST {email, captcha}: look up the F3 Nation profile and email that PAX a private link to their Wrapped.
// The answer is the same whether or not the email matched, so the form can't be used to probe who's in Legacy.
import { rpc } from "../lib/db.js";
import { json, ip, allowed, sha256 } from "../lib/http.js";
import { captchaOk } from "../lib/captcha.js";
import { findUserByEmail } from "../lib/f3.js";
import { sendWrappedLink } from "../lib/mail.js";
import { cleanName } from "../lib/compute.js";

const SENT = { ok: true, message: "If that email is on an F3 Legacy profile, your Wrapped link is on its way. Check your inbox (and spam)." };

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "method" });
  const who = ip(req);
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { error: "That doesn't look like an email address." });
  if (!(await allowed(`req:ip:${who}`, 3600, 10)) || !(await allowed("req:all", 3600, 400)))
    return json(res, 429, { error: "Too many requests. Try again in an hour." });
  if (!(await captchaOk(req.body?.captcha, who))) return json(res, 400, { error: "Captcha check failed. Try again." });
  if (!(await allowed(`req:email:${sha256(email)}`, 3600, 3))) return json(res, 200, SENT);

  try {
    const user = await findUserByEmail(email);
    const token = user && (await rpc("login_create", { p_user_id: user.id }));
    if (token) {
      // Always link to the main site, never to a one-off deployment address.
      const site = (process.env.SITE_URL || "https://f3-wrapped.vercel.app").replace(/\/$/, "");
      await sendWrappedLink({ to: email, name: cleanName(user.f3Name), link: `${site}/me/${token}` });
    }
  } catch (e) {
    // Logged without the email address. The visitor still gets the same answer.
    console.error("wrapped link request failed:", e.message);
  }
  json(res, 200, SENT);
}
