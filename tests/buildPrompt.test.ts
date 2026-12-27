import { describe, it, expect } from "vitest";
import { buildPrompt } from "../src/utils/buildPrompt";
import { freshFormData } from "../src/utils/normalize";
import { DEFAULT_TEMPLATES } from "../src/constants/templates";
import { ALL_PLACEHOLDER_KEYS } from "../src/utils/placeholders";
import type { FormData, ProjectType } from "../src/types";

function filledForm(): FormData {
  const f = freshFormData();
  f.vision.projectName = "NovaTrack";
  f.vision.oneLiner = "Habit tracking that sticks";
  f.vision.projectType = "saas";
  f.vision.platformTarget = ["web", "ios"];
  f.features.coreFeatures = [
    { id: "1", title: "Streaks", description: "Daily check-ins", priority: "P0" },
  ];
  f.tech.frontend = ["react"];
  f.tech.database = ["postgres"];
  return f;
}

describe("buildPrompt", () => {
  it("substitutes known placeholders", () => {
    const out = buildPrompt(filledForm(), { saas: "Build {{projectName}}: {{oneLiner}} [{{featuresList}}]" });
    expect(out).toContain("Build NovaTrack: Habit tracking that sticks");
    expect(out).toContain("• Streaks [P0] — Daily check-ins");
    expect(out).not.toContain("{{");
  });

  it("leaves unknown placeholders visible instead of silently deleting them", () => {
    const out = buildPrompt(filledForm(), { saas: "Hello {{noSuchKey}} world" });
    expect(out).toContain("{{noSuchKey}}");
  });

  it("every documented placeholder key renders (no leftovers)", () => {
    const tpl = ALL_PLACEHOLDER_KEYS.map((k) => `{{${k}}}`).join("|");
    const out = buildPrompt(filledForm(), { saas: tpl });
    expect(out).not.toContain("{{");
    expect(out).not.toContain("}}");
  });

  it("built-in templates only use known placeholders", () => {
    for (const pt of Object.keys(DEFAULT_TEMPLATES) as ProjectType[]) {
      const form = filledForm();
      form.vision.projectType = pt;
      const out = buildPrompt(form, DEFAULT_TEMPLATES);
      expect(out, `template ${pt} left a placeholder behind`).not.toContain("{{");
    }
  });

  it("does not crash on sparse/legacy form data", () => {
    const sparse = { vision: { projectName: "Legacy" } } as unknown as FormData;
    const out = buildPrompt(sparse, DEFAULT_TEMPLATES);
    expect(out).toContain("Legacy");
  });

  it("with no matching template, filled fields still surface via the appendix", () => {
    const out = buildPrompt(filledForm(), {} as Partial<Record<ProjectType, string>>);
    expect(out).toContain("ADDITIONAL BRIEF CONTEXT");
    expect(out).toContain("- Project Name: NovaTrack");
  });
});

describe("field → prompt alignment", () => {
  it("renders tech picks as catalog display names, keeping custom values raw", () => {
    const f = filledForm();
    f.tech.frontend = ["react", "nextjs", "my-custom-stack"];
    const out = buildPrompt(f, { saas: "FE: {{frontend}}" });
    expect(out).toContain("FE: React 19, Next.js (latest), my-custom-stack");
  });

  it("personasSummary includes pain and goal when present", () => {
    const f = filledForm();
    f.audience.personas = [
      { id: "1", name: "Sam", role: "Busy dev", pain: "No time to track", goal: "Ship daily" },
      { id: "2", name: "Lee", role: "PM", pain: "", goal: "" },
    ];
    const out = buildPrompt(f, { saas: "{{personasSummary}}" });
    expect(out).toContain("Sam (Busy dev) — pain: No time to track — goal: Ship daily");
    expect(out).toContain("Lee (PM)");
    expect(out).not.toContain("Lee (PM) —");
  });

  it("appends filled context the template doesn't reference (no silent dropping)", () => {
    const f = filledForm();
    f.audience.languages = ["en", "de"];
    f.brand.inspirationUrls = "linear.app";
    f.brand.logoDirection = "geometric bolt";
    f.business.tractionHypothesis = "50 beta users in week 1";
    const out = buildPrompt(f, { saas: "Build {{projectName}}" });
    expect(out).toContain("ADDITIONAL BRIEF CONTEXT");
    expect(out).toContain("- Languages: en, de");
    expect(out).toContain("- Inspiration URLs: linear.app");
    expect(out).toContain("- Logo / Mark Direction: geometric bolt");
    expect(out).toContain("- Traction Hypothesis: 50 beta users in week 1");
  });

  it("does not duplicate appendix fields the template already places", () => {
    const f = filledForm();
    f.audience.languages = ["fr"];
    const out = buildPrompt(f, { saas: "Lang: {{languages}}" });
    expect(out).toContain("Lang: fr");
    // Other fields filled by filledForm() legitimately append, but the
    // already-placed Languages field must not be duplicated there.
    expect(out).not.toContain("- Languages:");
  });

  it("appends the strategy block for templates without one (e.g. api)", () => {
    const f = filledForm();
    f.vision.projectType = "api";
    f.strategy.inputMode = "bmc";
    f.strategy.bmc_value = "Reliable sync";
    f.strategy.bmc_segments = "Indie hackers";
    const out = buildPrompt(f, { api: "API for {{projectName}}" });
    expect(out).toContain("ADDITIONAL BRIEF CONTEXT");
    expect(out).toContain("- Strategy (bmc):");
    expect(out).toContain("Value: Reliable sync");
    expect(out).toContain("Segments: Indie hackers");
  });

  it("the three previously unreachable fields are real placeholders", () => {
    const f = filledForm();
    f.audience.languages = ["en"];
    f.brand.inspirationUrls = "raycast.com";
    f.brand.logoDirection = "orb";
    const out = buildPrompt(f, { saas: "{{languages}}|{{inspirationUrls}}|{{logoDirection}}" });
    expect(out.startsWith("en|raycast.com|orb")).toBe(true);
    expect(out).not.toContain("{{");
  });
});
