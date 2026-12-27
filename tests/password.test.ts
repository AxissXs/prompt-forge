import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, newToken, tokenHash } from "../worker/lib";

describe("password hashing (PBKDF2/WebCrypto)", () => {
  it("hashes and verifies, rejecting wrong passwords", async () => {
    const stored = await hashPassword("correct horse battery staple 7");
    expect(stored.startsWith("v1$")).toBe(true);
    expect(stored).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery staple 7", stored)).toBe(true);
    expect(await verifyPassword("wrong password 1", stored)).toBe(false);
  });

  it("salts are random per hash", async () => {
    const a = await hashPassword("same password 1");
    const b = await hashPassword("same password 1");
    expect(a).not.toBe(b);
    expect(await verifyPassword("same password 1", a)).toBe(true);
    expect(await verifyPassword("same password 1", b)).toBe(true);
  });

  it("legacy scrypt-format hashes fail closed instead of throwing", async () => {
    const legacy = `${"ab".repeat(16)}:${"cd".repeat(64)}`; // v1 Node scrypt format
    expect(await verifyPassword("whatever1", legacy)).toBe(false);
    expect(await verifyPassword("whatever1", "garbage")).toBe(false);
    expect(await verifyPassword("whatever1", "")).toBe(false);
    // @ts-expect-error runtime misuse guard
    expect(await verifyPassword(undefined, legacy)).toBe(false);
  });
});

describe("tokens", () => {
  it("newToken is long, url-safe and unique", () => {
    const a = newToken();
    const b = newToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("tokenHash is a stable sha256 hex distinct from the token", async () => {
    const t = newToken();
    const h1 = await tokenHash(t);
    const h2 = await tokenHash(t);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).not.toContain(t);
  });
});
