import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { backend } from "../../services/backend";
import { classNames } from "../../utils/classNames";
import type { AdminSettingsView, BotProtectionMode } from "../../types";

const saveBtn =
  "px-4 py-[9px] rounded-full bg-[#dff3ff] text-[#0d2436] text-[13px] font-[650] disabled:opacity-40 hover:translate-y-[-1px] transition";

const inputCls =
  "w-full rounded-[12px] glass-soft px-4 py-[11px] text-[14px] outline-none text-[#eaf2ff] placeholder-[#8d9ec3] focus:ring-sky mono";

function StatusRow({ label, ok, hint }: { label: string; ok: boolean; hint?: string }) {
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <span className={classNames("text-[13px]", ok ? "text-emerald-300" : "text-[#7288b1]")}>{ok ? "✓" : "—"}</span>
      <span className="text-[13px] flex-1">{label}</span>
      {hint && <span className="text-[11.5px] text-[#7288b1] mono max-w-[260px] truncate">{hint}</span>}
    </div>
  );
}

export function AdminSettings() {
  const { token } = useAuth();
  const [view, setView] = useState<AdminSettingsView | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Editable drafts
  const [siteKeyDraft, setSiteKeyDraft] = useState("");
  const [modeDraft, setModeDraft] = useState<BotProtectionMode>("auto");

  const refresh = useCallback(async () => {
    if (!token) return;
    setError("");
    try {
      const v = await backend.getAdminSettings(token);
      setView(v);
      setSiteKeyDraft(v.settings.turnstileSiteKey);
      setModeDraft(v.settings.botProtectionMode);
    } catch (e: any) {
      setError(e?.message || "Failed to load settings");
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const save = async (key: string, value: unknown, doneMsg: string) => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await backend.adminAction(token, { action: "setSetting", key, value });
      flash(doneMsg);
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Failed to save setting");
    } finally {
      setBusy(false);
    }
  };

  if (error && !view) return <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{error}</div>;
  if (!view) return <div className="rounded-[18px] glass-soft h-[180px] animate-pulse" />;

  const { settings, env } = view;

  return (
    <div className="space-y-5">
      {notice && <div className="text-[12.5px] text-emerald-200 bg-emerald-500/10 rounded-[10px] px-3 py-2">{notice}</div>}
      {error && <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{error}</div>}

      <section className="rounded-[18px] glass-soft p-5">
        <h3 className="text-[15px] font-[700]">Registration</h3>
        <p className="text-[12.5px] text-[#99afda] mt-1">
          When closed, new accounts can't be created (existing users can still sign in). Takes effect immediately.
        </p>
        <div className="flex items-center gap-3 mt-3">
          <button
            type="button" role="switch" aria-checked={settings.registrationEnabled} disabled={busy}
            onClick={() => void save("registration_enabled", !settings.registrationEnabled, settings.registrationEnabled ? "Registration closed" : "Registration opened")}
            className={classNames(
              "w-[52px] h-[28px] rounded-full p-[3px] transition disabled:opacity-40",
              settings.registrationEnabled ? "bg-emerald-400/70" : "bg-white/[.12]",
            )}
          >
            <span className={classNames("block w-[22px] h-[22px] rounded-full bg-white transition-transform", settings.registrationEnabled && "translate-x-[24px]")} />
          </button>
          <span className="text-[13px] font-[600]">{settings.registrationEnabled ? "Open — anyone can register" : "Closed — sign-ups disabled"}</span>
        </div>
      </section>

      <section className="rounded-[18px] glass-soft p-5 space-y-5">
        <div>
          <h3 className="text-[15px] font-[700]">Bot protection (Turnstile / reCAPTCHA)</h3>
          <p className="text-[12.5px] text-[#99afda] mt-1">
            <span className="mono">auto</span> prefers Turnstile, then reCAPTCHA, based on which secrets are configured.
            <span className="mono"> disabled</span> skips verification entirely (not recommended for public deploys).
            The secret keys themselves stay in Worker secrets — only their presence is shown below.
          </p>
        </div>

        <div>
          <label htmlFor="bot-mode" className="text-[12px] font-[600] text-[#b9cdf2]">Mode</label>
          <div className="flex flex-wrap gap-2 mt-2">
            <select
              id="bot-mode" value={modeDraft} disabled={busy}
              onChange={(e) => setModeDraft(e.target.value as BotProtectionMode)}
              className="rounded-[12px] glass-soft px-3.5 py-[10px] text-[13.5px] outline-none text-[#eaf2ff] bg-transparent [&>option]:text-black"
            >
              <option value="auto">Auto (prefer Turnstile)</option>
              <option value="turnstile">Turnstile only</option>
              <option value="recaptcha">reCAPTCHA only</option>
              <option value="disabled">Disabled</option>
            </select>
            <button
              type="button" className={saveBtn} disabled={busy || modeDraft === settings.botProtectionMode}
              onClick={() => void save("bot_protection_mode", modeDraft, "Bot protection mode updated")}
            >
              Save mode
            </button>
          </div>
          <p className="text-[11.5px] text-[#7288b1] mt-1.5">Currently: <span className="mono">{settings.botProtectionMode}</span></p>
        </div>

        <div>
          <label htmlFor="ts-sitekey" className="text-[12px] font-[600] text-[#b9cdf2]">Turnstile site key (public)</label>
          <p className="text-[12px] text-[#99afda] mt-1">
            Stored in the database and served to browsers — overrides the <span className="mono">VITE_TURNSTILE_SITE_KEY</span> build-time
            variable. Leave empty to use the build-time key. The matching secret must be set as the Worker secret{" "}
            <span className="mono">TURNSTILE_SECRET_KEY</span> (<span className="mono">wrangler secret put</span>).
          </p>
          <div className="flex flex-wrap gap-2 mt-2">
            <input
              id="ts-sitekey" value={siteKeyDraft} disabled={busy}
              onChange={(e) => setSiteKeyDraft(e.target.value)}
              placeholder="0x4AAAAAAA… (empty = use build-time key)"
              className={classNames(inputCls, "flex-1 min-w-[240px]")}
            />
            <button
              type="button" className={saveBtn} disabled={busy || siteKeyDraft.trim() === settings.turnstileSiteKey}
              onClick={() => void save("turnstile_site_key", siteKeyDraft.trim(), "Turnstile site key updated")}
            >
              Save site key
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[18px] glass-soft p-5">
        <h3 className="text-[15px] font-[700] mb-2">Environment status</h3>
        <p className="text-[12px] text-[#99afda] mb-2">Read-only — managed via <span className="mono">wrangler secret put</span> / <span className="mono">[vars]</span> in wrangler.toml. Values are never shown, only whether they're set.</p>
        <StatusRow label="TURNSTILE_SECRET_KEY" ok={env.turnstileSecretConfigured} hint={env.turnstileSecretConfigured ? "configured" : "not set"} />
        <StatusRow label="RECAPTCHA_SECRET_KEY" ok={env.recaptchaSecretConfigured} hint={env.recaptchaSecretConfigured ? "configured" : "not set"} />
        <StatusRow label="ADMIN_EMAILS bootstrap" ok={env.adminEmailsConfigured} hint={env.adminEmailsConfigured ? "set" : "not set (use SQL to promote)"} />
        <StatusRow label="ALLOWED_ORIGIN" ok={env.allowedOrigin !== "*"} hint={env.allowedOrigin} />
        <StatusRow label="DATABASE_URL" ok hint="connected (you're seeing this)" />
      </section>
    </div>
  );
}
