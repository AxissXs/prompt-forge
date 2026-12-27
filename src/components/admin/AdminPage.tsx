import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { AdminOverview } from "./AdminOverview";
import { AdminUsers } from "./AdminUsers";
import { AdminModeration } from "./AdminModeration";
import { AdminSettings } from "./AdminSettings";
import { classNames } from "../../utils/classNames";

const TABS = [
  { id: "overview", label: "📊 Overview" },
  { id: "users", label: "👥 Users" },
  { id: "moderation", label: "🛡️ Moderation" },
  { id: "settings", label: "⚙️ Settings" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<TabId>("overview");

  if (!user) {
    return <div className="rounded-[18px] glass-soft p-6 text-[13px] text-[#99afda]">Sign in to continue.</div>;
  }
  if (user.role !== "admin") {
    return (
      <div className="rounded-[18px] glass-soft p-6 text-[13px] text-[#99afda]">
        🔒 The admin panel is restricted to administrators. Ask an existing admin to promote your account
        (or set <span className="mono">ADMIN_EMAILS</span> and sign in again).
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[22px] font-[700]">Admin panel</h2>
        <p className="text-[12.5px] text-[#99afda] mt-0.5">Signed in as @{user.username} · analytics, users, moderation and settings.</p>
      </div>

      <div className="flex glass-soft rounded-full p-[4px] w-fit max-w-full overflow-x-auto" role="tablist" aria-label="Admin sections">
        {TABS.map((t) => (
          <button
            key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={classNames(
              "px-4 py-[8px] rounded-full text-[13px] font-[600] whitespace-nowrap transition",
              tab === t.id ? "bg-[#dff3ff] text-[#0d2436] shadow-[0_0_18px_rgba(140,205,255,.22)]" : "text-[#c5d8f5]",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <AdminOverview />}
      {tab === "users" && <AdminUsers />}
      {tab === "moderation" && <AdminModeration />}
      {tab === "settings" && <AdminSettings />}
    </div>
  );
}
