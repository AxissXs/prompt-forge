import { useEffect, useRef } from "react";
import { setTurnstileToken } from "../../services/botProtection";
import { IS_LOCAL_BACKEND } from "../../services/backend";

/**
 * Cloudflare Turnstile widget (explicit rendering).
 * Loads the Turnstile API once, renders into its container, and stores
 * the resulting token for executeBotToken(). Renders nothing when no
 * site key is configured (DB setting or VITE_TURNSTILE_SITE_KEY).
 */

let turnstileLoadPromise: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if ((window as any).turnstile) return Promise.resolve();
  if (turnstileLoadPromise) return turnstileLoadPromise;
  turnstileLoadPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      turnstileLoadPromise = null;
      s.remove();
      reject(new Error("Failed to load Turnstile"));
    };
    document.head.appendChild(s);
  });
  return turnstileLoadPromise;
}

export function TurnstileWidget({ action, siteKey }: { action: "login" | "register"; siteKey: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    let widgetId: string | undefined;
    setTurnstileToken(null);

    loadTurnstile()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        const g = (window as any).turnstile;
        if (!g?.render) return;
        widgetId = g.render(containerRef.current, {
          sitekey: siteKey,
          action,
          callback: (token: string) => setTurnstileToken(token),
          "expired-callback": () => setTurnstileToken(null),
          "error-callback": () => setTurnstileToken(null),
        });
      })
      .catch(() => {
        // Offline/demo: don't block sign-in locally; remote errors surface
        // from executeBotToken().
        if (!cancelled && IS_LOCAL_BACKEND) setTurnstileToken("local-demo");
      });

    return () => {
      cancelled = true;
      setTurnstileToken(null);
      try {
        const g = (window as any).turnstile;
        if (widgetId && g?.remove) g.remove(widgetId);
      } catch {
        /* widget already gone */
      }
    };
  }, [action, siteKey]);

  if (!siteKey) return null;
  return <div ref={containerRef} className="flex justify-center min-h-[65px]" aria-label="Human verification" />;
}
