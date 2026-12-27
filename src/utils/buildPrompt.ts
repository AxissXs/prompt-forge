import type { FormData, ProjectType } from "../types";
import { normalizeFormData, freshFormData } from "./normalize";
import { PLACEHOLDER_CATEGORIES } from "./placeholders";
import { TECH_CATALOG } from "../constants/techCatalog";

/**
 * PromptForge prompt engine.
 *
 * Templates are plain text with `{{placeholder}}` substitutions PLUS
 * conditional sections (see tasks S-012/S-013):
 *
 *   {{#if field}}…section rendered only when field has a value…{{/if}}
 *   {{#if field}}…{{else}}…fallback when missing…{{/if}}
 *   {{#unless field}}…{{/unless}}
 *
 * Conditionals nest and work inline (wrap a separator + value, wrap a
 * whole heading + body, …). Empty sections are omitted entirely — no
 * empty headings, dangling separators ("Deploy: –"), or contradictory
 * instructions from half-filled sections. A cleanup pass then removes
 * any orphan label-only lines and stray separators left behind in plain
 * (non-conditional) templates, and collapses excess blank lines.
 *
 * Safety nets kept from the plain-substitution era:
 * - unknown `{{placeholders}}` are left visible (easy to spot/fix),
 * - a malformed/unclosed conditional leaves the template untouched
 *   (markers stay visible instead of silently swallowing text),
 * - fields the template doesn't reference are appended under
 *   "ADDITIONAL BRIEF CONTEXT" so brief content never silently vanishes.
 *
 * Template-authoring policy (encoded in the built-in templates):
 * provided information is the source of truth; infer a reasonable
 * *technical* default only when a field is explicitly missing and label
 * it an assumption; never invent business facts; user input wins over
 * template defaults on conflict.
 */

/** Map tech catalog ids ("tanstack-query") to display names ("TanStack Query"). */
const TECH_INFO_BY_ID = (() => {
  const m = new Map<string, { name: string; free?: boolean }>();
  for (const cat of Object.values(TECH_CATALOG)) {
    for (const opt of cat.opts) if (!m.has(opt.id)) m.set(opt.id, { name: opt.name, free: opt.free });
  }
  return m;
})();

function techJoin(values: string[]): string {
  return values
    .map((v) => {
      const info = TECH_INFO_BY_ID.get(v);
      if (!info) return v; // custom/free-text pick — kept raw
      return info.free ? `${info.name} (free tier)` : info.name;
    })
    .join(", ");
}

const PLACEHOLDER_LABELS: Record<string, string> = Object.fromEntries(
  PLACEHOLDER_CATEGORIES.flatMap((c) => c.items.map((i) => [i.key, i.label] as [string, string])),
);

/**
 * Keys excluded from the generic "additional brief context" appendix:
 * - strategyBlock/inputMode/problem/solution/goal/successMetrics are covered
 *   by the dedicated strategy appendix line (or placed by the template).
 * - docsFilesList/monorepoLabel are aliases of docs/monorepo (same value);
 *   appending both would duplicate content.
 */
const APPENDIX_EXCLUDE = new Set([
  "strategyBlock", "inputMode", "problem", "solution", "goal", "successMetrics",
  "docsFilesList", "monorepoLabel",
]);

/** If the alias placeholder was used by the template, don't re-append the field. */
const APPENDIX_ALIASES: Record<string, string> = {
  docs: "docsFilesList",
  monorepo: "monorepoLabel",
};

/** Boolean-ish placeholders render as yes/no or true/false; conditionals treat "no"/"false" as absent. */
const BOOLEAN_KEYS = new Set(["monorepo", "monorepoLabel", "tsStrict", "offlineSupport", "seoNeeds", "i18n", "pwa"]);

/** Placeholder filler that must never count as "the user filled this in". */
const EMPTY_FILLERS = new Set(["", "(none)", "• TBD", "TBD", "- TBD"]);

export function isValuePresent(key: string, value: string | undefined): boolean {
  if (value === undefined) return false;
  const v = value.trim();
  if (BOOLEAN_KEYS.has(key)) return v === "yes" || v === "true";
  return !EMPTY_FILLERS.has(v);
}

export function sumTech(form: FormData) {
  return Object.values(form.tech).reduce(
    (acc: number, v) => acc + (Array.isArray(v) ? v.length : 0),
    0,
  );
}

function strategyLines(pairs: [string, string][]): string {
  return pairs
    .filter(([, v]) => v.trim().length > 0)
    .map(([label, v]) => `${label}: ${v.trim()}`)
    .join("\n");
}

