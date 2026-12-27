# PromptForge — Deployment (Cloudflare Workers)

PromptForge deploys as **one Cloudflare Worker** that serves both the
static frontend (Workers Static Assets) and the JSON API under `/api/*`.
The database is **Neon Postgres**, reached over HTTP via
`@neondatabase/serverless` (edge-native — no pooler or Hyperdrive needed).

```
Browser ──► Cloudflare Worker ──► Neon Postgres (HTTP driver)
              │  ├─ /            static Vite build (dist/)
              │  └─ /api/*       worker/index.ts router
              └─ public/_headers security headers + CSP for assets
```

The frontend talks to `/api` through a single abstraction
(`src/services/backend.ts`). Without `VITE_API_BASE` set it falls back to a
localStorage adapter, so the static preview is fully functional with no
server at all. Auth, Explore, publishing, private share links and profiles
all work through that one interface — going live is env configuration only.

## 1. Database (Neon)

1. Create a project at https://neon.tech and copy the connection string.
2. Apply the schema (psql or paste into the Neon SQL editor):

   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```

   Tables: `users`, `auth_sessions`, `ideas`, `templates`, `share_links`,
   `likes`, `login_attempts`, `app_settings`.

   **Upgrading from v1?** Run `db/migrate-v2.sql`, then `db/migrate-v3.sql`
   (adds `users.role`, `users.banned_at`, and the `app_settings` table) —
   see [Upgrading from v1](#upgrading-from-v1) below.

## 2. Secrets

```bash
npx wrangler login
npx wrangler secret put DATABASE_URL          # Neon connection string
npx wrangler secret put TURNSTILE_SECRET_KEY  # Cloudflare Turnstile secret (preferred)
npx wrangler secret put RECAPTCHA_SECRET_KEY  # Google reCAPTCHA v3 secret (fallback)
# Optional bootstrap: comma-separated emails granted the admin role on
# sign-in (alternative to promoting via SQL — see "Admin panel & roles").
npx wrangler secret put ADMIN_EMAILS          # e.g. you@example.com,other@example.com
```

Bot protection: `TURNSTILE_SECRET_KEY` is checked first; if unset,
`RECAPTCHA_SECRET_KEY` is used instead. Both are optional — when neither
is set, verification is disabled (see `/api/health`, which reports
`botProtection: "turnstile" | "recaptcha" | "disabled"`). An hourly cron
(`scheduled` handler) deletes expired sessions and stale login attempts.
Set the matching frontend site key too (see §5).

## 3. Build & deploy

```bash
cp .env.example .env   # set VITE_API_BASE=/api and VITE_TURNSTILE_SITE_KEY
npm install
npm run deploy         # typecheck + vite build + wrangler deploy
```

`VITE_*` variables are **build-time**: they are baked into the bundle, so
change them in `.env` and rebuild. Runtime config lives in `wrangler.toml`
(`[vars]`, e.g. `ALLOWED_ORIGIN`) and Worker secrets.

Verify the deployment:

```bash
curl https://<your-worker>.workers.dev/api/health
# {"ok":true,"db":true,"botProtection":"turnstile","version":"2.0.0"}
# botProtection is "turnstile" | "recaptcha" | "disabled"
```

Custom domain: add a route in `wrangler.toml` or via the Cloudflare
dashboard (Workers → your worker → Settings → Domains & Routes).

## 4. Local development

| Command | What it does |
| ------- | ------------ |
| `npm run dev` | Frontend only (offline localStorage backend). No keys needed. |
| `npm run dev:worker` | Worker API + assets on <http://localhost:8787> |
| `npm run dev:full` | Both together; Vite proxies `/api` → `:8787` |

For full-stack local dev, copy `.dev.vars.example` to `.dev.vars` with a
real `DATABASE_URL`, set `VITE_API_BASE=/api` in `.env`, then run
`npm run dev:full`.

## API summary

| Route | Purpose |
| ----- | ------- |
| `POST /api/auth` | register / login / logout (+ bot-protection verify, login throttling) |
| `GET  /api/auth` | resolve current user from bearer token |
| `GET  /api/explore?kind=templates\|ideas` | public listings (paginated, `likedByMe` when signed in) |
| `GET  /api/explore?kind=idea&id=…` | one full public idea |
| `POST /api/explore` | publish/unpublish (by client id), like (idempotent), count template use |
| `POST /api/share` | create a private share link for an idea |
| `GET  /api/share?token=…` | resolve a shared idea |
| `GET  /api/profile?username=…` | public profile (no email) |
| `POST /api/profile` | partial profile update (omitted fields unchanged, `""` clears) |
| `POST /api/sync` | upsert this device's sessions/templates by client id |
| `GET  /api/library` | which of my items are public (client ids) |
| `GET  /api/me` | my dashboard: stats + my templates/ideas with likes/uses |
| `POST /api/me` | changePassword / deleteTemplate / deleteIdea / deleteAccount |
| `GET  /api/settings` | public runtime settings (registration open?, bot mode, Turnstile site key) |
| `GET  /api/admin?view=overview\|users\|content\|settings` | admin panel data (admin role required) |
| `POST /api/admin` | admin actions: setRole, ban/unban/delete user, unpublish/delete content, setSetting |
| `GET  /api/health` | deployment health (db reachable? bot protection configured?) |

Passwords are hashed with **PBKDF2-HMAC-SHA256 (WebCrypto, 600k iterations — see `PBKDF2_ITERATIONS` in `worker/lib.ts`)**;
sessions are opaque bearer tokens stored **SHA-256 hashed** at rest.
Items are identified server-side by `(user_id, client_id)` upserts, so
publish/unpublish/sync are idempotent no matter how often they run.

## Upgrading from v1

v1 shipped as Vercel/Netlify-style functions in `api/` over Neon with Node
`scrypt` hashes. v2 replaces that with the single Worker in `worker/`.
Two intentional breaking changes:

1. **Passwords** — Workers have no `scryptSync`, so v2 hashes with PBKDF2.
   v1 hashes cannot be verified; users must re-register. (Public content,
   and everything in browsers' localStorage, is unaffected.)
2. **Sessions** — tokens are now stored hashed; all v1 sessions are
   invalidated and everyone signs in again.

Run `db/migrate-v2.sql` once against your Neon database before deploying
v2. It is idempotent and backfills the new denormalized Explore columns
and idea like-counters from existing data. Then run `db/migrate-v3.sql`
(roles, bans, `app_settings`) before deploying v3 — also idempotent, and
existing data is untouched.

## Environment variables

```bash
# Build-time (frontend bundle — public values only)
VITE_API_BASE=/api                        # same-origin Worker API
VITE_TURNSTILE_SITE_KEY=your_site_key     # Turnstile widget site key (preferred)
VITE_RECAPTCHA_SITE_KEY=your_site_key     # reCAPTCHA v3 fallback; omit → Google test key (demo)

