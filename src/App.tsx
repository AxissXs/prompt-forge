import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { FormData, ProjectType, Session, PromptTemplate } from "./types";
import { DEFAULT_TEMPLATES } from "./constants/templates";
import { uid } from "./utils/uid";
import { classNames } from "./utils/classNames";
import { buildPrompt } from "./utils/buildPrompt";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { GlassPanel } from "./components/ui/GlassPanel";
import { StepVision } from "./components/steps/StepVision";
import { StepStrategy } from "./components/steps/StepStrategy";
import { StepAudience } from "./components/steps/StepAudience";
import { StepBrand } from "./components/steps/StepBrand";
import { StepFeatures } from "./components/steps/StepFeatures";
import { StepTech } from "./components/steps/StepTech";
import { StepData } from "./components/steps/StepData";
import { StepBusiness } from "./components/steps/StepBusiness";
import { StepDelivery } from "./components/steps/StepDelivery";
import { LiveBrief } from "./components/LiveBrief";
import { PromptStudio } from "./components/PromptStudio";
import { Explore } from "./components/Explore";
import { AuthModal } from "./components/auth/AuthModal";
import { ShareDialog } from "./components/ShareDialog";
import { SharedView } from "./components/SharedView";
import { ProfileEditor } from "./components/ProfileEditor";
import { ProfilePage } from "./components/ProfilePage";
import { Dashboard } from "./components/Dashboard";
import { AdminPage } from "./components/admin/AdminPage";
import { useAuth } from "./context/AuthContext";
import { backend } from "./services/backend";
import { freshFormData, normalizeFormData } from "./utils/normalize";
import { copyText } from "./utils/clipboard";
import { downloadText } from "./utils/download";
import { safeAvatarUrl } from "./utils/urls";
import { gravatarUrl } from "./utils/md5";
import { buildCaseReport, buildCaseReportHtml } from "./utils/report";
import { createTranslator, loadLang, saveLang, type Lang } from "./i18n";
import { PrivacyPage } from "./components/PrivacyPage";
import { GuidePage } from "./components/GuidePage";
import { Marketplace } from "./components/Marketplace";
import { AIStudio } from "./components/AIStudio";
import { Logo } from "./components/ui/Logo";
import { ConfirmButton } from "./components/ui/ConfirmButton";
import type { PublicTemplate, PublicIdea } from "./types";

/* ===========================
   Built-in templates → PromptTemplate[]
   =========================== */
function builtInTemplates(): PromptTemplate[] {
  return (Object.keys(DEFAULT_TEMPLATES) as ProjectType[]).map((pt) => ({
    id: `builtin-${pt}`,
    name: `Default ${pt.toUpperCase()} template`,
    content: DEFAULT_TEMPLATES[pt],
    projectType: pt,
    createdAt: 0,
    updatedAt: 0,
  }));
}

type View = "builder" | "studio" | "explore" | "dashboard" | "admin" | "marketplace" | "ai";

/** Top-nav button with a shared-layout active pill (framer-motion). */
function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={classNames(
        "relative px-4 py-[8px] rounded-full text-[13px] font-[600] transition-colors duration-200 flex items-center gap-1",
        active ? "text-[#0d2436]" : "text-[#c5d8f5] hover:text-white",
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-pill"
          className="absolute inset-0 rounded-full bg-[#dff3ff] shadow-[0_0_18px_rgba(140,205,255,.22)]"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-1">{children}</span>
    </button>
  );
}

