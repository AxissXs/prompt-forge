import { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { User, AuthSession } from "../types";
import { backend } from "../services/backend";

type AuthCtx = {
  user: User | null;
  token: string | null;
  loading: boolean;
  register: (email: string, username: string, password: string, recaptchaToken: string) => Promise<AuthSession>;
  login: (email: string, password: string, recaptchaToken: string) => Promise<AuthSession>;
  logout: () => void;
  /** Replace the current user object (e.g. after a profile update). */
  applyUser: (user: User) => void;
};

const Ctx = createContext<AuthCtx | null>(null);
const LS_KEY = "pf_auth_session";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  const persist = useCallback((s: AuthSession | null) => {
    setSession(s);
    try {
      if (s) localStorage.setItem(LS_KEY, JSON.stringify(s));
      else localStorage.removeItem(LS_KEY);
    } catch {
      /* storage unavailable (private mode) — keep in-memory session only */
    }
  }, []);

  // Restore the stored session, then re-validate it against the backend.
  // Previously a stored token was trusted forever, even after the server
  // had expired/revoked it. Network errors keep the stored session so the
  // app stays usable offline; a definitive 401 clears it.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let stored: AuthSession | null = null;
      try {
        const raw = localStorage.getItem(LS_KEY);
        if (raw) stored = JSON.parse(raw) as AuthSession;
      } catch {
        stored = null;
      }
      if (!stored?.token) {
        setLoading(false);
        return;
      }
      setSession(stored); // show immediately, refresh in background
      try {
        const fresh = await backend.me(stored.token);
        if (cancelled) return;
        if (fresh) persist({ token: stored.token, user: fresh });
        else persist(null); // token rejected by the server
      } catch {
        /* offline / server unreachable — keep the stored session */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [persist]);

  const register = useCallback(async (email: string, username: string, password: string, recaptchaToken: string) => {
    const s = await backend.register(email, username, password, recaptchaToken);
    persist(s);
    return s;
  }, [persist]);

  const login = useCallback(async (email: string, password: string, recaptchaToken: string) => {
    const s = await backend.login(email, password, recaptchaToken);
    persist(s);
    return s;
  }, [persist]);

  const logout = useCallback(() => {
    if (session?.token) void backend.logout(session.token);
    persist(null);
  }, [session, persist]);

  const applyUser = useCallback((user: User) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user };
      try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  return (
    <Ctx.Provider value={{
      user: session?.user ?? null,
      token: session?.token ?? null,
      loading,
      register,
      login,
      logout,
      applyUser,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
