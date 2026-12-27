# PromptForge — Development Roadmap

## P0 — Bugs & Security

- [ ] **Validate social link URLs** — Users must not be able to enter arbitrary/custom text; social links must be validated against known platforms (GitHub, Twitter/X, LinkedIn, etc.) or URL patterns.
- [ ] **Show social links to their owner** — Users cannot currently see, edit, or remove their own social links. The profile view must expose them for management.
- [ ] **Sanitize and validate all user inputs** — Audit every input across the Idea Builder, Prompt Studio, sharing dialog, links, avatar, and any other entry point.
- [ ] **Review client-supplied identifiers** — Verify that IDs sent by the client in share/publish flows are sanitized and validated on the server.
- [ ] **Fix the explore section** — Explore section crashes when it has items to load.
- [ ] **The share dialog needs to respect Tags** — When using the toggle to share an idea, Tags get disappeared. Haven't tested if the tags are even being inserted or not!
- [ ] **Fix "Publish to Explore" in Prompt studio, "Make idea public" in Idea builder Generate ** — The buttons responsible for quick publish are not working at all, they also need to prompt user before publishing
- [ ] **Privacy policy page** — Add a dedicated privacy policy section explaining what data is collected (ideas, sessions), how it is used (service improvement, tuning, analytics), and that data is never sold to third parties. Make it clear users retain full ownership of their ideas.

## P1 — Core Improvements

- [ ] **Clarify optional fields** — Make it visually clear which form fields are required and which are optional.
- [ ] **Sticky side panels** — Keep the sessions list, steps sidebar, live brief, agent target, and prompt size panels fixed during scroll.
- [ ] **Remove hardcoded deployment values** — Deploy target, trpc/rest toggle, and pnpm should not be hardcoded; make them configurable or dynamic.
- [ ] **Replace avatar with Gravatar** — Use Gravatar as the default avatar source instead of custom uploads.
- [ ] **Add step completion indicator** — Show a progress bar indicating how much of each step has been filled out.
- [ ] **Tooltips on hover** — Add descriptive tooltips to form fields explaining what each field is for and how it affects the generated prompt.
- [ ] **Two-way template efficiency (conditional + modular architecture)** — Redesign templates so they adapt to what the user fills in. Use conditional sections that expand only when relevant fields have values, and modular prompt assembly that stitches together prompt segments based on which fields are populated. This prevents wasted input while keeping prompts resilient when fields are skipped.
- [ ] **Refactor prompt builder** — Update the prompt builder engine to support the conditional + modular template architecture. This includes parsing template conditionals, assembling prompt segments dynamically, and rendering fallback content for missing sections.
- [ ] **Data usage opt-out toggle** — Add a toggle in user profile settings to opt out of data usage for analysis and service tuning. When opted out, ideas and templates are still saved to localStorage and synced to the database for the user's own access, but their data is not used in any form by the platform.

## P2 — New Features

- [ ] **Admin dashboard** — Build an admin area for moderation, analytics, and content management.
- [ ] **Internationalization (i18n)** — Integrate inlang (or similar) and extract all UI text into language files with a language switcher.
- [ ] **Full case report output** — Generate a comprehensive case report document for each idea.
- [ ] **Freelancer/team marketplace** — A marketplace where freelancers and teams can list themselves to build submitted ideas.
- [ ] **Better sidebar details** — Enrich the right sidebar with more context, suggestions, and real-time analytics.
- [ ] **Save user-defined prompt templates** — Persist custom templates to the cloud when signed in, not just local storage.
- [ ] **Autosave + cloud sync** — Autosave work in the Idea Builder and Prompt Studio to local storage, and sync to the cloud for signed-in users.
- [ ] **Caching with Upstash** — Use Upstash Redis to cache Explore queries and other frequently accessed data.

## P3 — Content & Tech Expansion

- [ ] **Add more technologies** — Expand the tech stack list with serverless options, Redis/caching services (e.g., Upstash), and other modern tools.
- [ ] **Free-plan badge** — Mark third-party services that offer a free tier with a visible badge.
- [ ] **Guide section** — Add an educational section covering Business Model Canvas, other frameworks, and how to use PromptForge effectively.
  - [ ] **Link tooltips to guides** — Once tooltips and the guide section exist, wire tooltip content so that clicking or expanding a tooltip links to the relevant guide page for deeper context.
- [ ] **"Other" tech category** — Add a freeform category for custom or unlisted technologies.
- [ ] **Deduplicate questions** — Audit all steps to eliminate duplicate or overlapping questions.
- [ ] **Name and Logo** — Project needs a logo, and the title must change a bit. PromptForge better not be called an 'os' and it's tagline should also change from Idea -> Agent Prompt to something a bit more captivating

## P4 — Premium / AI-Powered Features

- [ ] **AI proposal builder** — Generate a prebuilt template-based proposal using AI.
- [ ] **AI guidance & insights** — Provide AI-driven suggestions, analytics, and actionable insights for each idea.
- [ ] **Story-to-form conversion** — Accept a narrative description and auto-fill the form fields using AI.
- [ ] **Quick prompt builder** — An on-the-fly AI-assisted prompt builder for rapid iteration.
- [ ] **MCP server integration** — Connect MCP servers (Context7, custom) for enriched tooling and data.
- [ ] **Generate all the files required for the journey** — Provide user with AGENTS.md and Extra prompts for their next steps. User should be able to leave the PromptForge with a full roadmap with all parts ready to begin!