export default function App() {
  const { user, token, logout } = useAuth();
  const [view, setView] = useState<View>("builder");
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [view]);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [shareSession, setShareSession] = useState<Session | null>(null);
  const [sharedToken, setSharedToken] = useState<string | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideSlug, setGuideSlug] = useState<string | null>(null);
  const [lang, setLangState] = useState<Lang>(() => loadLang());
  const t = useMemo(() => createTranslator(lang), [lang]);
  const setLang = (l: Lang) => { setLangState(l); saveLang(l); };
  const [ideaTags, setIdeaTags] = useState<string[]>([]);
  const [sessions, setSessions] = useLocalStorage<Session[]>(
    "promptforge_sessions_v3",
    [],
  );
  const [activeId, setActiveId] = useLocalStorage<string>(
    "promptforge_active_v3",
    "",
  );
  const [form, setForm] = useState<FormData>(() => freshFormData());
  const [stepIdx, setStepIdx] = useState(0);
  const [importError, setImportError] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  // Latest-value refs so session switches / tab close can flush the
  // debounced autosave synchronously instead of losing the last edit.
  const formRef = useRef(form);
  const activeRef = useRef(activeId);
  const sessionsRef = useRef(sessions);
  useEffect(() => {
    formRef.current = form;
    activeRef.current = activeId;
    sessionsRef.current = sessions;
  });

  const flushSave = () => {
    const f = formRef.current;
    const id = activeRef.current;
    if (!id) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, updatedAt: Date.now(), data: f, name: f.vision.projectName || s.name || "Untitled" }
          : s,
      ),
    );
  };

  useEffect(() => {
    const onUnload = () => {
      try {
        const f = formRef.current;
        const cur = sessionsRef.current.map((s) =>
          s.id === activeRef.current
            ? { ...s, updatedAt: Date.now(), data: f, name: f.vision.projectName || s.name || "Untitled" }
            : s,
        );
        localStorage.setItem("promptforge_sessions_v3", JSON.stringify(cur));
      } catch { /* ignore */ }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  // Custom templates (stored in LS), merged with built-ins on read
  const [customTemplates, setCustomTemplates] = useLocalStorage<
    PromptTemplate[]
  >("promptforge_custom_templates_v1", []);

  // Merged list: custom first, then built-ins (for listing & picking)
  const allTemplates = useMemo(() => {
    const builtins = builtInTemplates();
    // If a custom template has same id as builtin, custom wins
    const customIds = new Set(customTemplates.map((t) => t.id));
    return [
      ...customTemplates,
      ...builtins.filter((b) => !customIds.has(b.id)),
    ];
  }, [customTemplates]);

  // The Idea Builder picks a template to generate the prompt
  const [genTemplateId, setGenTemplateId] = useState<string>("builtin-webapp");
  const [showSessions, setShowSessions] = useState(true);
  const [copied, setCopied] = useState(false);

  // ─── bootstrap session ───
  useEffect(() => {
    if (sessions.length === 0) {
      const s: Session = {
        id: uid(),
        name: "Untitled 1",
        updatedAt: Date.now(),
        data: freshFormData(),
      };
      setSessions([s]);
      setActiveId(s.id);
      setForm(s.data);
    } else {
      // Repair sessions stored by older versions before they reach the UI.
      const repaired = sessions.map((s) => ({ ...s, data: normalizeFormData(s.data) }));
      setSessions(repaired);
      const active = repaired.find((s) => s.id === activeId);
      if (active) {
        setForm(active.data);
      } else if (repaired[0]) {
        setActiveId(repaired[0].id);
        setForm(repaired[0].data);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── autosave ───
  useEffect(() => {
    if (!activeId) return;
    const t = setTimeout(() => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeId
            ? {
                ...s,
                updatedAt: Date.now(),
                data: form,
                name: form.vision.projectName || s.name || "Untitled",
              }
            : s,
        ),
      );
    }, 420);
    return () => clearTimeout(t);
  }, [form, activeId, setSessions]);

  // ─── updaters ───
  const update = <K extends keyof FormData>(
    section: K,
    patch: Partial<FormData[K]>,
  ) => setForm((f) => ({ ...f, [section]: { ...f[section], ...patch } }));
  const updateVision = (p: Partial<FormData["vision"]>) => update("vision", p);
  const updateStrategy = (p: Partial<FormData["strategy"]>) =>
    update("strategy", p);
  const updateAudience = (p: Partial<FormData["audience"]>) =>
    update("audience", p);
  const updateBrand = (p: Partial<FormData["brand"]>) => update("brand", p);
  const updateFeatures = (p: Partial<FormData["features"]>) =>
    update("features", p);
  const updateTech = (p: Partial<FormData["tech"]>) => update("tech", p);
  const updateData = (p: Partial<FormData["data"]>) => update("data", p);
  const updateBusiness = (p: Partial<FormData["business"]>) =>
    update("business", p);
  const updateDelivery = (p: Partial<FormData["delivery"]>) =>
    update("delivery", p);
  const updateMeta = (p: Partial<FormData["meta"]>) => update("meta", p);

  // ─── steps ───
  const steps = [
    { id: "vision", label: t("steps.vision"), sub: "Name • platform • pitch" },
    { id: "strategy", label: t("steps.strategy"), sub: "Framework-driven why" },
    { id: "audience", label: t("steps.audience"), sub: "Personas & markets" },
    { id: "brand", label: t("steps.brand"), sub: "Tone • palette • motion" },
    { id: "features", label: t("steps.features"), sub: "Scope & flows" },
    { id: "tech", label: t("steps.tech"), sub: "Stack picker" },
    { id: "data", label: t("steps.data"), sub: "Models • APIs • trust" },
    { id: "business", label: t("steps.business"), sub: "Monetization • GTM" },
    { id: "delivery", label: t("steps.delivery"), sub: "Docs • quality • meta" },
    { id: "generate", label: t("steps.generate"), sub: "Template → prompt" },
  ];

  // ─── completion ───
  const completion = useMemo(() => {
    let s = 0;
    if (form.vision.projectName) s += 8;
    if (form.vision.oneLiner.length > 14) s += 8;
    if (form.strategy.problem || form.strategy.lean_problem) s += 8;
    if (form.audience.primaryAudience) s += 7;
    if (form.features.coreFeatures.length > 0) s += 9;
    if (form.tech.frontend.length) s += 9;
    if (form.tech.backend.length) s += 7;
    if (form.tech.database.length) s += 7;
    if (form.business.monetization.length) s += 7;
    if (form.delivery.docs.length) s += 6;
    if (form.brand.colorPrimary) s += 5;
    if (form.data.dataModels) s += 7;
    if (form.meta.extraInstructions) s += 5;
    return Math.min(100, s);
  }, [form]);

  // Per-step completion (filled-field ratio per builder step).
  const stepProgress = useMemo(() => {
    const str = (v: string) => v.trim().length > 0;
    const pct = (checks: boolean[]) =>
      checks.length ? Math.round((checks.filter(Boolean).length / checks.length) * 100) : 0;
    const s = form.strategy;
    const strategyChecks =
      s.inputMode === "lean"
        ? [s.lean_problem, s.lean_solution, s.lean_uvp, s.lean_unfair, s.lean_channels, s.lean_metrics, s.lean_cost, s.lean_revenue].map(str)
        : s.inputMode === "bmc"
          ? [s.bmc_partners, s.bmc_activities, s.bmc_resources, s.bmc_value, s.bmc_relationships, s.bmc_channels, s.bmc_segments, s.bmc_cost, s.bmc_revenue].map(str)
          : s.inputMode === "jtbd"
            ? [s.jtbd_situation, s.jtbd_motivation, s.jtbd_outcome, s.jtbd_anxieties, s.jtbd_habits].map(str)
            : s.inputMode === "vp"
              ? [s.vp_jobs, s.vp_pains, s.vp_gains].map(str)
              : [s.problem, s.solution, s.goal, s.successMetrics].map(str);
    const techCats = Object.values(form.tech).filter((v): v is string[] => Array.isArray(v));
    return [
      pct([str(form.vision.projectName), str(form.vision.oneLiner), str(form.vision.elevatorPitch), str(form.vision.appCategory), str(form.vision.tagline), form.vision.platformTarget.length > 0]),
      pct(strategyChecks),
      pct([str(form.audience.primaryAudience), str(form.audience.secondaryAudience), form.audience.personas.length > 0, str(form.audience.geo), str(form.audience.ageRange), form.audience.languages.length > 0, form.audience.accessibilityNeeds.length > 0]),
      pct([str(form.brand.visualStyle), form.brand.brandTone.length > 0, str(form.brand.typographyVibe), str(form.brand.motionPersonality), str(form.brand.inspirationUrls), str(form.brand.logoDirection)]),
      pct([form.features.coreFeatures.some((f) => str(f.title)), str(form.features.userFlows), form.features.mustHaves.length > 0, form.features.niceToHaves.length > 0, str(form.features.outOfScope), form.features.adminFeatures.length > 0, str(form.features.permissions)]),
      pct(techCats.map((a) => a.length > 0)),
      pct([str(form.data.dataModels), form.data.thirdPartyApis.length > 0, form.data.compliance.length > 0, form.data.localization.length > 0, str(form.data.cachingStrategy), str(form.data.rateLimits)]),
      pct([form.business.monetization.length > 0, str(form.business.pricingTiers), form.business.gtmChannels.length > 0, str(form.business.competitors), str(form.business.differentiator), str(form.business.businessModel), str(form.business.tractionHypothesis), form.business.kpis.length > 0]),
      pct([form.delivery.docs.length > 0, str(form.delivery.repoStructure), form.delivery.qualityBars.length > 0, str(form.delivery.testingStrategy), str(form.delivery.performanceBudget), form.delivery.observability.length > 0, str(form.meta.extraInstructions)]),
      0,
    ];
  }, [form]);

  // ─── session actions ───
  const newSession = () => {
    flushSave();
    const data = freshFormData();
    const s: Session = {
      id: uid(),
      name: "Untitled " + (sessionsRef.current.length + 1),
      updatedAt: Date.now(),
      data,
    };
    setSessions((prev) => [s, ...prev]);
    setActiveId(s.id);
    setForm(data);
    setStepIdx(0);
    setView("builder");
  };

  // Dashboard helpers: open a locally-held idea in the builder, jump to the
  // studio for editing, and drop locally-held copies after server deletes.
  const openIdeaByClientId = (clientId: string) => {
    if (sessions.some((s) => s.id === clientId)) {
      setActiveId(clientId);
      setView("builder");
    }
  };
  const handleLocalDeleted = (kind: "idea" | "template", clientId: string) => {
    if (kind === "template") {
      setCustomTemplates((prev) => prev.filter((tpl) => tpl.id !== clientId));
      return;
    }
    const remaining = sessions.filter((s) => s.id !== clientId);
    if (remaining.length === 0) {
      newSession();
      return;
    }
    setSessions(remaining);
    if (activeId === clientId) setActiveId(remaining[0].id);
  };
  const duplicateSession = () => {
    if (!activeRef.current) return;
    const cur = sessionsRef.current.find((s) => s.id === activeRef.current);
    const data = normalizeFormData(JSON.parse(JSON.stringify(formRef.current)));
    const s: Session = {
      id: uid(),
      name: (data.vision.projectName || cur?.name || "Untitled") + " copy",
      updatedAt: Date.now(),
      data,
    };
    flushSave();
    setSessions((prev) => [s, ...prev]);
    setActiveId(s.id);
    setForm(s.data);
  };
  const deleteSession = (id: string) => {
    // best-effort: don't leave a public orphan behind on the server
    if (token) void backend.unpublishIdea(token, id).catch(() => {});
    const next = sessionsRef.current.filter((s) => s.id !== id);
    setSessions(next);
    if (activeRef.current === id) {
      if (next[0]) {
        setActiveId(next[0].id);
        setForm(next[0].data);
      } else {
        setActiveId("");
        setForm(freshFormData());
      }
    }
  };

  // ─── social: import from explore / shared ───
  const cloneIdea = (name: string, rawData: FormData) => {
    flushSave();
    const data = normalizeFormData(JSON.parse(JSON.stringify(rawData ?? {})));
    const s: Session = {
      id: uid(),
      name: name + " (clone)",
      updatedAt: Date.now(),
      data,
    };
    setSessions((prev) => [s, ...prev]);
    setActiveId(s.id);
    setForm(s.data);
    setStepIdx(0);
    setView("builder");
    setSharedToken(null);
  };
  const usePublicTemplate = (t: PublicTemplate) => {
    void backend.useTemplate(token, t.id);
    const tpl: PromptTemplate = {
      id: uid(),
      name: t.name + " (imported)",
      content: t.content,
      projectType: t.projectType,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setCustomTemplates((prev) => [tpl, ...prev]);
    setView("studio");
  };
  const usePublicIdea = async (i: PublicIdea) => {
    const full = i.data ? i : await backend.getPublicIdea(i.id);
    if (!full?.data) throw new Error("This idea could not be loaded");
    cloneIdea(full.projectName || full.name, full.data);
  };
  const viewProfile = (username: string) => setProfileUsername(username);

  // ─── idea public toggle (builder quick action) ───
  const activeSession = sessions.find((s) => s.id === activeId) || null;
  const [ideaPublic, setIdeaPublic] = useState(false);
  const [pubBusy, setPubBusy] = useState(false);
  const [pubError, setPubError] = useState("");

  useEffect(() => {
    if (!user || !token || !activeId) {
      setIdeaPublic(false);
      setIdeaTags([]);
      return;
    }
    let cancelled = false;
    // Load public state AND the idea's tags (for the Generate quick-publish).
    backend.getMyContent(token)
      .then((mine) => {
        if (cancelled) return;
        const row = mine.ideas.find((i) => i.clientId === activeId);
        setIdeaPublic(Boolean(row?.isPublic));
        setIdeaTags(row?.tags ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        backend.getMyLibrary(token)
          .then((lib) => { if (!cancelled) setIdeaPublic(lib.ideaClientIds.includes(activeId)); })
          .catch(() => {});
      });
    return () => { cancelled = true; };
  }, [user, token, activeId]);

  const toggleIdeaPublic = async () => {
    if (!user || !token) {
      setAuthOpen(true);
      return;
    }
    if (!activeSession) return;
    setPubBusy(true);
    setPubError("");
    try {
      if (ideaPublic) {
        await backend.unpublishIdea(token, activeSession.id);
        setIdeaPublic(false);
      } else {
        // Tags are the user's idea tags — NOT platformTarget (a prior bug
        // published platform badges as tags).
        await backend.publishIdea(token, { ...activeSession, data: form }, ideaTags);
        setIdeaPublic(true);
      }
    } catch (e: any) {
      setPubError(e?.message || "Something went wrong");
    } finally {
      setPubBusy(false);
    }
  };

  // ─── import a previously exported spec JSON ───
  const importSpec = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const data = normalizeFormData(parsed?.data ?? parsed);
      const s: Session = {
        id: uid(),
        name: data.vision.projectName || parsed?.name || "Imported idea",
        updatedAt: Date.now(),
        data,
      };
      flushSave();
      setSessions((prev) => [s, ...prev]);
      setActiveId(s.id);
      setForm(data);
      setStepIdx(0);
      setView("builder");
      setImportError("");
    } catch {
      setImportError("Could not import that file — expected PromptForge spec JSON.");
    }
  };

  // ─── hash routing for shared links (#/shared/<token>) ───
  useEffect(() => {
    const parse = () => {
      const m = location.hash.match(/^#\/shared\/(.+)$/);
      setSharedToken(m ? m[1] : null);
      setPrivacyOpen(location.hash === "#/privacy");
      const g = location.hash.match(/^#\/guide(?:\/(.+))?$/);
      setGuideOpen(Boolean(g));
      setGuideSlug(g?.[1] ?? null);
    };
    parse();
    window.addEventListener("hashchange", parse);
    return () => window.removeEventListener("hashchange", parse);
  }, []);
  const closeShared = () => {
    location.hash = "";
    setSharedToken(null);
  };

  // ─── generate prompt for a chosen template ───
  const chosenTemplate = useMemo(
    () => allTemplates.find((t) => t.id === genTemplateId),
    [allTemplates, genTemplateId],
  );
  const renderPrompt = () => {
    // buildPrompt expects Record<ProjectType, string>, so build a temp map
    const tplMap = {
      [form.vision.projectType]:
        chosenTemplate?.content || DEFAULT_TEMPLATES[form.vision.projectType],
    } as Record<ProjectType, string>;
    return buildPrompt(form, tplMap);
  };

  // Always-current rendered prompt (the Live Brief copy button and the
  // Generate step share this; previously it was "" until step 10 was visited).
  const livePrompt = useMemo(() => renderPrompt(), [form, chosenTemplate]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCopy = async (text: string) => {
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const download = (text: string, filename: string) => downloadText(filename, text);

  // ─── step renderer ───
  const renderStep = () => {
    switch (stepIdx) {
      case 0:
        return <StepVision form={form} updateVision={updateVision} />;
      case 1:
        return <StepStrategy form={form} updateStrategy={updateStrategy} />;
      case 2:
        return <StepAudience form={form} updateAudience={updateAudience} />;
      case 3:
        return <StepBrand form={form} updateBrand={updateBrand} />;
      case 4:
        return <StepFeatures form={form} updateFeatures={updateFeatures} />;
      case 5:
        return <StepTech form={form} updateTech={updateTech} />;
      case 6:
        return <StepData form={form} updateData={updateData} />;
      case 7:
        return <StepBusiness form={form} updateBusiness={updateBusiness} />;
      case 8:
        return (
          <StepDelivery
            form={form}
            updateDelivery={updateDelivery}
            updateMeta={updateMeta}
          />
        );
      case 9:
        return renderGenerateStep();
      default:
        return null;
    }
  };

  // ─── Generate step (last step in builder) ───
  const renderGenerateStep = () => {
    // Group templates by project type
    const byType: Record<string, PromptTemplate[]> = {};
    allTemplates.forEach((t) => {
      if (!byType[t.projectType]) byType[t.projectType] = [];
      byType[t.projectType].push(t);
    });
    const typeLabels: Record<ProjectType, string> = {
      webapp: "Web App",
      saas: "SaaS",
      mobile: "Mobile",
      api: "API",
      extension: "Extension",
      "ai-agent": "AI Agent",
    };

    return (
      <div>
        <div className="mb-5">
          <div className="text-[22px] font-[700] tracking-[-0.012em]">
            Generate Prompt
          </div>
          <div className="text-[13.5px] text-[#99afda]">
            Pick a template — built-in or your own — and preview the final
            prompt.
          </div>
        </div>

        {/* Template picker */}
        <div className="text-[11px] mono text-[#98b3de] tracking-wider mb-3">
          CHOOSE TEMPLATE
        </div>
        <div className="space-y-4 mb-6">
          {(Object.keys(byType) as ProjectType[]).map((pt) => (
            <div key={pt}>
              <div className="text-[10px] tracking-wider text-[#7d91bc] mono mb-[6px]">
                {typeLabels[pt]?.toUpperCase() || pt.toUpperCase()}
              </div>
              <div className="flex flex-wrap gap-[8px]">
                {byType[pt].map((t) => {
                  const active = t.id === genTemplateId;
                  const isBuiltin = t.id.startsWith("builtin-");
                  return (
                    <button
                      key={t.id}
                      onClick={() => setGenTemplateId(t.id)}
                      className={classNames(
                        "px-3 py-[8px] rounded-[12px] text-[12px] border transition text-left",
                        active
                          ? "bg-[#dcefff] text-[#0d2538] border-[#bbe2ff] shadow-[0_0_24px_rgba(125,200,255,.17)]"
                          : "glass-soft border-[#ffffff14] text-[#c5daf0] hover:bg-white/[.045]",
                      )}
                    >
                      <div className="font-[600] flex items-center gap-2">
                        {t.name}
                        {isBuiltin && (
                          <span className="text-[9px] px-[5px] py-[1px] rounded-full bg-[#b0ffe9] text-[#053529] mono">
                            BUILT-IN
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#7d91bc]">
                        {(t.content.length / 1000).toFixed(1)}k chars •{" "}
                        {typeLabels[t.projectType] || pt}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Prompt preview */}
        <div className="text-[11px] mono text-[#98b3de] tracking-wider mb-2 flex items-center justify-between">
          <span>RENDERED PROMPT</span>
          <span className="text-[#6f88b5]">
            {(livePrompt.length / 1000).toFixed(1)}k chars
          </span>
        </div>
        <textarea
          readOnly
          value={livePrompt}
          className="w-full h-[340px] rounded-[16px] bg-[#0a101c]/70 border border-[#ffffff18] p-4 text-[12.5px] leading-relaxed text-[#e3f1ff] mono scroll-fancy outline-none"
        />

        {/* Actions */}
        <div className="flex gap-2 mt-3 flex-wrap">
          <button
            onClick={() => handleCopy(livePrompt)}
            className={classNames(
              "px-5 py-[10px] rounded-full font-[600] text-[13px] transition",
              copied
                ? "bg-[#80ffd0] text-[#052b1f]"
                : "bg-[#cffff8] text-[#06271f]",
            )}
          >
            {copied ? "Copied!" : "Copy prompt"}
          </button>
          <button
            onClick={() =>
              download(
                livePrompt,
                `${form.vision.projectName || "prompt"}.txt`,
              )
            }
            className="px-4 py-[10px] rounded-full glass-soft text-[13px] text-[#a5d4ff] hover:bg-white/[.06]"
          >
            Download .txt
          </button>
          <button
            onClick={() =>
              download(
                JSON.stringify(form, null, 2),
                `${form.vision.projectName || "spec"}.json`,
              )
            }
            className="px-4 py-[10px] rounded-full glass-soft text-[13px] text-[#a5d4ff] hover:bg-white/[.06]"
          >
            Export spec JSON
          </button>
          <button
            onClick={() =>
              download(
                buildCaseReport(form, livePrompt),
                `${form.vision.projectName || "case"}.md`,
              )
            }
            className="px-4 py-[10px] rounded-full glass-soft text-[13px] text-[#a5d4ff] hover:bg-white/[.06]"
          >
            Case report (.md)
          </button>
          <button
            onClick={() => {
              const html = buildCaseReportHtml(form, livePrompt);
              const w = window.open("", "_blank");
              if (w) {
                w.document.write(html);
                w.document.close();
              } else {
                download(html, `${form.vision.projectName || "case"}.html`);
              }
            }}
            className="px-4 py-[10px] rounded-full glass-soft text-[13px] text-[#a5d4ff] hover:bg-white/[.06]"
          >
            Case report (print/PDF)
          </button>
          <div className="flex-1" />
          <button
            onClick={() => {
              if (user) setShareSession(activeSession ? { ...activeSession, data: form } : null);
              else setAuthOpen(true);
            }}
            className="px-4 py-[10px] rounded-full glass-soft text-[13px] text-[#a5d4ff] hover:bg-white/[.06]"
          >
            🔗 Share
          </button>
          {ideaPublic ? (
            <button
              onClick={() => void toggleIdeaPublic()}
              disabled={pubBusy}
              className="px-4 py-[10px] rounded-full text-[13px] font-[600] transition border disabled:opacity-50 bg-[#80ffd0]/15 text-[#80ffd0] border-[#80ffd0]/30"
            >
              🌍 Public on Explore — click to unpublish
            </button>
          ) : (
            <ConfirmButton
              label="Make idea public" confirmLabel="Confirm publish?"
              disabled={pubBusy}
              onConfirm={() => void toggleIdeaPublic()}
              className="px-4 py-[10px] rounded-full text-[13px] font-[600] transition border glass-soft text-[#ffd8f7] hover:bg-white/[.06] disabled:opacity-50"
            />
          )}
        </div>

        {pubError && (
          <div className="mt-3 text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{pubError}</div>
        )}

        <div className="mt-4 text-[12px] text-[#8fa7cf] leading-relaxed">
          Tip: Create custom templates in the <strong>Prompt Studio</strong>{" "}
          with your own placeholders and publish them to{" "}
          <strong>Explore</strong>. Sign in to share ideas via private link or
          make them public.
        </div>
      </div>
    );
  };

  const TYPE_LABELS: Record<string, string> = {
    webapp: "Web App",
    saas: "SaaS",
    mobile: "Mobile",
    api: "API",
    extension: "Extension",
    "ai-agent": "AI Agent",
  };

  // Profile view
  if (profileUsername) {
    return (
      <>
        <div className="relative min-h-screen text-[#e8f0ff]">
          <div className="mesh-bg" />
          <div className="relative z-10 max-w-[1380px] mx-auto px-5 md:px-9 py-7">
            <ProfilePage
              username={profileUsername}
              onBack={() => setProfileUsername(null)}
            />
            <footer className="text-center text-[11px] text-[#7288b1] mt-10 mb-6 mono">
              <a
                href="https://github.com/AxissXs/prompt-forge"
                target="_blank"
                rel="nofollow noreferrer"
                className="hover:underline"
              >
                PromptForge
              </a>{" "}
              — <a href="#/privacy" className="hover:underline">Privacy</a> · <a href="#/guide" className="hover:underline">Guide</a> — MIT licensed. Built with AI, reviewed by humans.
            </footer>
          </div>
        </div>
      </>
    );
  }

  // Privacy policy + Guide take over the whole screen (hash routes:
  // #/privacy, #/guide, #/guide/<slug> — builder state is preserved).
  if (privacyOpen) {
    return <PrivacyPage onBack={() => { location.hash = ""; setPrivacyOpen(false); }} />;
  }
  if (guideOpen) {
    return <GuidePage slug={guideSlug} onBack={() => { location.hash = ""; setGuideOpen(false); }} />;
  }

  // Shared private link view takes over the whole screen
  if (sharedToken) {
    return (
      <SharedView
        token={sharedToken}
        onClose={closeShared}
        onClone={cloneIdea}
      />
    );
  }

  return (
    <div className="relative min-h-screen text-[#e8f0ff]">
      <a href="#main" className="skip-link">Skip to content</a>
      <div className="mesh-bg" aria-hidden="true" />
      <div className="relative z-10 max-w-[1380px] mx-auto px-5 md:px-9 py-7">
        {/* ═══════ TOP BAR ═══════ */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <Logo size={44} className="ring-sky shine rounded-[16px]" />
            <div>
              <div className="text-[11px] tracking-widest text-[#90a8d7] mono">
                PROMPTFORGE • v2.2
              </div>
              <h1 className="text-[26px] md:text-[30px] font-[650] leading-tight tracking-[-0.015em] animate-rise">
                <span className="text-gradient">Forge ideas into agent-ready briefs</span>
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-3 flex-wrap">
            <div className="flex items-center gap-1 mr-1" role="group" aria-label="Language">
              {(["en", "de"] as Lang[]).map((l) => (
                <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
                  className={classNames("px-[9px] py-[5px] rounded-full text-[11px] mono font-[600] transition", lang === l ? "bg-[#dff3ff] text-[#0d2436]" : "text-[#8fa7cb] hover:text-white")}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            <nav aria-label="Primary" className="flex glass-soft rounded-full p-[4px]">
              <NavButton active={view === "builder"} onClick={() => setView("builder")}>
                {t("nav.builder")}
              </NavButton>
              <NavButton active={view === "studio"} onClick={() => setView("studio")}>
                {t("nav.studio")}
              </NavButton>
              <NavButton active={view === "explore"} onClick={() => { if (user) setView("explore"); else setAuthOpen(true); }}>
                {t("nav.explore")}
                {!user && <span className="text-[10px] opacity-60">🔒</span>}
              </NavButton>
              {user && (
                <NavButton active={view === "dashboard"} onClick={() => setView("dashboard")}>
                  {t("nav.dashboard")}
                </NavButton>
              )}
              <NavButton active={view === "marketplace"} onClick={() => { if (user) setView("marketplace"); else setAuthOpen(true); }}>
                Marketplace{!user && <span className="text-[10px] opacity-60">🔒</span>}
              </NavButton>
              <NavButton active={view === "ai"} onClick={() => setView("ai")}>
                AI Studio
              </NavButton>
              <a
                href="#/guide"
                className="px-4 py-[8px] rounded-full text-[13px] font-[600] transition text-[#c5d8f5] hover:text-white flex items-center"
              >
                Guide
              </a>
              {user?.role === "admin" && (
                <NavButton active={view === "admin"} onClick={() => setView("admin")}>
                  🛡️ {t("nav.admin")}
                </NavButton>
              )}
            </nav>
            {view === "builder" && (
              <>
                <button
                  onClick={() => setShowSessions((v) => !v)}
                  className="px-4 py-[10px] rounded-full glass-soft text-[13px] hover:bg-white/[.055] transition"
                >
                  {showSessions ? "Hide sessions" : "Sessions"}
                </button>
                <button
                  onClick={duplicateSession}
                  className="px-4 py-[10px] rounded-full glass-soft text-[13px] hover:bg-white/[.055] transition"
                >
                  Duplicate
                </button>
                <button
                  onClick={() => {
                    if (user) setShareSession(activeSession ? { ...activeSession, data: form } : null);
                    else setAuthOpen(true);
                  }}
                  className="px-4 py-[10px] rounded-full glass-soft text-[13px] hover:bg-white/[.055] transition"
                >
                  Share
                </button>
              </>
            )}
            <button
              onClick={newSession}
              className="px-4 py-[10px] rounded-full bg-[#defffe] text-[#082026] text-[13px] font-[600] shadow-[0_8px_30px_rgba(150,255,255,.18)] hover:translate-y-[-1px] transition"
            >
              New idea
            </button>
            {user ? (
              <div className="flex items-center gap-2 pl-1">
                <button
                  onClick={() => setProfileEditorOpen(true)}
                  className="group relative"
                >
                  {safeAvatarUrl(user.avatarUrl) ? (
                    <img
                      src={safeAvatarUrl(user.avatarUrl)}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover border border-white/[.15]"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <img
                      src={gravatarUrl(user.email, 72)}
                      alt={(user.displayName || user.username)}
                      title={user.username}
                      className="w-9 h-9 rounded-full object-cover border border-white/[.15]"
                      loading="lazy"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  )}
                </button>
                <button
                  onClick={() => setProfileUsername(user.username)}
                  className="px-3 py-[9px] rounded-full glass-soft text-[12px] hover:bg-white/[.06] transition"
                >
                  Profile
                </button>
                <button
                  onClick={logout}
                  className="px-3 py-[9px] rounded-full glass-soft text-[12px] hover:bg-white/[.06] transition"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="px-4 py-[10px] rounded-full glass-soft text-[13px] hover:bg-white/[.055] transition"
              >
                Sign in
              </button>
            )}
          </div>
        </div>

        {/* ═══════ VIEW CONTENT ═══════ */}
        <main id="main">
        <AnimatePresence mode="wait">
          {view === "builder" ? (
            <motion.div
              key="builder"
              initial={{ opacity: 0, y: 16, scale: 0.995, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, scale: 0.998, filter: "blur(4px)" }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="grid grid-cols-12 gap-6 items-start">
                {/* LEFT */}
                <div className="col-span-12 lg:col-span-3 space-y-4">
                  <AnimatePresence>
                    {showSessions && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                      >
                        <GlassPanel className="p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="text-[11px] tracking-wider text-[#9db2df] mono">
                              SESSIONS
                            </div>
                            <button
                              onClick={() => importRef.current?.click()}
                              className="text-[11px] px-2 py-[4px] rounded-full glass-soft hover:bg-white/[.06] transition"
                              title="Import a PromptForge spec JSON file"
                            >
                              Import JSON
                            </button>
                          </div>
                          <input
                            ref={importRef}
                            type="file"
                            accept="application/json,.json"
                            className="hidden"
                            aria-label="Import spec JSON file"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void importSpec(f);
                              e.target.value = "";
                            }}
                          />
                          {importError && (
                            <div className="text-[11.5px] text-[#ff9ba0] bg-red-500/10 rounded-[8px] px-2 py-[6px] mb-2">{importError}</div>
                          )}
                          <div className="space-y-2 max-h-[260px] overflow-auto pr-1 scroll-fancy">
                            {sessions.map((s) => (
                              <button
                                key={s.id}
                                onClick={() => {
                                  if (s.id !== activeId) flushSave();
                                  setActiveId(s.id);
                                  setForm(s.data);
                                }}
                                className={classNames(
                                  "w-full text-left px-3 py-[11px] rounded-[14px] transition group border",
                                  s.id === activeId
                                    ? "glass-strong border-[#aac6ff4d] ring-sky"
                                    : "glass-soft border-transparent hover:border-[#9dbbe733]",
                                )}
                              >
                                <div className="text-[13.5px] font-[600] truncate">
                                  {s.name || "Untitled"}
                                </div>
                                <div className="text-[11px] text-[#8ea5cf] flex justify-between">
                                  <span>
                                    {TYPE_LABELS[s.data.vision.projectType] ||
                                      s.data.vision.projectType}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Delete session ${s.name}`}
                                    className="opacity-0 group-hover:opacity-100 transition text-[#ffb8ba] hover:text-[#ff6b6b]"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteSession(s.id);
                                    }}
                                  >
                                    delete
                                  </button>
                                </div>
                              </button>
                            ))}
                            {sessions.length === 0 && (
                              <div className="text-sm text-[#7d91b8]">
                                No sessions yet
                              </div>
                            )}
                          </div>
                        </GlassPanel>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <GlassPanel className="p-[10px]">
                    <div className="text-[11px] tracking-wider text-[#9db2df] mono px-3 pt-2 pb-2">
                      STEPS
                    </div>
                    <div className="space-y-[6px]">
                      {steps.map((st, i) => {
                        const active = i === stepIdx;
                        return (
                          <button
                            key={st.id}
                            onClick={() => setStepIdx(i)}
                            className={classNames(
                              "w-full flex items-center gap-3 px-3 py-[12px] rounded-[16px] text-left transition",
                              active
                                ? "glass-strong ring-sky"
                                : "hover:bg-white/[.034]",
                            )}
                          >
                            <div
                              className={classNames(
                                "w-[34px] h-[34px] rounded-[12px] flex items-center justify-center text-[12px] mono",
                                active
                                  ? "bg-[#cfe6ff] text-[#0a1f3a]"
                                  : "glass-soft text-[#9db6df]",
                              )}
                            >
                              {i + 1}
                            </div>
                            <div className="flex-1">
                              <div
                                className={classNames(
                                  "text-[14px] font-[600]",
                                  active && "glow-text",
                                )}
                              >
                                {st.label}
                              </div>
                              <div className="text-[11.5px] text-[#8197c6]">
                                {st.sub}
                              </div>
                              <div className="mt-1.5 h-[4px] w-full rounded-full bg-white/[.07] overflow-hidden" title={`${stepProgress[i] ?? 0}% complete`}>
                                <div className="h-full bg-gradient-to-r from-[#8ebeff] to-[#80ffe0] transition-all" style={{ width: `${stepProgress[i] ?? 0}%` }} />
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="px-3 pb-3 pt-3">
                      <div className="flex items-center justify-between text-[11px] text-[#92a9d4] mono mb-2">
                        <span>{t("readiness")}</span>
                        <span>{completion}%</span>
                      </div>
                      <div className="h-[9px] w-full rounded-full bg-white/[.07] overflow-hidden">
                        <motion.div
                          className="h-full bg-gradient-to-r from-[#8ebeff] via-[#ff96ec] to-[#80ffe0]"
                          initial={false}
                          animate={{ width: `${completion}%` }}
                          transition={{
                            type: "spring",
                            stiffness: 120,
                            damping: 18,
                          }}
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => setView("studio")}
                      className="mx-3 mb-3 w-[calc(100%-24px)] px-3 py-[10px] rounded-[14px] bg-gradient-to-r from-[#bde3ff]/20 to-[#ffd8f7]/20 border border-[#ffffff14] text-[13px] font-[600] text-center hover:from-[#bde3ff]/30 hover:to-[#ffd8f7]/30 transition"
                    >
                      Template Studio →
                    </button>
                  </GlassPanel>
                </div>

                {/* CENTER */}
                <div className="col-span-12 lg:col-span-6">
                  <GlassPanel className="p-5 md:p-7 min-h-[680px]">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={stepIdx}
                        initial={{ opacity: 0, y: 16, filter: "blur(5px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
                        transition={{
                          duration: 0.34,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        {renderStep()}
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center justify-between mt-8 pt-5 border-t border-white/[.09]">
                      <button
                        disabled={stepIdx === 0}
                        onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                        className="px-4 py-[10px] rounded-full glass-soft text-[13px] disabled:opacity-40"
                      >
                        ← Back
                      </button>
                      <div className="text-[11px] text-[#8ea5ca] mono">
                        {stepIdx + 1} / {steps.length}
                      </div>
                      {stepIdx < steps.length - 1 ? (
                        <button
                          onClick={() =>
                            setStepIdx((s) => Math.min(steps.length - 1, s + 1))
                          }
                          className="px-[20px] py-[10px] rounded-full bg-gradient-to-r from-[#bde3ff] to-[#ffd8f7] text-[#142132] text-[13.5px] font-[650]"
                        >
                          Continue →
                        </button>
                      ) : (
                        <div /> /* last step has no forward button */
                      )}
                    </div>
                  </GlassPanel>
                </div>

                {/* RIGHT */}
                <div className="col-span-12 lg:col-span-3 lg:sticky lg:top-6 self-start">
                  <LiveBrief
                    form={form}
                    promptLen={livePrompt.length}
                    onCopy={() => handleCopy(livePrompt)}
                  />
                </div>
              </div>
            </motion.div>
          ) : view === "studio" ? (
            <motion.div
              key="studio"
              initial={{ opacity: 0, y: 16, scale: 0.995, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, scale: 0.998, filter: "blur(4px)" }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <PromptStudio
                templates={customTemplates}
                setTemplates={setCustomTemplates}
                onRequireAuth={() => setAuthOpen(true)}
              />
            </motion.div>
          ) : view === "dashboard" ? (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 16, scale: 0.995, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, scale: 0.998, filter: "blur(4px)" }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <Dashboard
                localSessions={sessions}
                localTemplates={customTemplates}
                onOpenIdea={openIdeaByClientId}
                onEditTemplate={() => setView("studio")}
                onLocalDeleted={handleLocalDeleted}
              />
            </motion.div>
          ) : view === "admin" ? (
            <motion.div
              key="admin"
              initial={{ opacity: 0, y: 16, scale: 0.995, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, scale: 0.998, filter: "blur(4px)" }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <AdminPage />
            </motion.div>
          ) : view === "marketplace" ? (
            <motion.div
              key="marketplace"
              initial={{ opacity: 0, y: 16, scale: 0.995, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, scale: 0.998, filter: "blur(4px)" }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <Marketplace onCloneIdea={usePublicIdea} />
            </motion.div>
          ) : view === "ai" ? (
            <motion.div
              key="ai"
              initial={{ opacity: 0, y: 16, scale: 0.995, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, scale: 0.998, filter: "blur(4px)" }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <AIStudio
                form={form}
                prompt={livePrompt}
                onApplyForm={(merged) => { setForm(merged); setView("builder"); }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="explore"
              initial={{ opacity: 0, y: 16, scale: 0.995, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, scale: 0.998, filter: "blur(4px)" }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <Explore
                onUseTemplate={usePublicTemplate}
                onUseIdea={usePublicIdea}
                onViewProfile={viewProfile}
              />
            </motion.div>
          )}
        </AnimatePresence>
        </main>

        <footer className="text-center text-[11px] text-[#7288b1] mt-10 mb-6 mono">
          <a href="https://github.com/AxissXs/prompt-forge" target="_blank" rel="nofollow noreferrer" className="hover:underline">PromptForge</a> — <a href="#/privacy" className="hover:underline">Privacy</a> · <a href="#/guide" className="hover:underline">Guide</a> · <a href="/llms.txt" className="hover:underline">llms.txt</a> — MIT licensed. Built with AI, reviewed by humans.
        </footer>
      </div>

      {/* Modals */}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <ShareDialog
        open={!!shareSession}
        onClose={() => setShareSession(null)}
        session={shareSession}
        token={token!}
      />
      <ProfileEditor
        open={profileEditorOpen}
        onClose={() => setProfileEditorOpen(false)}
      />
    </div>
  );
}
