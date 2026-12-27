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

  it("picking a template for another project type still falls back safely", () => {
    const out = buildPrompt(filledForm(), {} as Partial<Record<ProjectType, string>>);
    expect(out).toBe("");
  });
});
