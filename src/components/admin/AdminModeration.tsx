import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { backend } from "../../services/backend";
import { ConfirmButton } from "../ui/ConfirmButton";
import { classNames } from "../../utils/classNames";
import type { AdminContentRow } from "../../types";

const PAGE_SIZE = 20;

const smallBtn =
  "px-3 py-[5px] rounded-full text-[11.5px] font-[600] glass-soft hover:bg-white/[.09] transition disabled:opacity-40 disabled:pointer-events-none";

const TYPE_LABELS: Record<string, string> = {
  webapp: "Web App", saas: "SaaS", mobile: "Mobile", api: "API", extension: "Extension", "ai-agent": "AI Agent",
};

function fmtDate(ts: number): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function AdminModeration() {
  const { token } = useAuth();
  const [kind, setKind] = useState<"templates" | "ideas">("templates");
  const [scope, setScope] = useState<"public" | "all">("public");
  const [items, setItems] = useState<AdminContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [busyId, setBusyId] = useState("");
  const debounce = useRef<number | null>(null);

  const refresh = useCallback(async (k: typeof kind, s: typeof scope, q: string, off: number) => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      setItems(await backend.listAdminContent(token, k, q, s, PAGE_SIZE, off));
    } catch (e: any) {
      setError(e?.message || "Failed to load content");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refresh(kind, scope, query, offset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, scope, refresh]);

  const onSearch = (value: string) => {
    setQuery(value);
    setOffset(0);
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => void refresh(kind, scope, value, 0), 300);
  };

  const act = async (id: string, action: string) => {
    if (!token) return;
    setBusyId(id);
    setError("");
    try {
      await backend.adminAction(token, { action, id });
      await refresh(kind, scope, query, offset);
    } catch (e: any) {
      setError(e?.message || "Action failed");
    } finally {
      setBusyId("");
    }
  };

  const tabCls = (active: boolean) =>
    classNames(
      "px-4 py-[8px] rounded-full text-[13px] font-[600] transition",
      active ? "bg-[#dff3ff] text-[#0d2436]" : "text-[#c5d8f5]",
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex glass-soft rounded-full p-[4px]">
          <button type="button" onClick={() => { setKind("templates"); setOffset(0); }} className={tabCls(kind === "templates")}>
            Templates
          </button>
          <button type="button" onClick={() => { setKind("ideas"); setOffset(0); }} className={tabCls(kind === "ideas")}>
            Ideas
          </button>
        </div>
        <div className="flex glass-soft rounded-full p-[4px]">
          <button type="button" onClick={() => { setScope("public"); setOffset(0); }} className={tabCls(scope === "public")}>
            Public
          </button>
          <button type="button" onClick={() => { setScope("all"); setOffset(0); }} className={tabCls(scope === "all")}>
            All
          </button>
        </div>
        <input
          value={query}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={kind === "templates" ? "Search template names…" : "Search idea names…"}
          aria-label="Search content"
          className="flex-1 min-w-[200px] rounded-full glass-soft px-4 py-[10px] text-[13.5px] outline-none text-[#eaf2ff] placeholder-[#8d9ec3] focus:ring-sky"
        />
      </div>

      {error && <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{error}</div>}

      <section className="rounded-[18px] glass-soft p-3 md:p-4 space-y-2">
        {loading && items.length === 0 ? (
          [0, 1, 2].map((i) => <div key={i} className="rounded-[12px] bg-white/[.04] h-[54px] animate-pulse" />)
        ) : items.length === 0 ? (
          <p className="text-[13px] text-[#99afda] px-2 py-3">Nothing found.</p>
        ) : (
          items.map((row) => {
            const busy = busyId === row.id;
            const unpublishAction = kind === "templates" ? "unpublishTemplate" : "unpublishIdea";
            const deleteAction = kind === "templates" ? "deleteTemplate" : "deleteIdea";
            return (
              <div key={row.id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-white/[.03] px-3.5 py-3">
                <div className="min-w-0 flex-1 basis-[220px]">
                  <div className="text-[13.5px] font-[600] truncate">{row.name}</div>
                  <div className="text-[11.5px] text-[#7288b1] truncate">
                    @{row.author} · {TYPE_LABELS[row.projectType] ?? row.projectType} · updated {fmtDate(row.updatedAt)}
                  </div>
                </div>
                <span className="text-[11.5px] text-[#7288b1] mono">♥ {row.likes}{kind === "templates" ? ` · used ${row.uses}x` : ""}</span>
                <span
                  className={classNames(
                    "inline-flex rounded-full px-2 py-[2px] text-[10.5px] font-[600]",
                    row.isPublic ? "bg-emerald-400/15 text-emerald-200" : "bg-white/[.07] text-[#b9cdf2]",
                  )}
                >
                  {row.isPublic ? "Public" : "Private"}
                </span>
                <div className="flex gap-1.5">
                  {row.isPublic && (
                    <button type="button" className={smallBtn} disabled={busy}
                      onClick={() => void act(row.id, unpublishAction)}>
                      Unpublish
                    </button>
                  )}
                  <ConfirmButton
                    label="Delete" confirmLabel="Delete forever?"
                    disabled={busy}
                    onConfirm={() => void act(row.id, deleteAction)}
                  />
                </div>
              </div>
            );
          })
        )}
      </section>

      <div className="flex items-center gap-2">
        <button type="button" className={smallBtn} disabled={offset === 0 || loading}
          onClick={() => { const next = Math.max(0, offset - PAGE_SIZE); setOffset(next); void refresh(kind, scope, query, next); }}>
          ← Previous
        </button>
        <button type="button" className={smallBtn} disabled={items.length < PAGE_SIZE || loading}
          onClick={() => { const next = offset + PAGE_SIZE; setOffset(next); void refresh(kind, scope, query, next); }}>
          Next →
        </button>
        <span className="text-[11.5px] text-[#7288b1] mono">offset {offset}</span>
      </div>
      <p className="text-[11.5px] text-[#7288b1]">
        Unpublishing removes an item from Explore but keeps the owner's copy. Deleting is permanent for all users.
      </p>
    </div>
  );
}
