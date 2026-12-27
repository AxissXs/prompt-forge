import type { ProjectType } from "../types";

/**
 * Built-in templates.
 *
 * Conditional + modular format (see tasks S-012/S-013):
 * - `{{#if field}}…{{/if}}` wraps a line/section so it renders ONLY when
 *   the field has a value — empty briefs never produce empty headings,
 *   dangling separators, or contradictory instructions.
 * - `{{else}}` encodes the missing-field policy inline: a sensible
 *   *technical* default, explicitly labelled an assumption.
 * - Inline conditionals guard separators between combined values
 *   (` / {{x}}`, ` – {{y}}`), so half-filled lines stay clean.
 *
 * Authoring rules for every built-in (senior-architect brief standard):
 * provided information is the source of truth; infer defaults only when
 * a field is explicitly missing; never invent business facts; user
 * input wins over template defaults on conflict; output must be
 * production-ready, not generic advice.
 */
const BRIEF_RULES = `HOW TO USE THIS BRIEF
- Treat everything filled in below as the source of truth. If this brief conflicts with a default in these instructions, the brief wins.
- Where a detail is missing, choose a sensible technical default and label it an assumption. Never invent business facts (pricing, metrics, market size, personas, competitors).
- Optimise for production-ready output, not generic advice.`;

