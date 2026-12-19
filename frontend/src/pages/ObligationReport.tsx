import { useEffect, useState } from "react";
import { api } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function ObligationReport() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.reportObligations().then(setData).catch(e => setError((e as Error).message)); }, []);

  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };
  const td0: React.CSSProperties = { padding: "12px 16px", borderBottom: "1px solid #F8FAFC", fontSize: "13px" };

  if (error) return <div><PageHeader /><div style={{ padding: "24px 32px", color: "#991B1B", fontSize: "13px" }}>{error}</div></div>;
  if (!data) return <div><PageHeader /><div style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>Loading obligations...</div></div>;

  const netSettlement = Math.abs(data.totalForwardLeg - data.totalReadyLeg);
  const stats = [
    { label: "Ready Leg", value: fmtCr(data.totalReadyLeg), sub: `${data.readyLeg.length} pending trades`, accent: "#F59E0B" },
    { label: "Forward Leg", value: fmtCr(data.totalForwardLeg), sub: `${data.forwardLeg.length} active trades`, accent: "#3B82F6" },
    { label: "Net Settlement", value: fmtCr(netSettlement), sub: "Forward − Ready", accent: "#8B5CF6" },
    { label: "Total", value: fmtCr(data.totalReadyLeg + data.totalForwardLeg), sub: "Combined obligations", accent: "#00D4AA" },
  ];

  const OblTable = ({ trades, leg }: { trades: any[]; leg: "ready" | "forward" }) => {
    if (!trades.length) return <div style={{ padding: "32px", textAlign: "center", color: "#94A3B8", fontSize: "13px", background: "#F8FAFC", borderRadius: "10px", border: "1px dashed #E2E8F0" }}>No obligations.</div>;
    return (
      <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E2E8F0", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Trade ID","Borrower","Lender",leg==="ready"?"Ready Leg Payable":"Forward Leg Due",leg==="ready"?"Cycle":"Maturity"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {trades.map((t, i) => (
              <tr key={t.trade_id} style={{ background: i%2===0?"#FFFFFF":"#FAFBFF" }}>
                <td style={{ ...td0, fontFamily: "monospace", fontSize: "11px", color: "#64748B" }}>{t.trade_id.slice(0,20)}...</td>
                <td style={{ ...td0, fontWeight: 500, color: "#0F172A" }}>{t.borrower_name ?? "—"}</td>
                <td style={{ ...td0, fontWeight: 500, color: "#0F172A" }}>{t.lender_name ?? "—"}</td>
                <td style={{ ...td0, fontWeight: 700, color: "#0F172A" }}>{fmtCr(leg==="ready"?t.ready_leg_value:t.face_value)}</td>
                <td style={{ ...td0, color: "#64748B" }}>{leg==="ready"?t.settlement_cycle:fmtDate(t.maturity_date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div>
      <PageHeader />
      <div style={{ padding: "24px 32px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px", marginBottom: "24px" }}>
          {stats.map(s => (
            <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>{s.label}</div>
              <div style={{ fontSize: "20px", fontWeight: 700, color: "#0F172A", marginBottom: "4px" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
            </div>
          ))}
        </div>

        <div style={{ marginBottom: "20px" }}>
          <div style={{ borderLeft: "4px solid #F59E0B", paddingLeft: "14px", marginBottom: "14px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>Ready Leg — Pending Trades ({data.readyLeg.length})</div>
            <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "2px" }}>Settle Leg 1 to receive cash and lock collateral.</div>
          </div>
          <OblTable trades={data.readyLeg} leg="ready" />
        </div>

        <div>
          <div style={{ borderLeft: "4px solid #3B82F6", paddingLeft: "14px", marginBottom: "14px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>Forward Leg — Active Trades due at Maturity ({data.forwardLeg.length})</div>
            <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "2px" }}>Full face value repayable at maturity date.</div>
          </div>
          <OblTable trades={data.forwardLeg} leg="forward" />
        </div>
      </div>
    </div>
  );
}

function PageHeader() {
  return (
    <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(59,130,246,0.2)" }}>
      <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#60A5FA", marginBottom: "6px", textTransform: "uppercase" }}>Reports · Obligations</div>
      <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Obligation Report</h1>
      <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Daily ready leg and forward leg settlement obligations across all active members.</p>
    </div>
  );
}


