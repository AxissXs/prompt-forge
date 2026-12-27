import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { backend } from "../services/backend";
import { classNames } from "../utils/classNames";
import { validateRegister } from "../utils/validation";
import { ConfirmButton } from "./ui/ConfirmButton";
import type { MyContent, PromptTemplate, Session } from "../types";

type Props = {
  localSessions: Session[];
  localTemplates: PromptTemplate[];
  onOpenIdea: (clientId: string) => void;
  onEditTemplate: (clientId: string) => void;
  onLocalDeleted: (kind: "idea" | "template", clientId: string) => void;
};

const TYPE_LABELS: Record<string, string> = {
  webapp: "Web App", saas: "SaaS", mobile: "Mobile", api: "API", extension: "Extension", "ai-agent": "AI Agent",
};

function fmtDate(ts: number): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function StatCard({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-[18px] glass-soft p-4">
      <div className="text-[11px] tracking-widest text-[#90a8d7] mono uppercase">{label}</div>
      <div className="text-[26px] font-[700] mt-1 leading-none">{value}</div>
      {sub && <div className="text-[11.5px] text-[#7288b1] mt-1.5">{sub}</div>}
    </div>
  );
}

function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "warn" }) {
  return (
    <span
      className={classNames(
        "inline-flex items-center rounded-full px-2 py-[2px] text-[10.5px] font-[600]",
        tone === "good" && "bg-emerald-400/15 text-emerald-200",
        tone === "warn" && "bg-amber-400/15 text-amber-200",
        tone === "neutral" && "bg-white/[.07] text-[#b9cdf2]",
      )}
    >
      {children}
    </span>
  );
}

const smallBtn =
  "px-3 py-[6px] rounded-full text-[12px] font-[600] glass-soft hover:bg-white/[.09] transition disabled:opacity-40 disabled:pointer-events-none";
const dangerBtn =
  "px-3 py-[6px] rounded-full text-[12px] font-[600] bg-red-500/15 text-[#ffb3ba] hover:bg-red-500/25 transition disabled:opacity-40 disabled:pointer-events-none";

const inputCls =
  "w-full rounded-[12px] glass-soft px-4 py-[11px] text-[14px] outline-none text-[#eaf2ff] placeholder-[#8d9ec3] focus:ring-sky";

