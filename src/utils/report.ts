import type { FormData } from "../types";
import { normalizeFormData } from "./normalize";
import { buildReplaceMap, isValuePresent } from "./buildPrompt";
import { PLACEHOLDER_CATEGORIES } from "./placeholders";

/**
 * Full case report (Markdown) for an idea: every filled brief section,
 * followed by the generated agent prompt. Downloadable as `.md`; the
 * companion HTML export (see buildCaseReportHtml) can be printed to PDF
 * from any browser ("Save as PDF").
 */
export function buildCaseReport(form: FormData, prompt: string, generatedAt: Date = new Date()): string {
  const f = normalizeFormData(form);
  const values = buildReplaceMap(f);
  const title = f.vision.projectName || "Untitled idea";
  const lines: string[] = [
    `# Case Report — ${title}`,
    "",
    `- **Generated:** ${generatedAt.toISOString().slice(0, 10)}`,
    `- **Project type:** ${f.vision.projectType}`,
    f.vision.platformTarget.length ? `- **Platforms:** ${f.vision.platformTarget.join(", ")}` : "",
    f.vision.oneLiner ? `- **One-liner:** ${f.vision.oneLiner}` : "",
    f.vision.tagline ? `- **Tagline:** ${f.vision.tagline}` : "",
    "",
  ].filter((l) => l !== "");

  for (const cat of PLACEHOLDER_CATEGORIES) {
    const rows = cat.items.filter((i) => isValuePresent(i.key, values[i.key]));
    if (!rows.length) continue;
    lines.push(`## ${cat.label}`, "");
    for (const item of rows) {
      const v = values[item.key].trim();
      // Multi-line values (features, strategy block) keep their own lines.
      lines.push(v.includes("\n") ? `### ${item.label}\n\n${v}` : `- **${item.label}:** ${v}`);
    }
    lines.push("");
  }

  const safePrompt = prompt.replace(/```/g, "` ` `");
  lines.push("## Generated Agent Prompt", "", "````text", safePrompt.trim(), "````", "");
  return lines.join("\n");
}

/** Minimal standalone HTML version of the case report, for browser printing to PDF. */
export function buildCaseReportHtml(form: FormData, prompt: string, generatedAt: Date = new Date()): string {
  const md = buildCaseReport(form, prompt, generatedAt);
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = esc(md)
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/^- \*\*(.+?)\*\*:? ?(.*)$/gm, "<li><strong>$1</strong> $2</li>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Case Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:40px auto;padding:0 20px;color:#16233b;line-height:1.55}pre{white-space:pre-wrap;background:#f3f6fb;padding:16px;border-radius:10px;font-size:12px}li{margin:4px 0}@media print{body{margin:0}}</style></head>
<body>${body}</body></html>`;
}

export type JourneyFile = { name: string; content: string };

/**
 * "Generate all the files required for the journey" (S-038): a ready-to-
 * hand-to-your-coding-agent file set derived deterministically from the
 * brief — no AI required. An AI-enhanced AGENTS.md can be generated in
 * the AI Studio on top of this.
 */
export function buildJourneyFiles(form: FormData, prompt: string): JourneyFile[] {
  const f = normalizeFormData(form);
  const v = buildReplaceMap(f);
  const name = f.vision.projectName || "Untitled";
  const pm = f.tech.packageManager || "npm";
  const features = f.features.coreFeatures.filter((x) => x.title);
  const byPriority = (p: string) => features.filter((x) => x.priority === p);

  const agents = [
    `# AGENTS.md — ${name}`,
    "",
    "> Instructions for AI coding agents working in this repo. Keep them current as the project evolves.",
    "",
    `## Project`,
    "",
    `${name}${f.vision.oneLiner ? ` — ${f.vision.oneLiner}` : ""}`,
    f.vision.elevatorPitch ? `\n${f.vision.elevatorPitch}` : "",
    "",
    `## Stack (locked in by the brief)`,
    "",
    v.frontend ? `- Frontend: ${v.frontend}` : "",
    v.backend ? `- Backend: ${v.backend}` : "",
    v.database ? `- Database: ${v.database}` : "",
    v.auth ? `- Auth: ${v.auth}` : "",
   `- Package manager: ${pm} · TypeScript strict: ${v.tsStrict} · Layout: ${v.monorepoLabel}`,
    v.deployTarget ? `- Deploy target: ${v.deployTarget}` : "",
    "",
    `## Rules`,
    "",
    `- Treat the brief in PROMPT.md as the source of truth; it wins over defaults in this file.`,
    `- Never invent business facts (pricing, metrics, personas). Mark technical assumptions explicitly.`,
    f.meta.codeStyle.length ? `- Code style: ${f.meta.codeStyle.join(" • ")}` : "",
    f.meta.fileOrganization ? `- File organization: ${f.meta.fileOrganization}` : "",
    `- No mega-files: keep components/modules focused; split by feature.`,
    `- Typed env vars via a single validated config module; document new vars in .env.example.`,
    `- Every user-facing route needs loading, empty, and error states.`,
    "",
    `## Commands`,
    "",
    "```bash",
    `# install: ${pm} install`,
    `# dev:     ${pm} run dev`,
    `# test:    ${pm} run test`,
    `# build:   ${pm} run build`,
    "```",
    "",
    f.meta.extraInstructions ? `## Extra instructions\n\n${f.meta.extraInstructions}\n` : "",
  ].filter((l) => l !== "").join("\n");

  const roadmapLines = [
    `# Roadmap — ${name}`,
    "",
    `## P0 — must ship first`,
    ...(byPriority("P0").map((x) => `- [ ] **${x.title}**${x.description ? ` — ${x.description}` : ""}`)),
    ...(byPriority("P0").length ? [] : ["- [ ] (no P0 features marked yet — see SPEC.json)"]),
    "",
    `## P1`,
    ...byPriority("P1").map((x) => `- [ ] **${x.title}**${x.description ? ` — ${x.description}` : ""}`),
    "",
    `## P2 / later`,
    ...byPriority("P2").map((x) => `- [ ] **${x.title}**${x.description ? ` — ${x.description}` : ""}`),
    ...(f.features.niceToHaves.length ? f.features.niceToHaves.map((x) => `- [ ] ${x} (nice-to-have)`) : []),
    "",
    f.features.outOfScope ? `## Explicitly out of scope\n\n${f.features.outOfScope}\n` : "",
    `## Quality bars`,
    ...(f.delivery.qualityBars.length ? f.delivery.qualityBars.map((x) => `- [ ] ${x}`) : ["- [ ] (see PROMPT.md deliverables)"]),
    f.delivery.testingStrategy ? `- [ ] Testing: ${f.delivery.testingStrategy}` : "",
    "",
  ].filter((l) => l !== "").join("\n");

  const readme = [
    `# ${name}`,
    "",
    f.vision.tagline ? `> ${f.vision.tagline}` : "",
    f.vision.oneLiner || "",
    "",
    f.vision.elevatorPitch || "",
    "",
    `## Built with PromptForge`,
    "",
    `This project was briefed with PromptForge. The full agent prompt lives in \`PROMPT.md\`,`,
    `the raw brief in \`spec.json\`, and the phased plan in \`ROADMAP.md\`.`,
    "",
    v.frontend ? `**Frontend:** ${v.frontend}` : "",
    v.backend ? `**Backend:** ${v.backend}` : "",
    v.database ? `**Database:** ${v.database}` : "",
    "",
    `## Getting started`,
    "",
    "```bash",
    `${pm} install`,
    `${pm} run dev`,
    "```",
    "",
  ].filter((l) => l !== "").join("\n");

  return [
    { name: "AGENTS.md", content: agents },
    { name: "PROMPT.md", content: prompt.trim() + "\n" },
    { name: "ROADMAP.md", content: roadmapLines },
    { name: "README.md", content: readme },
    { name: "spec.json", content: JSON.stringify(f, null, 2) + "\n" },
  ];
}

/** All journey files concatenated into one downloadable document. */
export function buildJourneyBundleMd(form: FormData, prompt: string): string {
  const files = buildJourneyFiles(form, prompt);
  return files
    .map((f) => `# ===== FILE: ${f.name} =====\n\n${f.content.trim()}`)
    .join("\n\n---\n\n");
}
