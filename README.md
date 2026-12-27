# PromptForge — Forge ideas into agent-ready briefs

Turn a raw product idea into a structured, ready-to-use coding agent prompt in minutes.

## What it does

PromptForge is a single-page app that walks you through nine guided builder steps — Vision, Strategy, Audience, Brand, Features, Tech, Data, Business, and Delivery — plus a Generate step that renders everything into a detailed prompt for Cursor, Copilot, Cline, Bolt, Lovable, or any coding agent.

- **Structured brief builder** — Form sections with smart defaults, chip groups, color pickers, reusable personas, and feature prioritization (P0/P1/P2).
- **Strategy frameworks** — Choose from Simple, Lean Canvas, Business Model Canvas, Jobs-to-be-Done, or Value Proposition Canvas. Only the relevant fields show.
- **Tech catalog** — Curated picks across frontend, backend, database, auth, AI, storage, and more, with inline recommendations.
- **Prompt Studio** — Create and manage your own prompt templates with custom placeholders, and publish them to Explore.
- **Explore** — Browse public templates and ideas published by the community. Like, clone, and import.
- **Auth** — Register/login with PBKDF2-hashed passwords (WebCrypto) and opaque, hashed-at-rest bearer tokens, protected by Cloudflare Turnstile (Google reCAPTCHA v3 fallback) and server-side login throttling.
- **Private share links** — Share a read-only view of any idea via an unguessable URL (`#/shared/<token>`).
- **User profiles** — Display name, avatar, website, and social links you can add/edit/remove in the profile editor (website/social links are rendered only for http(s) URLs; avatars additionally allow `data:image` URLs).
- **Dashboard** — Your templates and ideas in one place: publish/unpublish, delete, likes/uses stats, plus change-password and account deletion.
- **Admin panel** (admins only) — Overview analytics (signups chart, top content), user management (roles, ban/unban, delete), content moderation (unpublish/delete public items), and runtime settings (registration on/off, bot-protection mode, Turnstile site key) — secrets stay in Worker env, never in the DB.
- **Import / export** — Download any idea as spec JSON and import it back on another device.
- **Local-first** — Works entirely offline with localStorage. Set `VITE_API_BASE=/api` to connect the Cloudflare Worker API backed by Neon Postgres.

## Quick start

```bash
npm install
npm run dev
```

Open the URL printed by Vite. The app runs fully client-side — no database or API keys needed to try it.

For full-stack local development (`npm run dev:full`) and production deployment on Cloudflare Workers, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Tech stack

| Layer | What |
|-------|------|
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS 4, Framer Motion |
| Backend | Cloudflare Worker (`worker/`) serving the API and static assets |
| Database | Neon (Postgres) via `@neondatabase/serverless` over HTTP |
| Auth | PBKDF2-SHA256 600k iterations (WebCrypto), hashed opaque bearer tokens, Turnstile/reCAPTCHA v3 |
| Misc | Hand-rolled validation (client rules mirror the Worker-side checks — no Zod dependency), hashed build assets with security headers/CSP |

## Project structure

```
worker/           Cloudflare Worker API (index router, auth, admin, explore, share, profile, sync, me, shared lib)
db/               Postgres schema (schema.sql) + v1→v2 (migrate-v2.sql) and v2→v3 (migrate-v3.sql) migrations
public/_headers   Security headers / CSP for static assets
wrangler.toml     Worker + Static Assets configuration
src/
  components/     React components (builder steps, admin/auth areas, UI primitives, modals)
  constants/      Default form data, tech catalog, prompt templates
  context/        AuthContext (login state, token validation, profile updates)
  hooks/          useLocalStorage
  services/       Backend abstraction (Worker API or localStorage adapter)
  utils/           Prompt builder, form normalization, clipboard/download/url helpers
  App.tsx         Main app shell, routing, session management
  types.ts        TypeScript types
tests/            Vitest unit tests (prompt rendering, normalization, hashing, URL safety, admin settings)
```

## Contributing

This project is **almost entirely written by various AI models** and reviewed by humans. Contributions that fix bugs, improve accessibility, or polish the UX are very welcome.

1. Fork the repo.
2. Create a feature branch.
3. Make your changes.
4. Run `npm run build` and `npm test` to verify.
5. Open a pull request.

By submitting a pull request, you agree that your contributions may be used under the terms of the MIT license.

## License

MIT. See [LICENSE](LICENSE).

**Machine-readable docs:** [llms.txt](/llms.txt) · [llms-full.txt](/llms-full.txt) · [robots.txt](/robots.txt) · [sitemap.xml](/sitemap.xml)
