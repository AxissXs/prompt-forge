import { useMemo, useState } from "react";
import { GlassPanel } from "./ui/GlassPanel";
import { Logo } from "./ui/Logo";

type Article = {
  slug: string;
  title: string;
  blurb: string;
  body: string[];
};

export const GUIDE_ARTICLES: Article[] = [
  {
    slug: "strategy-frameworks",
    title: "Strategy frameworks at a glance",
    blurb: "Simple, Lean Canvas, BMC, JTBD, and Value Proposition Canvas — when to use which.",
    body: [
      "PromptForge's Strategy step adapts to five frameworks. You don't need all of them — pick the one that matches the question you're actually stuck on.",
      "Simple — Problem, Solution, Goal, Metrics. Best when the idea is already clear and you mainly need to communicate it well to a coding agent.",
      "Lean Canvas — use when you're testing a new product in an uncertain market: problem, solution, unique value proposition, unfair advantage, channels, metrics, cost and revenue structure.",
      "Business Model Canvas (BMC) — use when the business mechanics matter as much as the product: partners, activities, resources, value, relationships, channels, segments, cost, revenue.",
      "Jobs-to-be-Done (JTBD) — use when users hire your product for a job in their life/work: situation, motivation, desired outcome, anxieties, current habits.",
      "Value Proposition Canvas — use to pressure-test fit: Customer Jobs, Pains, and Gains on the customer side; your product's answers on the other.",
      "Rule of thumb: if you can't fill a framework's boxes honestly, that's information too — the prompt benefits from naming the unknown as an assumption rather than inventing it.",
    ],
  },
  {
    slug: "business-model-canvas",
    title: "Business Model Canvas (BMC)",
    blurb: "The nine BMC blocks explained, and how each one improves your generated prompt.",
    body: [
      "Key Partners — who helps you deliver (cloud providers, payment processors, integrators). In the prompt, partners become third-party APIs and accounts the agent must wire up.",
      "Key Activities & Resources — what the company does and owns: the product itself, data, brand, team skills.",
      "Value Proposition — the bundle of benefits for each segment. This is the sharpest box: if it's vague here, the generated copy and features will be vague too.",
      "Customer Relationships & Channels — how users discover, buy, and stay. Channels feed your GTM assumptions; relationships feed onboarding/support features.",
      "Customer Segments — one segment per value proposition, ideally. Multiple segments usually means multiple prompts.",
      "Cost Structure & Revenue Streams — what it costs to run and how money comes in. Revenue streams map directly to billing features (Stripe products, pricing tiers).",
    ],
  },
  {
    slug: "lean-canvas",
    title: "Lean Canvas",
    blurb: "Ash Maurya's one-page lean startup canvas, adapted for agent prompts.",
    body: [
      "Lean Canvas squeezes BMC down to what's testable: Problem, Solution, Unique Value Proposition, Unfair Advantage, Channels, Key Metrics, Cost Structure, Revenue Streams.",
      "The Unfair Advantage box is the one teams skip — that's precisely why PromptForge asks. 'Hard to copy distribution', 'proprietary dataset', and 'network effects' lead to very different builds than 'we'll figure it out'.",
      "For the prompt, channels and metrics matter most: channels tell the agent which integrations and landing experiments to scaffold; metrics become the analytics events it instruments.",
    ],
  },
  {
    slug: "jobs-to-be-done",
    title: "Jobs-to-be-Done (JTBD)",
    blurb: "People don't buy products; they hire them to make progress. Frame yours that way.",
    body: [
      "Situation — when does the job arise? ('On Sunday evening, planning the week…')",
      "Motivation — the functional/emotional/social progress sought. Motivation is why features get used or ignored.",
      "Desired Outcome — how success feels. Good outcomes are measurable from the user's seat ('get a reply within a day').",
      "Anxieties — what could make them not trust or not switch. Anxieties become trust features: guarantees, previews, easy undo.",
      "Current Habits — the incumbent they're paying (in money or effort) today. Your competitor is usually a habit, not a startup.",
      "In a prompt, JTBD fields sharpen user flows: the agent designs screens around the job's steps and anxieties instead of around your feature list.",
    ],
  },
  {
    slug: "value-proposition-canvas",
    title: "Value Proposition Canvas",
    blurb: "Jobs, Pains, Gains — map the customer's world before you map your product.",
    body: [
      "Customer Jobs: tasks users are trying to get done (functional, social, emotional).",
      "Pains: annoyances, risks, and blockers on those jobs, in the customer's words.",
      "Gains: outcomes and benefits they hope for — including delights they didn't ask for.",
      "Fit is the goal: every pain should meet a pain reliever in your product, every job a feature, every gain a creator. Gaps in fit are your roadmap.",
      "In PromptForge, the JTBD/VP modes feed the strategy block of your prompt, which steers feature prioritization downstream.",
    ],
  },
  {
    slug: "personas",
    title: "Personas that actually help an agent",
    blurb: "Name, role, pain, goal — the four fields that make personas useful instead of decorative.",
    body: [
      "A persona earns its place in a prompt only if it changes a decision: layout density, language, onboarding length, pricing page, accessibility defaults.",
      "Name + Role — who they are in one line ('Sam, clinic receptionist').",
      "Pain — the current workaround and what it costs them. Specific pains become features; generic pains become filler.",
      "Goal — what 'done' looks like for them in the first session. Goals become your activation flow.",
      "Keep 1–3 personas. More than that and the agent starts designing for an average that doesn't exist.",
    ],
  },
  {
    slug: "tech-stack",
    title: "Choosing a tech stack (without regret)",
    blurb: "How PromptForge's catalog recommendations work, and how to override them wisely.",
    body: [
      "The catalog tags picks as RECOMMENDED where there's a strong default for most products (e.g. Postgres, Stripe, Postgres-backed ORM). Defaults exist so a blank form still yields a coherent prompt.",
      "FREE badges mark services with a usable free tier — handy for prototypes, but check current limits before you promise them to a client.",
      "Lock-ins the agent respects: deploy target, API style (tRPC/REST/GraphQL/gRPC), and package manager are first-class choices in Tech Forge and flow verbatim into the prompt.",
      "Cache/Queue is its own category now (Upstash Redis, Cloudflare KV/Queues, Redis): pick it when the Data step mentions caching or rate-limit needs — the prompt will wire it consistently.",
      "Anything missing? Every category has an 'Add other…' free-text option, and custom picks render in the prompt exactly as typed.",
    ],
  },
  {
    slug: "writing-prompts",
    title: "Writing briefs agents can execute",
    blurb: "The habits that separate production-ready prompts from generic ones.",
    body: [
      "Lead with the one-liner. If the first sentence needs three qualifications, the idea isn't sharp yet — sharpen it before building.",
      "Name the out-of-scope list. Agents fill silence with features; an explicit 'not in v1' is the cheapest scope control you have.",
      "Quantify quality bars: 'accessible' drifts, 'WCAG 2.2 AA, keyboard-only completable signup' doesn't.",
      "Treat provided data as truth and assumptions as labels. In your own instructions to an agent, say exactly that: infer technical defaults when missing, never invent business facts, and let the brief win conflicts.",
      "Empty is allowed. With conditional templates, skipped fields simply omit their sections — a short, honest brief beats a long, padded one.",
    ],
  },
  {
    slug: "templates",
    title: "Templates & conditional sections",
    blurb: "How {{placeholders}} and {{#if}} conditionals shape the final prompt.",
    body: [
      "Plain placeholders look like {{projectName}}. They are replaced verbatim with your field values; unknown placeholders are left visible so typos are easy to spot.",
      "Conditionals wrap sections: {{#if elevatorPitch}}…{{/if}} renders its contents only when the field has a value — heading included. {{else}} provides the fallback for missing fields (built-ins use it for labelled technical defaults). {{#unless field}} inverts the check. Conditionals nest and work inline to guard separators like ' – {{value}}'.",
      "After rendering, the engine cleans up orphan lines ('Deploy:' with no value) and collapses blank-line runs, so prompts never carry empty headings or dangling punctuation from skipped fields.",
      "Safety net: any field you filled that the chosen template doesn't place is appended under ADDITIONAL BRIEF CONTEXT. Brief content can never silently vanish when you switch templates.",
      "Boolean placeholders (seoNeeds, i18n, pwa, monorepo…) render as yes/no; conditionals on them test the actual toggle, so {{#if pwa}}PWA{{/if}} only appears when PWA is on.",
      "In Prompt Studio you can insert placeholders from the toolbar and type conditionals by hand. Custom templates written before conditionals existed keep working unchanged.",
    ],
  },
];