export function Dashboard({ localSessions, localTemplates, onOpenIdea, onEditTemplate, onLocalDeleted }: Props) {
  const { user, token, logout } = useAuth();
  const [content, setContent] = useState<MyContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [notice, setNotice] = useState("");

  // Account security forms
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const refresh = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      setContent(await backend.getMyContent(token));
    } catch (e: any) {
      setError(e?.message || "Failed to load your dashboard");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!user) {
    return <div className="rounded-[18px] glass-soft p-6 text-[13px] text-[#99afda]">Sign in to see your dashboard.</div>;
  }

  const localTemplateById = new Map(localTemplates.map((t) => [t.id, t]));
  const localSessionById = new Map(localSessions.map((s) => [s.id, s]));

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const toggleTemplatePublish = async (clientId: string, isPublic: boolean) => {
    if (!token) return;
    const key = `tpl:${clientId}`;
    setBusyKey(key);
    try {
      if (isPublic) {
        await backend.unpublishTemplate(token, clientId);
        flash("Template unpublished");
      } else {
        const tpl = localTemplateById.get(clientId);
        if (!tpl) throw new Error("This template isn't on this device, so it can't be published from here");
        await backend.publishTemplate(token, tpl);
        flash("Template published to Explore");
      }
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setBusyKey("");
    }
  };

  const toggleIdeaPublish = async (clientId: string, isPublic: boolean) => {
    if (!token) return;
    const key = `idea:${clientId}`;
    setBusyKey(key);
    try {
      if (isPublic) {
        await backend.unpublishIdea(token, clientId);
        flash("Idea unpublished");
      } else {
        const session = localSessionById.get(clientId);
        if (!session) throw new Error("This idea isn't on this device, so it can't be published from here");
        // Tags come from the dashboard row (loaded via /api/me); platformTarget is NOT tags.
        const row = content?.ideas.find((i) => i.clientId === clientId);
        await backend.publishIdea(token, session, row?.tags ?? []);
        flash("Idea published to Explore");
      }
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setBusyKey("");
    }
  };

  const deleteTemplate = async (clientId: string) => {
    if (!token) return;
    setBusyKey(`tpl-del:${clientId}`);
    try {
      await backend.deleteMyTemplate(token, clientId);
      onLocalDeleted("template", clientId);
      flash("Template deleted");
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setBusyKey("");
    }
  };

  const deleteIdea = async (clientId: string) => {
    if (!token) return;
    setBusyKey(`idea-del:${clientId}`);
    try {
      await backend.deleteMyIdea(token, clientId);
      onLocalDeleted("idea", clientId);
      flash("Idea deleted");
      await refresh();
    } catch (e: any) {
      setError(e?.message || "Something went wrong");
    } finally {
      setBusyKey("");
    }
  };

  const submitPassword = async () => {
    setPwError("");
    if (newPw !== confirmPw) {
      setPwError("New passwords don't match");
      return;
    }
    // Reuse the registration password policy (8+ chars, letter + number).
    const policyError = validateRegister({ email: "a@b.co", username: "valid_name", password: newPw });
    if (policyError) {
      setPwError(policyError);
      return;
    }
    if (!token) return;
    setPwBusy(true);
    try {
      await backend.changePassword(token, curPw, newPw);
      setCurPw(""); setNewPw(""); setConfirmPw("");
      flash("Password changed — other sessions were signed out");
    } catch (e: any) {
      setPwError(e?.message || "Something went wrong");
    } finally {
      setPwBusy(false);
    }
  };

  const submitDeleteAccount = async () => {
    if (!token) return;
    setDeleteError("");
    try {
      await backend.deleteAccount(token, deletePw);
      logout();
    } catch (e: any) {
      setDeleteError(e?.message || "Something went wrong");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-[700]">Your dashboard</h2>
          <p className="text-[12.5px] text-[#99afda] mt-0.5">
            @{user.username}
            {user.role === "admin" && <span className="ml-2"><Badge tone="good">Admin</Badge></span>}
            {" "}· member since {fmtDate(user.createdAt)}
          </p>
        </div>
        <button type="button" onClick={() => void refresh()} className={smallBtn}>↻ Refresh</button>
      </div>

      {notice && (
        <div className="text-[12.5px] text-emerald-200 bg-emerald-500/10 rounded-[10px] px-3 py-2">{notice}</div>
      )}
      {error && (
        <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{error}</div>
      )}

      {loading && !content ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-[18px] glass-soft p-4 animate-pulse h-[92px]" />
          ))}
        </div>
      ) : content ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard label="Templates" value={content.stats.templates} sub={`${content.stats.publicTemplates} public`} />
            <StatCard label="Ideas" value={content.stats.ideas} sub={`${content.stats.publicIdeas} public`} />
            <StatCard label="Likes received" value={content.stats.likesReceived} />
            <StatCard label="Template uses" value={content.stats.usesReceived} />
          </div>

          <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-[18px] glass-soft p-5">
            <h3 className="text-[15px] font-[700] mb-3">My templates</h3>
            {content.templates.length === 0 ? (
              <p className="text-[13px] text-[#99afda]">No templates yet — create one in the Prompt Studio.</p>
            ) : (
              <div className="space-y-2">
                {content.templates.map((t) => {
                  const hasLocal = localTemplateById.has(t.clientId);
                  return (
                    <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-white/[.03] px-3.5 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-[600] truncate">{t.name}</div>
                        <div className="text-[11.5px] text-[#7288b1]">
                          {TYPE_LABELS[t.projectType] ?? t.projectType} · updated {fmtDate(t.updatedAt)} · ♥ {t.likes} · used {t.uses}x
                        </div>
                      </div>
                      {t.isPublic ? <Badge tone="good">Public</Badge> : <Badge>Private</Badge>}
                      <button
                        type="button" className={smallBtn} disabled={!hasLocal || busyKey === `tpl:${t.clientId}`}
                        title={hasLocal ? "Edit in Prompt Studio" : "Not on this device"}
                        onClick={() => onEditTemplate(t.clientId)}
                      >
                        Edit
                      </button>
                      {t.isPublic ? (
                        <button
                          type="button" className={smallBtn} disabled={busyKey === `tpl:${t.clientId}`}
                          onClick={() => void toggleTemplatePublish(t.clientId, t.isPublic)}
                        >
                          Unpublish
                        </button>
                      ) : (
                        <ConfirmButton
                          label="Publish" confirmLabel="Confirm publish?"
                          className={smallBtn} disabled={busyKey === `tpl:${t.clientId}`}
                          onConfirm={() => void toggleTemplatePublish(t.clientId, false)}
                        />
                      )}
                      <ConfirmButton
                        label="Delete" confirmLabel="Confirm delete"
                        onConfirm={() => void deleteTemplate(t.clientId)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-[18px] glass-soft p-5">
            <h3 className="text-[15px] font-[700] mb-3">My ideas</h3>
            {content.ideas.length === 0 ? (
              <p className="text-[13px] text-[#99afda]">No ideas yet — start one in the Idea Builder.</p>
            ) : (
              <div className="space-y-2">
                {content.ideas.map((idea) => {
                  const hasLocal = localSessionById.has(idea.clientId);
                  return (
                    <div key={idea.id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-white/[.03] px-3.5 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-[600] truncate">{idea.projectName}</div>
                        <div className="text-[11.5px] text-[#7288b1]">
                          {TYPE_LABELS[idea.projectType] ?? idea.projectType} · updated {fmtDate(idea.updatedAt)} · ♥ {idea.likes}
                        </div>
                      </div>
                      {idea.isPublic ? <Badge tone="good">Public</Badge> : <Badge>Private</Badge>}
                      <button
                        type="button" className={smallBtn} disabled={!hasLocal}
                        title={hasLocal ? "Open in Idea Builder" : "Not on this device"}
                        onClick={() => onOpenIdea(idea.clientId)}
                      >
                        Open
                      </button>
                      {idea.isPublic ? (
                        <button
                          type="button" className={smallBtn} disabled={busyKey === `idea:${idea.clientId}`}
                          onClick={() => void toggleIdeaPublish(idea.clientId, idea.isPublic)}
                        >
                          Unpublish
                        </button>
                      ) : (
                        <ConfirmButton
                          label="Publish" confirmLabel="Confirm publish?"
                          className={smallBtn} disabled={busyKey === `idea:${idea.clientId}`}
                          onConfirm={() => void toggleIdeaPublish(idea.clientId, false)}
                        />
                      )}
                      <ConfirmButton
                        label="Delete" confirmLabel="Confirm delete"
                        onConfirm={() => void deleteIdea(idea.clientId)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11.5px] text-[#7288b1] mt-3">
              Ideas and templates are synced from this browser — items created on another device show here but must be opened there first.
            </p>
          </motion.section>

          <div className="grid md:grid-cols-2 gap-5">
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-[18px] glass-soft p-5">
              <h3 className="text-[15px] font-[700] mb-1">Change password</h3>
              <p className="text-[12px] text-[#99afda] mb-3">Other sessions will be signed out after the change.</p>
              <form
                className="space-y-2.5"
                onSubmit={(e) => { e.preventDefault(); if (!pwBusy) void submitPassword(); }}
              >
                <input type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} placeholder="Current password"
                  autoComplete="current-password" aria-label="Current password" className={inputCls} />
                <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="New password (8+ chars, letter + number)"
                  autoComplete="new-password" aria-label="New password" className={inputCls} />
                <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="Confirm new password"
                  autoComplete="new-password" aria-label="Confirm new password" className={inputCls} />
                {pwError && <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{pwError}</div>}
                <button type="submit" disabled={pwBusy || !curPw || !newPw || !confirmPw}
                  className="px-4 py-[9px] rounded-full bg-[#dff3ff] text-[#0d2436] text-[13px] font-[650] disabled:opacity-40 hover:translate-y-[-1px] transition">
                  {pwBusy ? "Changing…" : "Change password"}
                </button>
              </form>
            </motion.section>

            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-[18px] glass-soft p-5 border-red-400/20">
              <h3 className="text-[15px] font-[700] text-[#ffb3ba] mb-1">Delete account</h3>
              <p className="text-[12px] text-[#99afda] mb-3">
                Permanently removes your account, templates, ideas, shares and likes. This can't be undone.
              </p>
              <div className="space-y-2.5">
                <input type="password" value={deletePw} onChange={(e) => setDeletePw(e.target.value)} placeholder="Your password"
                  autoComplete="current-password" aria-label="Your password" className={inputCls} />
                {deleteError && <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{deleteError}</div>}
                <ConfirmButton
                  label="Delete my account" confirmLabel="Really delete everything?"
                  className={classNames(dangerBtn, "px-4 py-[9px]")}
                  onConfirm={() => void submitDeleteAccount()}
                />
                <span className="block text-[11px] text-[#7288b1]">Enter your password first — the button arms for 3 seconds after a click (click again to confirm).</span>
              </div>
            </motion.section>
          </div>
        </>
      ) : null}
    </div>
  );
}