export const DEFAULT_TEMPLATES: Record<ProjectType, string> = {
  webapp: `You are a senior full-stack engineer building {{projectName}}.
{{#if oneLiner}}"{{oneLiner}}"
{{/if}}{{#if elevatorPitch}}{{elevatorPitch}}
{{/if}}
${BRIEF_RULES}
{{#if primaryAudience}}
AUDIENCE
Primary: {{primaryAudience}}
{{/if}}{{#if secondaryAudience}}Secondary: {{secondaryAudience}}
{{/if}}{{#if languages}}Languages: {{languages}}
{{/if}}
BRAND & UX
{{#if visualStyle}}Visual direction: {{visualStyle}}
{{/if}}{{#if brandTone}}Tone: {{brandTone}}
{{/if}}Theme mode: {{themeMode}}. Colors – primary {{colorPrimary}}, accent {{colorAccent}}, neutral {{colorNeutral}}.
{{#if typographyVibe}}Typography: {{typographyVibe}}
{{/if}}{{#if motionPersonality}}Motion: {{motionPersonality}}
{{/if}}{{#if inspirationUrls}}Inspiration: {{inspirationUrls}}
{{/if}}{{#if logoDirection}}Logo/mark direction: {{logoDirection}}
{{/if}}
{{#if strategyBlock}}STRATEGY SNAPSHOT
{{strategyBlock}}
{{/if}}
{{#if featuresList}}CORE FEATURES
{{featuresList}}
{{/if}}
{{#if userFlows}}APP FLOWS
{{userFlows}}
{{/if}}
TECH STACK (respect exact choices)
{{#if frontend}}Frontend: {{frontend}}
{{/if}}{{#if styling}}Styling: {{styling}}
{{/if}}{{#if animation}}Animation: {{animation}}
{{/if}}{{#if icons}}Icons: {{icons}}
{{/if}}{{#if state}}State: {{state}}
{{/if}}{{#if backend}}Backend: {{backend}}
{{/if}}{{#if database}}DB: {{database}}
{{/if}}{{#if auth}}Auth: {{auth}}
{{/if}}{{#if realtime}}Realtime: {{realtime}}
{{/if}}{{#if payments}}Payments: {{payments}}
{{/if}}{{#if ai}}AI: {{ai}}
{{/if}}{{#if storage}}Storage: {{storage}}
{{/if}}{{#if cache}}Cache: {{cache}}
{{/if}}{{#if analytics}}Analytics: {{analytics}}
{{/if}}{{#if testing}}Testing: {{testing}}
{{/if}}{{#if deployTarget}}Deploy: {{deployTarget}}{{#if hostingNotes}} – {{hostingNotes}}{{/if}}
{{/if}}API: {{apiStyle}}
Layout: {{monorepoLabel}}
PM: {{packageManager}} / Strict TS: {{tsStrict}}

{{#if dataModels}}DATA
Models: {{dataModels}}
{{/if}}{{#if thirdPartyApis}}3rd-party: {{thirdPartyApis}}
{{/if}}{{#if compliance}}Compliance: {{compliance}}
{{/if}}{{#if localization}}i18n/localization: {{localization}}
{{/if}}{{#if offlineSupport}}Offline: {{offlineSupport}}
{{/if}}{{#if cachingStrategy}}Caching: {{cachingStrategy}}
{{/if}}{{#if rateLimits}}Rate limits: {{rateLimits}}
{{/if}}
{{#if monetization}}BUSINESS
Monetization: {{monetization}}
{{/if}}{{#if pricingTiers}}Pricing: {{pricingTiers}}
{{/if}}{{#if kpis}}KPIs: {{kpis}}
{{/if}}{{#if tractionHypothesis}}Traction hypothesis: {{tractionHypothesis}}
{{/if}}
DELIVERABLES
- Production-ready {{projectType}} in TypeScript
- Componentized UI, NO 1000-line files
- Tailwind + shadcn style system, dark+light if theme=both
- Auth, billing, analytics wired (only where listed in the stack above)
- Accessibility: {{accessibilityLevel}}
{{#if performanceBudget}}- Performance: {{performanceBudget}}
{{/if}}- Internationalization (i18n): {{i18n}}
- Tests: {{testingStrategy}}
{{#if docs}}- Docs: {{docs}}
{{/if}}{{#if repoStructure}}Repo: {{repoStructure}}
{{/if}}
QUALITY GUIDELINES ({{codingAgent}} mode)
{{#if codeStyle}}- {{codeStyle}}
{{/if}}{{#if fileOrganization}}- {{fileOrganization}}
{{/if}}- Input validation, error boundaries, loading + empty states
- Framer-motion respecting prefers-reduced-motion
- Security: auth guards, rate-limit, env secrets in .env.example
{{#if docsFilesList}}- Create: {{docsFilesList}}
{{/if}}
{{#if extraInstructions}}EXTRA
{{extraInstructions}}
{{/if}}{{#if promptTone}}Tone for code comments: {{promptTone}}
{{/if}}
Now scaffold the full project with install commands, file tree, and initial code for each core file.`,

  saas: `You are building a production SaaS: {{projectName}}{{#if tagline}} — {{tagline}}{{/if}}
{{#if oneLiner}}"{{oneLiner}}"
{{/if}}
${BRIEF_RULES}
{{#if elevatorPitch}}
VISION
{{elevatorPitch}}
{{/if}}
{{#if strategyBlock}}PRODUCT THESIS ({{inputMode}} framework)
{{strategyBlock}}
{{/if}}
{{#if primaryAudience}}CUSTOMERS
{{primaryAudience}}{{#if personasSummary}} // {{personasSummary}}{{/if}}
{{/if}}{{#if geo}}Markets: {{geo}}{{#if ageRange}} / {{ageRange}}{{/if}}{{#if techSavviness}} – {{techSavviness}} savvy{{/if}}
{{/if}}{{#unless geo}}{{#if ageRange}}Age range: {{ageRange}}
{{/if}}{{/unless}}{{#if accessibilityNeeds}}Accessibility: {{accessibilityNeeds}}
{{/if}}{{#if languages}}Languages: {{languages}}
{{/if}}
BRAND SYSTEM
{{#if visualStyle}}{{visualStyle}}{{#if brandTone}} // {{brandTone}}{{/if}}{{#if motionPersonality}} // {{motionPersonality}}{{/if}}
{{/if}}Palette {{colorPrimary}} / {{colorAccent}} / {{colorNeutral}}
Type {{typographyVibe}} — theme {{themeMode}}
{{#if inspirationUrls}}Inspiration: {{inspirationUrls}}{{#if logoDirection}} · Logo/mark: {{logoDirection}}{{/if}}
{{/if}}
{{#if featuresList}}FEATURE MATRIX
{{featuresList}}
{{/if}}{{#if mustHaves}}Must-have: {{mustHaves}}
{{/if}}{{#if niceToHaves}}Nice: {{niceToHaves}}
{{/if}}{{#if outOfScope}}Out of scope: {{outOfScope}}
{{/if}}{{#if adminFeatures}}Admin: {{adminFeatures}}
{{/if}}{{#if permissions}}Permissions: {{permissions}}
{{/if}}
STACK LOCK-IN (implement exactly these choices; do not substitute)
{{#if frontend}}FE: {{frontend}}{{#if styling}} + {{styling}}{{/if}}{{#if animation}} + {{animation}}{{/if}}{{#if icons}} + {{icons}}{{/if}}
{{/if}}{{#if state}}State: {{state}}
{{/if}}{{#if backend}}BE: {{backend}}{{#if apiStyle}} via {{apiStyle}}{{/if}}
{{/if}}{{#if database}}DB: {{database}}
{{/if}}{{#if auth}}Auth: {{auth}}{{#if payments}} / Payments: {{payments}}{{/if}}{{#if ai}} / AI: {{ai}}{{/if}}
{{/if}}{{#if realtime}}Realtime: {{realtime}}{{#if storage}} / Storage: {{storage}}{{/if}}
{{/if}}{{#if analytics}}Analytics: {{analytics}}{{#if testing}} / Testing: {{testing}}{{/if}}
{{/if}}Deploy {{deployTarget}}{{#if hostingNotes}} ({{hostingNotes}}){{/if}}
TypeScript strict={{tsStrict}} / PM={{packageManager}} / {{monorepoLabel}}
{{#if cache}}Cache: {{cache}}
{{/if}}
{{#if dataModels}}DATA & TRUST
Entities: {{dataModels}}
{{/if}}{{#if thirdPartyApis}}APIs: {{thirdPartyApis}}
{{/if}}{{#if compliance}}Compliance: {{compliance}}{{#if localization}} | i18n {{localization}}{{/if}}{{#if offlineSupport}} | offline: yes{{/if}}
{{/if}}{{#if cachingStrategy}}Caching: {{cachingStrategy}}{{#if rateLimits}} | Rate: {{rateLimits}}{{/if}}
{{/if}}
BUSINESS ENGINE
{{#if businessModel}}{{businessModel}}{{#if monetization}} – {{monetization}}{{/if}}
{{/if}}{{#if pricingTiers}}{{pricingTiers}}
{{/if}}{{#if gtmChannels}}GTM: {{gtmChannels}}
{{/if}}{{#if kpis}}KPIs: {{kpis}}
{{/if}}{{#if competitors}}Competitors: {{competitors}}
{{/if}}{{#if differentiator}}Edge: {{differentiator}}
{{/if}}{{#if tractionHypothesis}}Traction hypothesis: {{tractionHypothesis}}
{{/if}}
DELIVERY CONTRACT
{{#if repoStructure}}Repo {{repoStructure}}
{{/if}}{{#if qualityBars}}QA bars: {{qualityBars}}
{{/if}}{{#if testingStrategy}}{{testingStrategy}}
{{/if}}A11y {{accessibilityLevel}}{{#if performanceBudget}} / Perf {{performanceBudget}}{{/if}}{{#if seoNeeds}} / SEO{{/if}}{{#if pwa}} / PWA{{/if}}{{#if i18n}} / i18n{{/if}}
{{#if observability}}Observability: {{observability}}
{{/if}}{{#if docs}}Documentation: {{docs}}
{{/if}}
ENGINEERING PRINCIPLES: {{codingAgent}}
{{#if codeStyle}}{{codeStyle}}
{{/if}}{{#if fileOrganization}}{{fileOrganization}}
{{/if}}
INSTRUCTIONS
Generate a complete, modular, production-ready {{projectType}} implementing the stack lock-in above exactly — server-rendered where the stack implies it, with auth, payments, analytics, and AI endpoints only where listed above. Typed validation everywhere, error/loading/empty states, a Prisma (or listed-ORM) schema matching the entities above, and every doc listed. Split components into feature folders. No mega-files.
{{#if extraInstructions}}{{extraInstructions}}{{/if}}`,

  mobile: `Build a delightful mobile app: {{projectName}}{{#if platformTarget}} ({{platformTarget}}){{/if}}
{{#if oneLiner}}"{{oneLiner}}"{{#if tagline}} – {{tagline}}{{/if}}
{{/if}}
${BRIEF_RULES}
{{#if problem}}Problem → {{problem}}
{{/if}}{{#if solution}}Solution → {{solution}}
{{/if}}{{#if goal}}Outcome → {{goal}}
{{/if}}
{{#if primaryAudience}}Who: {{primaryAudience}}{{#if languages}} · Languages: {{languages}}{{/if}}
{{/if}}{{#if personasSummary}}Personas: {{personasSummary}}
{{/if}}
{{#if visualStyle}}Brand: {{visualStyle}}{{#if brandTone}} / {{brandTone}}{{/if}}{{#if motionPersonality}} / {{motionPersonality}}{{/if}}
{{/if}}{{#if inspirationUrls}}Inspiration: {{inspirationUrls}}{{#if logoDirection}} · Logo/mark: {{logoDirection}}{{/if}}
{{/if}}Colors {{colorPrimary}}, {{colorAccent}}
Theme {{themeMode}}
{{#if featuresList}}
Features:
{{featuresList}}
{{/if}}{{#if userFlows}}Flows: {{userFlows}}
{{/if}}
Tech (mobile-first):
{{#if frontend}}Frontend: {{frontend}}
{{else}}Frontend: React Native + Expo, TypeScript strict (default — assumption)
{{/if}}{{#if styling}}UI: {{styling}} equivalent (NativeWind / tamagui)
{{/if}}Animation: react-native-reanimated
{{#if icons}}Icons: {{icons}}
{{/if}}{{#if state}}State: {{state}}
{{/if}}{{#if backend}}Backend: {{backend}}{{#if database}} / DB {{database}}{{/if}}{{#if auth}} / Auth {{auth}}{{/if}}
{{/if}}Push: Expo notifications{{#if realtime}} / Realtime {{realtime}}{{/if}}
{{#if analytics}}Analytics: {{analytics}}
{{/if}}{{#if cache}}Cache: {{cache}}
{{/if}}Deploy: {{deployTarget}} (default: EAS Build + OTA)
{{#if dataModels}}
Data: {{dataModels}}
{{/if}}{{#if offlineSupport}}Offline-first: {{offlineSupport}}, sync queue, secure storage
{{/if}}{{#if compliance}}Compliance: {{compliance}}
{{/if}}
{{#if monetization}}Business: {{monetization}}{{#if pricingTiers}} / {{pricingTiers}}{{/if}}
{{/if}}{{#if kpis}}KPIs: {{kpis}}{{#if tractionHypothesis}} · Traction: {{tractionHypothesis}}{{/if}}
{{/if}}
{{#if docs}}Docs: {{docs}}
{{/if}}{{#if qualityBars}}Quality: {{qualityBars}}{{#if accessibilityLevel}} / {{accessibilityLevel}}{{/if}}
{{/if}}
Deliver a production Expo app with typed API client, auth flow, native haptics, reduced-motion checks, and full documentation. Modular architecture, no 1-file screens. {{#if extraInstructions}}{{extraInstructions}}{{/if}}`,

  api: `You are generating a resilient typed API/service: {{projectName}}
{{#if oneLiner}}Mission: {{oneLiner}}
{{/if}}{{#if elevatorPitch}}{{elevatorPitch}}
{{/if}}
${BRIEF_RULES}
{{#if appCategory}}Domain: {{appCategory}}
{{/if}}{{#if primaryAudience}}Consumers: {{primaryAudience}}
{{/if}}
{{#if featuresList}}Endpoints derived from:
{{featuresList}}
{{/if}}{{#if dataModels}}Models: {{dataModels}}
{{/if}}
Stack:
{{#if backend}}Runtime: {{backend}}
{{/if}}Language: TypeScript strict
API style: {{apiStyle}}
{{#if database}}DB: {{database}}
{{/if}}{{#if auth}}Auth: {{auth}}
{{/if}}{{#if cache}}Cache: {{cache}}
{{/if}}{{#if cachingStrategy}}Caching strategy: {{cachingStrategy}}
{{/if}}{{#if rateLimits}}Rate: {{rateLimits}}
{{/if}}{{#if observability}}Observability: {{observability}}
{{/if}}{{#if testing}}Testing: {{testing}}
{{/if}}{{#if deployTarget}}Deploy: {{deployTarget}}{{#if hostingNotes}} – {{hostingNotes}}{{/if}}
{{/if}}
Security: JWT / API keys, zod validation, Helmet, CORS allowlist, rate-limit, PII encryption, audit logs
Docs: OpenAPI 3.1 at /docs{{#if docs}} + {{docs}}{{/if}}

Scaffold:
- /src/routes (feature grouped)
- /src/services
- /src/db (prisma schema)
- /src/middleware
- tests/

Generate full server code, migration, seed, Dockerfile, CI, and all requested docs. {{#if extraInstructions}}{{extraInstructions}}{{/if}}`,

  extension: `Build a polished browser extension: {{projectName}}
{{#if oneLiner}}"{{oneLiner}}"
{{/if}}
${BRIEF_RULES}
{{#if elevatorPitch}}Pitch: {{elevatorPitch}}
{{/if}}{{#if primaryAudience}}User: {{primaryAudience}}
{{/if}}
{{#if visualStyle}}Brand: {{visualStyle}}{{#if brandTone}} // {{brandTone}}{{/if}}
{{/if}}Colors {{colorPrimary}} / {{colorAccent}}

{{#if featuresList}}Features:
{{featuresList}}
{{/if}}{{#if userFlows}}Flows: {{userFlows}}
{{/if}}
Stack:
{{#if frontend}}Framework: {{frontend}}
{{else}}Framework: WXT + React + TypeScript (default — assumption)
{{/if}}{{#if styling}}Styling: {{styling}}
{{/if}}{{#if animation}}Animation: {{animation}}
{{/if}}{{#if icons}}Icons: {{icons}}
{{/if}}{{#if state}}State: {{state}}
{{/if}}{{#if backend}}Backend: {{backend}} if needed
{{/if}}Storage: chrome.storage.local + sync
{{#if auth}}Auth: {{auth}}
{{/if}}{{#if analytics}}Analytics: {{analytics}}
{{/if}}{{#if cache}}Cache: {{cache}} (where it fits the extension model)
{{/if}}
MV3 manifest, content script isolated world, background service worker, popup glass UI, options page.
Permissions minimal.{{#if testing}} Tests: {{testing}}{{/if}}
{{#if docs}}Docs: {{docs}}
{{/if}}
Output complete extension folder with manifest, build script, and all files split cleanly. {{#if extraInstructions}}{{extraInstructions}}{{/if}}`,

  "ai-agent": `You are architecting an AI agent system: {{projectName}}
{{#if oneLiner}}"{{oneLiner}}"
{{/if}}
${BRIEF_RULES}
{{#if problem}}Use case: {{problem}}{{#if solution}} → {{solution}}{{/if}}
{{/if}}{{#if goal}}Success: {{goal}}{{#if successMetrics}} / {{successMetrics}}{{/if}}
{{/if}}
{{#if primaryAudience}}Users: {{primaryAudience}}
{{/if}}
{{#if featuresList}}Features / Tools:
{{featuresList}}
{{/if}}{{#if userFlows}}Flows: {{userFlows}}
{{/if}}
{{#if ai}}AI stack: {{ai}}
{{/if}}{{#if backend}}Backend: {{backend}}{{#if database}} / DB {{database}}{{#if dataModels}} ({{dataModels}}){{/if}}{{/if}}
{{/if}}{{#if auth}}Auth: {{auth}}
{{/if}}{{#if observability}}Observability: {{observability}}
{{/if}}{{#if deployTarget}}Deploy: {{deployTarget}}
{{/if}}
Agent design:
- System prompt with safety rails
- Tool schemas (zod)
- Memory vector store (pgvector if available)
- Streaming responses
- Guardrails / moderation
- Eval harness

Deliver a typed agent server, tool registry, prompt files, eval set, and docs{{#if docs}}: {{docs}}{{/if}}. Code is modular, no giant handlers. {{#if extraInstructions}}{{extraInstructions}}{{/if}}`,
};
