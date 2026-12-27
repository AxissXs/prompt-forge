import { describe, it, expect } from "vitest";
import { buildPrompt } from "../src/utils/buildPrompt";
import { freshFormData } from "../src/utils/normalize";
import { DEFAULT_TEMPLATES } from "../src/constants/templates";
import type { FormData } from "../src/types";

function base(): FormData {
  const f = freshFormData();
  f.vision.projectName = "NovaTrack";
  f.vision.projectType = "saas";
  return f;
}

describe("conditional sections (S-012/S-013)", () => {
  it("omits a whole section, heading included, when its field is empty", () => {
    const out = buildPrompt(base(), {
      saas: "Top\n{{#if elevatorPitch}}VISION\n{{elevatorPitch}}\n{{/if}}Bottom",
    });
    expect(out).not.toContain("VISION");
    expect(out).toContain("Top");
    expect(out).toContain("Bottom");
  });

  it("renders the section when the field is filled", () => {
    const f = base();
    f.vision.elevatorPitch = "Habit loops for busy people.";
    const out = buildPrompt(f, {
      saas: "{{#if elevatorPitch}}VISION\n{{elevatorPitch}}\n{{/if}}",
    });
    expect(out).toContain("VISION\nHabit loops for busy people.");
  });

  it("uses {{else}} as the missing-field fallback (labelled assumptions)", () => {
    const tpl = "{{#if frontend}}Frontend: {{frontend}}{{else}}Frontend: React Native + Expo (default — assumption){{/if}}";
    expect(buildPrompt(base(), { saas: tpl })).toContain("(default — assumption)");
    const f = base();
    f.tech.frontend = ["react"];
    expect(buildPrompt(f, { saas: tpl })).toContain("Frontend: React 19");
  });

  it("inline conditionals guard separators between combined values", () => {
    const tpl = "Deploy: {{deployTarget}}{{#if hostingNotes}} – {{hostingNotes}}{{/if}}";
    const bare = buildPrompt(base(), { saas: tpl });
    expect(bare).toContain("Deploy: cloudflare");
    expect(bare).not.toMatch(/cloudflare\s*[–—-]\s*$/m);
    const f = base();
    f.tech.hostingNotes = "EU region only";
    expect(buildPrompt(f, { saas: tpl })).toContain("Deploy: cloudflare – EU region only");
  });

  it("supports nesting and {{#unless}}", () => {
    const tpl = "{{#if geo}}Geo{{#unless ageRange}} (age not specified){{/unless}}{{/if}}";
    const f = base();
    f.audience.geo = "DACH";
    expect(buildPrompt(f, { saas: tpl })).toContain("Geo (age not specified)");
    f.audience.ageRange = "25-40";
    const out = buildPrompt(f, { saas: tpl });
    expect(out).toContain("Geo");
    expect(out).not.toContain("age not specified");
  });

  it("treats boolean placeholders by their yes/no value, not string truthiness", () => {
    const tpl = "Flags:{{#if seoNeeds}} SEO{{/if}}{{#if pwa}} PWA{{/if}}";
    const f = base();
    f.delivery.seoNeeds = false;
    f.delivery.pwa = true;
    const out = buildPrompt(f, { saas: tpl });
    // The suppressed branch must not render " SEO" inline; the appendix may
    // still note the deliberate opt-out ("- SEO Needed: no").
    expect(out.split("\n")[0]).toBe("Flags: PWA");
  });

  it("cleanup drops label-only lines left by empty values in plain templates", () => {
    const out = buildPrompt(base(), { saas: "Name: {{projectName}}\nDeploy: {{hostingNotes}}\nEnd" });
    expect(out).not.toContain("Deploy:");
    expect(out).toContain("Name: NovaTrack");
    expect(out).toContain("End");
  });

  it("a field referenced only inside a suppressed conditional still surfaces via the appendix", () => {
    const f = base();
    f.audience.ageRange = "18-24";
    const out = buildPrompt(f, { saas: "{{#if geo}}Geo {{geo}} / {{ageRange}}{{/if}}" });
    expect(out).toContain("- Age Range: 18-24");
  });

  it("malformed (unclosed) conditionals stay visible instead of swallowing text", () => {
    const out = buildPrompt(base(), { saas: "{{#if projectName}}Hello {{projectName}}" });
    expect(out).toContain("{{#if projectName}}");
    expect(out).toContain("Hello NovaTrack");
  });

  it("no longer emits (none) / • TBD filler for empty fields", () => {
    const out = buildPrompt(base(), { saas: "Features:\n{{featuresList}}\nExtra: {{extraInstructions}}" });
    expect(out).not.toContain("(none)");
    expect(out).not.toContain("TBD");
  });

  it("built-in templates omit empty sections entirely (empty brief)", () => {
    const f = freshFormData();
    f.vision.projectName = "Bare";
    for (const pt of Object.keys(DEFAULT_TEMPLATES) as (keyof typeof DEFAULT_TEMPLATES)[]) {
      f.vision.projectType = pt;
      const out = buildPrompt(f, DEFAULT_TEMPLATES);
      expect(out, pt).not.toContain("{{");
      expect(out, pt).not.toContain("VISION\n");
      expect(out, pt).not.toMatch(/:\s*[–—]\s*$/m);
    }
  });

  it("built-in templates encode the source-of-truth / no-invented-facts policy", () => {
    for (const pt of Object.keys(DEFAULT_TEMPLATES) as (keyof typeof DEFAULT_TEMPLATES)[]) {
      const f = base();
      f.vision.projectType = pt;
      const out = buildPrompt(f, DEFAULT_TEMPLATES);
      expect(out, pt).toContain("source of truth");
      expect(out, pt).toContain("Never invent business facts");
    }
  });
});
