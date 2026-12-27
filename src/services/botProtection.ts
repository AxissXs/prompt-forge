import { IS_LOCAL_BACKEND, backend } from "./backend";
import type { PublicSettings } from "../types";

/**
 * Bot protection for auth forms — Cloudflare Turnstile preferred,
 * Google reCAPTCHA v3 as fallback:
 * - The Turnstile site key resolves from GET /api/settings (admin-editable
 *   in the DB) first, then the VITE_TURNSTILE_SITE_KEY build-time env var.
 *   The Worker must hold the matching TURNSTILE_SECRET_KEY secret.
 * - `botProtectionMode` from the same endpoint can force a provider or
 *   disable verification entirely (admin setting; default "auto").
 * - Otherwise invisible reCAPTCHA v3 is executed on demand, using Google's
 *   test site key when VITE_RECAPTCHA_SITE_KEY is unset (demo only).
 * In local/demo mode a blocked script falls back to a demo token so
 * sign-in still works offline; remote mode surfaces an error instead.
 */

const trimEnv = (v: string | undefined) => (v ?? "").trim();

const ENV_TURNSTILE_SITE_KEY = trimEnv(import.meta.env.VITE_TURNSTILE_SITE_KEY);

const DEFAULT_SETTINGS: PublicSettings = {
  registrationEnabled: true,
  botProtectionMode: "auto",
  turnstileSiteKey: "",
};

/* ── Runtime settings (fetched once from /api/settings, then cached) ── */
let cachedSettings: PublicSettings | null = null;
let settingsInflight: Promise<PublicSettings> | null = null;

/** Load public runtime settings (registration open?, bot mode, site key). */
export function ensureBotSettings(): Promise<PublicSettings> {
  if (cachedSettings) return Promise.resolve(cachedSettings);
  settingsInflight ??= backend
    .getPublicSettings()
    .then((s) => {
      cachedSettings = s;
      settingsInflight = null;
      return s;
    })
    .catch(() => {
      // Server unreachable (offline demo, DB down): fall back to env/defaults
      // for this call, but don't pin the failure — a later call may retry.
      settingsInflight = null;
      return DEFAULT_SETTINGS;
    });
  return settingsInflight;
}

/** Effective Turnstile site key: admin-set DB value wins over build-time env. */
export function getTurnstileSiteKey(): string {
  return (cachedSettings?.turnstileSiteKey ?? "").trim() || ENV_TURNSTILE_SITE_KEY;
}

/* ── Turnstile token (set by <TurnstileWidget>'s callback) ── */
let turnstileToken: string | null = null;
export function setTurnstileToken(token: string | null): void {
  turnstileToken = token;
}

/* ── reCAPTCHA v3 loader ── */
const RECAPTCHA_SITE_KEY =
  trimEnv(import.meta.env.VITE_RECAPTCHA_SITE_KEY) ||
  "6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI"; // Google test key

let recaptchaPromise: Promise<void> | null = null;

function loadRecaptcha(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if ((window as any).grecaptcha?.execute) return Promise.resolve();
  if (recaptchaPromise) return recaptchaPromise;
  recaptchaPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      recaptchaPromise = null; // allow a later retry
      s.remove();
      reject(new Error("Failed to load reCAPTCHA"));
    };
    document.head.appendChild(s);
  });
  return recaptchaPromise;
}

async function executeRecaptcha(action: string): Promise<string> {
  await loadRecaptcha();
  const g = (window as any).grecaptcha;
  if (!g?.execute) throw new Error("reCAPTCHA not loaded");
  return g.execute(RECAPTCHA_SITE_KEY, { action });
}

/**
 * Obtain a bot-protection token for `action` ("login" | "register").
 * Throws a user-facing Error when verification can't run in remote mode.
 */
export async function executeBotToken(action: string): Promise<string> {
  const settings = await ensureBotSettings();
  if (settings.botProtectionMode === "disabled") return "";
  if (getTurnstileSiteKey() && settings.botProtectionMode !== "recaptcha") {
    if (turnstileToken) return turnstileToken;
    if (IS_LOCAL_BACKEND) return "local-demo";
    throw new Error("Please complete the human check below, then try again");
  }
  try {
    return await executeRecaptcha(action);
  } catch (err) {
    if (IS_LOCAL_BACKEND) return "local-demo";
    throw err instanceof Error && err.message !== "Failed to load reCAPTCHA"
      ? err
      : new Error("reCAPTCHA failed to load — check your connection and try again");
  }
}
