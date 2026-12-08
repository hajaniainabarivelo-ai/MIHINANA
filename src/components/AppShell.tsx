import { NavLink, Outlet } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { Icon } from "@/components/ui";

const TABS = [
  { to: "/", label: "nav.home", icon: "home", end: true },
  { to: "/explorer", label: "nav.explore", icon: "compass", end: false },
  { to: "/communaute", label: "nav.community", icon: "users", end: false },
  { to: "/profil", label: "nav.profile", icon: "user", end: false },
];

export default function AppShell() {
  const { t, toasts, dismissToast } = useApp();

  return (
    <div className="stage">
      <div className="frame">
        <main className="relative flex min-h-0 flex-1 flex-col">
          <Outlet />
        </main>

        <nav className="tabbar" aria-label="Navigation principale">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) => `tab-item ${isActive ? "tab-item-active" : ""}`}
            >
              <span className="relative">
                <Icon name={tab.icon} size={20} />
              </span>
              <span>{t(tab.label)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="pointer-events-none absolute inset-x-0 top-2 z-50 flex flex-col items-center gap-2 px-4">
          {toasts.map((toast) => (
            <button
              key={toast.id}
              type="button"
              onClick={() => dismissToast(toast.id)}
              className={`pointer-events-auto w-full max-w-[22rem] animate-fade-up rounded-2xl px-3.5 py-2.5 text-left text-xs font-medium shadow-card ring-1 ${
                toast.tone === "success"
                  ? "bg-jade text-white ring-jade/40"
                  : toast.tone === "error"
                    ? "bg-danger text-white ring-danger/40"
                    : "bg-ink text-white ring-white/10"
              }`}
            >
              {toast.message}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
