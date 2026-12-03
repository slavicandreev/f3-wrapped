# F3 Wrapped on Vercel

Pushes to `main` deploy automatically. Supabase (schema, 2026 Wrappeds, assets) is already set up.

## How people get in
1. They enter the email on their F3 Nation profile (plus a Cloudflare Turnstile captcha) and tap **Get Your 2026 F3 Wrapped**.
2. The site looks the email up in F3 Nation (`/v1/user/email/{email}`) to get their user ID. The email is never stored.
3. If that PAX has a 2026 Wrapped, Gmail sends them a private link `/me/<token>` (valid until Feb 1, 2027).
   The page always shows the same answer, so it can't be used to check who's in Legacy.
4. Opening the link signs that browser in as that PAX. They see and share only their own Wrapped.

## Environment variables (Production + Preview)
| Name | What |
|---|---|
| SUPABASE_URL, SUPABASE_KEY, APP_SECRET, SESSION_SECRET, CRON_SECRET, SESSION_VERSION | from `vercel.env` |
| F3_API_KEY | F3 Nation key: email lookup + nightly refresh (required) |
| GMAIL_USER | the Gmail address that sends links |
| GMAIL_APP_PASSWORD | a Gmail app password for it (Google Account > Security > 2-Step Verification > App passwords) |
| TURNSTILE_SITE_KEY, TURNSTILE_SECRET | Cloudflare Turnstile widget keys; without them the captcha is skipped (rate limits still apply) |

`SITE_PASSWORD_SHA256` is no longer used. Bump `SESSION_VERSION` to sign everyone out.

Routes: `/` get your link · `/me/<token>` emailed link · `/w/<user_id>` your Wrapped · `/s/<token>` public share · `/s/<token>/c/<chapter>` one card · `/logout`.
