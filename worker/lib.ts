// ===========================================================================
// Shared helpers for the PromptForge Cloudflare Worker API.
// Runtime: Cloudflare Workers (WebCrypto only — no node:crypto).
// Database: Neon Postgres via the HTTP driver (@neondatabase/serverless),
// which is edge-native and needs no connection pooler/Hyperdrive.
// Required Worker secrets (wrangler secret put):
//   DATABASE_URL          — Neon connection string
// Optional secrets/vars:
//   RECAPTCHA_SECRET_KEY  — Google reCAPTCHA v3 secret (verification is
//                           disabled when unset; see /api/health)
//   ALLOWED_ORIGIN        — single allowed CORS origin (default "*")
// ===========================================================================
import { neon } from "@neondatabase/serverless";
import { z } from "zod";

export interface Env {
  DATABASE_URL: string;
  RECAPTCHA_SECRET_KEY?: string;
  ALLOWED_ORIGIN?: string;
  ASSETS: Fetcher;
}

export type Sql = (strings: TemplateStringsArray, ...params: unknown[]) => Promise<any[]>;

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function createDb(env: Env): Sql {
  if (!env.DATABASE_URL) throw new HttpError(503, "Database is not configured");
  return neon(env.DATABASE_URL) as unknown as Sql;
}

/* ── base64url helpers (portable across Workers / Node tests) ── */
function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/* ── Password hashing: PBKDF2-HMAC-SHA256 via WebCrypto ──
 * Format: v1$<iterations>$<salt b64url>$<hash b64url>
 * (The previous Node-only scrypt format is intentionally not verifiable
 *  on Workers — see DEPLOYMENT.md migration notes.) */
export const PBKDF2_ITERATIONS = 120_000;

async function derivePassword(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePassword(password, salt, PBKDF2_ITERATIONS);
  return `v1$${PBKDF2_ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (typeof password !== "string" || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "v1") return false; // legacy/unknown format
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 2_000_000) return false;
  let salt: Uint8Array;
  let expected: Uint8Array;
  try {
    salt = base64UrlToBytes(parts[2]);
    expected = base64UrlToBytes(parts[3]);
  } catch {
    return false;
  }
  const actual = await derivePassword(password, salt, iterations);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

/* ── Tokens ── */
export function newToken(): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** Sessions are stored hashed, so a database leak does not leak live tokens. */
export async function tokenHash(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* ── Google reCAPTCHA v3 verification ──
 * When RECAPTCHA_SECRET_KEY is not configured verification is disabled
 * (health endpoint reports this); set the secret in production. To swap
 * Google reCAPTCHA for Cloudflare Turnstile later, this is the only
 * function that needs to change. */
export async function verifyRecaptcha(env: Env, token: unknown, expectedAction?: string): Promise<boolean> {
  const secret = env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secret) return true;
  if (typeof token !== "string" || !token) return false;
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
    });
    const data = (await res.json()) as { success?: boolean; score?: number; action?: string };
    if (!data.success) return false;
    if (typeof data.score === "number" && data.score < 0.5) return false;
    if (expectedAction && data.action && data.action !== expectedAction) return false;
    return true;
  } catch {
    return false;
  }
}

/* ── Row mapping ── */
export function toEpoch(v: unknown): number {
  if (typeof v === "number") return v;
  if (v instanceof Date) return v.getTime();
  if (typeof v === "string") {
    const t = Date.parse(v);
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

export function toPublicUser(row: any) {
  return {
    id: String(row.id),
    email: String(row.email),
    username: String(row.username),
    displayName: row.display_name ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    websiteUrl: row.website_url ?? undefined,
    socialLinks: Array.isArray(row.social_links) ? row.social_links : [],
    createdAt: toEpoch(row.created_at),
  };
}

/** Resolve an Authorization bearer token to the frontend-shaped user, or null. */
export async function getUserFromToken(db: Sql, authHeader?: string | null) {
  const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const hash = await tokenHash(token);
  const rows = await db`
    select u.id, u.email, u.username, u.display_name, u.avatar_url, u.website_url, u.social_links, u.created_at
    from auth_sessions s
    join users u on u.id = s.user_id
    where s.token_hash = ${hash} and s.expires_at > now()
    limit 1`;
  return rows[0] ? toPublicUser(rows[0]) : null;
}

export async function requireUser(db: Sql, req: Request) {
  const user = await getUserFromToken(db, req.headers.get("authorization"));
  if (!user) throw new HttpError(401, "unauthorized");
  return user;
}

/* ── HTTP helpers ── */
export function corsHeaders(req: Request, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGIN?.trim();
  const headers: Record<string, string> = {};
  if (!allowed || allowed === "*") {
    headers["access-control-allow-origin"] = "*";
  } else if ((req.headers.get("origin") ?? "") === allowed) {
    headers["access-control-allow-origin"] = allowed;
    headers["vary"] = "Origin";
  }
  return headers;
}

export function json(req: Request, env: Env, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...corsHeaders(req, env),
    },
  });
}

export function preflight(req: Request, env: Env): Response {
  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders(req, env),
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type,authorization",
      "access-control-max-age": "86400",
    },
  });
}

export async function getJsonBody(req: Request, maxBytes = 1_000_000): Promise<Record<string, any>> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new HttpError(413, "Request body too large");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request body too large");
  if (!text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new HttpError(400, "JSON body must be an object");
  }
  return parsed as Record<string, any>;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export function parsePagination(url: URL, defaultLimit = 50, maxLimit = 50) {
  const rawLimit = Number(url.searchParams.get("limit") ?? defaultLimit);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.min(maxLimit, Math.max(1, Math.floor(rawLimit))) : defaultLimit;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
  return { limit, offset };
}

/* ── Shared validation ── */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

export function isSafeHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export const httpUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL too long")
  .refine(isSafeHttpUrl, "Must be an http(s) URL");

export const projectTypeSchema = z.enum(["webapp", "saas", "mobile", "api", "extension", "ai-agent"]);

/** First Zod issue message, for friendly 400 responses. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}

/** user_id of the authenticated caller, or the zero UUID for anon joins. */
export function callerId(user: { id: string } | null): string {
  return user?.id ?? ZERO_UUID;
}
