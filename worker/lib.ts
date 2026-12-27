// ===========================================================================
// Shared helpers for the PromptForge Cloudflare Worker API.
// Runtime: Cloudflare Workers (WebCrypto only — no node:crypto).
// Database: Neon Postgres via the HTTP driver (@neondatabase/serverless),
// which is edge-native and needs no connection pooler/Hyperdrive.
// Required Worker secrets (wrangler secret put):
//   DATABASE_URL          — Neon connection string
// Optional secrets (bot protection is checked in this order):
//   TURNSTILE_SECRET_KEY  — Cloudflare Turnstile secret (preferred)
//   RECAPTCHA_SECRET_KEY  — Google reCAPTCHA v3 secret (fallback)
// When neither is set, verification is disabled (see /api/health).
// Runtime admin-editable settings live in the app_settings table
// (registration_enabled, bot_protection_mode, turnstile_site_key) — see
// worker/admin.ts. Secrets are NEVER stored in the database.
//   ADMIN_EMAILS          — comma-separated emails granted admin on login
//                           (bootstrap path for the first admin)
//   ALLOWED_ORIGIN        — single allowed CORS origin (default "*")
// ===========================================================================
import { neon } from "@neondatabase/serverless";

export interface Env {
  DATABASE_URL: string;
  TURNSTILE_SECRET_KEY?: string;
  RECAPTCHA_SECRET_KEY?: string;
  ADMIN_EMAILS?: string;
  ALLOWED_ORIGIN?: string;
  // Optional Upstash Redis (REST) for the Explore cache. When unset, an
  // in-memory per-isolate cache is used instead (see cache helpers below).
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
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
// OWASP-recommended count for PBKDF2-HMAC-SHA256. Measured in workerd:
// native deriveBits at 600k iterations takes ~90-120 ms (off-isolate),
// so registration/login latency is fine. The count is stored in each
// hash, so existing hashes keep verifying if this changes.
export const PBKDF2_ITERATIONS = 600_000;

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

/* ── Bot protection: Cloudflare Turnstile preferred, reCAPTCHA fallback ──
 * When no secret is configured verification is disabled (the health
 * endpoint reports this); set a secret in production. */
export type BotProtectionMode = "auto" | "turnstile" | "recaptcha" | "disabled";

export function normalizeBotMode(v: unknown): BotProtectionMode {
  return v === "turnstile" || v === "recaptcha" || v === "disabled" ? v : "auto";
}

async function tryTurnstileVerify(
  secret: string,
  token: string,
  expectedAction?: string,
  remoteIp?: string,
): Promise<boolean> {
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        secret,
        response: token,
        ...(remoteIp ? { remoteip: remoteIp } : {}),
      }),
    });
    const data = (await res.json()) as { success?: boolean; action?: string };
    if (!data.success) return false;
    if (expectedAction && data.action && data.action !== expectedAction) return false;
    return true;
  } catch {
    return false;
  }
}

