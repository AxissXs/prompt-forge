import type { FormData, ProjectType } from "../types";
import { normalizeFormData, freshFormData } from "./normalize";
import { PLACEHOLDER_CATEGORIES } from "./placeholders";
import { TECH_CATALOG } from "../constants/techCatalog";

/** Map tech catalog ids ("tanstack-query") to display names ("TanStack Query"). */
const TECH_NAME_BY_ID = (() => {
  const m = new Map<string, string>();
  for (const cat of Object.values(TECH_CATALOG)) {
    for (const opt of cat.opts) if (!m.has(opt.id)) m.set(opt.id, opt.name);
  }
  return m;
})();

function techJoin(values: string[]): string {
  return values.map((v) => TECH_NAME_BY_ID.get(v) ?? v).join(", ");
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

export function sumTech(form: FormData) {
  return Object.values(form.tech).reduce(
    (acc: number, v) => acc + (Array.isArray(v) ? v.length : 0),
    0,
  );
}

function buildReplaceMap(form: FormData): Record<string, string> {
  const fList = form.features.coreFeatures
    .filter((x) => x.title)
    .map((x) => `• ${x.title} [${x.priority}] — ${x.description}`)
    .join("\n") || "• TBD";

  const strategyBlock = (() => {
    const s = form.strategy;
    switch (s.inputMode) {
      case "lean":
        return `Lean: Problem: ${s.lean_problem}\nSolution: ${s.lean_solution}\nUVP: ${s.lean_uvp}\nUnfair: ${s.lean_unfair}\nChannels: ${s.lean_channels}\nMetrics: ${s.lean_metrics}\nCost: ${s.lean_cost}\nRevenue: ${s.lean_revenue}`;
      case "bmc":
        return `BMC:\nPartners: ${s.bmc_partners}\nActivities: ${s.bmc_activities}\nResources: ${s.bmc_resources}\nValue: ${s.bmc_value}\nRelationships: ${s.bmc_relationships}\nChannels: ${s.bmc_channels}\nSegments: ${s.bmc_segments}\nCost: ${s.bmc_cost}\nRevenue: ${s.bmc_revenue}`;
      case "jtbd":
        return `JTBD:\nSituation: ${s.jtbd_situation}\nMotivation: ${s.jtbd_motivation}\nOutcome: ${s.jtbd_outcome}\nAnxieties: ${s.jtbd_anxieties}\nHabits: ${s.jtbd_habits}`;
      case "vp":
        return `Value Prop:\nJobs: ${s.vp_jobs}\nPains: ${s.vp_pains}\nGains: ${s.vp_gains}`;
      default:
        return `Problem: ${s.problem}\nSolution: ${s.solution}\nGoal: ${s.goal}\nMetrics: ${s.successMetrics}`;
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
    extraInstructions: form.meta.extraInstructions || "(none)",
    promptTone: form.meta.promptTone,
  };
}

export function buildPrompt(input: FormData, templates: Partial<Record<ProjectType, string>>): string {
  // Repair legacy/partial data first so a missing field can never crash rendering.
  const form = normalizeFormData(input);
  const tpl = templates[form.vision.projectType] || templates.webapp || "";
  const replaceMap = buildReplaceMap(form);

  let out = tpl;
  Object.entries(replaceMap).forEach(([k, v]) => {
    out = out.split(`{{${k}}}`).join(String(v ?? ""));
  });
  // Unknown placeholders are intentionally left intact: a visible
  // `{{typo}}` in the generated prompt is far easier to spot and fix
  // than silently deleted template text.
  const usedKeys = new Set<string>();
  for (const m of tpl.matchAll(/\{\{(\w+)\}\}/g)) usedKeys.add(m[1]);
  const appendix: string[] = [];
  if (!usedKeys.has("strategyBlock")) {
    const anyStrategy = Object.entries(form.strategy).some(
      ([k, v]) => k !== "inputMode" && typeof v === "string" && v.trim().length > 0,
    );
    if (anyStrategy) appendix.push(`- Strategy (${form.strategy.inputMode}):\n${replaceMap.strategyBlock}`);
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
  if (appendix.length > 0) {
    out += `\n\nADDITIONAL BRIEF CONTEXT\n${appendix.join("\n")}`;
  }
  return out;
}
