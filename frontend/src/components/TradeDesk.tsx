import React, { useMemo, useState, useCallback, useEffect } from "react";
import { calculateReadyLegConsideration } from "../engine/repoEngine";
import { useAuth } from "../context/AuthContext";
import { api, type Trade } from "../lib/api";

const CRORE = 10_000_000;
const MIN_QTY_CR = 1;
const MAX_QTY_CR = 250;

type Side = "BORROW" | "LEND";
type Cycle = "T+0" | "T+1";

const BASKETS = [
  { code: "PSBFIAAA", label: "PSU Banks / PFI - AAA" },
  { code: "PSBFIAA+", label: "PSU Banks / PFI - AA+" },
  { code: "NBHFCAAA", label: "NBFC / HFC - AAA" },
  { code: "CORPAAA",  label: "Corporates - AAA" },
  { code: "CORPAA+",  label: "Corporates - AA+" },
  { code: "CPA1+",    label: "Commercial Paper - A1+" },
  { code: "CDA1+",    label: "Certificate of Deposit - A1+" },
] as const;

const TENORS = [
  { days: 1,  label: "Overnight" },
  { days: 3,  label: "3 days" },
  { days: 7,  label: "7 days" },
  { days: 14, label: "14 days" },
  { days: 30, label: "30 days" },
] as const;

const MIBOR_REFERENCE = 6.85;
const fmtCr = (n: number) => `₹${(n / 1e7).toFixed(2)} Cr`;

export interface RepoOrderPayload {
  side: Side; basketCode: string; tenorDays: number; settlementCycle: Cycle;
  repoRate: number; faceValue: number; readyLegValue: number;
  forwardLegValue: number; interestEstimate: number; submittedAt: string;
}
export interface OrderResult { ok: boolean; message: string; }

interface TradeDeskProps {
  onSubmitOrder?: (payload: RepoOrderPayload) => Promise<OrderResult> | void;
}

