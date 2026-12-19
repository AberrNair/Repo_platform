import { useEffect, useState, useCallback } from "react";
import type { ReactNode } from "react";
import { api, type Trade } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(4)} Cr`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function Settlement() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    api.listTrades().then(r => setTrades(r.trades)).catch(e => setError((e as Error).message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const settle = async (tradeId: string, leg: "ready" | "forward") => {
    setBusy(tradeId + leg); setError(null); setMessage(null);
    try {
      const r = leg === "ready" ? await api.settleReadyLeg(tradeId) : await api.settleForwardLeg(tradeId);
      setMessage(`Trade settled → ${r.status}`);
      load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(null); }
  };

  const pending = trades.filter(t => t.status === "PENDING");
  const active  = trades.filter(t => t.status === "ACTIVE");
  const settled = trades.filter(t => t.status === "SETTLED");

  return (
    <div>
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(0,212,170,0.15)" }}>
        <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#00D4AA", marginBottom: "6px", textTransform: "uppercase" }}>Trading · Settlement</div>
        <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Settlement Queue</h1>
        <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Manage ready leg and forward leg settlements across all active trades.</p>
      </div>

      <div style={{ padding: "24px 32px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px", marginBottom: "20px" }}>
          {[
            { label: "Pending — Ready Leg", value: pending.length, accent: "#F59E0B", bg: "#FFFBEB", border: "#FDE68A", sub: "Awaiting Leg 1 settlement" },
            { label: "Active — Forward Leg", value: active.length, accent: "#3B82F6", bg: "#EFF6FF", border: "#BFDBFE", sub: "Awaiting Leg 2 at maturity" },
            { label: "Settled", value: settled.length, accent: "#10B981", bg: "#ECFDF5", border: "#6EE7B7", sub: "Completed transactions" },
          ].map(s => (
            <div key={s.label} style={{ background: s.bg, borderRadius: "14px", padding: "20px", border: `1px solid ${s.border}`, borderTop: `3px solid ${s.accent}` }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>{s.label}</div>
              <div style={{ fontSize: "36px", fontWeight: 800, color: s.accent, lineHeight: 1, marginBottom: "6px" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {message && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#ECFDF5", border: "1px solid #6EE7B7", color: "#065F46", fontSize: "13px", display: "flex", alignItems: "center", gap: "8px" }}>✓ {message}</div>}
        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px", display: "flex", alignItems: "center", gap: "8px" }}>✗ {error}</div>}

        {pending.length > 0 && (
          <Section title="Pending — Ready Leg Settlement" subtitle="Settle Leg 1 to make trade ACTIVE and lock collateral on chain." accent="#F59E0B">
            {pending.map(t => <TradeCard key={t.trade_id} trade={t} leg="ready" onSettle={settle} busy={busy} />)}
          </Section>
        )}

        {active.length > 0 && (
          <Section title="Active — Forward Leg Settlement" subtitle="Settle Leg 2 at maturity to release collateral and close the trade." accent="#3B82F6">
            {active.map(t => <TradeCard key={t.trade_id} trade={t} leg="forward" onSettle={settle} busy={busy} />)}
          </Section>
        )}

        {pending.length === 0 && active.length === 0 && (
          <div style={{ borderRadius: "14px", border: "2px dashed #E2E8F0", background: "#F8FAFF", padding: "60px 32px", textAlign: "center" }}>
            <div style={{ fontSize: "40px", marginBottom: "12px" }}>🏦</div>
            <div style={{ fontSize: "15px", fontWeight: 600, color: "#475569", marginBottom: "6px" }}>No trades awaiting settlement</div>
            <div style={{ fontSize: "12px", color: "#94A3B8" }}>Place a trade on the Trade Desk to begin the repo lifecycle.</div>
          </div>
        )}

        {settled.length > 0 && (
          <Section title="Settled Trades" subtitle="Completed repo transactions — collateral released, interest paid." accent="#10B981">
            <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E2E8F0", overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #F1F5F9" }}>
                    {["Trade ID","Basket","Face Value","Ready Leg","Interest","Rate","e₹ Settlement Hash","Status"].map(h => (
                      <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {settled.map((t, i) => (
                    <tr key={t.trade_id} style={{ background: i%2===0?"#FFFFFF":"#FAFBFF", borderBottom: "1px solid #F8FAFC" }}>
                      <td style={{ padding: "12px 16px", fontFamily: "monospace", fontSize: "11px", color: "#64748B" }}>{t.trade_id.slice(0,22)}…</td>
                      <td style={{ padding: "12px 16px" }}><span style={{ padding: "2px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "#00D4AA18", color: "#00D4AA", border: "1px solid #00D4AA40" }}>{t.basket_code}</span></td>
                      <td style={{ padding: "12px 16px", fontWeight: 600, color: "#0F172A" }}>{fmtCr(t.face_value)}</td>
                      <td style={{ padding: "12px 16px", color: "#64748B" }}>{fmtCr(t.ready_leg_value)}</td>
                      <td style={{ padding: "12px 16px", fontWeight: 700, color: "#10B981" }}>e₹{((t.face_value - t.ready_leg_value) / 1e7).toFixed(4)} Cr</td>
                      <td style={{ padding: "12px 16px", color: "#64748B" }}>{(t.repo_rate * 100).toFixed(4)}%</td>
                      <td style={{ padding: "12px 16px" }}><span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: "#ECFDF5", color: "#065F46" }}><span style={{ width: 5, height: 5, borderRadius: "50%", background: "#10B981" }} />SETTLED</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ title, subtitle, children, accent }: { title: string; subtitle: string; children: ReactNode; accent: string }) {
  return (
    <div style={{ marginBottom: "24px" }}>
      <div style={{ borderLeft: `4px solid ${accent}`, paddingLeft: "14px", marginBottom: "14px" }}>
        <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>{title}</div>
        <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "2px" }}>{subtitle}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>{children}</div>
    </div>
  );
}

function TradeCard({ trade: t, leg, onSettle, busy }: { trade: Trade; leg: "ready" | "forward"; onSettle: (id: string, leg: "ready" | "forward") => void; busy: string | null }) {
  const isReady = leg === "ready";
  const isBusy = busy === t.trade_id + leg;
  const interest = t.face_value - t.ready_leg_value;
  const accent = isReady ? "#F59E0B" : "#3B82F6";
  const headerBg = isReady ? "linear-gradient(135deg, #78350F, #92400E)" : "linear-gradient(135deg, #1E3A5F, #1E40AF)";

  return (
    <div style={{ borderRadius: "14px", border: `1px solid ${isReady ? "#FDE68A" : "#BFDBFE"}`, overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
      <div style={{ background: headerBg, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ padding: "3px 12px", borderRadius: "20px", fontSize: "10px", fontWeight: 800, letterSpacing: "0.1em", background: "rgba(255,255,255,0.2)", color: "#FFFFFF" }}>
            {isReady ? "LEG 1 · READY" : "LEG 2 · FORWARD"}
          </span>
          <span style={{ fontFamily: "monospace", fontSize: "11px", color: "rgba(255,255,255,0.5)" }}>{t.trade_id.slice(0,26)}…</span>
        </div>
        <span style={{ padding: "3px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: 700, background: "rgba(255,255,255,0.15)", color: "#FFFFFF" }}>{t.status}</span>
      </div>

      <div style={{ background: "#FFFFFF", padding: "20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px", marginBottom: "20px" }}>
          {[
            { label: "Basket", value: t.basket_code },
            { label: "Face Value", value: fmtCr(t.face_value) },
            { label: "Repo Rate", value: `${(t.repo_rate * 100).toFixed(4)}% p.a.` },
            { label: "Maturity", value: fmtDate(t.maturity_date) },
          ].map(d => (
            <div key={d.label}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "4px" }}>{d.label}</div>
              <div style={{ fontSize: "14px", fontWeight: 600, color: "#0F172A" }}>{d.value}</div>
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr auto 1fr", alignItems: "center", gap: "8px", padding: "16px", borderRadius: "12px", background: "#F8FAFF", border: "1px solid #E2E8F0", marginBottom: "16px" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "6px" }}>Ready Leg (Leg 1)</div>
            <div style={{ fontSize: "18px", fontWeight: 800, color: "#0F172A" }}>{fmtCr(t.ready_leg_value)}</div>
            <div style={{ fontSize: "10px", color: "#94A3B8", marginTop: "4px" }}>Cash paid to borrower</div>
          </div>
          <div style={{ fontSize: "20px", color: "#CBD5E1" }}>→</div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "6px" }}>Forward Leg (Leg 2)</div>
            <div style={{ fontSize: "18px", fontWeight: 800, color: "#0F172A" }}>{fmtCr(t.face_value)}</div>
            <div style={{ fontSize: "10px", color: "#94A3B8", marginTop: "4px" }}>Full repayment at maturity</div>
          </div>
          <div style={{ fontSize: "20px", color: "#CBD5E1" }}>→</div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "6px" }}>Interest Earned</div>
            <div style={{ fontSize: "18px", fontWeight: 800, color: "#10B981" }}>e₹{(interest / 1e7).toFixed(4)} Cr</div>
            <div style={{ fontSize: "10px", color: "#94A3B8", marginTop: "4px" }}>Lender's return</div>
          </div>
        </div>

        {!isReady && t.cbdc_settlement_hash_ready && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 14px", borderRadius: "10px", background: "#F5F3FF", border: "1px solid #DDD6FE", marginBottom: "16px" }}>
            <span style={{ fontSize: "10px", fontWeight: 700, color: "#6D28D9", letterSpacing: "0.06em", textTransform: "uppercase", flexShrink: 0 }}>e₹ Settlement (Leg 1)</span>
            <span style={{ fontFamily: "monospace", fontSize: "11px", color: "#4C1D95" }}>{t.cbdc_settlement_hash_ready}</span>
          </div>
        )}

        <button onClick={() => onSettle(t.trade_id, leg)} disabled={isBusy}
          style={{
            width: "100%", padding: "14px", borderRadius: "10px", fontSize: "14px", fontWeight: 700,
            color: "#FFFFFF", border: "none", cursor: isBusy ? "not-allowed" : "pointer",
            background: isBusy ? "#94A3B8" : isReady
              ? "linear-gradient(135deg, #F59E0B, #D97706)"
              : "linear-gradient(135deg, #3B82F6, #1D4ED8)",
            opacity: isBusy ? 0.7 : 1, letterSpacing: "0.02em",
            boxShadow: isBusy ? "none" : `0 4px 12px ${accent}40`,
          }}>
          {isBusy ? "Processing..." : isReady ? "⚡ Settle Ready Leg — Lock Collateral on Chain" : "🏁 Settle Forward Leg — Release Collateral & Close Trade"}
        </button>
      </div>
    </div>
  );
}



