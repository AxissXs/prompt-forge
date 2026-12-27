import type { FormData, ProjectType, InputMode, AgentTarget } from "../types";
import { defaultFormData } from "../constants/defaults";
import { uid } from "./uid";

const PROJECT_TYPES: ProjectType[] = ["webapp", "saas", "mobile", "api", "extension", "ai-agent"];
const INPUT_MODES: InputMode[] = ["simple", "lean", "bmc", "jtbd", "vp"];
const AGENT_TARGETS: AgentTarget[] = ["generic", "cursor", "copilot", "cline", "bolt", "lovable"];
const THEME_MODES = ["dark", "light", "auto", "both"] as const;

/** Deep clone of the default form (never share the singleton object). */
export function freshFormData(): FormData {
  return JSON.parse(JSON.stringify(defaultFormData)) as FormData;
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function bool(v: unknown, fallback = false): boolean {
  return typeof v === "boolean" ? v : fallback;
}

/** Coerce an unknown value into a clean string[] (non-strings dropped, blanks removed). */
function strArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.length > 0);
}

function section<T extends Record<string, unknown>>(value: unknown, defaults: T): T {
  const out: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
  if (!value || typeof value !== "object") return out as T;
  const src = value as Record<string, unknown>;
  for (const key of Object.keys(defaults)) {
    const def = (defaults as Record<string, unknown>)[key];
    const val = src[key];
    if (val === undefined) continue;
    if (Array.isArray(def)) {
      // personas / coreFeatures arrays are handled by their sections below;
      // generic string arrays are coerced here.
      out[key] = Array.isArray(val) ? val : def;
    } else if (typeof def === "string") {
      out[key] = str(val, def);
    } else if (typeof def === "boolean") {
      out[key] = bool(val, def);
    } else {
      out[key] = val;
    }
  }
  return out as T;
}

/**
 * Repair arbitrary (legacy, imported, or shared) data into a complete
 * FormData. This is the single guard-rail that keeps the builder,
 * buildPrompt and preview components from crashing when stored data is
 * missing fields after a schema change.
 */
export function normalizeFormData(input: unknown): FormData {
  const d = defaultFormData;
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;

  const vision = section(src.vision, d.vision);
  vision.platformTarget = strArray((src.vision as any)?.platformTarget);
  if (!PROJECT_TYPES.includes(vision.projectType as ProjectType)) vision.projectType = d.vision.projectType;

  const strategy = section(src.strategy, d.strategy);
  if (!INPUT_MODES.includes(strategy.inputMode as InputMode)) strategy.inputMode = d.strategy.inputMode;

  const audience = section(src.audience, d.audience);
  audience.accessibilityNeeds = strArray((src.audience as any)?.accessibilityNeeds);
  audience.languages = strArray((src.audience as any)?.languages);
  const rawPersonas = (src.audience as any)?.personas;
  audience.personas = Array.isArray(rawPersonas)
    ? rawPersonas
        .filter((p: unknown) => !!p && typeof p === "object")
        .map((p: any) => ({
          id: typeof p.id === "string" && p.id ? p.id : uid(),
          name: str(p.name),
          role: str(p.role),
          pain: str(p.pain),
          goal: str(p.goal),
        }))
    : [];

  const brand = section(src.brand, d.brand);
  if (!THEME_MODES.includes(brand.themeMode as (typeof THEME_MODES)[number])) brand.themeMode = d.brand.themeMode;
  brand.brandTone = strArray((src.brand as any)?.brandTone);

  const features = section(src.features, d.features);
  features.mustHaves = strArray((src.features as any)?.mustHaves);
  features.niceToHaves = strArray((src.features as any)?.niceToHaves);
  features.adminFeatures = strArray((src.features as any)?.adminFeatures);
  const rawFeatures = (src.features as any)?.coreFeatures;
  features.coreFeatures = Array.isArray(rawFeatures)
    ? rawFeatures
        .filter((f: unknown) => !!f && typeof f === "object")
        .map((f: any) => ({
          id: typeof f.id === "string" && f.id ? f.id : uid(),
          title: str(f.title),
          description: str(f.description),
          priority: f.priority === "P0" || f.priority === "P2" ? f.priority : "P1",
        }))
    : [];

  const tech = section(src.tech, d.tech);
  for (const key of Object.keys(d.tech)) {
    if (Array.isArray((d.tech as any)[key])) {
      (tech as any)[key] = strArray((src.tech as any)?.[key]);
    }
  }

  const data = section(src.data, d.data);
  data.thirdPartyApis = strArray((src.data as any)?.thirdPartyApis);
  data.compliance = strArray((src.data as any)?.compliance);
  data.localization = strArray((src.data as any)?.localization);

  const business = section(src.business, d.business);
  business.monetization = strArray((src.business as any)?.monetization);
  business.gtmChannels = strArray((src.business as any)?.gtmChannels);
  business.kpis = strArray((src.business as any)?.kpis);

  const delivery = section(src.delivery, d.delivery);
  delivery.docs = strArray((src.delivery as any)?.docs);
  delivery.qualityBars = strArray((src.delivery as any)?.qualityBars);
  delivery.observability = strArray((src.delivery as any)?.observability);

  const meta = section(src.meta, d.meta);
  if (!AGENT_TARGETS.includes(meta.codingAgent as AgentTarget)) meta.codingAgent = d.meta.codingAgent;
  meta.codeStyle = strArray((src.meta as any)?.codeStyle);

  return { vision, strategy, audience, brand, features, tech, data, business, delivery, meta };
}
