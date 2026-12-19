import { useEffect, useState } from "react";
import { api } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;

function utilColor(pct: number) { return pct>=90?"#EF4444":pct>=75?"#F59E0B":"#00D4AA"; }
function utilBg(pct: number)    { return pct>=90?"#FEF2F2":pct>=75?"#FFFBEB":"#ECFDF5"; }
function utilBorder(pct: number){ return pct>=90?"#FECACA":pct>=75?"#FDE68A":"#6EE7B7"; }

export default function ExposureLimits() {
  const [members, setMembers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.reportMembers().then(r => setMembers(r.members)).catch(e => setError((e as Error).message)); }, []);

  const totalExposure = members.reduce((s, m) => s + m.totalExposure, 0);
  const critical = members.filter(m => m.utilizationPct >= 90).length;
  const warning  = members.filter(m => m.utilizationPct >= 75 && m.utilizationPct < 90).length;

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(245,158,11,0.2)" }}>
        <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#F59E0B", marginBottom: "6px", textTransform: "uppercase" }}>Risk · Limits</div>
        <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Member Exposure Limits</h1>
        <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Credit limit utilisation per member. Alerts at 75% warning and 90% critical thresholds.</p>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        {/* Stat cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px", marginBottom: "24px" }}>
          {[
            { label: "System Exposure", value: fmtCr(totalExposure), accent: "#00D4AA", sub: "Total active exposure" },
            { label: "Critical (≥90%)", value: String(critical), accent: "#EF4444", sub: "Members near limit" },
            { label: "Warning (≥75%)", value: String(warning), accent: "#F59E0B", sub: "Members approaching limit" },
          ].map(s => (
            <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>{s.label}</div>
              <div style={{ fontSize: "28px", fontWeight: 800, color: "#0F172A", marginBottom: "4px" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Member utilisation cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {members.map(m => {
            const pct = m.utilizationPct;
            const color = utilColor(pct);
            const bg = utilBg(pct);
            const border = utilBorder(pct);
            return (
              <div key={m.did} style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: bg, border: `1.5px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "15px", fontWeight: 700, color, flexShrink: 0 }}>
                      {m.entityName.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>{m.entityName}</div>
                      <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: "2px" }}>{m.role} · {m.memberType}</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>{fmtCr(m.totalExposure)} / {fmtCr(m.creditLimit)}</div>
                      <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: "2px" }}>Used / Limit</div>
                    </div>
                    <div style={{ padding: "6px 14px", borderRadius: "20px", background: bg, border: `1px solid ${border}`, fontSize: "13px", fontWeight: 800, color }}>
                      {pct.toFixed(1)}%
                    </div>
                  </div>
                </div>

                {/* Progress bar */}
                <div style={{ height: "8px", borderRadius: "4px", background: "#F1F5F9", overflow: "hidden", marginBottom: "12px" }}>
                  <div style={{ height: "100%", borderRadius: "4px", width: `${Math.min(pct,100)}%`, background: color, transition: "width 0.5s ease" }} />
                </div>

                {/* Breakdown */}
                <div style={{ display: "flex", gap: "20px" }}>
                  {[
                    { label: "Borrowing", value: fmtCr(m.asBorrower) },
                    { label: "Lending", value: fmtCr(m.asLender) },
                    { label: "Remaining", value: fmtCr(m.creditLimit - m.totalExposure) },
                  ].map(d => (
                    <div key={d.label} style={{ padding: "8px 14px", borderRadius: "8px", background: "#F8FAFC", border: "1px solid #F1F5F9" }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "3px" }}>{d.label}</div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "#0F172A" }}>{d.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}


