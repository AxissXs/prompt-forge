import { describe, it, expect } from "vitest";
import { normalizeFormData, freshFormData } from "../src/utils/normalize";

describe("normalizeFormData", () => {
  it("fills a completely empty/garbage input with defaults", () => {
    for (const junk of [null, undefined, 42, "nope", [], {}]) {
      const f = normalizeFormData(junk);
      expect(f.vision.projectType).toBe("webapp");
      expect(f.strategy.inputMode).toBe("simple");
      expect(f.brand.colorPrimary).toBe("#8eaaff");
      expect(f.audience.personas).toEqual([]);
      expect(f.features.coreFeatures).toEqual([]);
      expect(f.tech.frontend).toEqual([]);
      expect(Array.isArray(f.delivery.docs)).toBe(true);
    }
  });

  it("preserves valid values and repairs invalid enums", () => {
    const f = normalizeFormData({
      vision: { projectName: "Nova", projectType: "banana", platformTarget: ["web", 3, ""] },
      strategy: { inputMode: "laser", problem: "Slow" },
      brand: { themeMode: "neon", brandTone: ["bold"] },
      meta: { codingAgent: "skynet" },
      tech: { frontend: ["react", null], deployTarget: "cloudflare", monorepo: "yes" },
    });
    expect(f.vision.projectName).toBe("Nova");
    expect(f.vision.projectType).toBe("webapp");
    expect(f.vision.platformTarget).toEqual(["web"]);
    expect(f.strategy.inputMode).toBe("simple");
    expect(f.strategy.problem).toBe("Slow");
    expect(f.brand.themeMode).toBe("both");
    expect(f.brand.brandTone).toEqual(["bold"]);
    expect(f.meta.codingAgent).toBe("generic");
    expect(f.tech.frontend).toEqual(["react"]);
    expect(f.tech.deployTarget).toBe("cloudflare");
    expect(f.tech.monorepo).toBe(false); // non-boolean repaired to default
  });

  it("repairs personas/features and assigns missing ids", () => {
    const f = normalizeFormData({
      audience: { personas: [{ name: "Sam" }, "junk", null] },
      features: { coreFeatures: [{ title: "X", priority: "P9" }, { id: "keep", title: "Y", priority: "P0" }] },
    });
    expect(f.audience.personas).toHaveLength(1);
    expect(f.audience.personas[0].name).toBe("Sam");
    expect(f.audience.personas[0].id).toBeTruthy();
    expect(f.features.coreFeatures[0].priority).toBe("P1"); // invalid → default
    expect(f.features.coreFeatures[1].id).toBe("keep");
    expect(f.features.coreFeatures[1].priority).toBe("P0");
  });

  it("freshFormData returns independent copies", () => {
    const a = freshFormData();
    const b = freshFormData();
    a.vision.projectName = "Changed";
    a.tech.frontend.push("react");
    expect(b.vision.projectName).toBe("");
    expect(b.tech.frontend).toEqual([]);
  });
});
