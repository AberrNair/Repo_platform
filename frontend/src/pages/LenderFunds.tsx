import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function LenderFunds() {
  const { user } = useAuth();
  const [portfolio, setPortfolio] = useState<any>(null);
  const [trades, setTrades] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.portfolio().then(setPortfolio).catch(e => setError((e as Error).message));
    api.listTrades().then(r => setTrades(r.trades)).catch(() => {});
  }, []);

  if (error) return <div><PageHeader /><div style={{ padding: "24px 32px", color: "#991B1B", fontSize: "13px" }}>{error}</div></div>;
  if (!portfolio) return <div><PageHeader /><div style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>Loading...</div></div>;

  const isAdmin = user?.role === "ADMIN" || user?.role === "CLEARING_MEMBER";
  const activeLends = trades.filter(t => (isAdmin || t.lender_did === user?.did) && t.status === "ACTIVE");
  const totalLent = activeLends.reduce((s: number, t: any) => s + t.ready_leg_value, 0);
  const earnings = activeLends.reduce((s: number, t: any) => s + t.ready_leg_value * (t.repo_rate / 100 / 365) * t.tenor, 0);
  const capacity = portfolio.member?.lendingCapacity ?? 0;
  const utilisedPct = (capacity + totalLent) > 0 ? Math.round((totalLent / (capacity + totalLent)) * 1000) / 10 : 0;
  const barColor = utilisedPct >= 90 ? "#EF4444" : utilisedPct >= 75 ? "#F59E0B" : "#00D4AA";

  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };
  const td0: React.CSSProperties = { padding: "13px 16px", borderBottom: "1px solid #F8FAFC", fontSize: "13px" };

  return (
    <div>
      <PageHeader />
      <div style={{ padding: "24px 32px" }}>
        {/* Stat cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px", marginBottom: "20px" }}>
          {[
            { label: "Capacity Remaining", value: fmtCr(capacity), accent: "#00D4AA", sub: "Available to lend" },
            { label: "Currently Lent", value: fmtCr(totalLent), accent: "#3B82F6", sub: `${activeLends.length} active trades` },
            { label: "Utilised", value: `${utilisedPct}%`, accent: utilisedPct>=90?"#EF4444":utilisedPct>=75?"#F59E0B":"#10B981", sub: "Of total capacity" },
            { label: "Est. Interest", value: fmtCr(earnings), accent: "#10B981", sub: "Accrued on active trades" },
          ].map(s => (
            <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>{s.label}</div>
              <div style={{ fontSize: "22px", fontWeight: 700, color: "#0F172A", marginBottom: "4px" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Utilisation bar */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", marginBottom: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
            <div>
              <div style={{ fontSize: "13px", fontWeight: 600, color: "#0F172A" }}>Lending Capacity Utilisation</div>
              <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: "2px" }}>Cash margin deployed vs total available capacity</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "18px", fontWeight: 700, color: barColor }}>{utilisedPct}%</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{fmtCr(totalLent)} of {fmtCr(totalLent + capacity)}</div>
            </div>
          </div>
          <div style={{ height: "10px", borderRadius: "5px", background: "#F1F5F9", overflow: "hidden" }}>
            <div style={{ height: "100%", borderRadius: "5px", width: `${Math.min(utilisedPct,100)}%`, background: barColor, transition: "width 0.5s ease" }} />
          </div>
        </div>

        {/* Active lend table */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Active Lend Allocations</div>
            <div style={{ fontSize: "11px", color: "#94A3B8" }}>{activeLends.length} trades</div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Trade ID","Basket","Lent","Face Value","Rate","Tenor","Maturity","Est. Interest"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {activeLends.length === 0 && <tr><td colSpan={8} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "40px" }}>No active lend allocations.</td></tr>}
                {activeLends.map((t: any, i: number) => (
                  <tr key={t.trade_id} style={{ background: i%2===0?"#FFFFFF":"#FAFBFF" }}>
                    <td style={{ ...td0, fontFamily: "monospace", fontSize: "11px", color: "#64748B" }}>{t.trade_id.slice(0,20)}...</td>
                    <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "#00D4AA18", color: "#00D4AA", border: "1px solid #00D4AA40" }}>{t.basket_code}</span></td>
                    <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{fmtCr(t.ready_leg_value)}</td>
                    <td style={{ ...td0, color: "#64748B" }}>{fmtCr(t.face_value)}</td>
                    <td style={{ ...td0, color: "#64748B" }}>{(t.repo_rate*100).toFixed(4)}%</td>
                    <td style={{ ...td0, color: "#64748B" }}>{t.tenor}d</td>
                    <td style={{ ...td0, color: "#64748B", whiteSpace: "nowrap" }}>{fmtDate(t.maturity_date)}</td>
                    <td style={{ ...td0, fontWeight: 700, color: "#10B981" }}>{fmtCr(t.ready_leg_value*(t.repo_rate/100/365)*t.tenor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function PageHeader() {
  return (
    <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(59,130,246,0.2)" }}>
      <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#3B82F6", marginBottom: "6px", textTransform: "uppercase" }}>Trading · Lender Funds</div>
      <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Lender Fund Management</h1>
      <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Cash margin, lending capacity, and interest earnings across active allocations.</p>
    </div>
  );
}


