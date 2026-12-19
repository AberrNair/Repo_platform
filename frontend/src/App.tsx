import { useState, useEffect, useCallback } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { api } from "./lib/api";
import Login from "./pages/Login";
import Apply from "./pages/Apply";
import Landing from "./pages/Landing";
import Portfolio from "./pages/Portfolio";
import KycReview from "./pages/KycReview";
import Risk from "./pages/Risk";
import AuditLog from "./pages/AuditLog";
import Settlement from "./pages/Settlement";
import Collateral from "./pages/Collateral";
import AssetLedger from "./pages/AssetLedger";
import Rollover from "./pages/Rollover";
import LenderFunds from "./pages/LenderFunds";
import Notifications from "./pages/Notifications";
import ExposureLimits from "./pages/ExposureLimits";
import TradeReport from "./pages/TradeReport";
import ObligationReport from "./pages/ObligationReport";
import RegulatoryReport from "./pages/RegulatoryReport";
import FTracReport from "./pages/FTracReport";
import SystemConfig from "./pages/SystemConfig";
import TradeDesk, { type RepoOrderPayload, type OrderResult } from "./components/TradeDesk";
import LiveTicker from "./components/LiveTicker";

type Tab =
  | "trade" | "settlement" | "collateral" | "assetledger" | "rollover" | "lenderfunds"
  | "portfolio" | "risk" | "notifications"
  | "exposurelimits" | "tradereport" | "obligationreport" | "regulatoryreport"
  | "ftrac" | "systemconfig" | "kyc" | "audit";

const ALL_TABS: Tab[] = [
  "trade","settlement","collateral","rollover","lenderfunds","portfolio","risk",
  "notifications","exposurelimits","tradereport","obligationreport","regulatoryreport",
  "ftrac","systemconfig","kyc","audit",
];

type Role = "ADMIN" | "CLEARING_MEMBER" | "BORROWER" | "LENDER";

// ── Minimal hand-rolled hash router ────────────────────────────────────────
// Every navigation (tab switch, landing → login, login → apply) pushes a real
// history entry via navigate(). Automatic corrections (auth redirects, invalid
// hash fallback) use {replace:true} so they never become extra "back" stops —
// only genuine user actions do.
type Route =
  | { kind: "landing" }
  | { kind: "login" }
  | { kind: "apply" }
  | { kind: "app"; tab: Tab };

function routeToHash(r: Route): string {
  switch (r.kind) {
    case "landing": return "#/welcome";
    case "login": return "#/login";
    case "apply": return "#/apply";
    case "app": return `#/${r.tab}`;
  }
}

