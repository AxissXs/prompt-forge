# PromptForge — Product Backlog

> **Format:** Standard agile user stories with acceptance criteria.
> **Priorities:** P0 (immediate) → P4 (future).
> **Epics** group related stories.
> **Status:** Open / Partial / Done — kept in sync with `TODO.md` checkboxes and `STORIES.json` (`status` field).
> Story numbers mirror `STORIES.json`: `S-034` here is `US-034` there (see `AGENTS.md`).

---

## Epic: Security & Trust (P0)

### S-001 Validate social link URLs
**Priority:** P0 · **Estimate:** 2 pts · **Dependencies:** —
**Status:** Partial — http(s) URL validation is done (client + server); platform allowlist, inline per-field errors, and flagging existing invalid URLs remain

**As a** signed-in user,
**I want** social link URLs to be validated against known platforms (GitHub, Twitter/X, LinkedIn, etc.),
**so that** I cannot enter arbitrary or malicious URLs.

**Acceptance criteria:**
- [ ] Only URLs from allowed platforms are accepted
- [ ] Invalid URLs show an inline validation error
- [ ] Existing invalid URLs are flagged for the user to correct

---

### S-002 Expose social links to their owner
**Priority:** P0 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Done

**As a** signed-in user,
**I want** to see, edit, and remove my own social links in my profile,
**so that** I can manage my public presence.

**Acceptance criteria:**
- [x] Profile view shows the user's own social links with edit/remove controls
- [x] Changes persist to the database immediately
- [x] Empty state is handled gracefully ("No social links yet")

---

### S-003 Sanitize and validate all user inputs
**Priority:** P0 · **Estimate:** 8 pts · **Dependencies:** —
**Status:** Partial — server-side validation, http(s)-only URL rendering, and `normalizeFormData` repair are in place (no `dangerouslySetInnerHTML`); finishing and documenting the full entry-point audit remains

**As a** platform operator,
**I want** every user input across the Idea Builder, Prompt Studio, sharing dialog, links, and avatar to be sanitized and validated,
**so that** XSS and injection attacks are prevented.

**Acceptance criteria:**
- [ ] All text inputs are sanitized (DOMPurify or equivalent)
- [ ] All server-bound data is validated server-side
- [ ] Audit completed with zero unchecked entry points

---

### S-004 Review client-supplied identifiers
**Priority:** P0 · **Estimate:** 2 pts · **Dependencies:** —
**Status:** Partial — client IDs are validated server-side (400s, UUID checks for server IDs); logging repeated invalid attempts remains

**As a** platform operator,
**I want** all IDs sent by the client in share/publish flows to be validated server-side,
**so that** malicious or malformed IDs cannot trigger errors or unauthorized access.

**Acceptance criteria:**
- [x] Every endpoint receiving a client-supplied ID validates it
- [x] Invalid IDs return a 400-level error, not a crash
- [ ] Logging added for repeated invalid attempts

---

### S-005 Privacy policy page
**Priority:** P0 · **Estimate:** 5 pts · **Dependencies:** —
**Status:** Open

**As a** user,
**I want** to read a clear privacy policy explaining what data is collected and how it is used,
**so that** I can make an informed decision about using PromptForge.

**Acceptance criteria:**
- [ ] Dedicated `/privacy` page exists and is linked from the footer
- [ ] Explains collected data (ideas, sessions, profile info)
- [ ] States data is used for service improvement, tuning, and analytics
- [ ] Explicitly states data is never sold to third parties
- [ ] Confirms users retain full ownership of their ideas

---

### S-034 Fix the explore section
**Priority:** P0 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Partial — the load crash appears fixed (skeleton/error states, optimistic likes, server-side pagination); pagination/infinite-scroll UI and re-verification with real data remain

**As a** user,
**I want** the explore section to load and display public ideas without crashing,
**so that** I can browse and discover other users' ideas.

**Acceptance criteria:**
- [x] Explore page loads without errors when items exist
- [x] Public ideas are displayed correctly
- [ ] Pagination/infinite scroll works
- [x] No console errors or crashes

