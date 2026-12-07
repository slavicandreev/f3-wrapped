# F3 Wrapped on Vercel

Pushes to `main` deploy automatically. Supabase (schema, 2026 Wrappeds, assets) is already set up.

## How people get in
1. They enter the email on their F3 Nation profile (plus a Cloudflare Turnstile captcha) and tap **Get Your 2026 F3 Wrapped**.
2. The site looks the email up in F3 Nation (`/v1/user/email/{email}`) to get their user ID. The email is never stored.
3. If that PAX has a 2026 Wrapped, Brevo (or Gmail) sends them a private link `/me/<token>` (valid until Feb 1, 2027).
   The page always shows the same answer, so it can't be used to check who's in Legacy.
4. Opening the link signs that browser in as that PAX. They see and share only their own Wrapped.

## Environment variables (Production + Preview)
| Name | What |
|---|---|
| SUPABASE_URL, SUPABASE_KEY, APP_SECRET, SESSION_SECRET, SESSION_VERSION | from `vercel.env` |
| F3_API_KEY | F3 Nation key for the email lookup (required) |
| BREVO_API_KEY | Brevo API key (Brevo > SMTP & API > API keys). When set, mail goes through Brevo |
| MAIL_FROM | sender address on a domain verified in Brevo, e.g. wrapped@yourdomain |
| MAIL_FROM_NAME | optional, defaults to "F3 Legacy Wrapped" |
| GMAIL_USER, GMAIL_APP_PASSWORD | fallback when BREVO_API_KEY is not set: a Gmail address + app password |
| TURNSTILE_SITE_KEY, TURNSTILE_SECRET | Cloudflare Turnstile widget keys; without them the captcha is skipped (rate limits still apply) |
| CRON_SECRET | random string; Vercel sends it to the daily stats job (`/api/cron`) |

`SITE_PASSWORD_SHA256` is no longer used. Bump `SESSION_VERSION` to sign everyone out.

Routes: `/` get your link · `/me/<token>` emailed link · `/w/<user_id>` your Wrapped · `/s/<token>` public share · `/s/<token>/c/<chapter>` one card · `/logout`.

In Brevo, turn off click tracking for transactional email (Transactional > Settings) so the private link isn't rewritten through Brevo's tracker.

## Checking the setup
`/api/health` lists which settings are present (true/false only), whether the database answers, and which mailer is used.
To test delivery, request a link to your own email on the home page.

## Data
A Vercel Cron job (`/api/cron`, daily 09:00 UTC = 3 AM Central) refreshes the stats through yesterday:
it re-pulls the last 10 days of events in Legacy, Frisco and Blacklands from F3 Nation (late and edited
backblasts, deleted events), fetches profiles for new PAX, recomputes every Wrapped and saves it.
The Jan 1 run picks up Dec 31; after that it does nothing, so the 2026 Wrapped stays final.
It needs **CRON_SECRET** (any long random string) in the Vercel environment variables; without it the job refuses to run.
Runs are logged in `app.sync_runs`. Code: `lib/sync.js`; region split dates: `lib/regions.js`.
`tools/pull.py` + `tools/load.mjs` are the original one-time load.
