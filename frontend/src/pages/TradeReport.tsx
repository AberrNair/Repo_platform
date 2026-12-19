import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const STATUS_COLORS: Record<string, { bg: string; color: string; dot: string }> = {
  PENDING:  { bg: "#FEF3C7", color: "#92400E", dot: "#F59E0B" },
  ACTIVE:   { bg: "#EFF6FF", color: "#1E40AF", dot: "#3B82F6" },
  SETTLED:  { bg: "#ECFDF5", color: "#065F46", dot: "#10B981" },
};

export default function TradeReport() {
  const [trades, setTrades] = useState<any[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.reportTrades(filter || undefined).then(r => setTrades(r.trades)).catch(e => setError((e as Error).message));
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const totalVolume = trades.reduce((s, t) => s + t.face_value, 0);
  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };
  const td0: React.CSSProperties = { padding: "12px 16px", borderBottom: "1px solid #F8FAFC", fontSize: "13px" };

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(59,130,246,0.2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#60A5FA", marginBottom: "6px", textTransform: "uppercase" }}>Reports · Trades</div>
            <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Trade Report</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Complete record of all executed trades for audit and regulatory reporting.</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "22px", fontWeight: 700, color: "#00D4AA" }}>{fmtCr(totalVolume)}</div>
            <div style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>Total volume · {trades.length} trades</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {/* Filter row */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
          <select value={filter} onChange={e => setFilter(e.target.value)}
            style={{ padding: "10px 16px", borderRadius: "10px", fontSize: "13px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", outline: "none", cursor: "pointer" }}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ACTIVE">Active</option>
            <option value="SETTLED">Settled</option>
          </select>
          <div style={{ fontSize: "13px", color: "#94A3B8" }}>{trades.length} trades · Total: <span style={{ fontWeight: 700, color: "#00D4AA" }}>{fmtCr(totalVolume)}</span></div>
        </div>

        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Trade ID","Borrower","Lender","Basket","Face Value","Ready Leg","Rate","Tenor","Cycle","Maturity","Status","Tx Hash"]
                .map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {trades.length === 0 && <tr><td colSpan={12} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "40px" }}>No trades found.</td></tr>}
                {trades.map((t, i) => {
                  const sc = STATUS_COLORS[t.status] ?? STATUS_COLORS.SETTLED;
                  return (
                    <tr key={t.trade_id} style={{ background: i%2===0?"#FFFFFF":"#FAFBFF" }}>
                      <td style={{ ...td0, fontFamily: "monospace", fontSize: "11px", color: "#64748B" }}>{t.trade_id.slice(0,18)}...</td>
                      <td style={{ ...td0, fontSize: "12px", color: "#0F172A", fontWeight: 500 }}>{t.borrower_name ?? "—"}</td>
                      <td style={{ ...td0, fontSize: "12px", color: "#0F172A", fontWeight: 500 }}>{t.lender_name ?? "—"}</td>
                      <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "#00D4AA18", color: "#00D4AA", border: "1px solid #00D4AA40" }}>{t.basket_code}</span></td>
                      <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{fmtCr(t.face_value)}</td>
                      <td style={{ ...td0, color: "#64748B" }}>{fmtCr(t.ready_leg_value)}</td>
                      <td style={{ ...td0, color: "#64748B" }}>{(t.repo_rate*100).toFixed(4)}%</td>
                      <td style={{ ...td0, color: "#64748B" }}>{t.tenor}d</td>
                      <td style={{ ...td0, color: "#64748B" }}>{t.settlement_cycle}</td>
                      <td style={{ ...td0, color: "#64748B", whiteSpace: "nowrap" }}>{fmtDate(t.maturity_date)}</td>
                      <td style={td0}><span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: sc.bg, color: sc.color }}><span style={{ width: 5, height: 5, borderRadius: "50%", background: sc.dot }} />{t.status}</span></td>
                      <td style={{ ...td0, fontFamily: "monospace", fontSize: "11px", color: "#94A3B8" }}>{t.trade_hash ? t.trade_hash.slice(0,12)+"…" : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}


