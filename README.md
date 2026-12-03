# F3 Legacy Wrapped 2026 — The Gloom Tapes

Spotify-Wrapped-style year in review for F3 Legacy PAX, built from F3 Nation API data.

- `api/`, `lib/`, `public/`, `vercel.json` — the Vercel app (repo root is the project root). See `DEPLOY.md`.
- `supabase/` — database migrations (private `app` schema, secret-gated RPCs).
- `tools/` — local data loader (`load.mjs`), front-end build from the design (`build_front.py`), storage upload.

No secrets live in this repo; they are Vercel environment variables.
