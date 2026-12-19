import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;
const fmtPct = (n: number) => `${(n * 100).toFixed(1)}%`;

interface CollateralToken {
  token_id: string; owner_did: string; isin: string; quantity: number;
  market_value: number; haircut_rate: number; eligible_value: number;
  basket_code: string; rating: string; status: string;
  locked_to_trade: string | null; created_at: string;
}

const RATING_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  "AAA":  { bg: "#ECFDF5", color: "#065F46", border: "#6EE7B7" },
  "AA+":  { bg: "#EFF6FF", color: "#1E40AF", border: "#93C5FD" },
  "AA":   { bg: "#F5F3FF", color: "#4C1D95", border: "#C4B5FD" },
  "A1+":  { bg: "#FFF7ED", color: "#92400E", border: "#FCD34D" },
};

const STATUS_COLORS: Record<string, { bg: string; color: string; dot: string }> = {
  "AVAILABLE":  { bg: "#ECFDF5", color: "#065F46", dot: "#10B981" },
  "LOCKED":     { bg: "#FEF3C7", color: "#92400E", dot: "#F59E0B" },
  "INELIGIBLE": { bg: "#FEF2F2", color: "#991B1B", dot: "#EF4444" },
};

const BASKET_COLORS: Record<string, string> = {
  "CORPAAA": "#00D4AA", "PSBFIAAA": "#3B82F6", "NBHFCAAA": "#8B5CF6",
  "CORPAA+": "#06B6D4", "CPA1+": "#F59E0B", "CDA1+": "#EC4899",
};

