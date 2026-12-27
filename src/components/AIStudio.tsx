import { useState } from "react";
import type { FormData } from "../types";
import { GlassPanel } from "./ui/GlassPanel";
import { copyText } from "../utils/clipboard";
import { downloadText, slugify } from "../utils/download";
import {
  loadAiSettings, saveAiSettings, chatCompletion,
  extractJsonObject, mergeStoryIntoForm,
  proposalMessages, insightsMessages, storyMessages, quickPromptMessages, parseInsightLines,
  type AiSettings,
} from "../utils/ai";
import { mcpListTools, type McpTool } from "../utils/mcp";
import { buildJourneyFiles, buildJourneyBundleMd } from "../utils/report";

/**
 * AI Studio (P4) — bring-your-own-key AI features plus MCP connection
 * testing and deterministic journey-file export. Everything runs in the
 * browser against the endpoint the user configures; no key ever reaches
 * the PromptForge server.
 */
export function AIStudio({
  form, prompt, onApplyForm,
}: {
  form: FormData;
  prompt: string;
  onApplyForm: (form: FormData) => void;
}) {
  const [settings, setSettings] = useState<AiSettings>(() => loadAiSettings());
  const [savedMsg, setSavedMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [proposal, setProposal] = useState("");
  const [insights, setInsights] = useState<string[]>([]);
  const [story, setStory] = useState("");
  const [storyPreview, setStoryPreview] = useState("");
  const [quickIdea, setQuickIdea] = useState("");
  const [quickOut, setQuickOut] = useState("");
  const [agentsMdOut, setAgentsMdOut] = useState("");

  const [mcpUrl, setMcpUrl] = useState(() => { try { return localStorage.getItem("pf_mcp_url") ?? ""; } catch { return ""; } });
  const [mcpToken, setMcpToken] = useState(() => { try { return localStorage.getItem("pf_mcp_token") ?? ""; } catch { return ""; } });
  const [mcpTools, setMcpTools] = useState<McpTool[] | null>(null);
  const [mcpError, setMcpError] = useState("");

  const hasKey = settings.apiKey.trim().length > 0;
  const projectSlug = slugify(form.vision.projectName || "idea");

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError("");
    try {
      await fn();
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  const saveSettings = () => {
    saveAiSettings(settings);
    setSavedMsg("Saved in this browser only.");
    setTimeout(() => setSavedMsg(""), 2500);
  };

  const pinInsights = () => {
    try {
      localStorage.setItem("pf_ai_insights", JSON.stringify(insights));
      window.dispatchEvent(new CustomEvent("pf-insights"));
    } catch { /* ignore */ }
  };

  const applyStory = async () => {
    await run("story", async () => {
      if (story.trim().length < 20) throw new Error("Paste a fuller narrative first (a few sentences at least).");
      const raw = await chatCompletion(settings, storyMessages(story));
      const json = extractJsonObject(raw);
      if (!json) throw new Error("The model didn't return JSON I could parse. Try again or rephrase the narrative.");
      setStoryPreview(JSON.stringify(json, null, 2).slice(0, 4000));
      onApplyForm(mergeStoryIntoForm(form, json));
    });
  };

  const listMcpTools = async () => {
    setMcpError("");
    setMcpTools(null);
    setBusy("mcp");
    try {
      try {
        localStorage.setItem("pf_mcp_url", mcpUrl);
        localStorage.setItem("pf_mcp_token", mcpToken);
      } catch { /* ignore */ }
      setMcpTools(await mcpListTools(mcpUrl, mcpToken || undefined));
    } catch (e: any) {
      setMcpError(e?.message || "MCP connection failed");
    } finally {
      setBusy(null);
    }
  };

  const journeyFiles = buildJourneyFiles(form, prompt);
  const inputCls = "w-full rounded-[12px] glass-soft px-3 py-[9px] text-[13.5px] outline-none placeholder-[#7d91bc] focus:border-sky-400";
  const primaryBtn = "rounded-full bg-gradient-to-r from-[#bde3ff] to-[#ffd8f7] px-4 py-[9px] text-[12.5px] font-[650] text-[#142132] disabled:opacity-40";
  const ghostBtn = "rounded-full glass-soft px-4 py-[8px] text-[12.5px] font-[600] hover:bg-white/[.06] disabled:opacity-40";

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[22px] font-[700] glow-text">AI Studio</div>
        <div className="text-[13px] text-[#99afda]">
          AI proposal builder, guidance, story-to-form, quick prompts, MCP tools, and journey files — for the idea currently open in the Builder.
        </div>
      </div>

      {error && <div className="rounded-[12px] bg-red-500/10 px-4 py-3 text-[13px] text-[#ff9ba0]">{error}</div>}

      {/* ── BYOK settings ── */}
      <GlassPanel className="p-5 space-y-3">
        <div className="text-[15px] font-[700]">AI connection (bring your own key)</div>
        <p className="text-[12.5px] leading-relaxed text-[#8ea5cf]">
          Any OpenAI-compatible endpoint works (OpenAI, OpenRouter, LM Studio…). Your key is stored only in this
          browser and sent only to the endpoint below — never to PromptForge servers.{" "}
          {!hasKey && <span className="text-[#ffd37a]">No API key saved yet — add one to enable generation, or use the Journey files export below (no AI needed).</span>}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <input value={settings.baseUrl} onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })} placeholder="Base URL — https://api.openai.com/v1" className={inputCls} aria-label="AI base URL" />
          <input value={settings.model} onChange={(e) => setSettings({ ...settings, model: e.target.value })} placeholder="Model — gpt-4o-mini" className={inputCls} aria-label="AI model" />
          <input type="password" value={settings.apiKey} onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })} placeholder="API key (stored locally only)" className={inputCls} aria-label="AI API key" autoComplete="off" />
        </div>
        <div className="flex items-center gap-3">
          <button onClick={saveSettings} className={primaryBtn}>Save settings</button>
          {savedMsg && <span className="text-[12.5px] text-[#80ffd0]">{savedMsg}</span>}
          <button
            disabled={busy !== null}
            onClick={() => void run("test", async () => {
              const out = await chatCompletion(settings, [{ role: "user", content: "Reply with exactly: OK" }]);
              if (!out.toLowerCase().includes("ok")) throw new Error(`Unexpected reply: ${out.slice(0, 120)}`);
            })}
            className={ghostBtn}
          >
            {busy === "test" ? "Testing…" : "Test connection"}
          </button>
        </div>
      </GlassPanel>

      {/* ── Proposal + Insights ── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassPanel className="p-5 space-y-3">
          <div className="text-[15px] font-[700]">AI proposal builder</div>
          <p className="text-[12.5px] text-[#8ea5cf]">Generates a client-ready proposal from the current brief + prompt.</p>
          <div className="flex gap-2">
            <button disabled={busy !== null || !hasKey} onClick={() => void run("proposal", async () => setProposal(await chatCompletion(settings, proposalMessages(form, prompt))))} className={primaryBtn}>
              {busy === "proposal" ? "Writing…" : "Generate proposal"}
            </button>
            <button disabled={!proposal} onClick={() => void copyText(proposal)} className={ghostBtn}>Copy</button>
            <button disabled={!proposal} onClick={() => downloadText(`${projectSlug}-proposal.md`, proposal)} className={ghostBtn}>Download .md</button>
          </div>
          <textarea value={proposal} onChange={(e) => setProposal(e.target.value)} rows={10} placeholder="Your proposal will appear here…" className={`${inputCls} resize-y mono text-[12px]`} aria-label="Generated proposal" />
        </GlassPanel>

        <GlassPanel className="p-5 space-y-3">
          <div className="text-[15px] font-[700]">AI guidance &amp; insights</div>
          <p className="text-[12.5px] text-[#8ea5cf]">Actionable gaps, contradictions, and risky assumptions in the current brief.</p>
          <div className="flex gap-2">
            <button disabled={busy !== null || !hasKey} onClick={() => void run("insights", async () => setInsights(parseInsightLines(await chatCompletion(settings, insightsMessages(form, prompt)))))} className={primaryBtn}>
              {busy === "insights" ? "Analyzing…" : "Analyze brief"}
            </button>
            <button disabled={!insights.length} onClick={pinInsights} className={ghostBtn}>Pin to sidebar</button>
          </div>
          <div className="max-h-[260px] space-y-2 overflow-auto scroll-fancy pr-1">
            {insights.map((line, i) => (
              <div key={i} className="rounded-[10px] bg-white/[.04] px-3 py-2 text-[12.5px] leading-relaxed text-[#c3d5f2]">{line}</div>
            ))}
            {!insights.length && <div className="text-[12.5px] text-[#7d91bc]">No insights yet — run an analysis.</div>}
          </div>
        </GlassPanel>
      </div>

      {/* ── Story-to-form + Quick prompt ── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassPanel className="p-5 space-y-3">
          <div className="text-[15px] font-[700]">Story-to-form conversion</div>
          <p className="text-[12.5px] text-[#8ea5cf]">Paste a narrative; AI extracts brief fields and fills the Builder form (review there before generating).</p>
          <textarea value={story} onChange={(e) => setStory(e.target.value)} rows={7} placeholder="Describe your idea in plain words…" className={`${inputCls} resize-y`} aria-label="Narrative description" />
          <button disabled={busy !== null || !hasKey} onClick={() => void applyStory()} className={primaryBtn}>
            {busy === "story" ? "Extracting…" : "Extract into form"}
          </button>
          {storyPreview && (
            <details>
              <summary className="cursor-pointer text-[12px] text-[#8ecbff]">Extracted JSON preview</summary>
              <pre className="mt-2 max-h-[200px] overflow-auto scroll-fancy whitespace-pre-wrap rounded-[10px] bg-[#0a101c]/70 p-3 text-[11px] mono text-[#cfe3ff]">{storyPreview}</pre>
            </details>
          )}
        </GlassPanel>

        <GlassPanel className="p-5 space-y-3">
          <div className="text-[15px] font-[700]">Quick prompt builder</div>
          <p className="text-[12.5px] text-[#8ea5cf]">Rough idea in, complete agent prompt out — no full form required.</p>
          <textarea value={quickIdea} onChange={(e) => setQuickIdea(e.target.value)} rows={4} placeholder="e.g. A booking page for dog groomers with payments and reminders…" className={`${inputCls} resize-y`} aria-label="Quick prompt idea" />
          <div className="flex gap-2">
            <button disabled={busy !== null || !hasKey || quickIdea.trim().length < 10} onClick={() => void run("quick", async () => setQuickOut(await chatCompletion(settings, quickPromptMessages(quickIdea, form.meta.codingAgent))))} className={primaryBtn}>
              {busy === "quick" ? "Drafting…" : "Draft prompt"}
            </button>
            <button disabled={!quickOut} onClick={() => void copyText(quickOut)} className={ghostBtn}>Copy</button>
            <button disabled={!quickOut} onClick={() => downloadText(`${projectSlug}-quick-prompt.txt`, quickOut)} className={ghostBtn}>Download .txt</button>
          </div>
          <textarea value={quickOut} onChange={(e) => setQuickOut(e.target.value)} rows={9} placeholder="Drafted prompt appears here…" className={`${inputCls} resize-y mono text-[12px]`} aria-label="Quick prompt output" />
        </GlassPanel>
      </div>

      {/* ── MCP ── */}
      <GlassPanel className="p-5 space-y-3">
        <div className="text-[15px] font-[700]">MCP server integration</div>
        <p className="text-[12.5px] leading-relaxed text-[#8ea5cf]">
          Connect an MCP server (Context7, custom…) over HTTP and list its tools. Works with streamable-HTTP servers
          that allow browser CORS; the URL/token are kept in this browser only.
        </p>
        <div className="grid gap-3 md:grid-cols-[1fr_280px_auto]">
          <input value={mcpUrl} onChange={(e) => setMcpUrl(e.target.value)} placeholder="MCP server URL — https://…/mcp" className={inputCls} aria-label="MCP server URL" />
          <input type="password" value={mcpToken} onChange={(e) => setMcpToken(e.target.value)} placeholder="Bearer token (optional)" className={inputCls} aria-label="MCP bearer token" autoComplete="off" />
          <button disabled={busy === "mcp" || !mcpUrl.trim()} onClick={() => void listMcpTools()} className={primaryBtn}>
            {busy === "mcp" ? "Connecting…" : "Connect & list tools"}
          </button>
        </div>
        {mcpError && <div className="rounded-[10px] bg-red-500/10 px-3 py-2 text-[12.5px] text-[#ff9ba0]">{mcpError}</div>}
        {mcpTools && (
          <div className="space-y-1.5">
            {mcpTools.map((t) => (
              <div key={t.name} className="rounded-[10px] bg-white/[.04] px-3 py-2 text-[12.5px] text-[#c3d5f2]">
                <span className="font-[650] text-[#eaf2ff]">{t.name}</span>
                {t.description ? <span className="text-[#8ea5cf]"> — {t.description}</span> : null}
              </div>
            ))}
            {!mcpTools.length && <div className="text-[12.5px] text-[#8ea5cf]">Connected — the server reported no tools (or none before auth).</div>}
          </div>
        )}
      </GlassPanel>

      {/* ── Journey files ── */}
      <GlassPanel className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[15px] font-[700]">Journey files — leave with a full roadmap</div>
          <button onClick={() => downloadText(`${projectSlug}-journey-bundle.md`, buildJourneyBundleMd(form, prompt))} className={primaryBtn}>
            Download all as one bundle
          </button>
        </div>
        <p className="text-[12.5px] text-[#8ea5cf]">Deterministic export from the current brief (no AI needed). Download individually or as one bundle.</p>
        <div className="flex flex-wrap gap-2">
          {journeyFiles.map((f) => (
            <button key={f.name} onClick={() => downloadText(f.name, f.content)} className={ghostBtn}>
              ⬇ {f.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2 pt-1">
          <button
            disabled={busy !== null || !hasKey}
            onClick={() => void run("agents", async () => {
              const base = journeyFiles.find((f) => f.name === "AGENTS.md")?.content ?? "";
              setAgentsMdOut(await chatCompletion(settings, [
                { role: "system", content: "You improve AGENTS.md files for coding agents: precise, imperative, no fluff, never invent business facts." },
                { role: "user", content: `Improve this AGENTS.md using the brief below. Output only the improved AGENTS.md (Markdown).\n\n--- CURRENT AGENTS.md ---\n${base}\n\n--- BRIEF PROMPT ---\n${prompt}` },
              ]));
            })}
            className={primaryBtn}
          >
            {busy === "agents" ? "Improving…" : "AI-enhance AGENTS.md"}
          </button>
          <button disabled={!agentsMdOut} onClick={() => downloadText("AGENTS.md", agentsMdOut)} className={ghostBtn}>Download enhanced AGENTS.md</button>
          <button disabled={!agentsMdOut} onClick={() => void copyText(agentsMdOut)} className={ghostBtn}>Copy</button>
        </div>
        {agentsMdOut && (
          <textarea value={agentsMdOut} onChange={(e) => setAgentsMdOut(e.target.value)} rows={10} className={`${inputCls} resize-y mono text-[12px]`} aria-label="Enhanced AGENTS.md" />
        )}
      </GlassPanel>
    </div>
  );
}
