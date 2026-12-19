import { useEffect, useState } from "react";
import { api } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;

export default function RegulatoryReport() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.reportRegulatory().then(setData).catch(e => setError((e as Error).message)); }, []);

  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };
  const td0: React.CSSProperties = { padding: "12px 16px", borderBottom: "1px solid #F8FAFC", fontSize: "13px", color: "#0F172A" };

  if (error) return <div><PageHeader /><div style={{ padding: "24px 32px", color: "#991B1B", fontSize: "13px" }}>{error}</div></div>;
  if (!data) return <div><PageHeader /><div style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>Generating regulatory report...</div></div>;

  const countMap: Record<string, number> = {};
  const volumeMap: Record<string, number> = {};
  for (const row of data.tradeSummary ?? []) { countMap[row.status] = row.count; volumeMap[row.status] = row.volume; }

  const Table = ({ cols, rows }: { cols: string[]; rows: any[][] }) => (
    <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E2E8F0", overflow: "hidden" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{cols.map(c => <th key={c} style={th}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i} style={{ background: i%2===0?"#FFFFFF":"#FAFBFF" }}>{row.map((cell, j) => <td key={j} style={td0}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );

  return (
    <div>
      <PageHeader />
      <div style={{ padding: "24px 32px" }}>

        {/* Report header card */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", padding: "24px", marginBottom: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
            <div>
              <div style={{ fontSize: "20px", fontWeight: 700, color: "#0F172A", marginBottom: "4px" }}>Daily Position Statement</div>
              <div style={{ fontSize: "13px", color: "#64748B" }}>{data.platform}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "4px" }}>Report Date</div>
              <div style={{ fontSize: "14px", fontWeight: 600, color: "#0F172A" }}>{new Date(data.reportDate).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}</div>
              <div style={{ fontSize: "12px", color: "#64748B", marginTop: "4px" }}>To: {(data.regulatoryBody ?? []).join(", ")}</div>
            </div>
          </div>
          <div style={{ padding: "10px 16px", borderRadius: "8px", background: "#EFF6FF", border: "1px solid #BFDBFE", fontSize: "12px", color: "#1E40AF", display: "flex", alignItems: "center", gap: "8px" }}>
            <span>🏛️</span>
            <span>Auto-generated per SEBI SECC Regulations 2018 and RBI Repo Directions 2025.</span>
          </div>
        </div>

        {/* Key metrics */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px", marginBottom: "20px" }}>
          {[
            { label: "Total Outstanding Exposure", value: fmtCr(data.totalExposure), accent: "#00D4AA", highlight: true },
            { label: "Active Trades", value: String(countMap.ACTIVE ?? 0), accent: "#3B82F6", highlight: false },
            { label: "Active Volume", value: fmtCr(volumeMap.ACTIVE ?? 0), accent: "#8B5CF6", highlight: false },
          ].map(s => (
            <div key={s.label} style={{ background: s.highlight?"linear-gradient(135deg,#0A0F1E,#0F1A2E)":"#FFFFFF", borderRadius: "14px", padding: "20px", border: `1px solid ${s.highlight?"rgba(0,212,170,0.3)":"#E2E8F0"}`, borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: s.highlight?"#64748B":"#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>{s.label}</div>
              <div style={{ fontSize: "22px", fontWeight: 700, color: s.highlight?s.accent:"#0F172A" }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Tables */}
        {[
          { title: "Trade Summary by Status", accent: "#3B82F6", cols: ["Status","Count","Total Face Value"], rows: (data.tradeSummary ?? []).map((r: any) => [
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: r.status==="ACTIVE"?"#EFF6FF":r.status==="SETTLED"?"#ECFDF5":"#FEF3C7", color: r.status==="ACTIVE"?"#1E40AF":r.status==="SETTLED"?"#065F46":"#92400E" }}><span style={{ width: 5, height: 5, borderRadius: "50%", background: r.status==="ACTIVE"?"#3B82F6":r.status==="SETTLED"?"#10B981":"#F59E0B" }} />{r.status}</span>, r.count, fmtCr(r.volume)
          ]) },
          { title: "Member Summary", accent: "#00D4AA", cols: ["Role","Active Members"], rows: (data.memberSummary ?? []).map((r: any) => [r.role, r.count]) },
          { title: "Collateral Summary", accent: "#8B5CF6", cols: ["Status","Tokens","Market Value","Eligible Value"], rows: (data.collateralSummary ?? []).map((r: any) => [r.status, r.count, fmtCr(r.market_value), fmtCr(r.eligible_value)]) },
          { title: "Top 5 Trades by Size", accent: "#F59E0B", cols: ["Trade ID","Borrower","Lender","Face Value","Rate","Basket","Status"], rows: (data.topTrades ?? []).map((t: any) => [t.trade_id?.slice(0,16)+"…", t.borrower, t.lender, fmtCr(t.face_value), (t.repo_rate*100).toFixed(4)+"%", t.basket_code, t.status]) },
        ].map(section => (
          <div key={section.title} style={{ marginBottom: "20px" }}>
            <div style={{ borderLeft: `4px solid ${section.accent}`, paddingLeft: "14px", marginBottom: "12px" }}>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>{section.title}</div>
            </div>
            <Table cols={section.cols} rows={section.rows} />
          </div>
        ))}

        <div style={{ textAlign: "center", fontSize: "11px", color: "#94A3B8", paddingTop: "8px" }}>
          Repo Tokenization Repo Platform · {new Date(data.reportDate).toLocaleString("en-IN")} · SEBI SECC 2018 / RBI PSS Act 2007
        </div>
      </div>
    </div>
  );
}

function PageHeader() {
  return (
    <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(59,130,246,0.2)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#60A5FA", marginBottom: "6px", textTransform: "uppercase" }}>Reports · Regulatory</div>
          <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Regulatory Reports</h1>
          <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Auto-generated daily position statement for SEBI and RBI submission.</p>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", fontSize: "11px", fontWeight: 600, color: "#60A5FA" }}>SEBI · SECC 2018</div>
          <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(0,212,170,0.15)", border: "1px solid rgba(0,212,170,0.3)", fontSize: "11px", fontWeight: 600, color: "#00D4AA" }}>RBI · PSS Act 2007</div>
        </div>
      </div>
    </div>
  );
}