---

### S-035 Share dialog respects Tags
**Priority:** P0 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Partial — tags are sent on publish, stored, and shown/searchable in Explore; the dialog doesn't load existing tags, the private shared view doesn't show them, and the Generate-step toggle passes `platformTarget` as tags

**As a** user,
**I want** the share dialog to include and preserve Tags when sharing an idea,
**so that** my idea's categorization is maintained when shared.

**Acceptance criteria:**
- [ ] Tags are included in the share payload
- [ ] Tags are visible in the shared view
- [ ] Tags persist when the shared idea is viewed
- [ ] Toggle to share does not remove existing Tags

---

### S-036 Fix publish to explore and make idea public
**Priority:** P0 · **Estimate:** 5 pts · **Dependencies:** —
**Status:** Partial — publish/unpublish works in Prompt Studio, Idea Builder Generate, Dashboard, and ShareDialog; a confirmation prompt before publishing remains

**As a** user,
**I want** the "Publish to Explore" button in Prompt Studio and "Make idea public" in Idea Builder to work correctly with a confirmation prompt,
**so that** I can intentionally publish my ideas without accidental exposure.

**Acceptance criteria:**
- [x] "Publish to Explore" button functions in Prompt Studio
- [x] "Make idea public" button functions in Idea Builder
- [ ] Confirmation modal appears before publishing
- [x] Published ideas appear in Explore section
- [x] User can unpublish/remove from Explore

---

## Epic: Core Experience (P1)

### S-006 Clarify optional fields
**Priority:** P1 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Open

**As a** user,
**I want** to clearly see which form fields are required and which are optional,
**so that** I can decide what to fill without worrying about breaking the prompt.

**Acceptance criteria:**
- [ ] Required fields have a visual indicator (e.g., `*` or label)
- [ ] Optional fields are marked explicitly or distinguished visually
- [ ] The distinction is consistent across all steps

---

### S-007 Sticky side panels
**Priority:** P1 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Open — no `sticky` positioning exists in `src/` yet

**As a** user,
**I want** the sessions list, steps sidebar, live brief, agent target, and prompt size panels to stay visible while I scroll,
**so that** I can reference them without losing my place.

**Acceptance criteria:**
- [ ] Panels use `position: sticky` (or equivalent) within their container
- [ ] No content overlap or visual glitches at any viewport size
- [ ] Mobile layout collapses appropriately

---

### S-008 Remove hardcoded deployment values
**Priority:** P1 · **Estimate:** 5 pts · **Dependencies:** —
**Status:** Done — deploy target, API style, and package manager are selectable in Tech Forge (defaults remain Cloudflare/tRPC/pnpm)

**As a** user,
**I want** the deploy target, framework choice (trpc/rest), and package manager (pnpm) to be configurable or dynamic,
**so that** I can generate prompts for my actual tech stack.

**Acceptance criteria:**
- [x] Deploy target is a selectable field, not hardcoded
- [x] trpc/rest toggle is dynamic and reflected in the prompt
- [x] Package manager option is user-selectable

---

### S-009 Replace avatar with Gravatar
**Priority:** P1 · **Estimate:** 2 pts · **Dependencies:** —
**Status:** Open — avatars are a manual Avatar URL field today (http(s) or `data:image`); Gravatar fallback remains

**As a** signed-in user,
**I want** my avatar to default to Gravatar based on my email,
**so that** I don't need to upload a custom image.

**Acceptance criteria:**
- [ ] Avatar falls back to Gravatar URL when no custom avatar is set
- [ ] Custom avatar upload still works and overrides Gravatar
- [ ] Gravatar URL is constructed securely (MD5 hash of lowercase email)

---

### S-010 Step completion indicator
**Priority:** P1 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Partial — an overall READINESS bar exists in the steps sidebar; the per-step filled/incomplete ratio remains