export default function TradeDesk({ onSubmitOrder }: TradeDeskProps) {
  const { user } = useAuth();
  const role = user?.role ?? "BORROWER";
  const isLender = role === "LENDER";
  const isBorrower = role === "BORROWER";
  const isAdmin = role === "ADMIN" || role === "CLEARING_MEMBER";

  // RBAC: lenders are locked to LEND, borrowers to BORROW, admin can toggle
  const [side, setSide] = useState<Side>(isLender ? "LEND" : "BORROW");
  const [basket, setBasket] = useState<string>(BASKETS[3].code);
  const [tenor, setTenor] = useState<number>(TENORS[0].days);
  const [cycle, setCycle] = useState<Cycle>("T+0");
  const [rateInput, setRateInput] = useState<string>((MIBOR_REFERENCE + 0.4).toFixed(2));
  const [qtyInput, setQtyInput] = useState<string>("10");
  const [result, setResult] = useState<OrderResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Marketplace state (lender + admin)
  const [requests, setRequests] = useState<Trade[]>([]);
  const [fundingId, setFundingId] = useState<string | null>(null);
  const [marketMsg, setMarketMsg] = useState<string | null>(null);

  const loadRequests = useCallback(() => {
    if (!isLender && !isAdmin) return;
    api.listTrades()
      .then(r => setRequests(r.trades.filter(t => t.status === "PENDING")))
      .catch(() => {});
  }, [isLender, isAdmin]);

  useEffect(() => { loadRequests(); }, [loadRequests]);
  useEffect(() => {
    if (!isLender && !isAdmin) return;
    const id = setInterval(loadRequests, 15000);
    return () => clearInterval(id);
  }, [loadRequests, isLender, isAdmin]);

  const fundRequest = async (t: Trade) => {
    setFundingId(t.trade_id); setMarketMsg(null);
    try {
      const r = await api.settleReadyLeg(t.trade_id);
      setMarketMsg(`Funded ${t.trade_id.slice(0, 20)}... → ${r.status}. Collateral locked on chain.`);
      loadRequests();
    } catch (e) {
      setMarketMsg(`Failed: ${(e as Error).message}`);
    } finally { setFundingId(null); }
  };

  const rate = parseFloat(rateInput);
  const qtyCr = parseFloat(qtyInput);
  const faceValue = Number.isFinite(qtyCr) ? qtyCr * CRORE : 0;

  const preview = useMemo(() => {
    if (!Number.isFinite(rate) || !Number.isFinite(faceValue) || faceValue <= 0) return null;
    try { return calculateReadyLegConsideration({ faceValue, repoRate: rate / 100, tenorDays: tenor }); }
    catch { return null; }
  }, [rate, faceValue, tenor]);

  const validationError = useMemo(() => {
    if (!Number.isFinite(qtyCr)) return "Enter a quantity in crore.";
    if (qtyCr < MIN_QTY_CR) return `Minimum order is Rs.${MIN_QTY_CR} crore.`;
    if (qtyCr > MAX_QTY_CR) return `Order exceeds the Rs.${MAX_QTY_CR} crore per-order freeze.`;
    if (!Number.isFinite(rate) || rate <= 0) return "Enter a valid repo rate.";
    if (rate > 25) return "Repo rate looks out of range.";
    return null;
  }, [qtyCr, rate]);

  const handleSubmit = useCallback(async () => {
    if (validationError || !preview) return;
    const payload: RepoOrderPayload = {
      side, basketCode: basket, tenorDays: tenor, settlementCycle: cycle,
      repoRate: +(rate / 100).toFixed(6), faceValue,
      readyLegValue: preview.readyLeg, forwardLegValue: preview.forwardLeg,
      interestEstimate: preview.interestEarned, submittedAt: new Date().toISOString(),
    };
    setResult(null); setSubmitting(true);
    try {
      const r = await onSubmitOrder?.(payload);
      if (r) setResult(r);
      if (r?.ok) loadRequests();
    } catch (e) {
      setResult({ ok: false, message: (e as Error).message });
    } finally { setSubmitting(false); }
  }, [validationError, preview, side, basket, tenor, cycle, rate, faceValue, onSubmitOrder, loadRequests]);

  const inr = (n: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
  const sideIsBorrow = side === "BORROW";

  const inp: React.CSSProperties = { width: "100%", padding: "10px 14px", borderRadius: "10px", fontSize: "13px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", boxSizing: "border-box", outline: "none" };
  const lbl: React.CSSProperties = { fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: "6px" };
  const th: React.CSSProperties = { padding: "10px 14px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC", whiteSpace: "nowrap" };
  const td0: React.CSSProperties = { padding: "12px 14px", borderBottom: "1px solid #F8FAFC", fontSize: "13px" };

  return (
    <div>
      {/* Dark header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(0,212,170,0.15)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: isLender ? "#3B82F6" : "#00D4AA", marginBottom: "6px", textTransform: "uppercase" }}>
              Trading · {isLender ? "Lending Desk" : "Core Transaction"}
            </div>
            <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Trade Desk</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>
              {isLender
                ? "Browse live borrower requests and deploy capital, or place a standing lend order."
                : "Place a tri-party repo order. Ready-leg consideration previewed live using the ARCL day-count formula."}
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(0,212,170,0.15)", border: "1px solid rgba(0,212,170,0.3)", fontSize: "11px", fontWeight: 600, color: "#00D4AA" }}>MIBOR {MIBOR_REFERENCE}% ref</div>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", fontSize: "11px", fontWeight: 600, color: "#F59E0B" }}>Max Rs.{MAX_QTY_CR} Cr / order</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>

        {/* ── Borrower Request Marketplace — LENDER and ADMIN only ── */}
        {(isLender || isAdmin) && (
          <div style={{ marginBottom: "24px" }}>
            <div style={{ borderLeft: "4px solid #3B82F6", paddingLeft: "14px", marginBottom: "14px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>Live Borrower Requests</div>
                <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "2px" }}>Open borrow orders awaiting funding. Accepting executes the ready leg and locks collateral on chain.</div>
              </div>
              <button onClick={loadRequests} style={{ padding: "6px 16px", borderRadius: "8px", fontSize: "12px", fontWeight: 600, color: "#64748B", border: "1.5px solid #E2E8F0", background: "#FFFFFF", cursor: "pointer" }}>Refresh</button>
            </div>

            {marketMsg && (
              <div style={{ marginBottom: "12px", padding: "12px 16px", borderRadius: "10px", background: marketMsg.startsWith("Failed") ? "#FEF2F2" : "#ECFDF5", border: `1px solid ${marketMsg.startsWith("Failed") ? "#FECACA" : "#6EE7B7"}`, color: marketMsg.startsWith("Failed") ? "#991B1B" : "#065F46", fontSize: "13px" }}>{marketMsg}</div>
            )}

            <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr>{["Borrower","Basket","Requested Amount","Ready Leg","Repo Rate","Tenor","Cycle","Action"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {requests.length === 0 && (
                      <tr><td colSpan={8} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "36px" }}>No open borrower requests right now. New borrow orders appear here automatically.</td></tr>
                    )}
                    {requests.map((t, i) => (
                      <tr key={t.trade_id} style={{ background: i % 2 === 0 ? "#FFFFFF" : "#FAFBFF" }}>
                        <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{(t as any).borrower_name ?? t.borrower_did?.slice(8, 24) ?? "—"}</td>
                        <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: "#00D4AA18", color: "#00D4AA", border: "1px solid #00D4AA40" }}>{t.basket_code}</span></td>
                        <td style={{ ...td0, fontWeight: 700, color: "#0F172A" }}>{fmtCr(t.face_value)}</td>
                        <td style={{ ...td0, color: "#64748B" }}>{fmtCr(t.ready_leg_value)}</td>
                        <td style={{ ...td0, fontWeight: 600, color: "#3B82F6" }}>{(t.repo_rate * 100).toFixed(2)}%</td>
                        <td style={{ ...td0, color: "#64748B" }}>{t.tenor}d</td>
                        <td style={{ ...td0, color: "#64748B" }}>{t.settlement_cycle}</td>
                        <td style={td0}>
                          <button onClick={() => fundRequest(t)} disabled={fundingId === t.trade_id}
                            style={{ padding: "8px 18px", borderRadius: "8px", fontSize: "12px", fontWeight: 700, color: "#FFFFFF", border: "none", cursor: "pointer", background: fundingId === t.trade_id ? "#94A3B8" : "linear-gradient(135deg, #3B82F6, #1D4ED8)", boxShadow: fundingId === t.trade_id ? "none" : "0 3px 10px rgba(59,130,246,0.35)", whiteSpace: "nowrap" }}>
                            {fundingId === t.trade_id ? "Funding..." : "💰 Lend Funds"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "24px", maxWidth: "760px" }}>
          {/* Order ticket */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", padding: "24px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>

            {/* Side control — RBAC-gated */}
            {isAdmin ? (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", background: "#F1F5F9", borderRadius: "12px", padding: "4px", marginBottom: "24px" }}>
                {(["BORROW","LEND"] as Side[]).map(s => {
                  const active = side === s;
                  return (
                    <button key={s} type="button" onClick={() => setSide(s)}
                      style={{ padding: "11px", borderRadius: "10px", fontSize: "14px", fontWeight: 700, border: "none", cursor: "pointer", transition: "all 0.15s ease",
                        background: active ? (s === "BORROW" ? "linear-gradient(135deg,#F59E0B,#D97706)" : "linear-gradient(135deg,#00D4AA,#0099CC)") : "transparent",
                        color: active ? "#FFFFFF" : "#64748B", boxShadow: active ? "0 2px 8px rgba(0,0,0,0.15)" : "none" }}>
                      {s === "BORROW" ? "Borrow cash" : "Lend cash"}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div style={{ marginBottom: "24px", padding: "12px 18px", borderRadius: "12px", background: isLender ? "#EFF6FF" : "#FFFBEB", border: `1px solid ${isLender ? "#BFDBFE" : "#FDE68A"}`, display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "16px" }}>{isLender ? "💰" : "🏦"}</span>
                <div>
                  <div style={{ fontSize: "13px", fontWeight: 700, color: isLender ? "#1E40AF" : "#92400E" }}>{isLender ? "Standing Lend Order" : "Borrow Order"}</div>
                  <div style={{ fontSize: "11px", color: isLender ? "#3B82F6" : "#B45309" }}>{isLender ? "Your role: LENDER — deploying cash against pledged collateral" : "Your role: BORROWER — raising cash against your bonds"}</div>
                </div>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
              <div>
                <label style={lbl}>Collateral basket</label>
                <select value={basket} onChange={e => setBasket(e.target.value)} style={inp}>
                  {BASKETS.map(b => <option key={b.code} value={b.code}>{b.code} — {b.label}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Settlement cycle</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  {(["T+0","T+1"] as Cycle[]).map(cyc => (
                    <button key={cyc} type="button" onClick={() => setCycle(cyc)}
                      style={{ padding: "10px", borderRadius: "10px", fontSize: "14px", fontWeight: 700, cursor: "pointer",
                        border: cycle === cyc ? "2px solid #00D4AA" : "1.5px solid #E2E8F0",
                        background: cycle === cyc ? "#00D4AA18" : "#FFFFFF",
                        color: cycle === cyc ? "#00D4AA" : "#64748B" }}>{cyc}</button>
                  ))}
                </div>
              </div>
              <div>
                <label style={lbl}>Tenor</label>
                <select value={tenor} onChange={e => setTenor(parseInt(e.target.value, 10))} style={inp}>
                  {TENORS.map(t => <option key={t.days} value={t.days}>{t.label} ({t.days}d)</option>)}
                </select>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <label style={{ ...lbl, marginBottom: 0 }}>Repo rate (% p.a.)</label>
                  <button type="button" onClick={() => setRateInput((MIBOR_REFERENCE + 0.4).toFixed(2))}
                    style={{ fontSize: "10px", color: "#00D4AA", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>MIBOR +40bps</button>
                </div>
                <input type="number" step="0.01" value={rateInput} onChange={e => setRateInput(e.target.value)} style={inp} />
              </div>
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label style={lbl}>Quantity (Rs. crore) · min {MIN_QTY_CR}, max {MAX_QTY_CR}</label>
              <input type="number" step="1" min={MIN_QTY_CR} max={MAX_QTY_CR} value={qtyInput} onChange={e => setQtyInput(e.target.value)} style={inp} />
            </div>

            <div style={{ borderRadius: "12px", background: "linear-gradient(135deg, #0A0F1E, #0F1A2E)", border: "1px solid rgba(0,212,170,0.2)", padding: "16px 20px", marginBottom: "16px" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#00D4AA", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "12px" }}>Settlement preview — ARCL formula</div>
              {preview ? (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                  {[
                    { label: "Ready leg (Leg 1)", value: `Rs. ${inr(preview.readyLeg)}`, color: "#E2E8F0" },
                    { label: "Forward leg (Leg 2)", value: `Rs. ${inr(preview.forwardLeg)}`, color: "#E2E8F0" },
                    { label: isLender ? "Interest you earn" : "Interest cost", value: `Rs. ${inr(preview.interestEarned)}`, color: "#00D4AA" },
                  ].map(d => (
                    <div key={d.label}>
                      <div style={{ fontSize: "10px", color: "#475569", marginBottom: "5px" }}>{d.label}</div>
                      <div style={{ fontSize: "14px", fontWeight: 700, color: d.color }}>{d.value}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: "13px", color: "#475569" }}>Enter rate and quantity to preview settlement legs.</div>
              )}
            </div>

            {validationError && (
              <div style={{ padding: "10px 14px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px", marginBottom: "12px" }}>{validationError}</div>
            )}

            <button type="button" onClick={handleSubmit} disabled={!!validationError || !preview || submitting}
              style={{ width: "100%", padding: "14px", borderRadius: "12px", fontSize: "14px", fontWeight: 700, color: "#FFFFFF", border: "none", cursor: "pointer", letterSpacing: "0.02em",
                background: submitting ? "#94A3B8" : sideIsBorrow ? "linear-gradient(135deg,#F59E0B,#D97706)" : "linear-gradient(135deg,#00D4AA,#0099CC)",
                opacity: (!!validationError || !preview || submitting) ? 0.5 : 1,
                boxShadow: (!!validationError || !preview || submitting) ? "none" : sideIsBorrow ? "0 4px 16px rgba(245,158,11,0.4)" : "0 4px 16px rgba(0,212,170,0.4)" }}>
              {submitting ? "Placing order..." : sideIsBorrow ? "Place borrow order" : "Place lend order"}
            </button>

            {result && (
              <div style={{ marginTop: "12px", padding: "12px 16px", borderRadius: "10px", fontSize: "13px", fontWeight: 500,
                background: result.ok ? "#ECFDF5" : "#FEF2F2", color: result.ok ? "#065F46" : "#991B1B",
                border: `1px solid ${result.ok ? "#6EE7B7" : "#FECACA"}` }}>{result.message}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
