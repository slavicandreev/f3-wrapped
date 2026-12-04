// Setup check: which settings are present (never their values) and whether the database answers.
import { rpc } from "../lib/db.js";
const NAMES = ["SUPABASE_URL", "SUPABASE_KEY", "APP_SECRET", "SESSION_SECRET", "SESSION_VERSION", "CRON_SECRET", "F3_API_KEY",
  "BREVO_API_KEY", "MAIL_FROM", "GMAIL_USER", "GMAIL_APP_PASSWORD", "TURNSTILE_SITE_KEY", "TURNSTILE_SECRET"];
export default async function handler(req, res) {
  const set = Object.fromEntries(NAMES.map(n => [n, Boolean(process.env[n])]));
  let database = "ok";
  try { await rpc("raw_index", { p_year: 1900 }); } catch (e) { database = e.message.includes("42501") || e.message.includes("forbidden") ? "APP_SECRET wrong" : e.message.slice(0, 80); }
  let mailer = process.env.BREVO_API_KEY ? "brevo" : process.env.GMAIL_USER ? "gmail" : "none";
  // Brevo keys can be limited to sending only, so there is no harmless call that proves the key works.
  // Request a link to your own email to test delivery.
  if (mailer === "brevo" && !process.env.MAIL_FROM) mailer += " (MAIL_FROM missing)";
  res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify({ set, database, mailer }, null, 2));
}
