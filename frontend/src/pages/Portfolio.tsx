import { useEffect, useState, useCallback } from "react";
import { api, type PortfolioResponse, type Trade } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const inr = (n: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
const cr = (n: number) => `${(n / 1e7).toFixed(2)} Cr`;

const STATUS_COLORS: Record<string, { bg: string; color: string; dot: string }> = {
  PENDING:  { bg: "#FEF3C7", color: "#92400E", dot: "#F59E0B" },
  ACTIVE:   { bg: "#ECFDF5", color: "#065F46", dot: "#10B981" },
  SETTLED:  { bg: "#F8FAFC", color: "#475569", dot: "#94A3B8" },
  ROLLED:   { bg: "#EFF6FF", color: "#1E40AF", dot: "#3B82F6" },
  FAILED:   { bg: "#FEF2F2", color: "#991B1B", dot: "#EF4444" },
};

export default function Portfolio() {
  const { user } = useAuth();
  const [data, setData] = useState<PortfolioResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    api.portfolio().then(setData).catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    load();
    const base = (import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/^http/, "ws");
    const ws = new WebSocket(`${base}/ws`);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (["TradeCreated","ReadyLegSettled","TradeSettled"].includes(msg.type)) load();
      } catch { }
    };
    return () => ws.close();
  }, [load]);

  const isAdmin = user?.role === "ADMIN" || user?.role === "CLEARING_MEMBER";

  const settle = async (t: Trade) => {
    setBusyId(t.trade_id); setError(null);
    try {
      if (t.status === "PENDING") await api.settleReadyLeg(t.trade_id);
      else if (t.status === "ACTIVE") await api.settleForwardLeg(t.trade_id);
      load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusyId(null); }
  };

  const tbl: React.CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: "13px" };
  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };
  const td0: React.CSSProperties = { padding: "13px 16px", borderBottom: "1px solid #F8FAFC" };

  if (!data) return (
    <div>
      <PageHeader user={user} />
      <div style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>Loading portfolio...</div>
    </div>
  );

  return (
    <div>
      <PageHeader user={user} />
      <div style={{ padding: "24px 32px" }}>
        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        {/* Limit cards */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
          {[
            { label: "Borrowing Limit", value: `e₹${inr(data.member?.borrowingLimit ?? 0)}`, accent: "#00D4AA", icon: "↓" },
            { label: "Lending Capacity", value: `e₹${inr(data.member?.lendingCapacity ?? 0)}`, accent: "#3B82F6", icon: "↑" },
          ].map(s => (
            <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                <span style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase" }}>{s.label}</span>
                <span style={{ fontSize: "18px", color: s.accent }}>{s.icon}</span>
              </div>
              <div style={{ fontSize: "24px", fontWeight: 700, color: "#0F172A" }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Open positions */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", marginBottom: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Open Positions</div>
            <div style={{ fontSize: "11px", color: "#94A3B8" }}>{data.positions.length} trades</div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={tbl}>
              <thead><tr>{["Trade ID","Side","Basket","Face Value","Ready Leg","Rate","Status",...(isAdmin?["Action"]:[])]
                .map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {data.positions.length === 0 && (
                  <tr><td colSpan={isAdmin?8:7} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "40px" }}>No open positions. Place an order on the Trade Desk.</td></tr>
                )}
                {data.positions.map((t, i) => {
                  const sc = STATUS_COLORS[t.status] ?? STATUS_COLORS.SETTLED;
                  return (
                    <tr key={t.trade_id} style={{ background: i%2===0?"#FFFFFF":"#FAFBFF" }}>
                      <td style={{ ...td0, fontFamily: "monospace", fontSize: "11px", color: "#64748B" }}>{t.trade_id.slice(0,20)}...</td>
                      <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: t.side==="BORROW"?"#FEF3C7":"#ECFDF5", color: t.side==="BORROW"?"#92400E":"#065F46" }}>{t.side}</span></td>
                      <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "#00D4AA18", color: "#00D4AA", border: "1px solid #00D4AA40" }}>{t.basket_code}</span></td>
                      <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>e₹{cr(t.face_value)}</td>
                      <td style={{ ...td0, color: "#64748B" }}>e₹{cr(t.ready_leg_value)}</td>
                      <td style={{ ...td0, color: "#64748B" }}>{(t.repo_rate*100).toFixed(2)}%</td>
                      <td style={td0}><span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: sc.bg, color: sc.color }}><span style={{ width: 5, height: 5, borderRadius: "50%", background: sc.dot }} />{t.status}</span></td>
                      {isAdmin && <td style={td0}>{(t.status==="PENDING"||t.status==="ACTIVE") && (
                        <button onClick={() => settle(t)} disabled={busyId===t.trade_id}
                          style={{ padding: "6px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: 700, color: "#FFFFFF", border: "none", cursor: "pointer", background: t.status==="PENDING"?"linear-gradient(135deg,#F59E0B,#D97706)":"linear-gradient(135deg,#3B82F6,#1D4ED8)", opacity: busyId===t.trade_id?0.5:1 }}>
                          {busyId===t.trade_id?"..." : t.status==="PENDING"?"Settle ready leg":"Settle forward leg"}
                        </button>
                      )}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Collateral */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Collateral</div>
            <div style={{ fontSize: "11px", color: "#94A3B8" }}>{data.collateral.length} tokens</div>
          </div>
          <table style={tbl}>
            <thead><tr>{["ISIN","Basket","Rating","Eligible Value","Status"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>
              {data.collateral.length === 0 && <tr><td colSpan={5} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "40px" }}>No collateral pledged.</td></tr>}
              {data.collateral.map((c, i) => (
                <tr key={c.token_id} style={{ background: i%2===0?"#FFFFFF":"#FAFBFF" }}>
                  <td style={{ ...td0, fontFamily: "monospace", fontSize: "12px", color: "#0F172A", fontWeight: 500 }}>{c.isin}</td>
                  <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "#00D4AA18", color: "#00D4AA", border: "1px solid #00D4AA40" }}>{c.basket_code}</span></td>
                  <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "#EFF6FF", color: "#1E40AF", border: "1px solid #BFDBFE" }}>{c.rating}</span></td>
                  <td style={{ ...td0, fontWeight: 700, color: "#00D4AA" }}>e₹{cr(c.eligible_value)}</td>
                  <td style={td0}><span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: c.status==="LOCKED"?"#FEF3C7":"#ECFDF5", color: c.status==="LOCKED"?"#92400E":"#065F46" }}><span style={{ width: 5, height: 5, borderRadius: "50%", background: c.status==="LOCKED"?"#F59E0B":"#10B981" }} />{c.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function PageHeader({ user }: { user: any }) {
  return (
    <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(0,212,170,0.15)" }}>
      <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#3B82F6", marginBottom: "6px", textTransform: "uppercase" }}>Positions · Portfolio</div>
      <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Portfolio & Positions</h1>
      <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>{user?.entityName} · {user?.role}</p>
    </div>
  );
}


