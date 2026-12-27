import type { FormData } from "../types";
import { normalizeFormData } from "./normalize";

/**
 * Bring-your-own-key AI client (P4 features).
 *
 * Talks to any OpenAI-compatible `/chat/completions` endpoint directly
 * from the browser. Settings (base URL, API key, model) stay in this
 * browser's localStorage only — never sent to the PromptForge server.
 * With no key configured the AI Studio explains what to set up instead
 * of failing silently.
 */
export type AiSettings = { baseUrl: string; apiKey: string; model: string };

const LS_KEY = "pf_ai_settings_v1";

export const DEFAULT_AI_SETTINGS: AiSettings = {
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4o-mini",
};

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<AiSettings>;
      return {
        baseUrl: typeof p.baseUrl === "string" && p.baseUrl.trim() ? p.baseUrl.trim() : DEFAULT_AI_SETTINGS.baseUrl,
        apiKey: typeof p.apiKey === "string" ? p.apiKey : "",
        model: typeof p.model === "string" && p.model.trim() ? p.model.trim() : DEFAULT_AI_SETTINGS.model,
      };
    }
  } catch { /* storage unavailable — use defaults */ }
  return { ...DEFAULT_AI_SETTINGS };
}

export function saveAiSettings(s: AiSettings): void {
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function chatCompletion(settings: AiSettings, messages: ChatMessage[]): Promise<string> {
  const base = settings.baseUrl.trim().replace(/\/+$/, "");
  if (!base) throw new Error("Set an AI API base URL first (e.g. https://api.openai.com/v1).");
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(settings.apiKey.trim() ? { authorization: `Bearer ${settings.apiKey.trim()}` } : {}),
      },
      body: JSON.stringify({ model: settings.model || DEFAULT_AI_SETTINGS.model, messages, temperature: 0.4 }),
    });
  } catch (e) {
    throw new Error(`Could not reach the AI endpoint at ${base} (${e instanceof Error ? e.message : "network error"}). Check the URL and your connection/CORS settings.`);
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`AI request failed (${res.status}): ${text.slice(0, 240)}`);
  try {
    const data = JSON.parse(text) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("empty response");
    return content;
  } catch {
    throw new Error("The AI endpoint returned an unexpected response shape (expected OpenAI-compatible chat completions).");
  }
}

/** Extract the first balanced JSON object from model output. */
export function extractJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          const parsed = JSON.parse(text.slice(start, i + 1)) as unknown;
          return parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : null;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * Merge an AI-produced partial brief into a form. Only known sections/
 * fields are accepted; everything else is ignored, then the result is
 * repaired by normalizeFormData.
 */
export function mergeStoryIntoForm(current: FormData, partial: Record<string, unknown>): FormData {
  const merged: Record<string, unknown> = JSON.parse(JSON.stringify(current));
  for (const section of Object.keys(current) as (keyof FormData)[]) {
    const incoming = partial[section];
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) continue;
    const target = merged[section] as Record<string, unknown>;
    for (const [k, val] of Object.entries(incoming as Record<string, unknown>)) {
      if (k in target && val !== undefined && val !== null) target[k] = val;
    }
  }
  return normalizeFormData(merged);
}

/* ── Prompt builders for each AI feature ── */

const RULES =
  "Rules: treat the brief as the source of truth; never invent business facts (pricing, metrics, market size, personas, competitors) — if something is unknown, say it is missing instead of guessing. Prefer concrete, production-ready output over generic advice.";

export function proposalMessages(_form: FormData, prompt: string): ChatMessage[] {
  return [
    { role: "system", content: `You are a senior software architect and product strategist. ${RULES}` },
    {
      role: "user",
      content: `Write a client-ready project proposal (Markdown) for the product brief below: background & problem, proposed solution, scope (in/out), approach & architecture, milestones, risks, and next steps. Keep it specific to the brief; mark assumptions explicitly.\n\n--- GENERATED AGENT PROMPT ---\n${prompt}`,
    },
  ];
}

export function insightsMessages(_form: FormData, prompt: string): ChatMessage[] {
  return [
    { role: "system", content: `You are a senior product reviewer. ${RULES}` },
    {
      role: "user",
      content: `Review this brief and return a short Markdown list of ACTIONABLE insights only: gaps that would hurt the build, contradictions, risky assumptions, and missing decisions — each with a one-line fix. No generic advice, no praise padding.\n\n--- GENERATED AGENT PROMPT ---\n${prompt}`,
    },
  ];
}

export function storyMessages(text: string): ChatMessage[] {
  return [
    { role: "system", content: `You extract structured product briefs as JSON. ${RULES} Return ONLY a JSON object (no markdown fences, no commentary).` },
    {
      role: "user",
      content: `Extract a brief from this narrative. Use these sections/fields (omit unknown fields or use ""):
vision{projectName,oneLiner,tagline,elevatorPitch,appCategory,platformTarget[],projectType: webapp|saas|mobile|api|extension|ai-agent}
strategy{inputMode:"simple",problem,solution,goal,successMetrics}
audience{primaryAudience,secondaryAudience,geo,ageRange,languages[]}
brand{visualStyle,brandTone[],colorPrimary,colorAccent,logoDirection}
features{coreFeatures[{title,description,priority:P0|P1|P2}],userFlows,mustHaves[],niceToHaves[],outOfScope,permissions}
tech{frontend[],backend[],database[],auth[],payments[],ai[],storage[],deployTarget,apiStyle,packageManager}
data{dataModels,thirdPartyApis[]}
business{monetization[],pricingTiers,competitors,differentiator}
delivery{docs[],testingStrategy}
meta{extraInstructions}

Narrative:
"""${text.slice(0, 8000)}"""`,
    },
  ];
}

export function quickPromptMessages(idea: string, agent: string): ChatMessage[] {
  return [
    { role: "system", content: `You write production-ready coding-agent prompts. ${RULES}` },
    {
      role: "user",
      content: `Turn this rough idea into a complete, ready-to-paste prompt for a coding agent (${agent}). Include: mission, users, core features with priorities, stack recommendation with reasons, data model sketch, deliverables, and quality bars. Mark every assumption with "(assumption)". Output only the prompt.\n\nIdea: ${idea.slice(0, 4000)}`,
    },
  ];
}

/** Split model output into bullet insights (falls back to paragraphs). */
export function parseInsightLines(text: string): string[] {
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((l) => l.length > 1 && !/^#{1,6}\s/.test(l));
  return lines.length ? lines : [text.trim()];
}
