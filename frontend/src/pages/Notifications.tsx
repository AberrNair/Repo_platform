import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";

const LEVEL_STYLES: Record<string, { bg: string; border: string; color: string; dot: string }> = {
  CRITICAL: { bg: "#FEF2F2", border: "#FECACA", color: "#991B1B", dot: "#EF4444" },
  WARNING:  { bg: "#FFFBEB", border: "#FDE68A", color: "#92400E", dot: "#F59E0B" },
  INFO:     { bg: "#ECFDF5", border: "#6EE7B7", color: "#065F46", dot: "#10B981" },
};

const CAT_ICON: Record<string, string> = {
  MATURITY: "⏰", SETTLEMENT: "🏦", COLLATERAL: "🔒", RISK: "⚠️", SYSTEM: "✅",
};

export default function Notifications() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const load = useCallback(() => {
    api.notifications().then(r => { setAlerts(r.alerts); setLastRefresh(new Date()); }).catch(e => setError((e as Error).message));
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const id = setInterval(load, 30_000); return () => clearInterval(id); }, [load]);

  const filtered = filter ? alerts.filter(a => a.level === filter) : alerts;
  const critical = alerts.filter(a => a.level === "CRITICAL").length;
  const warning  = alerts.filter(a => a.level === "WARNING").length;

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(245,158,11,0.2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#F59E0B", marginBottom: "6px", textTransform: "uppercase" }}>Risk · Alerts</div>
            <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Alerts & Notifications</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Last refreshed {lastRefresh.toLocaleTimeString("en-IN")} · auto-refreshes every 30s</p>
          </div>
          <button onClick={load} style={{ padding: "8px 20px", borderRadius: "10px", fontSize: "13px", fontWeight: 600, color: "#0A0F1E", border: "none", cursor: "pointer", background: "linear-gradient(135deg, #00D4AA, #0099CC)" }}>
            Refresh
          </button>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {/* Filter cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px", marginBottom: "24px" }}>
          {[
            { label: "CRITICAL", count: critical, accent: "#EF4444", bg: "#FEF2F2", border: "#FECACA" },
            { label: "WARNING",  count: warning,  accent: "#F59E0B", bg: "#FFFBEB", border: "#FDE68A" },
            { label: "ALL",      count: alerts.length, accent: "#00D4AA", bg: "#ECFDF5", border: "#6EE7B7" },
          ].map(s => {
            const isActive = filter === (s.label === "ALL" ? "" : s.label);
            return (
              <button key={s.label} onClick={() => setFilter(s.label === "ALL" ? "" : s.label)}
                style={{ padding: "20px", borderRadius: "14px", border: `2px solid ${isActive ? s.accent : s.border}`, background: s.bg, cursor: "pointer", textAlign: "center", transition: "all 0.15s ease", boxShadow: isActive ? `0 0 0 3px ${s.accent}20` : "none" }}>
                <div style={{ fontSize: "36px", fontWeight: 800, color: s.accent, lineHeight: 1 }}>{s.count}</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginTop: "8px" }}>{s.label}</div>
              </button>
            );
          })}
        </div>

        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        {/* Alert list */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {filtered.length === 0 && (
            <div style={{ padding: "60px", textAlign: "center", background: "#F8FAFF", borderRadius: "14px", border: "2px dashed #E2E8F0" }}>
              <div style={{ fontSize: "40px", marginBottom: "12px" }}>✅</div>
              <div style={{ fontSize: "15px", fontWeight: 600, color: "#475569" }}>No alerts in this category</div>
              <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "4px" }}>All systems operating normally</div>
            </div>
          )}
          {filtered.map(a => {
            const ls = LEVEL_STYLES[a.level] ?? LEVEL_STYLES.INFO;
            return (
              <div key={a.id} style={{ borderRadius: "14px", border: `1px solid ${ls.border}`, background: ls.bg, padding: "16px 20px", display: "flex", alignItems: "flex-start", gap: "14px" }}>
                <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: ls.dot, flexShrink: 0, marginTop: "4px" }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                    <span style={{ fontSize: "18px" }}>{CAT_ICON[a.category] ?? "📌"}</span>
                    <span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "rgba(0,0,0,0.06)", color: ls.color }}>{a.level}</span>
                    <span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", color: ls.color, background: "rgba(0,0,0,0.04)" }}>{a.category}</span>
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: ls.color, marginBottom: "4px" }}>{a.title}</div>
                  <div style={{ fontSize: "13px", color: ls.color, opacity: 0.8 }}>{a.message}</div>
                  {a.tradeId && <div style={{ fontFamily: "monospace", fontSize: "11px", color: ls.color, opacity: 0.6, marginTop: "6px" }}>Trade: {a.tradeId}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