export function GuidePage({ slug, onBack }: { slug: string | null; onBack: () => void }) {
  const [q, setQ] = useState("");
  const active = GUIDE_ARTICLES.find((a) => a.slug === slug) ?? null;
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return GUIDE_ARTICLES;
    return GUIDE_ARTICLES.filter(
      (a) => a.title.toLowerCase().includes(needle) || a.blurb.toLowerCase().includes(needle) || a.body.join(" ").toLowerCase().includes(needle),
    );
  }, [q]);

  return (
    <div className="relative min-h-screen text-[#e8f0ff]">
      <div className="mesh-bg" />
      <div className="relative z-10 mx-auto max-w-[920px] px-5 py-10">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <div className="text-[13px] tracking-widest text-[#90a8d7] mono">PROMPTFORGE • GUIDE</div>
          </div>
          <button onClick={onBack} className="rounded-full glass-soft px-4 py-[9px] text-[13px] hover:bg-white/[.06] transition">
            ← Back to app
          </button>
        </div>

        {active ? (
          <GlassPanel className="p-6 md:p-8 animate-rise">
            <a href="#/guide" className="text-[12px] text-[#8ecbff] hover:underline">← All guides</a>
            <h1 className="mt-3 text-[26px] font-[700] glow-text">{active.title}</h1>
            <p className="mt-1 text-[13.5px] text-[#99afda]">{active.blurb}</p>
            <div className="mt-6 space-y-4">
              {active.body.map((para, i) => (
                <p key={i} className="text-[14px] leading-relaxed text-[#b7cbe9]">{para}</p>
              ))}
            </div>
          </GlassPanel>
        ) : (
          <>
            <div className="mb-5">
              <h1 className="text-[26px] font-[700] animate-rise"><span className="text-gradient">Guide</span></h1>
              <p className="mt-1 text-[13.5px] text-[#99afda]">
                Frameworks and habits that make your briefs sharper — the same ideas behind PromptForge's steps and tooltips.
              </p>
            </div>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search guides…"
              aria-label="Search guides"
              className="mb-5 w-full rounded-[14px] glass-soft px-4 py-[11px] text-[14px] outline-none placeholder-[#7d91bc] focus:border-sky-400"
            />
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((a) => (
                <a key={a.slug} href={`#/guide/${a.slug}`} className="block rounded-[18px] glass-soft p-5 transition hover:bg-white/[.05]">
                  <div className="text-[15px] font-[700] text-[#eaf2ff]">{a.title}</div>
                  <div className="mt-1 text-[13px] leading-relaxed text-[#93a9d1]">{a.blurb}</div>
                  <div className="mt-3 text-[12px] font-[600] text-[#8ecbff]">Read →</div>
                </a>
              ))}
              {!filtered.length && (
                <GlassPanel className="p-8 text-center text-[13.5px] text-[#8ea5cf] md:col-span-2">
                  No guides match “{q}”.
                </GlassPanel>
              )}
            </div>
          </>
        )}

        <footer className="mt-8 text-center text-[11px] text-[#7288b1] mono">
          PromptForge — MIT licensed. Built with AI, reviewed by humans.
        </footer>
      </div>
    </div>
  );
}
