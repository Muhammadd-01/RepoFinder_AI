# RepoFinder AI

Discover public GitHub repositories with any keyword or plain-language description, and understand what they do.

- Frontend: React, Vite, Tailwind CSS (`frontend/`)
- Backend: FastAPI on Vercel Python Functions (`backend/repofinder`, entrypoint `api/index.py`)
- Database and auth: Supabase (`supabase/`)

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the design.

## Local setup

Requirements: Node 20+, Python 3.12 or 3.13.

1. Copy the environment file and fill in your keys (see `.env.example` for where each comes from):

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Backend:

   ```powershell
   py -3.13 -m venv .venv
   .venv\Scripts\python -m pip install -r backend\requirements-dev.txt
   .venv\Scripts\python -m uvicorn api.index:app --reload --port 8000
   ```

3. Frontend (in another terminal):

   ```powershell
   npm --prefix frontend install
   npm --prefix frontend run dev
   ```

   Open http://localhost:5173. Vite forwards `/api` to port 8000. The status panel on the home page shows whether GitHub and Supabase are configured.

## Tests

```powershell
.venv\Scripts\python -m pytest backend
```

```powershell
npm --prefix frontend test
```

## Deploy to Vercel

1. Push the repository to GitHub and import it in Vercel (no framework override needed; `vercel.json` sets the build).
2. In Vercel → Settings → Environment Variables add the server values from `.env.example`
   (`GITHUB_TOKEN`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET` if used)
   and the browser values (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Never add `SUPABASE_DB_URL`; it is for local tooling only.
3. In Supabase → Authentication → URL Configuration, set the Site URL to your Vercel URL and add
   `https://<your-app>.vercel.app/**` to Redirect URLs.
4. Deploy. `/api/health` should report `ok`.

Python runs from `api/index.py` (version from `.python-version`, packages from the root `requirements.txt`).

## Optional: email codes

The site sends no emails by default: sign-up works straight away and there is no "forgot password".
To turn on emailed codes for sign-up and password reset:

1. In Supabase → Authentication → Emails, set up custom SMTP (new free projects cannot edit templates without it).
2. Paste `supabase/templates/confirm-signup.html` into "Confirm sign up" and `supabase/templates/reset-password.html`
   into "Reset password".
3. Set `VITE_EMAIL_CODES=true` in `.env.local` and in Vercel, then redeploy.

## Security

- Every table has row level security; browsers have no direct access to server-owned tables, and each user has row limits.
- Private GitHub repositories are refused by the API even if the server's token could read them.
- `vercel.json` sends a strict Content-Security-Policy. A new outside script, font or API host must be added there.
- API docs (`/api/docs`) are off unless `API_DOCS=true`. `/api/health` reports only `ok` or `degraded`; reasons are in the logs.
- `.env.local` is git-ignored. Never commit keys.
- Only `VITE_`-prefixed variables reach the browser. The GitHub token and Supabase secret key are server-only.

## Optional: sign in with GitHub

1. On GitHub → Settings → Developer settings → OAuth Apps, create an app. Set its callback URL to
   `https://<your-project>.supabase.co/auth/v1/callback`.
2. In Supabase → Authentication → Sign In / Providers → GitHub, turn it on and paste the app's Client ID and secret.
3. Set `VITE_GITHUB_OAUTH=true` in `.env.local` (and in Vercel), then restart the dev server.
