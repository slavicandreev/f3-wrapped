# Deploy F3 Wrapped to Vercel

Supabase is already set up: schema, 227 Wrappeds for 2026, and assets.

1. In this folder (the repo root) run:
       npx vercel@latest deploy --prod --scope slavics-projects
   Accept the defaults (project name "f3-wrapped", no framework, no build command).
2. In Vercel > f3-wrapped > Settings > Environment Variables, click **Import .env**
   and paste the contents of `vercel.env` (sent separately). Add `F3_API_KEY` for the nightly refresh.
3. Redeploy so the variables apply: `npx vercel@latest deploy --prod --scope slavics-projects`.

Routes: `/` find a PAX · `/w/<user_id>` a Wrapped · `/s/<token>` public share · `/s/<token>/c/<chapter>` one card.
To change the site password: set `SITE_PASSWORD_SHA256` to the SHA-256 hex of the new password
(`printf '%s' 'new-pass' | shasum -a 256`), and bump `SESSION_VERSION` to log everyone out.
