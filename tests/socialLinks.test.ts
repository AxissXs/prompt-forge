import { describe, it, expect } from "vitest";
import { validateSocialLink, normalizePlatform } from "../src/utils/socialLinks";
import { md5Hex, gravatarUrl } from "../src/utils/md5";

describe("validateSocialLink", () => {
  it("accepts matching platform + URL pairs", () => {
    expect(validateSocialLink("github", "https://github.com/octo")).toBeNull();
    expect(validateSocialLink("GitHub", "http://www.github.com/octo")).toBeNull();
    expect(validateSocialLink("x", "https://x.com/octo")).toBeNull();
    expect(validateSocialLink("twitter", "https://twitter.com/octo")).toBeNull();
    expect(validateSocialLink("devto", "https://dev.to/octo")).toBeNull();
    expect(validateSocialLink("substack", "https://octo.substack.com")).toBeNull();
  });

  it("rejects unknown platforms (no free-text platforms)", () => {
    expect(validateSocialLink("myspace", "https://myspace.com/octo")).toMatch(/Unknown platform/);
    expect(validateSocialLink("", "https://github.com/octo")).toMatch(/Choose a platform/);
  });

  it("rejects URLs whose host doesn't belong to the platform", () => {
    expect(validateSocialLink("github", "https://gitlab.com/octo")).toMatch(/isn't a GitHub link/);
    expect(validateSocialLink("github", "https://github.com.evil.example/octo")).toMatch(/isn't a GitHub link/);
    expect(validateSocialLink("github", "https://evilgithub.com/octo")).toMatch(/isn't a GitHub link/);
  });

  it("rejects non-http(s) and malformed URLs", () => {
    expect(validateSocialLink("github", "javascript:alert(1)")).toMatch(/http/);
    expect(validateSocialLink("github", "not a url")).toMatch(/valid URL/);
    expect(validateSocialLink("github", "")).toMatch(/Enter the profile URL/);
  });

  it("normalizes platform aliases", () => {
    expect(normalizePlatform(" X ")).toBe("twitter");
    expect(normalizePlatform("dev.to")).toBe("devto");
  });
});

describe("md5 / gravatar", () => {
  it("matches RFC 1321 / Gravatar test vectors", () => {
    expect(md5Hex("")).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5Hex("abc")).toBe("900150983cd24fb0d6963f7d28e17f72");
    // Gravatar's documented example: "MyEmailAddress@example.com" (trimmed+lowercased)
    expect(md5Hex("myemailaddress@example.com")).toBe("0bc83cb571cd1c50ba6f3e8a78ef1346");
    expect(md5Hex("The quick brown fox jumps over the lazy dog")).toBe(
      "9e107d9d372bb6826bd81d3542a419d6",
    );
  });

  it("builds gravatar URLs from trimmed/lowercased emails", () => {
    expect(gravatarUrl("  MyEmailAddress@example.com ")).toBe(
      "https://www.gravatar.com/avatar/0bc83cb571cd1c50ba6f3e8a78ef1346?s=80&d=identicon",
    );
    expect(gravatarUrl("")).toBeUndefined();
    expect(gravatarUrl("no-at-sign")).toBeUndefined();
    expect(gravatarUrl(undefined)).toBeUndefined();
  });
});