async function tryRecaptchaVerify(
  secret: string,
  token: string,
  expectedAction?: string,
): Promise<boolean> {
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

/**
 * Verify a bot-protection token. `mode` comes from the admin-editable
 * app_settings table: "disabled" skips verification entirely; "turnstile" /
 * "recaptcha" force that provider (falling through to the other if its
 * secret is missing); "auto" prefers Turnstile, then reCAPTCHA. When no
 * provider secret is configured at all, verification is disabled.
 */
export async function verifyBotProtection(
  env: Env,
  token: unknown,
  expectedAction?: string,
  remoteIp?: string,
  mode?: string,
): Promise<boolean> {
  const m = normalizeBotMode(mode);
  if (m === "disabled") return true;

  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim();
  const recaptchaSecret = env.RECAPTCHA_SECRET_KEY?.trim();
  if (!turnstileSecret && !recaptchaSecret) return true; // not configured -> disabled
  if (typeof token !== "string" || !token) return false;

  const order: Array<() => Promise<boolean>> = [];
  const addTurnstile = () => { if (turnstileSecret) order.push(() => tryTurnstileVerify(turnstileSecret, token, expectedAction, remoteIp)); };
  const addRecaptcha = () => { if (recaptchaSecret) order.push(() => tryRecaptchaVerify(recaptchaSecret, token, expectedAction)); };
  if (m === "recaptcha") { addRecaptcha(); addTurnstile(); }
  else { addTurnstile(); addRecaptcha(); }

  // Only providers with a configured secret are in the list; the first
  // one's verdict decides.
  if (order.length) return await order[0]();
  return true;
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

export type UserRole = "user" | "admin";

/**
 * Effective role: DB role wins, but emails listed in the ADMIN_EMAILS env
 * var are also admins (bootstrap path for the first admin — no SQL needed).
 */
export function effectiveRole(env: Env | undefined, row: { email?: unknown; role?: unknown }): UserRole {
  if (row?.role === "admin") return "admin";
  const email = typeof row?.email === "string" ? row.email.toLowerCase() : "";
  if (!email || !env?.ADMIN_EMAILS) return "user";
  const allow = env.ADMIN_EMAILS.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  return allow.includes(email) ? "admin" : "user";
}

export function toPublicUser(row: any, env?: Env) {
  return {
    id: String(row.id),
    email: String(row.email),
    username: String(row.username),
    role: effectiveRole(env, row),
    displayName: row.display_name ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    websiteUrl: row.website_url ?? undefined,
    socialLinks: Array.isArray(row.social_links) ? row.social_links : [],
    dataOptOut: row.data_opt_out === true || row.dataOptOut === true,
    createdAt: toEpoch(row.created_at),
  };
}

/** Resolve an Authorization bearer token to the frontend-shaped user, or null.
 *  Banned users (banned_at set) resolve to null everywhere. */
export async function getUserFromToken(db: Sql, authHeader?: string | null, env?: Env) {
  const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const hash = await tokenHash(token);
  const rows = await db`
    select u.id, u.email, u.username, u.display_name, u.avatar_url, u.website_url, u.social_links, u.data_opt_out, u.role, u.banned_at, u.created_at
    from auth_sessions s
    join users u on u.id = s.user_id
    where s.token_hash = ${hash} and s.expires_at > now()
    limit 1`;
  if (!rows[0] || rows[0].banned_at) return null;
  return toPublicUser(rows[0], env);
}

export async function requireUser(db: Sql, req: Request, env?: Env) {
  const user = await getUserFromToken(db, req.headers.get("authorization"), env);
  if (!user) throw new HttpError(401, "unauthorized");
  return user;
}

/** Like requireUser, but additionally requires the admin role (403 otherwise). */
export async function requireAdmin(db: Sql, req: Request, env: Env) {
  const user = await getUserFromToken(db, req.headers.get("authorization"), env);
  if (!user) throw new HttpError(401, "unauthorized");
  if (user.role !== "admin") throw new HttpError(403, "admin required");
  return user;
}

/* ── App settings (admin-editable runtime config) ── */

export const SETTING_KEYS = ["registration_enabled", "bot_protection_mode", "turnstile_site_key"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

const SETTING_DEFAULTS: Record<SettingKey, string> = {
  registration_enabled: "true",
  bot_protection_mode: "auto",
  turnstile_site_key: "",
};

/** Validate + normalize an admin-supplied setting. Throws HttpError(400). */
export function validateSetting(key: string, value: unknown): { key: SettingKey; value: string } {
  if (key === "registration_enabled") {
    if (value === true || value === "true") return { key, value: "true" };
    if (value === false || value === "false") return { key, value: "false" };
    throw new HttpError(400, "registration_enabled must be true or false");
  }
  if (key === "bot_protection_mode") {
    if (typeof value !== "string" || !["auto", "turnstile", "recaptcha", "disabled"].includes(value)) {
      throw new HttpError(400, "bot_protection_mode must be auto, turnstile, recaptcha, or disabled");
    }
    return { key, value };
  }
  if (key === "turnstile_site_key") {
    if (typeof value !== "string") throw new HttpError(400, "turnstile_site_key must be a string");
    const v = value.trim();
    if (v.length > 200) throw new HttpError(400, "turnstile_site_key is too long");
    if (v && !/^[A-Za-z0-9_-]+$/.test(v)) throw new HttpError(400, "turnstile_site_key looks invalid");
    return { key, value: v };
  }
  throw new HttpError(400, `unknown setting: ${key}`);
}

export async function getAppSettings(db: Sql): Promise<Record<SettingKey, string>> {
  const out: Record<SettingKey, string> = { ...SETTING_DEFAULTS };
  const rows = await db`select key, value from app_settings`;
  for (const r of rows) {
    const k = String(r?.key ?? "") as SettingKey;
    if (k in out) out[k] = String(r?.value ?? "");
  }
  return out;
}

export async function setAppSetting(db: Sql, key: SettingKey, value: string): Promise<void> {
  await db`
    insert into app_settings (key, value, updated_at) values (${key}, ${value}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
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
/** Username: 2-30 chars, letters/digits/underscores only. */
export const USERNAME_RE = /^[a-zA-Z0-9_]{2,30}$/;
/** Pragmatic email shape check (full RFC 5322 validation is unnecessary here). */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

export function isSafeHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export const PROJECT_TYPES = ["webapp", "saas", "mobile", "api", "extension", "ai-agent"] as const;
export type ProjectTypeName = (typeof PROJECT_TYPES)[number];
export function isProjectType(v: unknown): v is ProjectTypeName {
  return typeof v === "string" && (PROJECT_TYPES as readonly string[]).includes(v);
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Required trimmed string field; throws HttpError(400) when invalid. */
export function reqString(
  body: Record<string, any>,
  key: string,
  opts: { min?: number; max?: number; trim?: boolean; label?: string } = {},
): string {
  const label = opts.label ?? key;
  const raw = body[key];
  if (typeof raw !== "string") throw new HttpError(400, `${label} is required`);
  const v = opts.trim === false ? raw : raw.trim();
  if (v.length < (opts.min ?? 1)) throw new HttpError(400, `${label} is required`);
  if (opts.max !== undefined && v.length > opts.max) throw new HttpError(400, `${label} is too long`);
  return v;
}

/** Required JSON-object field. */
export function reqRecord(body: Record<string, any>, key: string, label?: string): Record<string, unknown> {
  const v = body[key];
  if (!isRecord(v)) throw new HttpError(400, `${label ?? key} must be an object`);
  return v;
}

/** Validate an array of short strings (e.g. tags). */
export function strList(
  value: unknown,
  opts: { maxItems: number; maxLen: number; label: string },
): string[] {
  if (!Array.isArray(value)) throw new HttpError(400, `${opts.label} must be an array`);
  if (value.length > opts.maxItems) throw new HttpError(400, `${opts.label} has too many items`);
  return value.map((item) => {
    if (typeof item !== "string") throw new HttpError(400, `${opts.label} must contain only strings`);
    const v = item.trim();
    if (!v) throw new HttpError(400, `${opts.label} must not contain empty items`);
    if (v.length > opts.maxLen) throw new HttpError(400, `${opts.label} item is too long`);
    return v;
  });
}

/** Validate (and return) an http(s) URL string. */
export function httpUrlString(v: string, label: string): string {
  const trimmed = v.trim();
  if (trimmed.length > 2048) throw new HttpError(400, `${label} is too long`);
  if (!isSafeHttpUrl(trimmed)) throw new HttpError(400, `${label} must be an http(s) URL`);
  return trimmed;
}

/** Known social platforms and the hosts their profile URLs must live on.
 *  Mirrors src/utils/socialLinks.ts — keep the two in sync. */
export const SOCIAL_PLATFORMS: Record<string, { label: string; domains: string[] }> = {
  github: { label: "GitHub", domains: ["github.com"] },
  gitlab: { label: "GitLab", domains: ["gitlab.com"] },
  twitter: { label: "Twitter / X", domains: ["twitter.com", "x.com"] },
  linkedin: { label: "LinkedIn", domains: ["linkedin.com"] },
  youtube: { label: "YouTube", domains: ["youtube.com", "youtu.be"] },
  twitch: { label: "Twitch", domains: ["twitch.tv"] },
  mastodon: { label: "Mastodon", domains: ["mastodon.social", "mastodon.online", "fosstodon.org"] },
  bluesky: { label: "Bluesky", domains: ["bsky.app"] },
  threads: { label: "Threads", domains: ["threads.net"] },
  instagram: { label: "Instagram", domains: ["instagram.com"] },
  tiktok: { label: "TikTok", domains: ["tiktok.com"] },
  dribbble: { label: "Dribbble", domains: ["dribbble.com"] },
  behance: { label: "Behance", domains: ["behance.net"] },
  medium: { label: "Medium", domains: ["medium.com"] },
  devto: { label: "dev.to", domains: ["dev.to"] },
  hashnode: { label: "Hashnode", domains: ["hashnode.com", "hashnode.dev"] },
  substack: { label: "Substack", domains: ["substack.com"] },
  codepen: { label: "CodePen", domains: ["codepen.io"] },
  stackoverflow: { label: "Stack Overflow", domains: ["stackoverflow.com"] },
};

export function normalizePlatformId(raw: unknown): string {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (v === "x") return "twitter";
  if (v === "dev.to") return "devto";
  return v;
}

/**
 * Validate one social link: platform must be known (no free text) and the
 * URL must be http(s) on that platform's host. Throws HttpError(400) with a
 * user-facing message otherwise. Returns the normalized {platform, url}.
 */
export function validateSocialLink(platform: unknown, url: unknown): { platform: string; url: string } {
  const id = normalizePlatformId(platform);
  if (!id) throw new HttpError(400, "Choose a platform for each social link");
  const meta = SOCIAL_PLATFORMS[id];
  if (!meta) throw new HttpError(400, `Unknown social platform: ${id}`);
  if (typeof url !== "string" || !url.trim()) throw new HttpError(400, "Enter the profile URL for each social link");
  const clean = httpUrlString(url, "socialLinks url");
  let host = "";
  try { host = new URL(clean).hostname.toLowerCase(); } catch { throw new HttpError(400, "socialLinks url must be a valid URL"); }
  if (!meta.domains.some((d) => host === d || host.endsWith("." + d))) {
    throw new HttpError(400, `${clean} is not a ${meta.label} URL (expected ${meta.domains.join(" or ")})`);
  }
  return { platform: id, url: clean };
}

/** Delete expired sessions + stale login attempts (run hourly via cron). */
export async function cleanupExpiredData(db: Sql): Promise<{ sessions: number; attempts: number }> {
  const sessions = await db`
    delete from auth_sessions where expires_at <= now()
    returning token_hash`;
  const attempts = await db`
    delete from login_attempts where created_at < now() - interval '24 hours'
    returning email`;
  return { sessions: sessions.length, attempts: attempts.length };
}

/** user_id of the authenticated caller, or the zero UUID for anon joins. */
export function callerId(user: { id: string } | null): string {
  return user?.id ?? ZERO_UUID;
}

/* ── Cache layer (Explore listings): Upstash Redis REST when configured,
 *    otherwise an in-memory per-isolate cache. Either way entries carry a
 *    short TTL and are invalidated on publish/unpublish/like/use. ── */
const memCache = new Map<string, { value: string; expires: number }>();

function upstashConfig(env: Env): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? { url, token } : null;
}

export async function cacheGet(env: Env, key: string): Promise<string | null> {
  const hit = memCache.get(key);
  if (hit) {
    if (hit.expires > Date.now()) return hit.value;
    memCache.delete(key);
  }
  const up = upstashConfig(env);
  if (!up) return null;
  try {
    const res = await fetch(`${up.url}/get/${encodeURIComponent(key)}`, {
      headers: { authorization: `Bearer ${up.token}` },
    });
    const data = (await res.json().catch(() => null)) as { result?: unknown } | null;
    return typeof data?.result === "string" ? data.result : null;
  } catch {
    return null; // cache is best-effort — a miss just falls through to the DB
  }
}

export async function cacheSet(env: Env, key: string, value: string, ttlSeconds = 60): Promise<void> {
  memCache.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
  const up = upstashConfig(env);
  if (!up) return;
  try {
    await fetch(`${up.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(value)}/ex/${ttlSeconds}`, {
      method: "POST",
      headers: { authorization: `Bearer ${up.token}` },
    });
  } catch { /* best-effort */ }
}

/** Drop every cached key with the given prefix (walks known in-memory keys). */
export async function cacheInvalidatePrefix(env: Env, prefix: string): Promise<void> {
  const keys = [...memCache.keys()].filter((k) => k.startsWith(prefix));
  for (const k of keys) memCache.delete(k);
  const up = upstashConfig(env);
  if (!up) return;
  for (const k of keys) {
    try {
      await fetch(`${up.url}/del/${encodeURIComponent(k)}`, {
        method: "POST",
        headers: { authorization: `Bearer ${up.token}` },
      });
    } catch { /* best-effort */ }
  }
}

/** Log a rejected client-supplied identifier (abuse forensics; S-004). */
export function logInvalidId(context: string, detail: unknown): void {
  console.warn(`[invalid-id] ${context}: ${String(detail ?? "").slice(0, 120)}`);
}