export default function Collateral() {
  const { user } = useAuth();
  const [tokens, setTokens] = useState<CollateralToken[]>([]);
  const [member, setMember] = useState<{ borrowingLimit: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.portfolio()
      .then(r => {
        setTokens(r.collateral as unknown as CollateralToken[]);
        if (r.member) setMember({ borrowingLimit: r.member.borrowingLimit });
      })
      .catch(e => setError((e as Error).message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalMV = tokens.reduce((s, t) => s + t.market_value, 0);
  const totalEV = tokens.reduce((s, t) => s + t.eligible_value, 0);
  const locked = tokens.filter(t => t.status === "LOCKED").length;
  const available = tokens.filter(t => t.status === "AVAILABLE").length;
  const capacityPct = member ? Math.min((member.borrowingLimit / Math.max(totalEV, 1)) * 100, 100) : 0;

  const stats = [
    { label: "Total Market Value", value: fmtCr(totalMV), accent: "#00D4AA", icon: "e₹", sub: `${tokens.length} tokens` },
    { label: "Eligible After Haircut", value: fmtCr(totalEV), accent: "#3B82F6", icon: "✓", sub: "Post haircut value" },
    { label: "Available Tokens", value: String(available), accent: "#10B981", icon: "◆", sub: "Ready to pledge" },
    { label: "Locked Tokens", value: String(locked), accent: "#F59E0B", icon: "🔒", sub: "In active trades" },
  ];

  return (
    <div style={{ padding: "0" }}>
      {/* Page header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(0,212,170,0.15)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: "700", letterSpacing: "0.15em", color: "#00D4AA", marginBottom: "6px", textTransform: "uppercase" }}>Positions · Collateral</div>
            <h1 style={{ fontSize: "24px", fontWeight: "700", color: "#FFFFFF", margin: "0 0 4px" }}>Collateral Management</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>
              {user?.role === "ADMIN" ? "All collateral tokens across all members" : "Your pledged bonds and eligibility status"}
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(0,212,170,0.15)", border: "1px solid rgba(0,212,170,0.3)", fontSize: "11px", fontWeight: "600", color: "#00D4AA" }}>
              Collateral Basket Model
            </div>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", fontSize: "11px", fontWeight: "600", color: "#60A5FA" }}>
              Hyperledger Fabric
            </div>
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {error && (
          <div style={{ marginBottom: "20px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>
        )}

        {/* Stat cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "20px" }}>
          {stats.map((s, i) => (
            <div key={i} style={{
              background: "#FFFFFF", borderRadius: "14px", padding: "20px",
              border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`,
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                <span style={{ fontSize: "10px", fontWeight: "700", color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase" }}>{s.label}</span>
                <span style={{ fontSize: "18px", color: s.accent }}>{s.icon}</span>
              </div>
              <div style={{ fontSize: "22px", fontWeight: "700", color: "#0F172A", marginBottom: "4px" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Borrowing capacity */}
        {member && (
          <div style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", marginBottom: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <div>
                <div style={{ fontSize: "13px", fontWeight: "600", color: "#0F172A" }}>Remaining Borrowing Capacity</div>
                <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: "2px" }}>Based on eligible collateral value</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "18px", fontWeight: "700", color: "#00D4AA" }}>{fmtCr(member.borrowingLimit)}</div>
                <div style={{ fontSize: "11px", color: "#94A3B8" }}>{capacityPct.toFixed(1)}% of eligible</div>
              </div>
            </div>
            <div style={{ height: "8px", borderRadius: "4px", background: "#F1F5F9", overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: "4px", width: `${capacityPct}%`, background: "linear-gradient(90deg, #00D4AA, #0099CC)", transition: "width 0.5s ease" }} />
            </div>
          </div>
        )}

        {/* Token table */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", marginBottom: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid #F1F5F9", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontSize: "13px", fontWeight: "600", color: "#0F172A" }}>Collateral Tokens</div>
            <div style={{ fontSize: "11px", color: "#94A3B8" }}>{tokens.length} tokens</div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#F8FAFC" }}>
                  {["ISIN", "Basket", "Rating", "Market Value", "Haircut", "Eligible Value", "Status", "Locked To"].map(h => (
                    <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: "700", color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tokens.length === 0 && (
                  <tr><td colSpan={8} style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>No collateral tokens found.</td></tr>
                )}
                {tokens.map((t, i) => {
                  const rc = RATING_COLORS[t.rating] ?? { bg: "#F8FAFC", color: "#64748B", border: "#E2E8F0" };
                  const sc = STATUS_COLORS[t.status] ?? { bg: "#F8FAFC", color: "#64748B", dot: "#94A3B8" };
                  const bc = BASKET_COLORS[t.basket_code] ?? "#94A3B8";
                  return (
                    <tr key={t.token_id} style={{ borderBottom: "1px solid #F8FAFC", background: i % 2 === 0 ? "#FFFFFF" : "#FAFBFF" }}>
                      <td style={{ padding: "14px 16px", fontFamily: "monospace", fontSize: "12px", color: "#0F172A", fontWeight: "500" }}>{t.isin}</td>
                      <td style={{ padding: "14px 16px" }}>
                        <span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: "700", background: `${bc}18`, color: bc, border: `1px solid ${bc}40` }}>{t.basket_code}</span>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: "700", background: rc.bg, color: rc.color, border: `1px solid ${rc.border}` }}>{t.rating}</span>
                      </td>
                      <td style={{ padding: "14px 16px", fontWeight: "600", color: "#0F172A" }}>{fmtCr(t.market_value)}</td>
                      <td style={{ padding: "14px 16px", color: "#64748B" }}>{fmtPct(t.haircut_rate)}</td>
                      <td style={{ padding: "14px 16px", fontWeight: "700", color: "#00D4AA" }}>{fmtCr(t.eligible_value)}</td>
                      <td style={{ padding: "14px 16px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "4px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "600", background: sc.bg, color: sc.color }}>
                          <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: sc.dot, flexShrink: 0 }} />
                          {t.status}
                        </span>
                      </td>
                      <td style={{ padding: "14px 16px", fontFamily: "monospace", fontSize: "11px", color: "#94A3B8" }}>
                        {t.locked_to_trade ? t.locked_to_trade.slice(0, 14) + "…" : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Haircut reference */}
        <div style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ marginBottom: "16px" }}>
            <div style={{ fontSize: "13px", fontWeight: "600", color: "#0F172A", marginBottom: "4px" }}>Haircut Reference</div>
            <div style={{ fontSize: "12px", color: "#94A3B8" }}>Eligible value = market value × (1 − haircut rate)</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px" }}>
            {[
              { rating: "AAA", haircut: "5% – 15%", type: "NCD", color: "#00D4AA" },
              { rating: "AA+", haircut: "7.5% – 20%", type: "NCD", color: "#3B82F6" },
              { rating: "AA", haircut: "15% – 25%", type: "NCD", color: "#8B5CF6" },
              { rating: "A1+", haircut: "5%", type: "CP / CD", color: "#F59E0B" },
            ].map(r => (
              <div key={r.rating} style={{ padding: "14px", borderRadius: "10px", background: "#F8FAFC", borderLeft: `3px solid ${r.color}` }}>
                <div style={{ fontSize: "14px", fontWeight: "700", color: "#0F172A", marginBottom: "4px" }}>{r.rating} <span style={{ fontSize: "11px", fontWeight: "400", color: "#94A3B8" }}>({r.type})</span></div>
                <div style={{ fontSize: "16px", fontWeight: "700", color: r.color }}>{r.haircut}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}



