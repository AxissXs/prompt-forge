import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { backend } from "../../services/backend";
import type { AdminOverview as Overview } from "../../types";

function StatCard({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="rounded-[18px] glass-soft p-4">
      <div className="text-[11px] tracking-widest text-[#90a8d7] mono uppercase">{label}</div>
      <div className="text-[26px] font-[700] mt-1 leading-none">{value}</div>
      {sub && <div className="text-[11.5px] text-[#7288b1] mt-1.5">{sub}</div>}
    </div>
  );
}

export function AdminOverview() {
  const { token } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!token) return;
    setError("");
    try {
      setData(await backend.getAdminOverview(token));
    } catch (e: any) {
      setError(e?.message || "Failed to load overview");
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (error) return <div className="text-[12.5px] text-[#ff9ba0] bg-red-500/10 rounded-[10px] px-3 py-2">{error}</div>;
  if (!data) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="rounded-[18px] glass-soft p-4 animate-pulse h-[92px]" />
        ))}
      </div>
    );
  }

  const maxDaily = Math.max(1, ...data.dailySignups.map((d) => d.count));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Users" value={data.users.total} sub={`+${data.users.new7d} this week · +${data.users.new30d} this month`} />
        <StatCard label="Admins" value={data.users.admins} sub={data.users.banned > 0 ? `${data.users.banned} banned` : "none banned"} />
        <StatCard label="Templates" value={data.templates.total} sub={`${data.templates.public} public`} />
        <StatCard label="Ideas" value={data.ideas.total} sub={`${data.ideas.public} public`} />
        <StatCard label="Likes" value={data.templates.likes + data.ideas.likes} />
        <StatCard label="Template uses" value={data.templates.uses} />
        <StatCard label="Share links" value={data.shares} />
        <StatCard label="Active sessions" value={data.activeSessions} />
      </div>

      <section className="rounded-[18px] glass-soft p-5">
        <h3 className="text-[15px] font-[700] mb-1">Signups — last 14 days</h3>
        <div className="flex items-end gap-1.5 h-[110px] mt-3" role="img" aria-label="Daily signup bar chart">
          {data.dailySignups.map((d) => (
            <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full" title={`${d.date}: ${d.count} signup${d.count === 1 ? "" : "s"}`}>
              <div
                className="w-full rounded-t-[4px] bg-gradient-to-t from-[#7fb6ff] to-[#d8c8ff] min-h-[3px] transition-all"
                style={{ height: `${Math.max(3, (d.count / maxDaily) * 100)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-1.5 mt-1.5 text-[9.5px] text-[#7288b1] mono">
          {data.dailySignups.map((d) => (
            <div key={d.date} className="flex-1 text-center truncate" title={d.date}>
              {d.date.slice(8)}
            </div>
          ))}
        </div>
      </section>

      <div className="grid md:grid-cols-2 gap-5">
        <section className="rounded-[18px] glass-soft p-5">
          <h3 className="text-[15px] font-[700] mb-3">Top templates</h3>
          {data.topTemplates.length === 0 ? (
            <p className="text-[13px] text-[#99afda]">No public templates yet.</p>
          ) : (
            <ol className="space-y-2">
              {data.topTemplates.map((t, i) => (
                <li key={t.id} className="flex items-center gap-2.5 text-[13px]">
                  <span className="text-[#7288b1] mono w-5">{i + 1}.</span>
                  <span className="flex-1 truncate font-[600]">{t.name}</span>
                  <span className="text-[#7288b1]">@{t.author}</span>
                  <span>♥ {t.likes}</span>
                  <span className="text-[#7288b1]">used {t.uses}x</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="rounded-[18px] glass-soft p-5">
          <h3 className="text-[15px] font-[700] mb-3">Top ideas</h3>
          {data.topIdeas.length === 0 ? (
            <p className="text-[13px] text-[#99afda]">No public ideas yet.</p>
          ) : (
            <ol className="space-y-2">
              {data.topIdeas.map((t, i) => (
                <li key={t.id} className="flex items-center gap-2.5 text-[13px]">
                  <span className="text-[#7288b1] mono w-5">{i + 1}.</span>
                  <span className="flex-1 truncate font-[600]">{t.name}</span>
                  <span className="text-[#7288b1]">@{t.author}</span>
                  <span>♥ {t.likes}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