function parseHash(): Route | null {
  const h = window.location.hash.replace(/^#\/?/, "");
  if (h === "welcome") return { kind: "landing" };
  if (h === "login") return { kind: "login" };
  if (h === "apply") return { kind: "apply" };
  if ((ALL_TABS as string[]).includes(h)) return { kind: "app", tab: h as Tab };
  return null;
}

function defaultPreAuthRoute(): Route {
  try {
    return sessionStorage.getItem("fsv_entered_app") === "1" ? { kind: "login" } : { kind: "landing" };
  } catch {
    return { kind: "landing" };
  }
}

const ROLE_STYLES: Record<string, { bg: string; color: string }> = {
  ADMIN:           { bg: "#F59E0B22", color: "#F59E0B" },
  CLEARING_MEMBER: { bg: "#F59E0B22", color: "#F59E0B" },
  BORROWER:        { bg: "#00D4AA22", color: "#00D4AA" },
  LENDER:          { bg: "#3B82F622", color: "#3B82F6" },
};

interface NavItem { tab: Tab; icon: string; label: string; roles: Role[]; }
interface NavGroup { id: string; label: string; color: string; roles: Role[]; items: NavItem[]; }

const ALL: Role[] = ["ADMIN", "CLEARING_MEMBER", "BORROWER", "LENDER"];
const ADMIN_ONLY: Role[] = ["ADMIN", "CLEARING_MEMBER"];

const NAV_GROUPS: NavGroup[] = [
  {
    id: "trading", label: "Trading", color: "#00D4AA", roles: ALL,
    items: [
      { tab: "trade",       icon: "⚡", label: "Trade Desk",   roles: ALL },
      { tab: "settlement",  icon: "🏦", label: "Settlement",   roles: ADMIN_ONLY },
      { tab: "rollover",    icon: "↺",  label: "Rollover",     roles: ["ADMIN", "CLEARING_MEMBER", "BORROWER"] },
      { tab: "lenderfunds", icon: "e₹",  label: "Lender Funds", roles: ["ADMIN", "CLEARING_MEMBER", "LENDER"] },
    ],
  },
  {
    id: "positions", label: "Positions", color: "#3B82F6", roles: ALL,
    items: [
      { tab: "collateral",  icon: "◆", label: "Collateral",   roles: ["ADMIN", "CLEARING_MEMBER", "BORROWER"] },
      { tab: "assetledger", icon: "⇄", label: "Asset Ledger", roles: ALL },
      { tab: "portfolio",   icon: "▦", label: "Portfolio",    roles: ALL },
    ],
  },
  {
    id: "risk", label: "Risk", color: "#F59E0B", roles: ALL,
    items: [
      { tab: "risk",           icon: "◉", label: "Risk Monitor", roles: ALL },
      { tab: "notifications",  icon: "◎", label: "Alerts",       roles: ALL },
      { tab: "exposurelimits", icon: "⊟", label: "Limits",       roles: ADMIN_ONLY },
    ],
  },
  {
    id: "reports", label: "Analytics & Reports", color: "#A78BFA", roles: ADMIN_ONLY,
    items: [
      { tab: "tradereport",      icon: "≡", label: "Trades",      roles: ADMIN_ONLY },
      { tab: "obligationreport", icon: "⊞", label: "Obligations", roles: ADMIN_ONLY },
      { tab: "regulatoryreport", icon: "⊠", label: "Regulatory",  roles: ADMIN_ONLY },
      { tab: "ftrac",            icon: "📡", label: "F-TRAC",     roles: ADMIN_ONLY },
    ],
  },
  {
    id: "admin", label: "Administration", color: "#F87171", roles: ADMIN_ONLY,
    items: [
      { tab: "kyc",          icon: "◑", label: "Members",   roles: ADMIN_ONLY },
      { tab: "audit",        icon: "◐", label: "Audit Log", roles: ADMIN_ONLY },
      { tab: "systemconfig", icon: "◒", label: "Config",    roles: ADMIN_ONLY },
    ],
  },
];

const PAGE_TITLES: Record<Tab, string> = {
  trade: "Trade Desk", settlement: "Settlement Queue", collateral: "Collateral Management", assetledger: "Asset Ledger \u2014 Custody Tracking",
  rollover: "Rollover Management", lenderfunds: "Lender Funds", portfolio: "Portfolio & Positions",
  risk: "Risk Dashboard", notifications: "Alerts & Notifications", exposurelimits: "Exposure Limits",
  tradereport: "Trade Report", obligationreport: "Obligation Report", regulatoryreport: "Regulatory Reports",
  ftrac: "F-TRAC Trade Reporting", systemconfig: "System Configuration",
  kyc: "Member Management", audit: "Audit Log",
};

function Shell() {
  const { user, loading, logout } = useAuth();

  // ── All hooks live here, unconditionally, before any early return ──────
  const [route, setRoute] = useState<Route>(() => parseHash() ?? defaultPreAuthRoute());
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ trading: true, positions: true, risk: true });

  const navigate = useCallback((next: Route, opts?: { replace?: boolean }) => {
    const hash = routeToHash(next);
    if (opts?.replace) window.history.replaceState(next, "", hash);
    else window.history.pushState(next, "", hash);
    setRoute(next);
  }, []);

  // Seed a valid hash on first load if none is present.
  useEffect(() => {
    if (!parseHash()) navigate(route, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser Back / Forward — this is what makes every prior screen reachable.
  useEffect(() => {
    const onPop = () => {
      const r = parseHash();
      if (r) setRoute(r);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Keep the route consistent with auth state. Logged-out users can't sit on
  // an "app" route (e.g. after logout); logged-in users land on Trade Desk
  // instead of a stale pre-auth route. Both use replace — corrections aren't
  // user actions, so they shouldn't consume a "back" step.
  useEffect(() => {
    if (loading) return;
    if (!user && route.kind === "app") {
      navigate({ kind: "login" }, { replace: true });
    }
    if (user && route.kind !== "app") {
      navigate({ kind: "app", tab: "trade" }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading]);

  // If a hand-typed or stale hash points at a tab this role can't see,
  // fall back to Trade Desk rather than rendering a blank panel.
  useEffect(() => {
    if (!user || route.kind !== "app") return;
    const role = user.role as Role;
    const permitted = NAV_GROUPS
      .filter(g => g.roles.includes(role))
      .flatMap(g => g.items.filter(i => i.roles.includes(role)))
      .some(i => i.tab === route.tab);
    if (!permitted) navigate({ kind: "app", tab: "trade" }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, route]);

  if (loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0A0F1E" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ width: "36px", height: "36px", border: "2px solid #00D4AA", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
        <div style={{ color: "#64748B", fontSize: "13px" }}>Loading Repo Tokenization...</div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );

  if (!user) {
    if (route.kind === "landing") {
      return (
        <Landing
          onEnter={() => {
            try { sessionStorage.setItem("fsv_entered_app", "1"); } catch { /* ignore */ }
            navigate({ kind: "login" });
          }}
        />
      );
    }
    if (route.kind === "apply") {
      return <Apply onBack={() => navigate({ kind: "login" })} />;
    }
    return (
      <>
        <button
          type="button"
          onClick={() => navigate({ kind: "landing" })}
          style={{ position: "fixed", top: "16px", left: "16px", zIndex: 50, display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", borderRadius: "8px", background: "rgba(10,15,30,0.85)", border: "1px solid rgba(255,255,255,0.1)", color: "#94A3B8", fontSize: "12px", fontWeight: 600, cursor: "pointer", backdropFilter: "blur(6px)" }}
        >
          ← Back to overview
        </button>
        <Login onApplyClick={() => navigate({ kind: "apply" })} />
      </>
    );
  }

  // route.kind is guaranteed "app" past this point (enforced above).
  const activeTab: Tab = route.kind === "app" ? route.tab : "trade";
  const role = user.role as Role;
  const isAdmin = role === "ADMIN" || role === "CLEARING_MEMBER";
  const roleStyle = ROLE_STYLES[user.role] ?? { bg: "#33415533", color: "#94A3B8" };

  const visibleGroups = NAV_GROUPS
    .filter(g => g.roles.includes(role))
    .map(g => ({ ...g, items: g.items.filter(i => i.roles.includes(role)) }))
    .filter(g => g.items.length > 0);

  const toggleGroup = (id: string) => setOpenGroups(o => ({ ...o, [id]: !o[id] }));
  const goTab = (t: Tab) => navigate({ kind: "app", tab: t });

  const handleOrder = async (payload: RepoOrderPayload): Promise<OrderResult> => {
    try {
      const r = await api.placeOrder({ side: payload.side, basketCode: payload.basketCode, tenorDays: payload.tenorDays, settlementCycle: payload.settlementCycle, repoRate: payload.repoRate, faceValue: payload.faceValue });
      return { ok: true, message: `Order placed · ${r.tradeId} · ${r.tradeHash.slice(0,14)}...` };
    } catch (e) { return { ok: false, message: (e as Error).message }; }
  };

  const W = collapsed ? "56px" : "212px";

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#F0F4FF" }}>

      <aside style={{ width: W, minWidth: W, background: "#0A0F1E", display: "flex", flexDirection: "column", transition: "width 0.2s ease", overflow: "hidden", flexShrink: 0, borderRight: "1px solid rgba(0,212,170,0.1)" }}>
        <div style={{ padding: "20px 16px 16px", borderBottom: "1px solid #1E293B", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "30px", height: "30px", borderRadius: "8px", flexShrink: 0, background: "linear-gradient(135deg, #00D4AA, #0099CC)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: 800, color: "#0A0F1E" }}>F</div>
          {!collapsed && (
            <div style={{ overflow: "hidden" }}>
              <div style={{ color: "#FFFFFF", fontWeight: 700, fontSize: "13px", whiteSpace: "nowrap" }}>Repo Tokenization</div>
              <div style={{ color: "#00D4AA", fontSize: "9px", fontWeight: 600, letterSpacing: "0.1em", whiteSpace: "nowrap" }}>REPO PLATFORM</div>
            </div>
          )}
        </div>

        <nav style={{ flex: 1, overflowY: "auto", padding: "10px 0" }}>
          {visibleGroups.map(group => {
            const isOpen = collapsed ? true : (openGroups[group.id] ?? false);
            const hasActiveTab = group.items.some(i => i.tab === activeTab);
            return (
              <div key={group.id} style={{ marginBottom: "2px" }}>
                {!collapsed && (
                  <button type="button" onClick={() => toggleGroup(group.id)}
                    style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 16px 6px", background: "none", border: "none", cursor: "pointer" }}>
                    <span style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: hasActiveTab ? group.color : "#475569" }}>{group.label}</span>
                    <span style={{ fontSize: "9px", color: "#334155", transform: isOpen ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.15s ease" }}>▶</span>
                  </button>
                )}
                {isOpen && group.items.map(item => {
                  const active = activeTab === item.tab;
                  return (
                    <button key={item.tab} type="button" onClick={() => goTab(item.tab)}
                      title={collapsed ? item.label : undefined}
                      style={{ width: "100%", display: "flex", alignItems: "center", gap: "10px", padding: collapsed ? "10px 0" : "7px 16px 7px 22px", justifyContent: collapsed ? "center" : "flex-start", background: active ? "rgba(0,212,170,0.12)" : "transparent", borderLeft: active ? `3px solid ${group.color}` : "3px solid transparent", border: "none", cursor: "pointer", transition: "all 0.12s ease" }}
                      onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)"; }}
                      onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
                      <span style={{ fontSize: "13px", color: active ? group.color : "#475569", flexShrink: 0 }}>{item.icon}</span>
                      {!collapsed && <span style={{ fontSize: "12px", fontWeight: active ? 600 : 400, color: active ? "#FFFFFF" : "#64748B", whiteSpace: "nowrap" }}>{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div style={{ borderTop: "1px solid #1E293B", padding: "12px" }}>
          {collapsed ? (
            <div style={{ width: "32px", height: "32px", borderRadius: "50%", margin: "0 auto", background: roleStyle.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 700, color: roleStyle.color }}>{user.entityName?.charAt(0) ?? "U"}</div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "50%", flexShrink: 0, background: roleStyle.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 700, color: roleStyle.color }}>{user.entityName?.charAt(0) ?? "U"}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: "#E2E8F0", fontSize: "11px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.entityName}</div>
                <div style={{ color: roleStyle.color, fontSize: "9px", fontWeight: 600, letterSpacing: "0.08em" }}>{user.role}</div>
              </div>
              <button type="button" onClick={logout}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#334155", fontSize: "14px", padding: "4px", flexShrink: 0 }} title="Sign out"
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = "#EF4444"}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = "#334155"}>⏻</button>
            </div>
          )}
        </div>
      </aside>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header style={{ background: "#FFFFFF", borderBottom: "1px solid #E2E8F0", padding: "0 24px", height: "56px", display: "flex", alignItems: "center", justifyContent: "space-between", boxShadow: "0 1px 3px rgba(0,0,0,0.04)", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <button type="button" onClick={() => setCollapsed(c => !c)}
              style={{ background: "none", border: "none", cursor: "pointer", color: "#94A3B8", fontSize: "18px", display: "flex", alignItems: "center", padding: "4px" }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.color = "#0A0F1E"}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.color = "#94A3B8"}>☰</button>
            <div>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>{PAGE_TITLES[activeTab]}</div>
              <div style={{ fontSize: "10px", color: "#94A3B8", marginTop: "1px" }}>Repo Tokenization · Tokenized Repo Clearing · Hyperledger Fabric</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "5px 12px", borderRadius: "20px", background: "#ECFDF5", border: "1px solid #6EE7B7" }}>
              <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10B981", animation: "pulse 2s infinite" }} />
              <span style={{ fontSize: "11px", fontWeight: 600, color: "#065F46" }}>Live</span>
            </div>
            <div style={{ padding: "5px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: 700, background: roleStyle.bg, color: roleStyle.color }}>{user.role}</div>
          </div>
        </header>

        <LiveTicker />

        <main style={{ flex: 1, overflow: "auto", background: "#F0F4FF" }}>
          {activeTab === "trade"            && <TradeDesk onSubmitOrder={handleOrder} />}
          {activeTab === "settlement"       && isAdmin && <Settlement />}
          {activeTab === "collateral"       && <Collateral />}
          {activeTab === "assetledger"      && <AssetLedger />}
          {activeTab === "rollover"         && <Rollover />}
          {activeTab === "lenderfunds"      && <LenderFunds />}
          {activeTab === "portfolio"        && <Portfolio />}
          {activeTab === "risk"             && <Risk />}
          {activeTab === "notifications"    && <Notifications />}
          {activeTab === "exposurelimits"   && isAdmin && <ExposureLimits />}
          {activeTab === "tradereport"      && isAdmin && <TradeReport />}
          {activeTab === "obligationreport" && isAdmin && <ObligationReport />}
          {activeTab === "regulatoryreport" && isAdmin && <RegulatoryReport />}
          {activeTab === "ftrac"            && isAdmin && <FTracReport />}
          {activeTab === "systemconfig"     && isAdmin && <SystemConfig />}
          {activeTab === "kyc"              && isAdmin && <KycReview />}
          {activeTab === "audit"            && isAdmin && <AuditLog />}
        </main>

        <footer style={{ background: "#FFFFFF", borderTop: "1px solid #F1F5F9", padding: "8px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: "16px" }}>
            {["SEBI · SECC Regulations 2018", "RBI · PSS Act 2007", "Standard repo conventions"].map(t => (
              <span key={t} style={{ fontSize: "10px", color: "#CBD5E1" }}>{t}</span>
            ))}
          </div>
          <span style={{ fontSize: "10px", color: "#CBD5E1" }}>Repo Tokenization · v1.0</span>
        </footer>
      </div>

      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }`}</style>
    </div>
  );
}

export default function App() {
  return <AuthProvider><Shell /></AuthProvider>;
}




