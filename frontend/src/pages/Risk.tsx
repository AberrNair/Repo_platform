import { useEffect, useState } from "react";
import { api, type RiskDashboard } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;
const fmtPct = (n: number) => `${n.toFixed(1)}%`;

function utilColor(pct: number): string {
  if (pct >= 90) return "#EF4444";
  if (pct >= 75) return "#F59E0B";
  return "#00D4AA";
}

function utilBg(pct: number): string {
  if (pct >= 90) return "#FEF2F2";
  if (pct >= 75) return "#FFFBEB";
  return "#ECFDF5";
}

export default function Risk() {
  const [data, setData] = useState<RiskDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.riskDashboard().then(setData).catch((e) => setError((e as Error).message));
  }, []);

  if (error) return (
    <div>
      <PageHeader />
      <div style={{ padding: "24px 32px" }}>
        <div style={{ padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>
      </div>
    </div>
  );

  if (!data) return (
    <div>
      <PageHeader />
      <div style={{ padding: "40px 32px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>Loading risk metrics...</div>
    </div>
  );

  const ALERT_STYLES: Record<string, { bg: string; border: string; color: string; dot: string }> = {
    INFO:     { bg: "#ECFDF5", border: "#6EE7B7", color: "#065F46", dot: "#10B981" },
    WARNING:  { bg: "#FFFBEB", border: "#FDE68A", color: "#92400E", dot: "#F59E0B" },
    CRITICAL: { bg: "#FEF2F2", border: "#FECACA", color: "#991B1B", dot: "#EF4444" },
  };

  const stats = [
    { label: "Active Exposure", value: fmtCr(data.exposure), hint: `${data.tradeCounts.ACTIVE ?? 0} active trades`, accent: "#3B82F6", icon: "⚡" },
    { label: "Initial Margin (0.5%)", value: fmtCr(data.marginRequirement), hint: "Required buffer", accent: "#F59E0B", icon: "🛡" },
    { label: "Weighted Haircut", value: fmtPct(data.haircuts.weightedHaircut * 100), hint: `Eligible ${fmtCr(data.haircuts.totalEligibleValue)}`, accent: "#8B5CF6", icon: "✂" },
    { label: "VaR (1-day, 99%)", value: fmtCr(data.var1d), hint: "Parametric", accent: "#EF4444", icon: "📊" },
  ];

  const maxMV = Math.max(data.haircuts.totalMarketValue, data.exposure, 1);

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(0,212,170,0.15)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: "700", letterSpacing: "0.15em", color: "#F59E0B", marginBottom: "6px", textTransform: "uppercase" }}>Risk · Monitor</div>
            <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#FFFFFF", margin: "0 0 4px" }}>Risk Dashboard</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>
              {data.scope === "SYSTEM" ? "System-wide risk across all members." : "Your exposure and limits."}
            </p>
          </div>
          <div style={{ padding: "6px 16px", borderRadius: "20px", background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", fontSize: "11px", fontWeight: "700", color: "#FCA5A5" }}>
            {data.scope}
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {/* Alerts */}
        {data.alerts.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "20px" }}>
            {data.alerts.map((a, i) => {
              const s = ALERT_STYLES[a.level] ?? ALERT_STYLES.INFO;
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 16px", borderRadius: "10px", background: s.bg, border: `1px solid ${s.border}` }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: s.dot, flexShrink: 0 }} />
                  <span style={{ fontSize: "12px", fontWeight: "700", color: s.color, marginRight: "4px" }}>{a.level}</span>
                  <span style={{ fontSize: "13px", color: s.color }}>{a.message}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Stat cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px", marginBottom: "20px" }}>
          {stats.map((s, i) => (
            <div key={i} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                <span style={{ fontSize: "10px", fontWeight: "700", color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase" }}>{s.label}</span>
                <span style={{ fontSize: "18px" }}>{s.icon}</span>
              </div>
              <div style={{ fontSize: "22px", fontWeight: "700", color: "#0F172A", marginBottom: "4px" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.hint}</div>
            </div>
          ))}
        </div>

        {/* Coverage + Trade status */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
          {/* Collateral coverage */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ fontSize: "13px", fontWeight: "700", color: "#0F172A", marginBottom: "20px" }}>Collateral Coverage</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {[
                { label: "Market value", value: data.haircuts.totalMarketValue, color: "#0F172A" },
                { label: "Eligible (after haircut)", value: data.haircuts.totalEligibleValue, color: "#3B82F6" },
                { label: "Active exposure", value: data.exposure, color: "#00D4AA" },
              ].map(b => {
                const pct = Math.min((b.value / maxMV) * 100, 100);
                return (
                  <div key={b.label}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                      <span style={{ fontSize: "12px", color: "#64748B" }}>{b.label}</span>
                      <span style={{ fontSize: "12px", fontWeight: "600", color: b.color }}>{fmtCr(b.value)}</span>
                    </div>
                    <div style={{ height: "8px", borderRadius: "4px", background: "#F1F5F9", overflow: "hidden" }}>
                      <div style={{ height: "100%", borderRadius: "4px", width: `${pct}%`, background: b.color, transition: "width 0.5s ease" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Trade status */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ fontSize: "13px", fontWeight: "700", color: "#0F172A", marginBottom: "20px" }}>Trade Status</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "12px" }}>
              {([
                { status: "PENDING", color: "#F59E0B", bg: "#FFFBEB", border: "#FDE68A" },
                { status: "ACTIVE",  color: "#3B82F6", bg: "#EFF6FF", border: "#BFDBFE" },
                { status: "SETTLED", color: "#10B981", bg: "#ECFDF5", border: "#6EE7B7" },
              ] as const).map(s => (
                <div key={s.status} style={{ textAlign: "center", padding: "16px 8px", borderRadius: "12px", background: s.bg, border: `1px solid ${s.border}` }}>
                  <div style={{ fontSize: "32px", fontWeight: "800", color: s.color, lineHeight: 1 }}>{data.tradeCounts[s.status] ?? 0}</div>
                  <div style={{ fontSize: "10px", fontWeight: "700", color: "#94A3B8", letterSpacing: "0.1em", marginTop: "6px" }}>{s.status}</div>
                </div>
              ))}
            </div>

            {/* SGF indicator */}
            <div style={{ marginTop: "16px", padding: "12px 16px", borderRadius: "10px", background: "linear-gradient(135deg, #0A0F1E, #0F1A2E)", border: "1px solid rgba(0,212,170,0.2)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: "10px", fontWeight: "700", color: "#00D4AA", letterSpacing: "0.1em", textTransform: "uppercase" }}>Settlement Guarantee Fund</div>
                  <div style={{ fontSize: "12px", color: "#64748B", marginTop: "2px" }}>the clearing corporation-style default waterfall active</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#00D4AA" }} />
                  <span style={{ fontSize: "11px", fontWeight: "600", color: "#00D4AA" }}>Protected</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Counterparty limits */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ fontSize: "13px", fontWeight: "700", color: "#0F172A", marginBottom: "16px" }}>Counterparty Limit Utilisation</div>
          {data.limits.length === 0 && <p style={{ fontSize: "13px", color: "#94A3B8" }}>No members in scope.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {data.limits.map(l => {
              const pct = l.utilizationPct;
              const color = utilColor(pct);
              const bg = utilBg(pct);
              return (
                <div key={l.did}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: bg, border: `1px solid ${color}40`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", color }}>
                        {l.entityName.charAt(0)}
                      </div>
                      <div>
                        <div style={{ fontSize: "13px", fontWeight: "600", color: "#0F172A" }}>{l.entityName}</div>
                        <div style={{ fontSize: "10px", color: "#94A3B8", marginTop: "1px" }}>{l.role}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "13px", fontWeight: "600", color: "#0F172A" }}>{fmtCr(l.used)} / {fmtCr(l.creditLimit)}</div>
                      <div style={{ fontSize: "11px", fontWeight: "700", color, marginTop: "1px" }}>{fmtPct(pct)} used</div>
                    </div>
                  </div>
                  <div style={{ height: "8px", borderRadius: "4px", background: "#F1F5F9", overflow: "hidden" }}>
                    <div style={{ height: "100%", borderRadius: "4px", width: `${Math.min(pct, 100)}%`, background: color, transition: "width 0.5s ease" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function PageHeader() {
  return (
    <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(239,68,68,0.15)" }}>
      <div style={{ fontSize: "10px", fontWeight: "700", letterSpacing: "0.15em", color: "#F59E0B", marginBottom: "6px", textTransform: "uppercase" }}>Risk · Monitor</div>
      <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#FFFFFF", margin: "0 0 4px" }}>Risk Dashboard</h1>
      <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>System-wide risk across all members.</p>
    </div>
  );
}



