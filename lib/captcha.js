// Cloudflare Turnstile. When TURNSTILE_SECRET is not set the check is skipped (rate limits still apply).
export const CAPTCHA_SITE_KEY = process.env.TURNSTILE_SITE_KEY || "";
export async function captchaOk(token, ip) {
  if (!process.env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET, response: String(token), remoteip: ip }),
  });
  return res.ok && (await res.json()).success === true;
}
