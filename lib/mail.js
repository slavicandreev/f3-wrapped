// Sends the private Wrapped link. Uses Brevo when BREVO_API_KEY is set, otherwise a Gmail account (GMAIL_USER + GMAIL_APP_PASSWORD).
import nodemailer from "nodemailer";
import { esc } from "./http.js";
import { LOGO } from "./page.js";

let transport;
export async function sendWrappedLink({ to, name, link }) {
  if (process.env.MAIL_DEV_LOG === "1") { console.log(`[mail dev] ${name}: ${link}`); return; }
  const subject = `${name}, your 2026 F3 Wrapped is ready`;
  const { text, html } = body(name, link);
  if (process.env.BREVO_API_KEY) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: process.env.MAIL_FROM_NAME || "F3 Legacy Wrapped", email: process.env.MAIL_FROM },
        to: [{ email: to, name }], subject, textContent: text, htmlContent: html, tags: ["wrapped-link"],
      }),
    });
    if (!res.ok) throw new Error(`brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return;
  }
  transport ||= nodemailer.createTransport({
    service: "gmail", auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  await transport.sendMail({ from: `"${process.env.MAIL_FROM_NAME || "F3 Legacy Wrapped"}" <${process.env.GMAIL_USER}>`, to, subject, text, html });
}

function body(name, link) {
  return {
    text: `${name},\n\nYour 2026 F3 Legacy Wrapped is ready. Open it here:\n${link}\n\nThis link is just for you; it works until Feb 1, 2027. Use the Share button inside to send your year to anyone.\n\nSee you in the gloom.\nF3 Legacy`,
    html: `<div style="background:#141310;padding:32px 20px;font-family:Arial,Helvetica,sans-serif;color:#f2eadf">
<div style="max-width:480px;margin:0 auto">
<img src="${LOGO}" width="72" height="72" alt="F3 Legacy" style="display:block;margin-bottom:20px">
<p style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#e9b36a;margin:0 0 8px">The Gloom Tapes</p>
<h1 style="font-size:34px;line-height:1;text-transform:uppercase;margin:0 0 16px">${esc(name)},<br>your 2026 is ready.</h1>
<p style="font-size:16px;line-height:1.5;color:#cfc5b8;margin:0 0 24px">Every post, every Q, every 0530 alarm. Your year in F3 Legacy, wrapped.</p>
<a href="${esc(link)}" style="display:inline-block;background:#e9b36a;color:#24170e;font-weight:bold;font-size:17px;text-decoration:none;padding:16px 26px">Open my 2026 Wrapped</a>
<p style="font-size:13px;line-height:1.5;color:#9d9387;margin:24px 0 0">This link is just for you and works until Feb 1, 2027. Use Share inside to send your year to anyone. Didn't ask for this? Ignore this email.</p>
</div></div>`,
  };
}