export function buildReplaceMap(form: FormData): Record<string, string> {
  const fList = form.features.coreFeatures
    .filter((x) => x.title)
    .map((x) => `• ${x.title} [${x.priority}] — ${x.description}`.trimEnd())
    .join("\n");

  const s = form.strategy;
  const strategyBlock = (() => {
    switch (s.inputMode) {
      case "lean":
        return strategyLines([
          ["Problem", s.lean_problem], ["Solution", s.lean_solution], ["UVP", s.lean_uvp],
          ["Unfair", s.lean_unfair], ["Channels", s.lean_channels], ["Metrics", s.lean_metrics],
          ["Cost", s.lean_cost], ["Revenue", s.lean_revenue],
        ]);
      case "bmc":
        return strategyLines([
          ["Partners", s.bmc_partners], ["Activities", s.bmc_activities], ["Resources", s.bmc_resources],
          ["Value", s.bmc_value], ["Relationships", s.bmc_relationships], ["Channels", s.bmc_channels],
          ["Segments", s.bmc_segments], ["Cost", s.bmc_cost], ["Revenue", s.bmc_revenue],
        ]);
      case "jtbd":
        return strategyLines([
          ["Situation", s.jtbd_situation], ["Motivation", s.jtbd_motivation], ["Outcome", s.jtbd_outcome],
          ["Anxieties", s.jtbd_anxieties], ["Habits", s.jtbd_habits],
        ]);
      case "vp":
        return strategyLines([
          ["Jobs", s.vp_jobs], ["Pains", s.vp_pains], ["Gains", s.vp_gains],
        ]);
      default:
        return strategyLines([
          ["Problem", s.problem], ["Solution", s.solution], ["Goal", s.goal], ["Metrics", s.successMetrics],
        ]);
    }
  })();

  return {
    projectName: form.vision.projectName,
    oneLiner: form.vision.oneLiner,
    tagline: form.vision.tagline,
    elevatorPitch: form.vision.elevatorPitch,
    appCategory: form.vision.appCategory,
    platformTarget: form.vision.platformTarget.join(", "),
    projectType: form.vision.projectType,
    inputMode: form.strategy.inputMode,
    problem: form.strategy.problem || form.strategy.lean_problem,
    solution: form.strategy.solution || form.strategy.lean_solution,
    goal: form.strategy.goal,
    successMetrics: form.strategy.successMetrics,
    strategyBlock,
    primaryAudience: form.audience.primaryAudience,
    secondaryAudience: form.audience.secondaryAudience,
    personasSummary: form.audience.personas
      .map((p) => {
        const bits = [`${p.name} (${p.role})`];
        if (p.pain.trim()) bits.push(`pain: ${p.pain.trim()}`);
        if (p.goal.trim()) bits.push(`goal: ${p.goal.trim()}`);
        return bits.join(" — ");
      })
      .join("; "),
    languages: form.audience.languages.join(", "),
    geo: form.audience.geo,
    ageRange: form.audience.ageRange,
    techSavviness: form.audience.techSavviness,
    accessibilityNeeds: form.audience.accessibilityNeeds.join(", "),
    visualStyle: form.brand.visualStyle,
    brandTone: form.brand.brandTone.join(", "),
    colorPrimary: form.brand.colorPrimary,
    colorAccent: form.brand.colorAccent,
    colorNeutral: form.brand.colorNeutral,
    typographyVibe: form.brand.typographyVibe,
    themeMode: form.brand.themeMode,
    motionPersonality: form.brand.motionPersonality,
    inspirationUrls: form.brand.inspirationUrls,
    logoDirection: form.brand.logoDirection,
    featuresList: fList,
    userFlows: form.features.userFlows,
    mustHaves: form.features.mustHaves.join(", "),
    niceToHaves: form.features.niceToHaves.join(", "),
    outOfScope: form.features.outOfScope,
    adminFeatures: form.features.adminFeatures.join(", "),
    permissions: form.features.permissions,
    frontend: techJoin(form.tech.frontend),
    styling: techJoin(form.tech.styling),
    animation: techJoin(form.tech.animation),
    icons: techJoin(form.tech.icons),
    state: techJoin(form.tech.state),
    backend: techJoin(form.tech.backend),
    database: techJoin(form.tech.database),
    auth: techJoin(form.tech.auth),
    realtime: techJoin(form.tech.realtime),
    payments: techJoin(form.tech.payments),
    ai: techJoin(form.tech.ai),
    storage: techJoin(form.tech.storage),
    cache: techJoin(form.tech.cache ?? []),
    analytics: techJoin(form.tech.analytics),
    testing: techJoin(form.tech.testing),
    deployTarget: form.tech.deployTarget,
    hostingNotes: form.tech.hostingNotes,
    apiStyle: form.tech.apiStyle,
    monorepo: form.tech.monorepo ? "yes" : "no",
    monorepoLabel: form.tech.monorepo ? "monorepo" : "single app",
    packageManager: form.tech.packageManager,
    tsStrict: form.tech.tsStrict ? "true" : "false",
    dataModels: form.data.dataModels,
    thirdPartyApis: form.data.thirdPartyApis.join(", "),
    compliance: form.data.compliance.join(", "),
    localization: form.data.localization.join(", "),
    offlineSupport: form.data.offlineSupport ? "yes" : "no",
    cachingStrategy: form.data.cachingStrategy,
    rateLimits: form.data.rateLimits,
    monetization: form.business.monetization.join(", "),
    pricingTiers: form.business.pricingTiers,
    gtmChannels: form.business.gtmChannels.join(", "),
    competitors: form.business.competitors,
    differentiator: form.business.differentiator,
    kpis: form.business.kpis.join(" • "),
    businessModel: form.business.businessModel,
    tractionHypothesis: form.business.tractionHypothesis,
    docs: form.delivery.docs.join(", "),
    docsFilesList: form.delivery.docs.join(", "),
    repoStructure: form.delivery.repoStructure,
    qualityBars: form.delivery.qualityBars.join(" • "),
    testingStrategy: form.delivery.testingStrategy,
    accessibilityLevel: form.delivery.accessibilityLevel,
    performanceBudget: form.delivery.performanceBudget,
    seoNeeds: form.delivery.seoNeeds ? "yes" : "no",
    i18n: form.delivery.i18n ? "yes" : "no",
    pwa: form.delivery.pwa ? "yes" : "no",
    observability: form.delivery.observability.join(", "),
    codingAgent: form.meta.codingAgent,
    codeStyle: form.meta.codeStyle.join(" • "),
    fileOrganization: form.meta.fileOrganization,
    extraInstructions: form.meta.extraInstructions,
    promptTone: form.meta.promptTone,
  };
}

