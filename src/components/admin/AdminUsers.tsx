import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { backend } from "../../services/backend";
import { ConfirmButton } from "../ui/ConfirmButton";
import { classNames } from "../../utils/classNames";
import type { AdminUserRow } from "../../types";

const PAGE_SIZE = 20;

const smallBtn =
  "px-3 py-[5px] rounded-full text-[11.5px] font-[600] glass-soft hover:bg-white/[.09] transition disabled:opacity-40 disabled:pointer-events-none";

function fmtDate(ts: number): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function AdminUsers() {
  const { user, token } = useAuth();
  const [items, setItems] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [busyId, setBusyId] = useState("");
  const debounce = useRef<number | null>(null);

  const refresh = useCallback(async (q: string, off: number) => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      setItems(await backend.listAdminUsers(token, q, PAGE_SIZE, off));
    } catch (e: any) {
      setError(e?.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refresh("", 0);
  }, [refresh]);

  const onSearch = (value: string) => {
    setQuery(value);
    setOffset(0);
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => void refresh(value, 0), 300);
  };

  const act = async (id: string, body: Record<string, unknown>) => {
    if (!token) return;
    setBusyId(id);
    setError("");
    try {
      await backend.adminAction(token, body);
      await refresh(query, offset);
    } catch (e: any) {
      setError(e?.message || "Action failed");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search by email or username…"
          aria-label="Search users"
          className="flex-1 min-w-[220px] rounded-[12px] glass-soft px-4 py-[10px] text-[13.5px] outline-none text-[#eaf2ff] placeholder-[#8d9ec3] focus:ring-sky"
        />
        <span className="text-[11.5px] text-[#7288b1]">{items.length} shown</span>
      </div>

      {error && <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{error}</div>}

      <section className="rounded-[18px] glass-soft p-3 md:p-4 space-y-2">
        {loading && items.length === 0 ? (
          [0, 1, 2].map((i) => <div key={i} className="rounded-[12px] bg-white/[.04] h-[54px] animate-pulse" />)
        ) : items.length === 0 ? (
          <p className="text-[13px] text-[#99afda] px-2 py-3">No users match.</p>
        ) : (
          items.map((u) => {
            const isSelf = user?.id === u.id;
            const busy = busyId === u.id;
            return (
              <div key={u.id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-white/[.03] px-3.5 py-3">
                <div className="min-w-0 flex-1 basis-[220px]">
                  <div className="text-[13.5px] font-[600] truncate">
                    @{u.username}
                    {isSelf && <span className="ml-2 text-[10.5px] text-[#90a8d7]">(you)</span>}
                  </div>
                  <div className="text-[11.5px] text-[#7288b1] truncate">{u.email} · joined {fmtDate(u.createdAt)}</div>
                </div>
                <span
                  className={classNames(
                    "inline-flex rounded-full px-2 py-[2px] text-[10.5px] font-[700]",
                    u.role === "admin" ? "bg-violet-400/20 text-violet-200" : "bg-white/[.07] text-[#b9cdf2]",
                  )}
                >
                  {u.role === "admin" ? "ADMIN" : "USER"}
                </span>
                <span
                  className={classNames(
                    "inline-flex rounded-full px-2 py-[2px] text-[10.5px] font-[600]",
                    u.banned ? "bg-red-400/15 text-[#ffb3ba]" : "bg-emerald-400/15 text-emerald-200",
                  )}
                >
                  {u.banned ? "Banned" : "Active"}
                </span>
                <span className="text-[11.5px] text-[#7288b1] mono">
                  {u.templatesCount} tpl · {u.ideasCount} ideas · ♥ {u.likesReceived}
                </span>
                <div className="flex gap-1.5 flex-wrap">
                  {u.role === "admin" ? (
                    <button type="button" className={smallBtn} disabled={busy || isSelf}
                      title={isSelf ? "You can't demote yourself" : "Remove admin role"}
                      onClick={() => void act(u.id, { action: "setRole", userId: u.id, role: "user" })}>
                      Demote
                    </button>
                  ) : (
                    <button type="button" className={smallBtn} disabled={busy}
                      onClick={() => void act(u.id, { action: "setRole", userId: u.id, role: "admin" })}>
                      Make admin
                    </button>
                  )}
                  {u.banned ? (
                    <button type="button" className={smallBtn} disabled={busy}
                      onClick={() => void act(u.id, { action: "unbanUser", userId: u.id })}>
                      Unban
                    </button>
                  ) : (
                    <button type="button" className={smallBtn} disabled={busy || isSelf}
                      title={isSelf ? "You can't ban yourself" : "Suspend this account (signs them out everywhere)"}
                      onClick={() => void act(u.id, { action: "banUser", userId: u.id })}>
                      Ban
                    </button>
                  )}
                  <ConfirmButton
                    label="Delete" confirmLabel="Delete forever?"
                    disabled={busy || isSelf}
                    onConfirm={() => void act(u.id, { action: "deleteUser", userId: u.id })}
                  />
                </div>
              </div>
            );
          })
        )}
      </section>

      <div className="flex items-center gap-2">
        <button type="button" className={smallBtn} disabled={offset === 0 || loading}
          onClick={() => { const next = Math.max(0, offset - PAGE_SIZE); setOffset(next); void refresh(query, next); }}>
          ← Previous
        </button>
        <button type="button" className={smallBtn} disabled={items.length < PAGE_SIZE || loading}
          onClick={() => { const next = offset + PAGE_SIZE; setOffset(next); void refresh(query, next); }}>
          Next →
        </button>
        <span className="text-[11.5px] text-[#7288b1] mono">offset {offset}</span>
      </div>
    </div>
  );
}
