import { useEffect, useState } from "react";
import type { FormData } from "../types";
import { sumTech } from "../utils/buildPrompt";
import { GlassPanel } from "./ui/GlassPanel";
import { Badge } from "./ui/Badge";

/** Actionable, field-level suggestions derived from what's still empty. */
function suggestionsFor(form: FormData): string[] {
  const out: string[] = [];
  if (!form.vision.oneLiner.trim()) out.push("Add a one-liner — it anchors the whole prompt.");
  if (!form.vision.projectName.trim()) out.push("Name the project so the prompt has a subject.");
  if (!form.features.coreFeatures.some((f) => f.title.trim())) out.push("Add at least one core feature (P0) — the agent needs a build target.");
  if (!form.tech.frontend.length) out.push("Pick a frontend in Tech Forge (or leave the labelled default).");
  if (!form.tech.database.length) out.push("Pick a database — it shapes the schema in the prompt.");
  if (!form.audience.primaryAudience.trim()) out.push("Name the primary audience in one line.");
  if (!form.data.dataModels.trim() && !form.tech.database.length) out.push("Sketch your data models in the Data step.");
  if (!form.business.monetization.length) out.push("Add a monetization hint (even “free for now”).");
  if (!form.delivery.docs.length) out.push("Choose docs to generate (README/AGENTS.md pay off immediately).");
  if (!form.features.outOfScope.trim()) out.push("Write the out-of-scope list — cheapest scope control there is.");
  return out.slice(0, 4);
}

function readPinnedInsights(): string[] {
  try {
    const raw = localStorage.getItem("pf_ai_insights");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

type Props = { form: FormData; promptLen: number; onCopy: () => void };

export function LiveBrief({ form, promptLen, onCopy }: Props) {
  const wordCount = promptLen > 0 ? Math.round(promptLen / 5.2) : 0;
  const suggestions = suggestionsFor(form);
  const [insights, setInsights] = useState<string[]>(() => readPinnedInsights());

  useEffect(() => {
    const onInsights = () => setInsights(readPinnedInsights());
    window.addEventListener("pf-insights", onInsights);
    return () => window.removeEventListener("pf-insights", onInsights);
  }, []);

  return (
    <div className="space-y-4">
      <GlassPanel className="p-4">
        <div className="text-[11px] tracking-wider text-[#97b1dc] mono mb-3">LIVE BRIEF</div>
        <div className="text-[16px] font-[650]">{form.vision.projectName || "Untitled"}</div>
        <div className="text-[12.5px] text-[#a8bde0] mt-1">{form.vision.oneLiner || "—"}</div>
        <div className="flex flex-wrap gap-2 mt-3 text-[11px]">
          <Badge>{form.vision.projectType}</Badge>
          {form.vision.platformTarget.map((p) => <Badge key={p}>{p}</Badge>)}
        </div>
        <div className="mt-4 flex gap-2">
          <div className="w-[32px] h-[32px] rounded-[10px]" style={{ background: form.brand.colorPrimary }} />
          <div className="w-[32px] h-[32px] rounded-[10px]" style={{ background: form.brand.colorAccent }} />
          <div className="w-[32px] h-[32px] rounded-[10px] border border-white/[.13]" style={{ background: form.brand.colorNeutral }} />
        </div>
        <div className="text-[11px] text-[#8fa7cb] mt-3">
          {form.features.coreFeatures.filter((f) => f.title).length} features • {sumTech(form)} tech picks
        </div>
      </GlassPanel>

      <GlassPanel className="p-4">
        <div className="text-[11px] tracking-wider text-[#97b1dc] mono mb-2">AGENT TARGET</div>
        <div className="text-sm">{form.meta.codingAgent}</div>
        <div className="text-[11.5px] text-[#90a8ce] mt-2">{form.meta.promptTone}</div>
        <div className="mt-3 text-[11px] text-[#90a8ce]">
          Docs: {form.delivery.docs.slice(0, 4).join(", ")}{form.delivery.docs.length > 4 ? " …" : ""}
        </div>
      </GlassPanel>

      <GlassPanel className="p-[14px]">
        <div className="text-[11px] mono text-[#97b1dc] mb-2">PROMPT SIZE</div>
        <div className="text-[22px] font-[700]">{(promptLen / 1000).toFixed(1)}k</div>
        <div className="text-[11px] text-[#8ea5c8]">{wordCount.toLocaleString()} words • {promptLen.toLocaleString()} chars</div>
        <button onClick={onCopy} className="mt-3 w-full px-3 py-[9px] rounded-[12px] glass-soft text-[12.5px]">Copy prompt</button>
      </GlassPanel>

      {!!suggestions.length && (
        <GlassPanel className="p-4">
          <div className="text-[11px] tracking-wider text-[#97b1dc] mono mb-2">SUGGESTED NEXT</div>
          <ul className="space-y-1.5">
            {suggestions.map((s) => (
              <li key={s} className="text-[11.5px] leading-relaxed text-[#a9bedf]">→ {s}</li>
            ))}
          </ul>
        </GlassPanel>
      )}

      {!!insights.length && (
        <GlassPanel className="p-4">
          <div className="text-[11px] tracking-wider text-[#97b1dc] mono mb-2">AI INSIGHTS</div>
          <ul className="space-y-1.5">
            {insights.slice(0, 3).map((s, i) => (
              <li key={i} className="text-[11.5px] leading-relaxed text-[#a9bedf]">• {s}</li>
            ))}
          </ul>
          <a href="#/ai" className="mt-2 inline-block text-[11px] font-[600] text-[#8ecbff] hover:underline">Open AI Studio →</a>
        </GlassPanel>
      )}

      <div className="text-[11px] text-[#6f83a8] px-2 leading-relaxed">
        PromptForge builds a deterministic, structured engineering brief your coding agent can ship from. Fields adapt to your chosen framework, stack, and platform. Go to <strong>Prompt Studio</strong> to edit templates, save multiple prompt versions, and export.
      </div>
    </div>
  );
}