**As a** user,
**I want** to see a progress bar showing how much of each step is filled out,
**so that** I know what's left to complete.

**Acceptance criteria:**
- [ ] Each step shows a filled/incomplete ratio
- [x] Overall progress bar aggregates across all steps
- [ ] Empty fields are counted as incomplete

---

### S-011 Tooltips on hover
**Priority:** P1 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Open — no tooltip component exists (only a few `Field` hints)

**As a** user,
**I want** to hover over any form field and see a tooltip explaining what it's for,
**so that** I understand how my input affects the generated prompt.

**Acceptance criteria:**
- [ ] Every form field has a tooltip
- [ ] Tooltip appears on hover (desktop) and tap (mobile)
- [ ] Tooltip content is concise and helpful

---

### S-012 Two-way template efficiency — conditional + modular architecture
**Priority:** P1 · **Estimate:** 13 pts · **Dependencies:** —
**Status:** Open — expanded with the sketchpad design input (conditional sections; see acceptance criteria)

**As a** user,
**I want** prompt templates to adapt to what I actually fill in — using conditional sections that expand only when relevant fields have values and modular assembly that stitches together appropriate segments,
**so that** no input is wasted and the prompt never breaks from missing fields.

**Acceptance criteria:**
- [ ] Template format supports conditionals (e.g., `{{#if field}} … {{/if}}`, `{{else}}`) around sections *and* inline fragments, so a section (heading + body) renders only when its fields have values
- [ ] Prompt assembler omits empty sections entirely — no empty headings, dangling labels/separators (e.g. `Deploy: –`), or contradictory instructions from half-filled sections
- [ ] Missing-field policy is encoded in templates: provided information is the source of truth; infer a reasonable *technical* default only when a field is explicitly missing and present it as a default/assumption; **never invent business facts** (market, pricing, metrics, personas, competitors)
- [ ] Conflicts are resolved in favour of user input over template defaults and inferences (stated explicitly in built-in templates)
- [ ] Built-in templates behave like a senior software architect + product strategist and produce production-ready output instead of generic advice
- [ ] Fallback safety net is retained: filled-but-unreferenced fields are appended (`ADDITIONAL BRIEF CONTEXT`) so brief content can never silently vanish
- [ ] All six built-in templates (webapp, saas, mobile, api, extension, ai-agent) are migrated; plain `{{var}}` custom templates keep working unchanged

---

### S-013 Refactor prompt builder engine
**Priority:** P1 · **Estimate:** 8 pts · **Dependencies:** S-012
**Status:** Open — depends on S-012; expanded with the sketchpad design input (see acceptance criteria)

**As a** developer,
**I want** the prompt builder engine to parse conditionals, assemble prompt segments dynamically, and render fallback content,
**so that** the conditional + modular template architecture works end-to-end.

**Acceptance criteria:**
- [ ] Template parser correctly handles `{{#if}}`, `{{else}}`, `{{/if}}` syntax, including nesting and inline use, and cleans up whitespace/orphan separators left by omitted sections
- [ ] Dynamic assembly produces correct prompts for empty, partial, and full field combinations — the generated prompt never breaks because a field was skipped
- [ ] Unknown placeholders stay visible (existing behaviour); malformed or unclosed conditionals are surfaced to the user, not silently swallowed
- [ ] `(none)` / `• TBD`-style filler text is no longer emitted for omitted sections
- [ ] Existing appendix behaviour is preserved: fields the template doesn't reference are appended, and untouched defaults never noise up minimal templates
- [ ] The engine is tested with unit tests (extend `tests/buildPrompt.test.ts` with empty/partial/full-field cases)

---

### S-014 Data usage opt-out toggle
**Priority:** P1 · **Estimate:** 5 pts · **Dependencies:** S-005
**Status:** Open — depends on S-005; no opt-out setting exists yet

**As a** user,
**I want** a toggle in my profile settings to opt out of data usage for analysis and service tuning,
**so that** I can use PromptForge without any of my data being used for platform improvement.

