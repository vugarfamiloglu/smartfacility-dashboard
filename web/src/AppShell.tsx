import { ReactNode, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { api } from "./api";
import { live, useLive } from "./live";
import type { Metrics } from "./types";
import { confirmDialog, Icon, toast } from "./ui";

const NAV = [
  { to: "/", icon: "dashboard", label: "Dashboard", end: true },
  { to: "/devices", icon: "devices", label: "Devices" },
  { to: "/zones", icon: "zones", label: "Zones" },
  { to: "/alerts", icon: "alert", label: "Alerts" },
  { to: "/automations", icon: "rules", label: "Automations" },
  { to: "/logs", icon: "logs", label: "Activity" },
  { to: "/settings", icon: "settings", label: "Settings" },
];

function deriveHeader(path: string): { crumb: string; title: string } {
  if (path.startsWith("/devices")) return { crumb: "Control", title: "Devices" };
  if (path.startsWith("/zones")) return { crumb: "Layout", title: "Zones" };
  if (path.startsWith("/alerts")) return { crumb: "Signals", title: "Alerts" };
  if (path.startsWith("/automations")) return { crumb: "Logic", title: "Automations" };
  if (path.startsWith("/logs")) return { crumb: "System", title: "Activity log" };
  if (path.startsWith("/settings")) return { crumb: "Config", title: "Settings" };
  return { crumb: "Facility", title: "Overview" };
}

export function AppShell({ children, onLogout }: { children: ReactNode; onLogout: () => void }) {
  const loc = useLocation();
  const nav = useNavigate();
  const liveState = useLive();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sf-collapsed") === "1");
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute("data-theme") || "light");
  const [scrolled, setScrolled] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => live.onAlert((a) => (a.severity === "critical" ? toast.error : toast.warn)(a.message)), []);
  useEffect(() => { api.dashboard().then((d) => setMetrics(d.metrics)).catch(() => {}); }, []);
  useEffect(() => { if (liveState.metrics) setMetrics(liveState.metrics); }, [liveState.metrics]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 8);
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const toggleCollapse = () => setCollapsed((c) => { localStorage.setItem("sf-collapsed", c ? "0" : "1"); return !c; });
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("sf-theme", next);
    setTheme(next);
  };

  const doLogout = async () => {
    const ok = await confirmDialog({ title: "Sign out of the control panel?", message: "Your session will end and you'll return to the passcode screen.", confirmText: "Sign out", danger: true });
    if (!ok) return;
    await api.logout().catch(() => {});
    live.disconnect();
    onLogout();
    nav("/");
  };

  const head = deriveHeader(loc.pathname);
  const openAlerts = metrics?.alerts_open ?? 0;

  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand__mark"><Icon name="dashboard" size={20} /></div>
          <div className="brand__text">
            <div className="brand__name">SmartFacility</div>
            <div className="brand__sub">Building Control</div>
          </div>
        </div>
        <nav className="nav">
          <div className="nav__label">Operations</div>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav__item ${isActive ? "active" : ""}`} title={n.label}>
              <Icon name={n.icon} size={18} />
              <span className="nav__text">{n.label}</span>
              {n.to === "/alerts" && openAlerts > 0 && <span className="nav__count">{openAlerts}</span>}
            </NavLink>
          ))}
        </nav>
        <button className="powerbtn" onClick={toggleCollapse} title="Collapse rail">
          <span className="powerbtn__btn"><Icon name="power" size={18} /></span>
          <span className="powerbtn__label">{collapsed ? "Expand" : "Collapse"}</span>
        </button>
      </aside>

      <header className={`topbar ${scrolled ? "is-scrolled" : ""}`}>
        <div className="topbar__head">
          <span className="topbar__crumb">{head.crumb}</span>
          <span className="topbar__title">{head.title}</span>
        </div>
        <div className={`status-pill ${openAlerts > 0 ? "warn" : "ok"}`}>
          <span className={`live-dot ${liveState.connected ? "" : "off"}`} />
          {openAlerts > 0 ? `${openAlerts} active alert${openAlerts > 1 ? "s" : ""}` : "All systems nominal"}
          <span className="mono">{metrics ? `${metrics.devices.online}/${metrics.devices.total} online` : ""}</span>
        </div>
        <div className="top-right">
          <button className="iconbtn" onClick={toggleTheme} title="Toggle theme"><Icon name={theme === "dark" ? "sun" : "moon"} size={17} /></button>
          <button className="iconbtn" onClick={doLogout} title="Sign out"><Icon name="logout" size={17} /></button>
        </div>
      </header>

      <main className="workbench" ref={mainRef}>{children}</main>
    </div>
  );
}
