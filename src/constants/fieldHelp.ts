/**
 * Per-field help used by the tooltip on every form field.
 * Keyed by the exact `label` passed to <Field>. `guide` links the tooltip
 * to a Guide article (see GuidePage slugs) — "Learn more" in the tooltip.
 */
export type FieldHelp = { help: string; guide?: string };

export const FIELD_HELP: Record<string, FieldHelp> = {
  // Vision
  "Project name": { help: "The working title of your product. Used as the prompt's subject line — the coding agent will build around this name.", guide: "writing-prompts" },
  "App category": { help: "1–2 words for the kind of app (e.g. habit tracker, invoicing tool). Helps the agent pick sensible defaults.", guide: "writing-prompts" },
  "One-liner": { help: "One sentence that says what it is and for whom. This anchors the whole brief — if this is vague, everything downstream drifts.", guide: "writing-prompts" },
  "Tagline": { help: "Short marketing line. Optional polish; the agent uses it for landing-page copy.", guide: "writing-prompts" },
  "Project type": { help: "Drives which built-in template renders your prompt (web app, SaaS, mobile, API, extension, AI agent).", guide: "templates" },
  "Platforms": { help: "Where it runs: web, iOS, Android, desktop… The agent plans builds/releases per platform.", guide: "tech-stack" },
  "Elevator pitch": { help: "A short paragraph: the problem, the product, and why now. The agent treats this as the narrative source of truth.", guide: "writing-prompts" },
  // Strategy
  "Problem": { help: "The concrete pain your users have today, in their words if possible. Anchors every feature decision.", guide: "strategy-frameworks" },
  "Solution": { help: "What you will build to remove that pain — outcomes, not a feature list.", guide: "strategy-frameworks" },
  "Primary goal": { help: "The single outcome that matters most for the first version (e.g. 'get 100 teams onboarded').", guide: "strategy-frameworks" },
  "Success metrics": { help: "How you'll know it worked. Numbers beat adjectives (e.g. 'D7 retention > 30%').", guide: "strategy-frameworks" },
  // Audience
  "Primary audience": { help: "Who this is for first. Be specific: role + situation beats 'everyone'.", guide: "personas" },
  "Secondary audience": { help: "Other people who touch the product (admins, buyers, collaborators). Leave empty if there's only one audience.", guide: "personas" },
  "Geo / markets": { help: "Regions or markets you launch in — affects language, payments, and compliance hints.", guide: "personas" },
  "Age range": { help: "Rough age band of the primary audience. Influences tone and UX assumptions.", guide: "personas" },
  "Tech savviness": { help: "How technical the audience is. Low → more onboarding and forgiving UX in the prompt.", guide: "personas" },
  // Brand
  "Visual style": { help: "The look and feel in a few words (e.g. 'dark glassy dashboard, soft gradients'). The agent builds the design system from this.", guide: "templates" },
  "Brand tone": { help: "Words the copy should feel like (playful, precise, bold…). Picks microcopy tone across the app.", guide: "templates" },
  "Inspiration URLs": { help: "Links whose design/product feel you want to echo. The agent studies the vibe, it won't copy assets.", guide: "templates" },
  "Logo / mark direction": { help: "Direction for the logo or app icon (shape, metaphor, colors).", guide: "templates" },
  // Features
  "User flows": { help: "The main journeys step by step (sign up → … → done). The agent turns these into screens and routes.", guide: "writing-prompts" },
  "Must-haves": { help: "Non-negotiable capabilities for v1. Kept separate from core features because they read as acceptance criteria.", guide: "writing-prompts" },
  "Nice-to-haves": { help: "Good ideas that must NOT block v1. Explicitly parking them prevents scope creep in the generated build.", guide: "writing-prompts" },
  "Admin features": { help: "Back-office powers (moderation, coupons, impersonation…) the agent should scaffold.", guide: "writing-prompts" },
  "Out of scope": { help: "What you're deliberately NOT building in v1. The agent treats this as a hard boundary.", guide: "writing-prompts" },
  "Permissions / roles": { help: "Who can do what (e.g. owner/admin/member/guest). Drives authz guards in the generated code.", guide: "writing-prompts" },
  // Tech
  "Deploy target": { help: "Where it ships. Picked from common targets so the agent generates the right config/CI.", guide: "tech-stack" },
  "API style": { help: "How frontend and backend talk (tRPC, REST/OpenAPI, GraphQL, gRPC). The agent scaffolds that contract first.", guide: "tech-stack" },
  "Package manager": { help: "pnpm/npm/yarn/bun — used in every install/run command the agent writes.", guide: "tech-stack" },
  "Hosting notes": { help: "Edge regions, cron jobs, queues, scaling notes… anything the agent should know about runtime.", guide: "tech-stack" },
  "Options": { help: "Monorepo layout and TypeScript strictness — reflected verbatim in the prompt's stack section.", guide: "tech-stack" },
  // Data
  "Data models / entities": { help: "Your core entities and their key fields/relations, in plain text. Drives the schema/migration in the generated build.", guide: "tech-stack" },
  "Third-party APIs": { help: "External services the product calls (Stripe, Resend, OpenAI…). The agent wires clients, env vars, and failure handling for each.", guide: "tech-stack" },
  "Compliance": { help: "Regimes that constrain the build (GDPR, HIPAA, SOC2…). The agent adds the matching safeguards.", guide: "tech-stack" },
  "Localization": { help: "Locales the product itself must support (data/presentation concerns). Distinct from Audience → Languages, which describes your users' languages.", guide: "tech-stack" },
  "Caching strategy": { help: "What gets cached where (CDN, Redis/Upstash, HTTP cache) and for how long.", guide: "tech-stack" },
  "Rate limits": { help: "Abuse/ quota limits per endpoint or user. Becomes middleware config in the generated API.", guide: "tech-stack" },
  // Business
  "Competitors": { help: "Who you're up against and where you win. Sharpens positioning copy in the prompt.", guide: "strategy-frameworks" },
  "Differentiator": { help: "The one thing yours does better. If you can't say it, the agent will guess — better that you don't let it.", guide: "strategy-frameworks" },
  "Business model": { help: "How money flows (subscription tiers, usage, one-time…).", guide: "strategy-frameworks" },
  "Traction hypothesis": { help: "Your first believable signal of demand (waitlist, pilot users, pre-sales).", guide: "strategy-frameworks" },
  // Delivery
  "Docs to generate": { help: "README, AGENTS.md, ADRs, API docs… the agent creates these files as part of the build.", guide: "templates" },
  "Repo structure": { help: "Folder layout you want. Leave empty for the agent's sensible default per stack.", guide: "templates" },
  "Quality bars": { help: "Non-negotiables like 'tested', 'accessible', 'typed env'. Rendered as a checklist in the prompt.", guide: "templates" },
  "Testing strategy": { help: "Unit/e2e mix and tools (Vitest, Playwright…). The agent scaffolds the suite accordingly.", guide: "templates" },
  "Accessibility": { help: "Target WCAG level and any specific needs. Becomes concrete a11y requirements in the prompt.", guide: "templates" },
  "Performance budget": { help: "Budget numbers (LCP, bundle size, API latency). Vague budgets get ignored — be specific.", guide: "templates" },
  "Observability": { help: "Logging/metrics/tracing/error tracking (Sentry, PostHog…). Wired into the scaffold.", guide: "tech-stack" },
  "Coding agent target": { help: "Which coding agent will consume this prompt (Cursor, Copilot…). Mostly affects formatting hints.", guide: "templates" },
  "Prompt tone": { help: "Voice of the generated brief itself (e.g. 'Crisp, senior engineer brief').", guide: "templates" },
  "Code style": { help: "Conventions the generated code must follow (functional components, feature folders…).", guide: "templates" },
  "File organization": { help: "How files are grouped (feature folders, atomic design…).", guide: "templates" },
  "Extra agent instructions": { help: "Anything else the agent must absolutely know. Free-form — overrides nothing, but read literally.", guide: "writing-prompts" },
  "Toggles": { help: "SEO, i18n, and PWA requirements for the generated project (not this app's UI language).", guide: "templates" },
};

/** Generic fallback so every field still gets a useful tooltip. */
export function helpForLabel(label: string): FieldHelp {
  return FIELD_HELP[label] ?? {
    help: "Feeds the generated prompt directly. Safe to leave empty — empty sections are omitted from the final prompt.",
    guide: "writing-prompts",
  };
}
