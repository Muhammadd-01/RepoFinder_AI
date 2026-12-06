# RepoFinder AI — Architecture

Approved architecture for RepoFinder AI, a GitHub repository discovery and intelligence platform.

## Stack

- **Frontend:** React, Vite, JavaScript, Tailwind CSS, Lucide React, Recharts, React Router, TanStack Query
- **Backend:** Python 3.12, FastAPI, Pydantic, HTTPX, Supabase Python SDK
- **Database and auth:** Supabase PostgreSQL, Supabase Auth, Row Level Security, SQL migrations
- **Deployment:** Vercel (static frontend plus a Python function), hosted Supabase
- **External:** GitHub REST API (search, repositories, README, users, languages, contents, commits)

## Request flow

```
Browser: React SPA
  │  supabase-js  → authentication only (sign-up, login, reset, session)
  │  fetch /api/* → "Bearer <user JWT>" only on user-data calls
  ▼
Vercel CDN
  ├─ static frontend/dist, SPA fallback
  └─ caches public GETs (/api/search, /api/repositories/*) with s-maxage
  ▼
Vercel Python Function: api/index.py → FastAPI (backend/repofinder)
  ├─► GitHub REST API          server-only token, ETags, rate-limit headers
  ├─► Supabase as the USER     publishable key + user JWT → RLS enforced
  └─► Supabase as the SERVICE  secret key → repository_cache, api_rate_limits only
```

### Principles

1. Same origin (`/api/*`), so no CORS is needed.
2. Public reads (search, repository details) need no authentication and can be cached by the CDN. User writes (history, views, bookmarks) are separate authenticated calls.
3. The backend calls Supabase with the user's own JWT, so RLS applies even if backend code is wrong.
4. User IDs come only from the verified token, never from a request body.
5. JWTs are verified with Supabase JWKS (asymmetric keys). The fallback is `GET /auth/v1/user`.
6. Nothing depends on process memory or local disk between requests.

## Known limitations

| Limitation | How it is handled |
|---|---|
| GitHub search exposes at most 1,000 results per query | Shown in the UI; pagination is capped |
| 30 search requests per minute per token, shared by the whole app | CDN cache, per-IP limit, search on submit only, countdown on 429 |
| 5,000 core requests per hour | Sections load lazily; ETag caching in Postgres (304 replies are free) |
| Query ≤ 256 characters, ≤ 5 AND/OR/NOT operators | Query builder enforces this and reports any truncation |
| Repository search covers name, description, topics and README only | Stated in the UI; code search is out of scope |
| Forks are excluded unless `fork:true` | Optional "Include forks" filter, with the default explained |
| `stats/*` endpoints return 202 while computing | Not used; activity comes from the commits list |
| Rule-based explanations are extractive | Missing facts show as "Not stated in the README" |
| Supabase's built-in email is heavily rate-limited | Custom SMTP needed in production |
| An optional LLM must be reachable from Vercel | A localhost LLM works only in local development |

## Search query construction

1. Parse the input: quoted phrases stay together, qualifiers the user types (`language:`, `stars:>`) pass through, everything else becomes keywords.
2. Remove generic filler: English stopwords and noise words such as "repo" or "github". There is no list of supported keywords.
3. Try the query in stages, on the first page only, using at most 3 search calls:
   - **Stage 0:** all keywords, searching name, description and topics
   - **Stage 1:** also search the README (`in:readme`)
   - **Stage 2:** match any of the most important keywords (OR)
4. Return `effective_query` and `relaxation_level`. The UI explains any relaxation, and later pages reuse the same stage.
5. Never add language, star or date filters automatically. Results use GitHub's best-match order unless the user picks a sort.

## Cloning a repository

A website can't run `git` on the visitor's computer; browsers block that by design. So every result card and details page has a **Clone** menu with the one-click options browsers do allow. The links are built in `frontend/src/lib/cloneLinks.js`:

| Option | What happens | Needs |
|---|---|---|
| Open in GitHub Desktop | GitHub Desktop opens its clone dialog with the repository filled in | GitHub Desktop installed |
| Clone in VS Code | VS Code asks for a folder, then clones | VS Code with Git |
| Copy `git clone` command | The command is copied to the clipboard, ready to paste in a terminal | Git |
| Download ZIP | Downloads the default branch as a ZIP (no Git history) | Nothing |

## Database (Supabase)

| Table | Notes |
|---|---|
| profiles | `id` is both PK and FK to `auth.users`; created by a sign-up trigger; unique username |
| bookmarks | `UNIQUE(user_id, repository_full_name)` and `UNIQUE(user_id, repository_id)` |
| collections | `UNIQUE(user_id, lower(name))`, `UNIQUE(id, user_id)` |
| collection_repositories | composite FK `(collection_id, user_id) → collections(id, user_id)` |
| search_history | `user_id NOT NULL` (guest history stays in the browser), plus `filters jsonb` |
| recently_viewed | `UNIQUE(user_id, repository_full_name)`, upserted; `primary_language` and `stars` snapshots |
| repository_cache | unique GitHub id and `lower(full_name)`; ETags; `analysis jsonb`; service role only |
| user_settings | `UNIQUE(user_id)`, created by the sign-up trigger; CHECK constraints on enums |
| api_rate_limits | fixed-window counters; changed only through a `SECURITY DEFINER` function |

- RLS is on for every table. Policies use `(select auth.uid())`.
- `anon` has no access to user tables.
- Dashboard views use `security_invoker = true` so RLS still applies through them.
- RLS is tested with pgTAP against a separate development Supabase project. Docker isn't available locally, so the local Supabase stack isn't used.

## Feature access without an account

| Feature | Guest | Signed in |
|---|---|---|
| Search, filters, pagination, repository details, comparison | yes | yes |
| Search history | browser localStorage only | synced to Supabase |
| Bookmarks, collections, notes, recently viewed, dashboard, settings | no | yes |

## Phases

1. Architecture *(this document)*
2. Project setup and health endpoint
3. Supabase schema
4. Migrations, constraints, RLS and pgTAP tests — *review checkpoint*
5. Authentication
6. GitHub client
7. Search engine
8. Repository intelligence — *review checkpoint*
9. Frontend UI
10. Dashboard, bookmarks, collections, history
11. Comparison — *review checkpoint*
12. Testing and optimization
13. Vercel deployment configuration
14. Production verification and documentation — *review checkpoint*
