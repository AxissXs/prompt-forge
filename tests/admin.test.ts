import { describe, it, expect } from "vitest";
import {
  validateSetting, normalizeBotMode, effectiveRole, HttpError,
  type Env,
} from "../worker/lib";

const fakeEnv = (adminEmails?: string): Env =>
  ({
    DATABASE_URL: "postgres://fake",
    ADMIN_EMAILS: adminEmails,
    ASSETS: {} as Fetcher,
  }) as Env;

describe("validateSetting", () => {
  it("accepts boolean-ish registration_enabled values and normalizes them", () => {
    expect(validateSetting("registration_enabled", true)).toEqual({ key: "registration_enabled", value: "true" });
    expect(validateSetting("registration_enabled", "false")).toEqual({ key: "registration_enabled", value: "false" });
  });

  it("rejects junk registration_enabled values", () => {
    expect(() => validateSetting("registration_enabled", "yes")).toThrow(HttpError);
    expect(() => validateSetting("registration_enabled", 1)).toThrow(HttpError);
  });

  it("validates bot_protection_mode against the enum", () => {
    for (const mode of ["auto", "turnstile", "recaptcha", "disabled"]) {
      expect(validateSetting("bot_protection_mode", mode)).toEqual({ key: "bot_protection_mode", value: mode });
    }
    expect(() => validateSetting("bot_protection_mode", "sometimes")).toThrow(HttpError);
  });

  it("trims and shape-checks turnstile_site_key, allowing empty (env fallback)", () => {
    expect(validateSetting("turnstile_site_key", " 0x4AAAA_zz-1 ")).toEqual({ key: "turnstile_site_key", value: "0x4AAAA_zz-1" });
    expect(validateSetting("turnstile_site_key", "")).toEqual({ key: "turnstile_site_key", value: "" });
    expect(() => validateSetting("turnstile_site_key", "has spaces")).toThrow(HttpError);
    expect(() => validateSetting("turnstile_site_key", "x".repeat(201))).toThrow(HttpError);
  });

  it("rejects unknown setting keys", () => {
    expect(() => validateSetting("database_url", "postgres://x")).toThrow(HttpError);
    expect(() => validateSetting("turnstile_secret_key", "s3cret")).toThrow(HttpError);
  });
});

describe("normalizeBotMode", () => {
  it("maps known modes through and defaults anything else to auto", () => {
    expect(normalizeBotMode("turnstile")).toBe("turnstile");
    expect(normalizeBotMode("recaptcha")).toBe("recaptcha");
    expect(normalizeBotMode("disabled")).toBe("disabled");
    expect(normalizeBotMode("AUTO")).toBe("auto");
    expect(normalizeBotMode(undefined)).toBe("auto");
    expect(normalizeBotMode(42)).toBe("auto");
  });
});

describe("effectiveRole", () => {
  it("DB admin role wins", () => {
    expect(effectiveRole(fakeEnv(), { email: "a@b.co", role: "admin" })).toBe("admin");
  });

  it("ADMIN_EMAILS grants admin regardless of DB role (case-insensitive)", () => {
    const env = fakeEnv("You@Example.com, other@b.co");
    expect(effectiveRole(env, { email: "you@example.com", role: "user" })).toBe("admin");
    expect(effectiveRole(env, { email: "OTHER@b.co" })).toBe("admin");
  });

  it("everyone else is a plain user", () => {
    const env = fakeEnv("you@example.com");
    expect(effectiveRole(env, { email: "someone@b.co", role: "user" })).toBe("user");
    expect(effectiveRole(fakeEnv(), { email: "you@example.com" })).toBe("user");
    expect(effectiveRole(undefined, {})).toBe("user");
  });
});
