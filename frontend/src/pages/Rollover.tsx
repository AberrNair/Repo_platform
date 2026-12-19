import { useEffect, useState, useCallback } from "react";
import { api, type Trade } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export default function Rollover() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [selected, setSelected] = useState<Trade | null>(null);
  const [newRate, setNewRate] = useState("");
  const [newTenor, setNewTenor] = useState("1");
  const [result, setResult] = useState<{ netCash: number; newMaturity: string; newReadyLeg: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.listTrades().then(r => setTrades(r.trades.filter(t => t.status === "ACTIVE"))).catch(e => setError((e as Error).message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const open = (t: Trade) => { setSelected(t); setNewRate(String(t.repo_rate)); setNewTenor("1"); setResult(null); setError(null); };

  const rollover = async () => {
    if (!selected) return;
    setBusy(true); setError(null); setResult(null);
    try {
      const r = await api.rolloverTrade(selected.trade_id, Number(newRate), Number(newTenor));
      setResult({ netCash: r.netCash, newMaturity: r.newMaturity, newReadyLeg: r.newReadyLeg });
      load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const inp: React.CSSProperties = { width: "100%", padding: "10px 14px", borderRadius: "10px", fontSize: "14px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", boxSizing: "border-box", outline: "none" };

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(0,212,170,0.15)" }}>
        <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#00D4AA", marginBottom: "6px", textTransform: "uppercase" }}>Trading · Rollover</div>
        <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Rollover Management</h1>
        <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Extend maturing repo trades. Net settlement minimises cash movement per the standard day-count formula.</p>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
          {/* Trade list */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #F1F5F9", fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>
              Active Trades — Eligible for Rollover
            </div>
            {trades.length === 0 ? (
              <div style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>
                No active trades. Settle a ready leg first.
              </div>
            ) : (
              trades.map(t => (
                <div key={t.trade_id} onClick={() => open(t)} style={{ padding: "16px 20px", borderBottom: "1px solid #F8FAFC", cursor: "pointer", background: selected?.trade_id===t.trade_id ? "#F0FFF4" : "#FFFFFF", borderLeft: selected?.trade_id===t.trade_id ? "3px solid #00D4AA" : "3px solid transparent", transition: "all 0.12s ease" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#0F172A", fontWeight: 600, marginBottom: "4px" }}>{t.trade_id.slice(0,28)}...</div>
                      <div style={{ fontSize: "12px", color: "#64748B" }}>{t.basket_code} · {(t.repo_rate*100).toFixed(4)}% · {fmtCr(t.face_value)}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#F59E0B" }}>Matures</div>
                      <div style={{ fontSize: "12px", color: "#64748B" }}>{fmtDate(t.maturity_date)}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Rollover form */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", padding: "24px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            {!selected ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#94A3B8" }}>
                <div style={{ fontSize: "32px", marginBottom: "12px" }}>🔄</div>
                <div style={{ fontSize: "14px", fontWeight: 600, color: "#475569" }}>Select a trade to roll over</div>
                <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "4px" }}>Choose an active trade from the left panel</div>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: "20px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#00D4AA", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "4px" }}>Rolling over</div>
                  <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#0F172A", fontWeight: 600 }}>{selected.trade_id}</div>
                </div>

                {/* Current trade details */}
                <div style={{ background: "#F8FAFF", borderRadius: "12px", border: "1px solid #E2E8F0", padding: "16px", marginBottom: "20px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    {[
                      { label: "Face value", value: fmtCr(selected.face_value) },
                      { label: "Current rate", value: `${(selected.repo_rate*100).toFixed(4)}%` },
                      { label: "Current maturity", value: fmtDate(selected.maturity_date) },
                      { label: "Basket", value: selected.basket_code },
                    ].map(d => (
                      <div key={d.label}>
                        <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "3px" }}>{d.label}</div>
                        <div style={{ fontSize: "13px", fontWeight: 600, color: "#0F172A" }}>{d.value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* New terms */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                  <div>
                    <label style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>New repo rate (%)</label>
                    <input type="number" step="0.01" value={newRate} onChange={e => setNewRate(e.target.value)} style={inp} />
                  </div>
                  <div>
                    <label style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>New tenor (days)</label>
                    <input type="number" min="1" value={newTenor} onChange={e => setNewTenor(e.target.value)} style={inp} />
                  </div>
                </div>

                {/* standard day-count formula note */}
                <div style={{ padding: "12px 16px", borderRadius: "10px", background: "linear-gradient(135deg, #0A0F1E, #0F1A2E)", border: "1px solid rgba(0,212,170,0.2)", marginBottom: "16px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#00D4AA", marginBottom: "4px" }}>Net Settlement Formula</div>
                  <div style={{ fontSize: "12px", color: "#64748B" }}>Net payable = Forward leg (old) − Ready leg (new)</div>
                  <div style={{ fontSize: "11px", color: "#475569", marginTop: "2px" }}>Only the net amount moves between clearing banks.</div>
                </div>

                {result && (
                  <div style={{ padding: "16px", borderRadius: "12px", background: "#ECFDF5", border: "1px solid #6EE7B7", marginBottom: "16px" }}>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#065F46", marginBottom: "10px" }}>✓ Rollover completed</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
                      {[
                        { label: "Net cash payable", value: fmtCr(result.netCash) },
                        { label: "New maturity", value: fmtDate(result.newMaturity) },
                        { label: "New ready leg", value: fmtCr(result.newReadyLeg) },
                      ].map(d => (
                        <div key={d.label}>
                          <div style={{ fontSize: "10px", color: "#6EE7B7", marginBottom: "3px" }}>{d.label}</div>
                          <div style={{ fontSize: "13px", fontWeight: 700, color: "#065F46" }}>{d.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button onClick={rollover} disabled={busy || !newRate || !newTenor}
                  style={{ width: "100%", padding: "13px", borderRadius: "10px", fontSize: "14px", fontWeight: 700, color: "#0A0F1E", border: "none", cursor: "pointer", background: "linear-gradient(135deg, #00D4AA, #0099CC)", opacity: (busy||!newRate||!newTenor)?0.5:1 }}>
                  {busy ? "Rolling over..." : "Confirm Rollover"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}