**Acceptance criteria:**
- [ ] Toggle is available in profile settings
- [ ] When opted out, data is still saved (localStorage + DB) for the user's own access
- [ ] Opted-out users are excluded from all analytics/tuning pipelines
- [ ] Toggle state is persisted and respected server-side

---

## Epic: Feature Expansion (P2)

### S-015 Admin dashboard
**Priority:** P2 · **Estimate:** 13 pts · **Dependencies:** S-003
**Status:** Done

**As an** admin,
**I want** a dashboard for moderation, analytics, and content management,
**so that** I can oversee the community and platform health.

**Acceptance criteria:**
- [x] Admin role and access controls exist
- [x] Dashboard shows reported/moderated content
- [x] Usage analytics (users, ideas, templates) are displayed
- [x] Content can be hidden or removed

---

### S-016 Internationalization (i18n)
**Priority:** P2 · **Estimate:** 8 pts · **Dependencies:** —
**Status:** Open — no UI i18n tooling (the form's `i18n` toggle describes the generated project only)

**As a** non-English speaker,
**I want** to use PromptForge in my preferred language via a language switcher,
**so that** language is not a barrier.

**Acceptance criteria:**
- [ ] inlang (or equivalent) is integrated
- [ ] All UI text is extracted into language files
- [ ] Language switcher is accessible from the header
- [ ] User's choice is persisted

---

### S-017 Full case report output
**Priority:** P2 · **Estimate:** 5 pts · **Dependencies:** S-012, S-013
**Status:** Open — export today is prompt `.txt` + spec JSON only

**As a** user,
**I want** to generate a comprehensive case report PDF/document for my idea,
**so that** I can share it with stakeholders or use it as a project brief.

**Acceptance criteria:**
- [ ] Report includes all filled form fields
- [ ] Generated prompt is included
- [ ] Report can be downloaded as PDF or exported as Markdown

---

### S-018 Freelancer/team marketplace
**Priority:** P2 · **Estimate:** 13 pts · **Dependencies:** —
**Status:** Open

**As a** user,
**I want** to browse and connect with freelancers or teams who can build my idea,
**so that** I can move from concept to execution.

**Acceptance criteria:**
- [ ] Freelancers can create profiles with skills and portfolio
- [ ] Users can search and filter by skill, rate, availability
- [ ] Contact/inquiry system is in place

---

### S-019 Better sidebar details
**Priority:** P2 · **Estimate:** 5 pts · **Dependencies:** S-011
**Status:** Partial — Live Brief updates in real time (project, colors, counts, agent target, prompt size) and readiness is visible; actionable suggestions remain

**As a** user,
**I want** the right sidebar to show richer context, suggestions, and real-time analytics,
**so that** I can refine my idea without leaving the builder.

**Acceptance criteria:**
- [x] Sidebar updates in real-time as fields are filled
- [ ] Suggestions are relevant and actionable
- [x] Analytics (prompt length, completeness score) are visible

---

### S-020 Save user-defined prompt templates to cloud
**Priority:** P2 · **Estimate:** 5 pts · **Dependencies:** —
**Status:** Partial — templates sync to the DB on publish and via the sign-in merge prompt (`POST /api/sync`); sync-on-save and cloud→local hydration remain (`GET /api/me` returns metadata/templates without content)

**As a** signed-in user,
**I want** my custom prompt templates to be saved to the cloud,
**so that** they are available across devices and sessions.

**Acceptance criteria:**
- [ ] Custom templates sync to DB on save
- [ ] Templates load from DB on sign-in
- [x] Offline templates in localStorage merge with cloud versions

---

### S-021 Autosave + cloud sync
**Priority:** P2 · **Estimate:** 8 pts · **Dependencies:** S-020
**Status:** Partial — local autosave done (Idea Builder 420ms debounce + flush on switch/unload; Prompt Studio saves on switch/publish); background cloud sync remains

**As a** user,
**I want** my work in the Idea Builder and Prompt Studio to autosave to localStorage and sync to the cloud when signed in,
**so that** I never lose progress.

**Acceptance criteria:**
- [x] Autosave triggers on change (debounced)
- [x] LocalStorage is the primary store for offline resilience
- [ ] Cloud sync happens in the background when signed in
- [ ] Conflicts are resolved with last-write-wins or user prompt

---

### S-022 Caching with Upstash
**Priority:** P2 · **Estimate:** 5 pts · **Dependencies:** —
**Status:** Open

**As a** user,
**I want** Explore and other query-heavy pages to load quickly,
**so that** the app feels responsive even with many public ideas.

**Acceptance criteria:**
- [ ] Upstash Redis is integrated
- [ ] Explore queries are cached with a reasonable TTL
- [ ] Cache is invalidated on publish/unpublish
- [ ] Fallback to direct query on cache miss

---

## Epic: Content & Quality (P3)

### S-023 Add more technologies
**Priority:** P3 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Open — catalog spans 14 categories incl. edge/serverless options; specific additions (e.g. Upstash/Redis) remain

**As a** user,
**I want** the technology selector to include serverless options, Redis/caching services (Upstash, etc.), and other modern tools,
**so that** my generated tech stack reflects current best practices.

**Acceptance criteria:**
- [ ] New techs are added to the form data model
- [ ] Templates are updated to reference new techs
- [ ] Free-plan tier badges are visible where applicable

---

### S-024 Free-plan badge
**Priority:** P3 · **Estimate:** 2 pts · **Dependencies:** S-023
**Status:** Open — catalog options have no `freeTier` flag yet

**As a** user,
**I want** third-party services that offer a free tier to be marked with a visible badge,
**so that** I can identify cost-effective options.

**Acceptance criteria:**
- [ ] Each service in the tech list can have a `freeTier: true` flag
- [ ] Badge is visible in the tech selector
- [ ] Badge is visible in the generated prompt

---

### S-025 Guide section
**Priority:** P3 · **Estimate:** 8 pts · **Dependencies:** S-011
**Status:** Open

**As a** user,
**I want** an educational section covering Business Model Canvas, other frameworks, and how to use PromptForge effectively,
**so that** I can write better ideas and prompts.

**Acceptance criteria:**
- [ ] Guide page with categorized articles exists
- [ ] Topics include BMC, lean canvas, value proposition, etc.
- [ ] Articles are searchable
- [ ] Content is maintainable via Markdown files

---

### S-026 Link tooltips to guides
**Priority:** P3 · **Estimate:** 3 pts · **Dependencies:** S-011, S-025
**Status:** Open — depends on S-011 and S-025

**As a** user,
**I want** tooltip content to link to the relevant guide page for deeper context,
**so that** I can learn more about a concept without leaving the builder.

**Acceptance criteria:**
- [ ] Tooltips include a "Learn more" link where applicable
- [ ] Link points to the correct guide article
- [ ] Guides open without losing builder state

---

### S-027 "Other" tech category
**Priority:** P3 · **Estimate:** 2 pts · **Dependencies:** S-023
**Status:** Done — implemented as a per-category “Add other …” free-text input, which supersedes a single “Other” category

**As a** user,
**I want** a freeform "Other" category in the tech selector,
**so that** I can add custom or unlisted technologies.

**Acceptance criteria:**
- [x] Custom techs can be added per category via an “Add other …” input (supersedes a single "Other" category)
- [x] Free-text input allows entering custom tech names
- [x] Custom techs appear in the generated prompt

---

### S-028 Deduplicate questions
**Priority:** P3 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Open — initial label scan found no same-screen duplicates (repeated “Problem”/“Solution” labels are different strategy frameworks shown one at a time); full conceptual-overlap audit remains

**As a** user,
**I want** each question in the Idea Builder to be unique,
**so that** I don't waste time answering the same thing twice.

**Acceptance criteria:**
- [ ] Full audit of all steps for duplicate or overlapping questions
- [ ] Duplicates are removed or merged
- [ ] No information is lost in the merge

---

### S-037 Name and Logo
**Priority:** P3 · **Estimate:** 3 pts · **Dependencies:** —
**Status:** Open — an inline-SVG ⚡ favicon exists; the header still says “PROMPTFORGE OS • v2.0” and the tagline is still “Idea → Agent Prompt”

**As a** user,
**I want** PromptForge to have a distinctive name, logo, and tagline that accurately represents the product,
**so that** the brand is memorable and the purpose is clear.

**Acceptance criteria:**
- [ ] Project has a finalized name (not just 'PromptForge') — or a deliberate decision to keep it, without “OS” branding
- [ ] Logo is designed and implemented across the app (header still says “PROMPTFORGE OS • v2.0”)
- [ ] Tagline is updated from 'Idea -> Agent Prompt' to something more captivating (`index.html` title/OG tags and the README heading updated to match)
- [ ] Branding is consistent across all pages and exports

---

## Epic: Premium / AI Features (P4)

### S-029 AI proposal builder
**Priority:** P4 · **Estimate:** 13 pts · **Dependencies:** S-012, S-013
**Status:** Open

**As a** user,
**I want** AI to generate a prebuilt template-based proposal from my idea,
**so that** I get a production-ready document with minimal effort.

**Acceptance criteria:**
- [ ] AI generates a proposal based on the filled form and a selected template
- [ ] Proposal is editable after generation
- [ ] Multiple proposal variants can be generated

---

### S-030 AI guidance and insights
**Priority:** P4 · **Estimate:** 8 pts · **Dependencies:** S-029
**Status:** Open

**As a** user,
**I want** AI-driven suggestions, analytics, and actionable insights for each idea,
**so that** I can strengthen weak areas before moving to execution.

**Acceptance criteria:**
- [ ] AI analyzes form data and returns suggestions
- [ ] Insights are shown in the sidebar
- [ ] Suggestions are actionable (not generic)

---

### S-031 Story-to-form conversion
**Priority:** P4 · **Estimate:** 8 pts · **Dependencies:** S-030
**Status:** Open

**As a** user,
**I want** to paste a narrative description of my idea and have AI auto-fill the form fields,
**so that** I can skip manual entry for well-formed concepts.

**Acceptance criteria:**
- [ ] Free-text input accepts a narrative
- [ ] AI extracts field values and populates the form
- [ ] User can review and tweak before proceeding

---

### S-032 Quick prompt builder
**Priority:** P4 · **Estimate:** 5 pts · **Dependencies:** S-012, S-013
**Status:** Open

**As a** user,
**I want** an on-the-fly AI-assisted prompt builder for rapid iteration,
**so that** I can experiment with different angles without filling out the full form.

**Acceptance criteria:**
- [ ] Minimal input mode with fewer fields
- [ ] AI fills gaps intelligently
- [ ] Output is a complete prompt

---

### S-033 MCP server integration
**Priority:** P4 · **Estimate:** 8 pts · **Dependencies:** —
**Status:** Open

**As a** user,
**I want** to connect MCP servers (Context7, custom) to PromptForge,
**so that** I can enrich my prompts with live data and tooling.

**Acceptance criteria:**
- [ ] MCP connection settings exist in user profile
- [ ] Connected MCP servers provide context during prompt generation
- [ ] Custom MCP servers can be added via URL

---

### S-038 Generate all files required for the journey
**Priority:** P4 · **Estimate:** 8 pts · **Dependencies:** S-029, S-030, S-031, S-032
**Status:** Open

**As a** user,
**I want** to leave PromptForge with a complete roadmap including AGENTS.md and all necessary prompt files for my next steps,
**so that** I can immediately begin execution without additional setup.

**Acceptance criteria:**
- [ ] AI generates AGENTS.md with project instructions
- [ ] All necessary prompt files for the journey are created
- [ ] Files are organized in a ready-to-use structure
- [ ] User can download/export the complete package
- [ ] Output is tailored to the user's specific idea and tech stack
