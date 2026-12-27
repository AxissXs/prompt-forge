import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { backend } from "../services/backend";
import { useAuth } from "../context/AuthContext";
import { safeAvatarUrl, safeHttpUrl } from "../utils/urls";
import { SOCIAL_PLATFORMS, validateSocialLink, normalizePlatform } from "../utils/socialLinks";
import { gravatarUrl } from "../utils/md5";
import { Toggle } from "./ui/Toggle";

type SocialEntry = { platform: string; url: string };

export function ProfileEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, token, applyUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [websiteUrl, setWebsiteUrl] = useState(user?.websiteUrl || "");
  const [socialLinks, setSocialLinks] = useState<SocialEntry[]>(user?.socialLinks || []);
  const [dataOptOut, setDataOptOut] = useState(user?.dataOptOut ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (open && user) {
      setDisplayName(user.displayName || "");
      setAvatarUrl(user.avatarUrl || "");
      setWebsiteUrl(user.websiteUrl || "");
      setSocialLinks(user.socialLinks || []);
      setDataOptOut(user.dataOptOut ?? false);
      setError("");
      setSaved(false);
    }
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const customAvatar = safeAvatarUrl(avatarUrl);
  const gravatar = !avatarUrl.trim() ? gravatarUrl(user?.email, 160) : undefined;
  const avatarPreview = customAvatar ?? gravatar;

  const websiteError =
    websiteUrl.trim() && !safeHttpUrl(websiteUrl) ? "Website must be an http(s) URL." : "";

  // Existing invalid links are flagged immediately; partially-filled rows
  // show their error too. Fully-empty rows are ignored (dropped on save).
  const socialErrors = socialLinks.map((s) =>
    s.platform.trim() || s.url.trim() ? validateSocialLink(s.platform, s.url) : null,
  );
  const hasSocialError = socialErrors.some(Boolean);

  const addSocial = () => setSocialLinks([...socialLinks, { platform: "github", url: "" }]);

  const updateSocial = (idx: number, field: keyof SocialEntry, value: string) => {
    const next = [...socialLinks];
    next[idx] = { ...next[idx], [field]: value };
    setSocialLinks(next);
  };

  const removeSocial = (idx: number) => setSocialLinks(socialLinks.filter((_, i) => i !== idx));

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      if (websiteError) throw new Error(websiteError);
      const firstSocialError = socialErrors.find(Boolean);
      if (firstSocialError) throw new Error(firstSocialError);
      const filtered = socialLinks
        .filter((s) => s.platform.trim() && s.url.trim())
        .map((s) => ({ platform: normalizePlatform(s.platform), url: s.url.trim() }));
      // Send "" (not undefined) for cleared fields so they can be removed;
      // undefined would mean "leave unchanged".
      const updated = await backend.updateProfile(token!, {
        displayName: displayName.trim(),
        avatarUrl: avatarUrl.trim(),
        websiteUrl: websiteUrl.trim(),
        socialLinks: filtered,
        dataOptOut,
      });
      applyUser(updated);
      setSaved(true);
      setTimeout(() => onClose(), 1200);
    } catch (e: any) {
      setError(e.message || "Failed to save profile");
    } finally {
      setBusy(false);
    }
  };

  const fieldCls = "w-full rounded-[12px] glass-soft px-3 py-[10px] text-[14px] outline-none text-[#eaf2ff] placeholder-[#8d9ec3]";
  const socialFieldCls = "w-full rounded-[10px] glass-soft px-3 py-[8px] text-[12px] outline-none text-[#eaf2ff] placeholder-[#8d9ec3]";

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[500px] glass-strong rounded-[22px] overflow-y-auto max-h-[90vh]"
      >
        <div className="px-6 pt-5 pb-4 border-b border-white/[.08] flex items-center justify-between">
          <div>
            <div className="text-[17px] font-[700]">Edit Profile</div>
            <div className="text-[12px] text-[#99afda]">@{user?.username}</div>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-[10px] glass-soft flex items-center justify-center text-[#99afda] hover:text-white text-[16px]">×</button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Avatar preview: custom URL wins, otherwise Gravatar from the account email */}
          {avatarPreview && (
            <div className="flex flex-col items-center gap-1.5 mb-2">
              <img
                src={avatarPreview}
                alt="avatar"
                className="w-20 h-20 rounded-full object-cover border-2 border-white/[.15]"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
              {!customAvatar && (
                <div className="text-[11px] text-[#7d91bc]">Gravatar from your account email — add an Avatar URL below to override.</div>
              )}
            </div>
          )}

          <div>
            <div className="text-[12px] text-[#c9d6f3] font-[500] mb-1">Display name</div>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)}
              className={fieldCls} placeholder="Your display name" />
          </div>

          <div>
            <div className="text-[12px] text-[#c9d6f3] font-[500] mb-1">Avatar URL</div>
            <input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)}
              className={fieldCls} placeholder="https://example.com/avatar.jpg (empty = Gravatar)" />
          </div>

          <div>
            <div className="text-[12px] text-[#c9d6f3] font-[500] mb-1">Website</div>
            <input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)}
              className={fieldCls} placeholder="https://example.com" />
            {websiteError && <div className="mt-1 text-[11.5px] text-[#ff9ba0]">{websiteError}</div>}
          </div>

          {/* Social links — known platforms only, URL host must match the platform */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="text-[12px] text-[#c9d6f3] font-[500]">Social links</div>
              <button onClick={addSocial} className="text-[11px] px-3 py-[5px] rounded-full glass-soft hover:bg-white/[.06]">+ Add</button>
            </div>
            <div className="space-y-2">
              {socialLinks.map((sl, idx) => (
                <div key={idx}>
                  <div className="flex gap-2 items-start">
                    <select
                      value={normalizePlatform(sl.platform)}
                      onChange={(e) => updateSocial(idx, "platform", e.target.value)}
                      className={`${socialFieldCls} flex-1 appearance-none`}
                      aria-label="Social platform"
                    >
                      <option value="" className="text-black">Choose platform…</option>
                      {SOCIAL_PLATFORMS.map((p) => (
                        <option key={p.id} value={p.id} className="text-black">{p.label}</option>
                      ))}
                      {sl.platform && !SOCIAL_PLATFORMS.some((p) => p.id === normalizePlatform(sl.platform)) && (
                        <option value={normalizePlatform(sl.platform)} className="text-black">{sl.platform} (invalid)</option>
                      )}
                    </select>
                    <input
                      value={sl.url}
                      onChange={(e) => updateSocial(idx, "url", e.target.value)}
                      className={`${socialFieldCls} flex-1 ${socialErrors[idx] ? "border-red-400/60" : ""}`}
                      placeholder="https://github.com/you"
                      aria-label="Social profile URL"
                    />
                    <button onClick={() => removeSocial(idx)} aria-label="Remove social link" className="text-[#ff9ba0] hover:text-[#ff6b6b] text-[14px] px-1 py-[8px]">×</button>
                  </div>
                  {socialErrors[idx] && <div className="mt-1 text-[11.5px] text-[#ff9ba0]">{socialErrors[idx]}</div>}
                </div>
              ))}
              {!socialLinks.length && (
                <div className="text-[12px] text-[#7d91bc]">No social links yet — add one with “+ Add”.</div>
              )}
            </div>
          </div>

          {/* Data-usage opt-out */}
          <div className="rounded-[12px] bg-white/[.03] px-3.5 py-3">
            <Toggle checked={!dataOptOut} onChange={(v) => setDataOptOut(!v)} label="Use my data for analytics & tuning" />
            <div className="mt-1.5 text-[11.5px] leading-relaxed text-[#7d91bc]">
              Off = opted out: your ideas/templates are still saved and synced for your own access, but excluded from
              analytics/tuning use. See the <a href="#/privacy" className="text-[#8ecbff] hover:underline">privacy policy</a>.
            </div>
          </div>

          {error && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{error}</motion.div>}
          {saved && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-[12.5px] text-[#80ffd0] bg-green-500/10 rounded-[10px] px-3 py-2">Profile saved!</motion.div>}

          <button onClick={save} disabled={busy || hasSocialError || !!websiteError}
            className="w-full px-5 py-[12px] rounded-[14px] bg-gradient-to-r from-[#bde3ff] to-[#ffd8f7] text-[#142132] text-[14px] font-[650] disabled:opacity-40 hover:translate-y-[-1px] transition">
            {busy ? "Saving…" : "Save profile"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