/* ── Conditional sections ── */

type Node =
  | { kind: "text"; value: string }
  | { kind: "if"; key: string; negate: boolean; then: Node[]; else: Node[] };

const COND_RE = /\{\{#(if|unless)\s+(\w+)\}\}|\{\{else\}\}|\{\{\/(?:if|unless)\}\}/g;

/** Parse conditionals into a tree. Throws on malformed nesting. */
function parseConditionals(tpl: string): Node[] {
  type Tok =
    | { t: "text"; v: string }
    | { t: "open"; key: string; negate: boolean }
    | { t: "else" }
    | { t: "close" };
  const toks: Tok[] = [];
  let last = 0;
  for (const m of tpl.matchAll(COND_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) toks.push({ t: "text", v: tpl.slice(last, idx) });
    if (m[1]) toks.push({ t: "open", key: m[2], negate: m[1] === "unless" });
    else if (m[0] === "{{else}}") toks.push({ t: "else" });
    else toks.push({ t: "close" });
    last = idx + m[0].length;
  }
  if (last < tpl.length) toks.push({ t: "text", v: tpl.slice(last) });

  let pos = 0;
  function parseLevel(): { nodes: Node[]; term: "else" | "close" | "eof" } {
    const nodes: Node[] = [];
    while (pos < toks.length) {
      const tok = toks[pos++];
      if (tok.t === "text") nodes.push({ kind: "text", value: tok.v });
      else if (tok.t === "open") {
        const thenPart = parseLevel();
        let elseNodes: Node[] = [];
        let term = thenPart.term;
        if (term === "else") {
          const elsePart = parseLevel();
          elseNodes = elsePart.nodes;
          term = elsePart.term;
        }
        if (term !== "close") throw new Error("unclosed conditional");
        nodes.push({ kind: "if", key: tok.key, negate: tok.negate, then: thenPart.nodes, else: elseNodes });
      } else if (tok.t === "else") return { nodes, term: "else" };
      else return { nodes, term: "close" };
    }
    return { nodes, term: "eof" };
  }

  const root = parseLevel();
  if (root.term !== "eof") throw new Error("unbalanced conditional");
  return root.nodes;
}

function renderNodes(nodes: Node[], values: Record<string, string>): string {
  let out = "";
  for (const n of nodes) {
    if (n.kind === "text") out += n.value;
    else {
      const present = isValuePresent(n.key, values[n.key]);
      const take = n.negate ? !present : present;
      out += renderNodes(take ? n.then : n.else, values);
    }
  }
  return out;
}

/**
 * Resolve {{#if}}/{{else}}/{{/if}} conditionals against the value map.
 * Malformed templates are returned unchanged (markers stay visible).
 */
export function evaluateConditionals(tpl: string, values: Record<string, string>): string {
  if (!tpl.includes("{{#if") && !tpl.includes("{{#unless")) return tpl;
  try {
    return renderNodes(parseConditionals(tpl), values);
  } catch {
    return tpl;
  }
}

/**
 * Remove artifacts empty values leave behind in plain templates:
 * label-only lines ("Deploy:" with nothing after it), separator-only
 * lines, empty-quote lines, and trailing separators on kept lines.
 * Blank-line runs collapse to one empty line.
 */
export function cleanupPrompt(out: string): string {
  const kept: string[] = [];
  for (const rawLine of out.split("\n")) {
    let line = rawLine.replace(/\s+$/, "");
    if (/^\s*$/.test(line)) { kept.push(""); continue; }
    if (/^\s*-{3,}\s*$/.test(line)) { kept.push(line.trim()); continue; }
    if (/^\s*["“”']{2}\s*$/.test(line)) continue; // "" from an emptied quoted placeholder
    if (/^\s*[•\-–—/·,;:]+$/.test(line)) continue; // separator-only line
    // Label-only line: "Deploy:" / "Deploy: –" with no value after the colon.
    // (URLs contain "://" and always have text after the colon, so they're safe.)
    if (/^\s*[A-Za-z][^:\n]{0,80}:\s*(?:[–—\-/·•,]\s*)?$/.test(line)) continue;
    // Strip dangling trailing separators from lines that kept their value.
    line = line.replace(/(?:\s+(?:\/\/|–|—|\/|·|,))+\s*$/, "");
    kept.push(line);
  }
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function buildPrompt(input: FormData, templates: Partial<Record<ProjectType, string>>): string {
  // Repair legacy/partial data first so a missing field can never crash rendering.
  const form = normalizeFormData(input);
  const tpl = templates[form.vision.projectType] || templates.webapp || "";
  const replaceMap = buildReplaceMap(form);

  // 1) Conditionals first (they decide which sections exist at all),
  // 2) then plain {{placeholder}} substitution on what remains.
  const evaluated = evaluateConditionals(tpl, replaceMap);
  let out = evaluated;
  Object.entries(replaceMap).forEach(([k, v]) => {
    out = out.split(`{{${k}}}`).join(String(v ?? ""));
  });
  // Unknown placeholders are intentionally left intact: a visible
  // `{{typo}}` in the generated prompt is far easier to spot and fix
  // than silently deleted template text.

  // Keys actually placed by the *evaluated* template (i.e. surviving
  // conditional rendering) must not be duplicated in the appendix below.
  // Using the evaluated text means a field referenced only inside a
  // suppressed conditional is still appended — never silently dropped.
  const usedKeys = new Set<string>();
  for (const m of evaluated.matchAll(/\{\{(\w+)\}\}/g)) usedKeys.add(m[1]);

  const appendix: string[] = [];
  if (!usedKeys.has("strategyBlock")) {
    const anyStrategy = Object.entries(form.strategy).some(
      ([k, v]) => k !== "inputMode" && typeof v === "string" && v.trim().length > 0,
    );
    if (anyStrategy && replaceMap.strategyBlock) {
      appendix.push(`- Strategy (${form.strategy.inputMode}):\n${replaceMap.strategyBlock}`);
    }
  }
  // Generic safety net: any field the user actually filled in (value differs
  // from a fresh form's defaults) that the chosen template doesn't reference
  // is appended, so brief content can never silently vanish — e.g. when a
  // user fills webapp-oriented fields then switches to the api template.
  // Comparing against baseline defaults means untouched defaults (boolean
  // "yes" toggles, default colors, "generic" coding agent, …) never noise
  // up minimal templates.
  const baseline = buildReplaceMap(normalizeFormData(freshFormData()));
  for (const [key, value] of Object.entries(replaceMap)) {
    if (APPENDIX_EXCLUDE.has(key) || usedKeys.has(key)) continue;
    const alias = APPENDIX_ALIASES[key];
    if (alias && usedKeys.has(alias)) continue;
    const v = String(value ?? "").trim();
    if (!v || v === String(baseline[key] ?? "").trim()) continue;
    appendix.push(`- ${PLACEHOLDER_LABELS[key] ?? key}: ${value}`);
  }

  out = cleanupPrompt(out);

  if (appendix.length > 0) {
    out += `${out ? "\n\n" : ""}ADDITIONAL BRIEF CONTEXT\n${appendix.join("\n")}`;
  }
  return out;
}