# Worker secrets (wrangler secret put)
DATABASE_URL=postgres://...neon.tech/...  # Neon connection string
TURNSTILE_SECRET_KEY=your_secret_key      # preferred; checked first when set
RECAPTCHA_SECRET_KEY=your_secret_key      # fallback when Turnstile is unset

# Worker vars (wrangler.toml [vars])
ALLOWED_ORIGIN=*                          # CORS allow-list; set to your
                                          # domain if the API is called
                                          # cross-origin

# Optional Worker secret / var (see §2): bootstrap admins on sign-in
# ADMIN_EMAILS=you@example.com,other@example.com
```

Without `VITE_API_BASE=/api`, the app runs entirely client-side using
localStorage — ideal for local development and the static preview.

## Features enabled by sign-in

- **Explore** — browse community public templates & ideas, like, clone/import.
- **Publish templates** — make a Prompt Studio template public (appears in Explore).
- **Public ideas** — make a session public & explorable, with tags.
- **Private share links** — `#/shared/<token>` read-only view of an idea, cloneable.
- **Sync on sign-in** — optionally merge this device's local ideas/templates
  into your account.
- **Dashboard** — manage your templates/ideas (publish state, likes/uses),
  change your password, or delete your account.
- **Admin panel** — admins only (see below): analytics overview, user
  management (promote/demote, ban, delete), content moderation
  (unpublish/delete anything public), and runtime settings.

## Admin panel & roles

Users have a `role` (`user` | `admin`) and can be banned
(`banned_at` — banned users can't sign in and existing sessions stop
working immediately). The 🛡️ Admin nav item only appears for admins;
every `/api/admin` call is re-checked server-side.

**Making the first admin** — either set the `ADMIN_EMAILS` Worker var
(comma-separated; those emails are admin on sign-in, no SQL needed), or:

```sql
update users set role = 'admin' where lower(email) = 'you@example.com';
```

**Runtime settings** (admin-editable in ⚙️ Settings, stored in
`app_settings`, effective immediately): registration open/closed,
bot-protection mode (`auto`/`turnstile`/`recaptcha`/`disabled`), and the
Turnstile **site key** (public — served via `GET /api/settings`, overrides
`VITE_TURNSTILE_SITE_KEY`). Secret keys are never stored in the DB; the
settings page only shows whether each secret is configured.

## SEO / AEO / GEO setup

The app ships with a full discoverability layer:

- **`index.html`** — optimised title/description, canonical, hreflang (`en`/`de`/`x-default`),
  Open Graph + Twitter cards (1200×630 `/og-image.png`, source `/og-image.svg`),
  geographic meta tags, and a JSON-LD graph (Organization, WebSite,
  SoftwareApplication, WebPage with `speakable`, FAQPage, HowTo).
- **`public/robots.txt`** — allows all crawlers including AI answer-engine bots
  (GPTBot, ClaudeBot, PerplexityBot, Google-Extended, …) and points at the sitemap.
- **`public/sitemap.xml`** — the canonical root URL (the app is an SPA with hash
  routes; only `/` is indexable — guide content is summarised in `/llms-full.txt`).
- **`/llms.txt`** (short, link-first) and **`/llms-full.txt`** (complete plain-text
  overview) per the llmstxt.org convention, for LLM/answer-engine consumption.
- **`public/manifest.webmanifest`**, `/favicon.svg`, and a `<noscript>` content
  block for no-JS visitors/crawlers.

**Before first production deploy — set your real origin.** Canonical, OG, schema,
sitemap, robots and llms URLs currently use the placeholder
`https://promptforge.example.com`. Once the custom domain is attached, replace
that string everywhere:

```bash
grep -rl "promptforge.example.com" index.html public/ | xargs sed -i "s|https://promptforge.example.com|https://YOUR-DOMAIN|g"
```

Then submit `https://YOUR-DOMAIN/sitemap.xml` in Google Search Console and Bing
Webmaster Tools (Bing feeds ChatGPT search). Regenerate `/og-image.png` after
changing `public/og-image.svg` with any SVG rasteriser (1200×630).
