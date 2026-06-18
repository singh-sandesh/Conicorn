import React, { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutGrid, BarChart3, MessageSquare, RefreshCw, FileText, FlaskConical,
  TestTubes, Bell, Building2, Wallet, Settings as Cog, ChevronDown, LogOut,
  PanelLeftClose, PanelLeft, ClipboardList,
} from "lucide-react";
import { useApp } from "../store";
import { Logo } from "../components/ui";
import { healthColor } from "../lib/utils";

const NAV = [
  { section: null, items: [
    { to: "/app/dashboard", label: "Command Center", icon: LayoutGrid },
    { to: "/app/roas", label: "ROAS Dashboard", icon: BarChart3 },
    { to: "/app/conversations", label: "Conversations", icon: MessageSquare },
    { to: "/app/recoveries", label: "Recoveries", icon: RefreshCw },
    { to: "/app/reports", label: "Reports", icon: FileText },
  ]},
  { section: "INTELLIGENCE", items: [
    { to: "/app/creative", label: "Creative Lab", icon: FlaskConical },
    { to: "/app/alerts", label: "Alerts", icon: Bell },
  ]},
  { section: "AGENCY", items: [
    { to: "/app/clients", label: "All Clients", icon: Building2 },
    { to: "/app/onboarding", label: "Onboarding", icon: ClipboardList },
    { to: "/app/pnl", label: "Agency P&L", icon: Wallet },
    { to: "/app/settings", label: "Agency Settings", icon: Cog },
  ]},
];

function ClientSwitcher({ collapsed }) {
  const { clients, activeClient, selectClient } = useApp();
  const [open, setOpen] = useState(false);
  if (collapsed) {
    return <div style={{ padding: "0 14px", marginBottom: 12 }}>
      <div style={{ width: 28, height: 28, borderRadius: "50%", background: activeClient?.color || "#444",
        display: "grid", placeItems: "center", fontSize: 11, fontWeight: 600, color: "#05070D" }}>
        {activeClient?.name?.[0]}
      </div>
    </div>;
  }
  return (
    <div style={{ padding: "0 14px", marginBottom: 14, position: "relative" }}>
      <button data-testid="client-switcher" onClick={() => setOpen(!open)} style={{ width: "100%",
        display: "flex", alignItems: "center", gap: 10, background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
        padding: "8px 12px", cursor: "pointer", color: "var(--text-primary)" }}>
        <span style={{ width: 9, height: 9, borderRadius: "50%", flexShrink: 0,
          background: healthColor(activeClient?.health_score || 0),
          transition: "background 400ms var(--ease-standard)" }} />
        <span style={{ flex: 1, textAlign: "left", fontSize: 13, fontWeight: 500, overflow: "hidden",
          textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{activeClient?.name || "Select client"}</span>
        <ChevronDown size={15} color="var(--text-secondary)" />
      </button>
      {open && (
        <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 14, right: 14, zIndex: 50,
          background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-lg)", overflow: "hidden",
          animation: "dd 160ms var(--ease-out)" }}>
          <style>{`@keyframes dd { from { opacity:0; transform: scale(0.96);} }`}</style>
          {clients.map((c) => (
            <button key={c.id} data-testid={`client-option-${c.slug}`}
              onClick={() => { selectClient(c.id); setOpen(false); }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 12px",
                background: c.id === activeClient?.id ? "var(--bg-overlay)" : "transparent",
                border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 13 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: healthColor(c.health_score) }} />
              <span style={{ flex: 1, textAlign: "left" }}>{c.name}</span>
              <span className="font-data" style={{ fontSize: 11, color: "var(--text-secondary)" }}>{c.health_score}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  const nav = useNavigate();
  const loc = useLocation();
  const { user, logout } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const W = collapsed ? 64 : 248;

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "var(--bg-base)" }}>
      <aside style={{ width: W, flexShrink: 0, borderRight: "1px solid var(--border-subtle)",
        background: "var(--bg-base)", position: "sticky", top: 0, height: "100vh",
        display: "flex", flexDirection: "column", transition: "width 200ms var(--ease-standard)",
        paddingTop: 18, paddingBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 16px 16px" }}>
          {!collapsed ? <Logo size={26} /> : <Logo size={24} showText={false} />}
        </div>
        <ClientSwitcher collapsed={collapsed} />
        <nav style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
          {NAV.map((grp, gi) => (
            <div key={gi} style={{ marginBottom: 8 }}>
              {grp.section && !collapsed && <div className="label-caps" style={{ padding: "10px 18px 6px",
                fontSize: 10, color: "var(--text-muted)" }}>{grp.section}</div>}
              {grp.section && !collapsed ? null : gi > 0 && <div style={{ height: 1,
                background: "var(--border-subtle)", margin: "8px 16px" }} />}
              {grp.items.map((it) => {
                const active = loc.pathname === it.to;
                const Icon = it.icon;
                return (
                  <button key={it.to} data-testid={`nav-${it.to.split("/").pop()}`}
                    onClick={() => nav(it.to)}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 12,
                      padding: "10px 16px", border: "none", cursor: "pointer", fontSize: 13.5,
                      fontWeight: active ? 600 : 500,
                      color: active ? "var(--text-primary)" : "var(--text-secondary)",
                      background: active ? "var(--bg-elevated)" : "transparent",
                      borderLeft: active ? "2px solid var(--brand-primary)" : "2px solid transparent",
                      transition: "all var(--duration-fast) var(--ease-standard)",
                      justifyContent: collapsed ? "center" : "flex-start" }}
                    onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "var(--bg-surface)"; }}
                    onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}>
                    <Icon size={17} style={{ flexShrink: 0 }} />
                    {!collapsed && <span style={{ whiteSpace: "nowrap" }}>{it.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12, marginTop: 8 }}>
          <button onClick={() => setCollapsed(!collapsed)} data-testid="sidebar-toggle"
            style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "8px 16px",
              border: "none", background: "transparent", color: "var(--text-muted)", cursor: "pointer",
              justifyContent: collapsed ? "center" : "flex-start", fontSize: 13 }}>
            {collapsed ? <PanelLeft size={17} /> : <><PanelLeftClose size={17} /><span>Collapse</span></>}
          </button>
          {!collapsed && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px" }}>
              <div style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--brand-primary)",
                display: "grid", placeItems: "center", fontSize: 12, fontWeight: 600 }}>{user?.name?.[0]}</div>
              <div style={{ flex: 1, overflow: "hidden" }}>
                <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden",
                  textOverflow: "ellipsis" }}>{user?.name}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{user?.role}</div>
              </div>
              <button onClick={logout} data-testid="logout-btn" style={{ background: "none", border: "none",
                color: "var(--text-secondary)", cursor: "pointer", padding: 4 }}><LogOut size={16} /></button>
            </div>
          )}
        </div>
      </aside>
      <main style={{ flex: 1, minWidth: 0, padding: "28px 32px", position: "relative" }}>
        <Outlet />
      </main>
    </div>
  );
}
