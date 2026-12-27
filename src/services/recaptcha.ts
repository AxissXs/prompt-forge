import { IS_LOCAL_BACKEND } from "./backend";

// Google reCAPTCHA v3 (invisible) loader.
// Uses Google's official TEST site key by default (always passes) so the
// widget renders & works in the demo. Set VITE_RECAPTCHA_SITE_KEY for prod
// (and RECAPTCHA_SECRET_KEY as a Worker secret).
export const RECAPTCHA_SITE_KEY =
  (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined) ||
  "6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI"; // Google test key

let loadPromise: Promise<void> | null = null;

export function loadRecaptcha(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if ((window as any).grecaptcha?.execute) return Promise.resolve();
  if (loadPromise) return loadPromise;
  loadPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      // Allow a later retry instead of caching the rejection forever.
      loadPromise = null;
      s.remove();
      reject(new Error("Failed to load reCAPTCHA"));
    };
    document.head.appendChild(s);
  });
  return loadPromise;
}

/**
 * Execute reCAPTCHA v3 and return a token.
 * In local/demo mode (no backend) a failed/blocked script (e.g. fully
 * offline) falls back to a demo token so sign-in still works — the local
 * adapter never leaves this browser. In remote mode failures are errors:
 * the server would reject a fake token anyway.
 */
export async function executeRecaptcha(action: string): Promise<string> {
  try {
    await loadRecaptcha();
    const g = (window as any).grecaptcha;
    if (!g?.execute) throw new Error("reCAPTCHA not loaded");
    return await g.execute(RECAPTCHA_SITE_KEY, { action });
  } catch (err) {
    if (IS_LOCAL_BACKEND) return "local-demo";
    throw err instanceof Error && err.message !== "Failed to load reCAPTCHA"
      ? err
      : new Error("reCAPTCHA failed to load — check your connection and try again");
  }
}
