import { useCallback, useEffect, useState } from "react";
import type { MarketplaceListing, MarketplaceInquiry, PublicIdea } from "../types";
import { backend } from "../services/backend";
import { useAuth } from "../context/AuthContext";
import { safeHttpUrl } from "../utils/urls";
import { GlassPanel } from "./ui/GlassPanel";

/**
 * Freelancer/team marketplace (S-018):
 * - Freelancers/teams create a listing (title, bio, skills, rate, availability).
 * - Signed-in users can send inquiries (min. 10 chars); owners read them in the Inbox tab.
 * - Public ideas are shown as "build this" opportunities with one-click clone.
 */
export function Marketplace({ onCloneIdea }: { onCloneIdea: (idea: PublicIdea) => Promise<void> }) {
  const { user, token } = useAuth();
  const [tab, setTab] = useState<"freelancers" | "ideas" | "inbox">("freelancers");
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [ideas, setIdeas] = useState<PublicIdea[]>([]);
  const [inbox, setInbox] = useState<MarketplaceInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [bio, setBio] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [rate, setRate] = useState("");
  const [availability, setAvailability] = useState("Open to projects");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const [inquiryFor, setInquiryFor] = useState<string | null>(null);
  const [inqMessage, setInqMessage] = useState("");
  const [inqContact, setInqContact] = useState("");
  const [inqBusy, setInqBusy] = useState(false);
  const [inqMsg, setInqMsg] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [l, i] = await Promise.all([backend.listMarketplace(token), backend.listPublicIdeas(token)]);
      setListings(l);
      setIdeas(i);
      if (token) {
        backend.getMyMarketplaceInquiries(token).then(setInbox).catch(() => setInbox([]));
      }
    } catch (e: any) {
      setError(e?.message || "Could not load the marketplace");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { refresh(); }, [refresh]);

  const mine = user ? listings.find((l) => l.userId === user.id) : undefined;
  useEffect(() => {
    if (mine && !saving) {
      setTitle(mine.title);
      setBio(mine.bio);
      setSkillsText(mine.skills.join(", "));
      setRate(mine.rate ?? "");
      setAvailability(mine.availability);
      setWebsiteUrl(mine.websiteUrl ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine?.id]);

  const saveListing = async () => {
    if (!token) return;
    setSaving(true);
    setSavedMsg("");
    setError("");
    try {
      await backend.createMarketplaceListing(token, {
        title: title.trim(),
        bio: bio.trim(),
        skills: skillsText.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20),
        rate: rate.trim() || undefined,
        availability: availability.trim() || "Open to projects",
        websiteUrl: websiteUrl.trim() || undefined,
      });
      setSavedMsg("Listing saved — it now appears above.");
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Could not save your listing");
    } finally {
      setSaving(false);
    }
  };

  const sendInquiry = async (listingId: string) => {
    if (!token) return;
    if (inqMessage.trim().length < 10) { setInqMsg("Please write at least 10 characters."); return; }
    setInqBusy(true);
    setInqMsg("");
    try {
      await backend.sendMarketplaceInquiry(token, listingId, inqMessage.trim(), inqContact.trim() || undefined);
      setInqMsg("Inquiry sent ✓");
      setInqMessage("");
      setInqContact("");
      setInquiryFor(null);
    } catch (e: any) {
      setInqMsg(e?.message || "Could not send inquiry");
    } finally {
      setInqBusy(false);
    }
  };

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      onClick={() => setTab(id)}
      className={`px-4 py-[8px] rounded-full text-[13px] font-[600] transition ${
        tab === id ? "bg-[#dcefff] text-[#0d2538]" : "glass-soft text-[#c5daf0] hover:bg-white/[.05]"
      }`}
    >
      {label}
    </button>
  );

  const inputCls = "w-full rounded-[12px] glass-soft px-3 py-[9px] text-[13.5px] outline-none placeholder-[#7d91bc] focus:border-sky-400";

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[22px] font-[700] glow-text">Marketplace</div>
        <div className="text-[13px] text-[#99afda]">
          Freelancers and teams offering to build your idea — and public ideas looking for a builder.
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabBtn("freelancers", "👥 Freelancers & teams")}
        {tabBtn("ideas", "💡 Ideas seeking a builder")}
        {tab === "inbox" || inbox.length > 0 ? tabBtn("inbox", `📥 Inbox (${inbox.length})`) : null}
        {user && tab !== "inbox" && !inbox.length ? tabBtn("inbox", "📥 Inbox") : null}
      </div>

      {error && <div className="rounded-[12px] bg-red-500/10 px-4 py-3 text-[13px] text-[#ff9ba0]">{error}</div>}
      {inqMsg && <div className="rounded-[12px] bg-[#80ffd0]/10 px-4 py-3 text-[13px] text-[#80ffd0]">{inqMsg}</div>}

      {loading ? (
        <GlassPanel className="p-10 text-center text-[13.5px] text-[#8ea5cf]">Loading marketplace…</GlassPanel>
      ) : tab === "freelancers" ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {listings.map((l) => {
              const site = safeHttpUrl(l.websiteUrl);
              const isMine = !!user && l.userId === user.id;
              return (
                <GlassPanel key={l.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[15px] font-[700]">{l.title}</div>
                      <div className="text-[12px] text-[#8ea5cf]">by {l.displayName || l.username}{isMine ? " · you" : ""}</div>
                    </div>
                    {l.rate && <span className="rounded-full bg-[#b0ffe9] px-2 py-[2px] text-[11px] font-[700] text-[#053529]">{l.rate}</span>}
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#a9bedf]">{l.bio}</p>
                  {!!l.skills.length && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {l.skills.map((s) => (
                        <span key={s} className="rounded-full bg-white/[.07] px-2 py-[2px] text-[11px] text-[#b9d4ff]">{s}</span>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between text-[12px] text-[#8ea5cf]">
                    <span>{l.availability}</span>
                    {site && (
                      <a href={site} target="_blank" rel="noreferrer" className="text-[#8ecbff] hover:underline">Website ↗</a>
                    )}
                  </div>
                  {!isMine && (
                    <div className="mt-4">
                      {inquiryFor === l.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={inqMessage}
                            onChange={(e) => setInqMessage(e.target.value)}
                            rows={3}
                            placeholder="Tell them about your idea (min. 10 characters)…"
                            className={`${inputCls} resize-y`}
                            aria-label="Inquiry message"
                          />
                          <input
                            value={inqContact}
                            onChange={(e) => setInqContact(e.target.value)}
                            placeholder="How to reach you (email/handle) — optional"
                            className={inputCls}
                            aria-label="Contact"
                          />
                          <div className="flex gap-2">
                            <button onClick={() => void sendInquiry(l.id)} disabled={inqBusy} className="rounded-full bg-[#cffff8] px-4 py-[8px] text-[12.5px] font-[650] text-[#06271f] disabled:opacity-50">
                              {inqBusy ? "Sending…" : "Send inquiry"}
                            </button>
                            <button onClick={() => setInquiryFor(null)} className="rounded-full glass-soft px-4 py-[8px] text-[12.5px]">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => { if (!user) { setError("Sign in to send an inquiry."); return; } setInquiryFor(l.id); }}
                          className="rounded-full glass-soft px-4 py-[8px] text-[12.5px] font-[600] hover:bg-white/[.06]"
                        >
                          Send inquiry
                        </button>
                      )}
                    </div>
                  )}
                </GlassPanel>
              );
            })}
            {!listings.length && (
              <GlassPanel className="p-8 text-center text-[13.5px] text-[#8ea5cf] md:col-span-2">
                No listings yet — be the first below.
              </GlassPanel>
            )}
          </div>

          {user ? (
            <GlassPanel className="p-5 space-y-3">
              <div className="text-[15px] font-[700]">{mine ? "Edit your listing" : "Create your listing"}</div>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title — e.g. Full-stack product builder (React + Node)" className={inputCls} maxLength={120} aria-label="Listing title" />
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="What do you build? Results, stack, process…" className={`${inputCls} resize-y`} maxLength={2000} aria-label="Listing bio" />
              <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Skills, comma-separated — React, Postgres, Stripe…" className={inputCls} aria-label="Skills" />
              <div className="grid gap-3 md:grid-cols-3">
                <input value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Rate — e.g. from €60/h" className={inputCls} maxLength={80} aria-label="Rate" />
                <input value={availability} onChange={(e) => setAvailability(e.target.value)} placeholder="Availability" className={inputCls} maxLength={80} aria-label="Availability" />
                <input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="Website URL (https://…)" className={inputCls} aria-label="Website URL" />
              </div>
              {savedMsg && <div className="text-[12.5px] text-[#80ffd0]">{savedMsg}</div>}
              <button onClick={() => void saveListing()} disabled={saving || !title.trim() || !bio.trim()} className="rounded-full bg-gradient-to-r from-[#bde3ff] to-[#ffd8f7] px-5 py-[10px] text-[13px] font-[650] text-[#142132] disabled:opacity-40">
                {saving ? "Saving…" : mine ? "Save listing" : "Publish listing"}
              </button>
            </GlassPanel>
          ) : (
            <GlassPanel className="p-6 text-center text-[13.5px] text-[#8ea5cf]">Sign in to create a listing or send an inquiry.</GlassPanel>
          )}
        </>
      ) : tab === "ideas" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {ideas.map((i) => (
            <GlassPanel key={i.id} className="p-5">
              <div className="text-[15px] font-[700]">{i.projectName || i.name}</div>
              <p className="mt-1 text-[13px] text-[#a9bedf]">{i.oneLiner || "—"}</p>
              {!!i.tags.length && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {i.tags.map((t) => (
                    <span key={t} className="rounded-full bg-[#e9f7ff] px-2 py-[2px] text-[11px] text-[#0e2837]">{t}</span>
                  ))}
                </div>
              )}
              <div className="mt-1 text-[12px] text-[#8ea5cf]">by {i.authorName} · {i.projectType}</div>
              <button
                onClick={() => void onCloneIdea(i)}
                className="mt-4 rounded-full bg-[#cffff8] px-4 py-[8px] text-[12.5px] font-[650] text-[#06271f]"
              >
                Clone as my starting point
              </button>
            </GlassPanel>
          ))}
          {!ideas.length && (
            <GlassPanel className="p-8 text-center text-[13.5px] text-[#8ea5cf] md:col-span-2">
              No public ideas yet. Publish one from the Builder or Share dialog and it will appear here as a build opportunity.
            </GlassPanel>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {!user && <GlassPanel className="p-8 text-center text-[13.5px] text-[#8ea5cf]">Sign in to see your inbox.</GlassPanel>}
          {user && !inbox.length && (
            <GlassPanel className="p-8 text-center text-[13.5px] text-[#8ea5cf]">
              No inquiries yet. {mine ? "They'll appear here when someone contacts your listing." : "Create a listing in the Freelancers tab first."}
            </GlassPanel>
          )}
          {inbox.map((inq) => (
            <GlassPanel key={inq.id} className="p-5">
              <div className="text-[13px] text-[#8ea5cf]">
                <strong className="text-[#d7e5ff]">{inq.fromUsername}</strong> → {inq.listingTitle || "your listing"} ·{" "}
                {new Date(inq.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
              </div>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#c3d5f2]">{inq.message}</p>
              {inq.contact && <div className="mt-2 text-[12.5px] text-[#8ecbff]">Contact: {inq.contact}</div>}
            </GlassPanel>
          ))}
        </div>
      )}
    </div>
  );
}
