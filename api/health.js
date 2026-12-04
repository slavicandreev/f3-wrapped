// Setup check: which settings are present (never their values) and whether the database answers.
import { rpc } from "../lib/db.js";
const NAMES = ["SUPABASE_URL", "SUPABASE_KEY", "APP_SECRET", "SESSION_SECRET", "SESSION_VERSION", "CRON_SECRET", "F3_API_KEY",
  "BREVO_API_KEY", "MAIL_FROM", "GMAIL_USER", "GMAIL_APP_PASSWORD", "TURNSTILE_SITE_KEY", "TURNSTILE_SECRET"];
export default async function handler(req, res) {
  const set = Object.fromEntries(NAMES.map(n => [n, Boolean(process.env[n])]));
  let database = "ok";
  try { await rpc("raw_index", { p_year: 1900 }); } catch (e) { database = e.message.includes("42501") || e.message.includes("forbidden") ? "APP_SECRET wrong" : e.message.slice(0, 80); }
  let mailer = process.env.BREVO_API_KEY ? "brevo" : process.env.GMAIL_USER ? "gmail" : "none";
  if (mailer === "brevo") {
    const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": process.env.BREVO_API_KEY, accept: "application/json" } }).catch(() => null);
    mailer += r?.ok ? " (key ok)" : ` (key rejected: ${r?.status ?? "no response"})`;
  }
  res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify({ set, database, mailer }, null, 2));
}
