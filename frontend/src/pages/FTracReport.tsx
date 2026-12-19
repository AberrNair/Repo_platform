import { useEffect, useState } from "react";
import { api } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(4)} Cr`;
const fmtDate = (s: string) => {
  try { return new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  catch { return s; }
};

export default function FTracReport() {
  const [trades, setTrades] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.reportTrades(undefined)
      .then(r => { setTrades(r.trades); setLoading(false); })
      .catch(e => { setError((e as Error).message); setLoading(false); });
  }, []);

  const th: React.CSSProperties = { padding: "10px 14px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC", whiteSpace: "nowrap" };
  const td0: React.CSSProperties = { padding: "11px 14px", borderBottom: "1px solid #F8FAFC", fontSize: "12px" };

  const reportDate = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

  const downloadReport = () => {
    const lines = trades.map(t =>
      `${t.trade_id}|${t.collateral_isin ?? ""}|${t.basket_code}|${(t.repo_rate * 100).toFixed(4)}%|${t.face_value}|${t.ready_leg_value}|${t.face_value}|${t.settlement_cycle}|${t.status}`
    ).join("\n");
    const d = document.createElement("a");
    d.href = "data:text/plain;charset=utf-8," + encodeURIComponent(lines);
    d.download = `FTRAC_${new Date().toISOString().slice(0, 10)}.txt`;
    d.click();
  };

  return (
    <div>
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(59,130,246,0.2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#60A5FA", marginBottom: "6px", textTransform: "uppercase" }}>Reports · F-TRAC</div>
            <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>F-TRAC Trade Reporting</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>FIMMDA Trade Reporting & Confirmation System — mandatory RBI reporting for all corporate bond repo transactions.</p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", fontSize: "11px", fontWeight: 600, color: "#60A5FA" }}>FIMMDA Standard</div>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(0,212,170,0.15)", border: "1px solid rgba(0,212,170,0.3)", fontSize: "11px", fontWeight: 600, color: "#00D4AA" }}>RBI Mandated</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        <div style={{ padding: "16px 20px", borderRadius: "12px", background: "linear-gradient(135deg, #0A0F1E, #0F1A2E)", border: "1px solid rgba(0,212,170,0.2)", marginBottom: "20px", display: "flex", alignItems: "flex-start", gap: "14px" }}>
          <div style={{ fontSize: "20px", flexShrink: 0 }}>📡</div>
          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#00D4AA", marginBottom: "4px" }}>What is F-TRAC?</div>
            <div style={{ fontSize: "12px", color: "#64748B", lineHeight: 1.6 }}>F-TRAC (FIMMDA Trade Reporting & Confirmation) is the RBI-mandated system for reporting all corporate bond repo transactions within 15 minutes of execution. Repo Tokenization auto-generates F-TRAC compliant reports from the live ledger. In production this connects directly to the FIMMDA API for real-time submission.</div>
          </div>
        </div>

        {loading && <div style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>Loading trades...</div>}
        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        {!loading && !error && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px", marginBottom: "20px" }}>
              {[
                { label: "Total Trades", value: String(trades.length), accent: "#3B82F6", sub: "All statuses" },
                { label: "Reportable", value: String(trades.filter(t => t.status !== "PENDING").length), accent: "#00D4AA", sub: "Active + Settled" },
                { label: "Report Date", value: reportDate, accent: "#F59E0B", sub: "As of today" },
                { label: "Status", value: generated ? "Generated" : "Ready", accent: generated ? "#10B981" : "#A78BFA", sub: generated ? "F-TRAC format ready" : "Click Generate" },
              ].map(s => (
                <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "18px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px" }}>{s.label}</div>
                  <div style={{ fontSize: "18px", fontWeight: 700, color: "#0F172A", marginBottom: "3px" }}>{s.value}</div>
                  <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
              <button onClick={() => setGenerated(true)}
                style={{ padding: "11px 24px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, color: "#0A0F1E", border: "none", cursor: "pointer", background: "linear-gradient(135deg, #00D4AA, #0099CC)", boxShadow: "0 4px 12px rgba(0,212,170,0.3)" }}>
                ⚡ Generate F-TRAC Report
              </button>
              <button onClick={downloadReport}
                style={{ padding: "11px 24px", borderRadius: "10px", fontSize: "13px", fontWeight: 600, color: "#64748B", border: "1.5px solid #E2E8F0", background: "#FFFFFF", cursor: "pointer" }}>
                ↓ Download .txt
              </button>
            </div>

            <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ padding: "14px 20px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>F-TRAC Compliant Trade Report</div>
                <div style={{ fontSize: "11px", color: "#94A3B8" }}>FIMMDA Format · {reportDate}</div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "900px" }}>
                  <thead>
                    <tr>{["Trade ID","ISIN","Basket","Repo Rate","Face Value","Ready Leg","Forward Leg","Cycle","Maturity","Status","F-TRAC Status"].map(h => <th key={h} style={th}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {trades.length === 0 && <tr><td colSpan={11} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "40px" }}>No trades to report.</td></tr>}
                    {trades.map((t, i) => {
                      const reported = t.status !== "PENDING" && generated;
                      const sc = t.status === "SETTLED" ? { bg: "#ECFDF5", color: "#065F46", dot: "#10B981" } : t.status === "ACTIVE" ? { bg: "#EFF6FF", color: "#1E40AF", dot: "#3B82F6" } : { bg: "#FEF3C7", color: "#92400E", dot: "#F59E0B" };
                      return (
                        <tr key={t.trade_id} style={{ background: i % 2 === 0 ? "#FFFFFF" : "#FAFBFF", borderBottom: "1px solid #F8FAFC" }}>
                          <td style={{ ...td0, fontFamily: "monospace", fontSize: "10px", color: "#64748B" }}>{String(t.trade_id).slice(0, 18)}...</td>
                          <td style={{ ...td0, fontFamily: "monospace", fontSize: "11px", color: "#0F172A", fontWeight: 500 }}>{t.collateral_isin ?? "—"}</td>
                          <td style={td0}><span style={{ padding: "2px 8px", borderRadius: "5px", fontSize: "10px", fontWeight: 700, background: "#00D4AA18", color: "#00D4AA", border: "1px solid #00D4AA30" }}>{t.basket_code}</span></td>
                          <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{(t.repo_rate * 100).toFixed(4)}%</td>
                          <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{fmtCr(t.face_value)}</td>
                          <td style={{ ...td0, color: "#64748B" }}>{fmtCr(t.ready_leg_value)}</td>
                          <td style={{ ...td0, color: "#64748B" }}>{fmtCr(t.face_value)}</td>
                          <td style={{ ...td0, color: "#64748B" }}>{t.settlement_cycle}</td>
                          <td style={{ ...td0, color: "#64748B", whiteSpace: "nowrap" }}>{fmtDate(t.maturity_date)}</td>
                          <td style={td0}><span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: "20px", fontSize: "10px", fontWeight: 600, background: sc.bg, color: sc.color }}><span style={{ width: 4, height: 4, borderRadius: "50%", background: sc.dot }} />{t.status}</span></td>
                          <td style={td0}>
                            {reported ? <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: "20px", fontSize: "10px", fontWeight: 700, background: "#ECFDF5", color: "#065F46" }}>✓ Reported</span>
                              : t.status === "PENDING" ? <span style={{ fontSize: "10px", color: "#94A3B8" }}>Pending settlement</span>
                              : <span style={{ fontSize: "10px", color: "#F59E0B", fontWeight: 600 }}>Awaiting generation</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ marginTop: "16px", padding: "14px 18px", borderRadius: "10px", background: "#F8FAFC", border: "1px solid #F1F5F9", fontSize: "12px", color: "#94A3B8", lineHeight: 1.6 }}>
              <strong style={{ color: "#475569" }}>Regulatory note:</strong> Under RBI Master Directions on Repo in Corporate Debt Securities, all repo trades must be reported to F-TRAC within 15 minutes of execution. Repo Tokenization auto-generates this report from the live Hyperledger Fabric ledger. In production, this connects directly to the FIMMDA API endpoint for real-time submission to RBI and SEBI.
            </div>
          </>
        )}
      </div>
    </div>
  );
}



