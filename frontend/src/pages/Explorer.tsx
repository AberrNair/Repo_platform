import { useEffect, useState, useCallback } from "react";
import { api, type LedgerTx } from "../lib/api";

const FN_COLORS: Record<string, { bg: string; color: string }> = {
  createRepoTrade:  { bg: "#EFF6FF", color: "#1E40AF" },
  executeReadyLeg:  { bg: "#FFFBEB", color: "#92400E" },
  executeForwardLeg:{ bg: "#ECFDF5", color: "#065F46" },
  tokenizeCollateral:{ bg: "#F5F3FF", color: "#4C1D95" },
  registerMember:   { bg: "#FFF1F2", color: "#9F1239" },
  rolloverTrade:    { bg: "#F0F9FF", color: "#0C4A6E" },
};

const short = (s: string | null, n = 14) => s ? (s.length > n ? s.slice(0,n) + "…" : s) : "—";

export default function Explorer() {
  const [stats, setStats] = useState<{ totalTransactions: number; latestBlock: number; distinctTrades: number } | null>(null);
  const [txs, setTxs] = useState<LedgerTx[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<(LedgerTx & { payload?: unknown }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.explorerStats().then(setStats).catch(() => {});
    api.explorerTransactions().then(r => setTxs(r.transactions)).catch(e => setError((e as Error).message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const runSearch = async () => {
    setError(null);
    if (!query.trim()) { load(); return; }
    try { const r = await api.explorerSearch(query.trim()); setTxs(r.results); }
    catch (e) { setError((e as Error).message); }
  };

  const openTx = async (txId: string) => {
    try { const r = await api.explorerTransaction(txId); setSelected(r.transaction); }
    catch (e) { setError((e as Error).message); }
  };

  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(139,92,246,0.2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#A78BFA", marginBottom: "6px", textTransform: "uppercase" }}>Blockchain · Explorer</div>
            <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Blockchain Explorer</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Every ledger transaction, immutably recorded. Read-only view for regulators and auditors.</p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(139,92,246,0.15)", border: "1px solid rgba(139,92,246,0.3)", fontSize: "11px", fontWeight: 600, color: "#A78BFA" }}>SEBI · RBI Access</div>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(0,212,170,0.15)", border: "1px solid rgba(0,212,170,0.3)", fontSize: "11px", fontWeight: 600, color: "#00D4AA" }}>Hyperledger Fabric</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px", marginBottom: "20px" }}>
          {[
            { label: "Total Transactions", value: stats?.totalTransactions ?? 0, accent: "#A78BFA" },
            { label: "Latest Block", value: stats?.latestBlock ?? 0, accent: "#00D4AA" },
            { label: "Trades on Ledger", value: stats?.distinctTrades ?? 0, accent: "#3B82F6" },
          ].map(s => (
            <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>{s.label}</div>
              <div style={{ fontSize: "32px", fontWeight: 700, color: "#0F172A" }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
          <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key==="Enter"&&runSearch()}
            placeholder="Search by trade ID, tx hash, or participant DID..."
            style={{ flex: 1, padding: "11px 16px", borderRadius: "10px", fontSize: "13px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", outline: "none" }} />
          <button onClick={runSearch} style={{ padding: "11px 24px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, color: "#0A0F1E", border: "none", cursor: "pointer", background: "linear-gradient(135deg, #A78BFA, #7C3AED)" }}>Search</button>
          <button onClick={() => { setQuery(""); load(); }} style={{ padding: "11px 24px", borderRadius: "10px", fontSize: "13px", fontWeight: 600, color: "#64748B", border: "1.5px solid #E2E8F0", background: "#FFFFFF", cursor: "pointer" }}>Reset</button>
        </div>

        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: "20px" }}>
          {/* Transaction list */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #F1F5F9", fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Transaction Ledger</div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>{["Block","Function","Trade","Tx Hash","Status"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {txs.length === 0 && (
                    <tr><td colSpan={5} style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>No transactions yet. Place and settle a trade to see ledger activity.</td></tr>
                  )}
                  {txs.map((t, i) => {
                    const fc = FN_COLORS[t.fn_name] ?? { bg: "#F8FAFC", color: "#64748B" };
                    return (
                      <tr key={t.tx_id} onClick={() => openTx(t.tx_id)}
                        style={{ cursor: "pointer", background: selected?.tx_id===t.tx_id?"#F5F3FF":i%2===0?"#FFFFFF":"#FAFBFF", borderBottom: "1px solid #F8FAFC", transition: "background 0.1s" }}>
                        <td style={{ padding: "13px 16px", fontSize: "13px", fontWeight: 700, color: "#A78BFA" }}>#{t.block_number}</td>
                        <td style={{ padding: "13px 16px" }}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: fc.bg, color: fc.color }}>{t.fn_name}</span></td>
                        <td style={{ padding: "13px 16px", fontFamily: "monospace", fontSize: "11px", color: "#64748B" }}>{short(t.trade_id, 20)}</td>
                        <td style={{ padding: "13px 16px", fontFamily: "monospace", fontSize: "11px", color: "#94A3B8" }}>{short(t.tx_id)}</td>
                        <td style={{ padding: "13px 16px" }}><span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: t.status==="ACTIVE"?"#EFF6FF":t.status==="SETTLED"?"#ECFDF5":"#F8FAFC", color: t.status==="ACTIVE"?"#1E40AF":t.status==="SETTLED"?"#065F46":"#64748B" }}>{t.status ?? "—"}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detail panel */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            {!selected ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#94A3B8" }}>
                <div style={{ fontSize: "32px", marginBottom: "12px" }}>⬡</div>
                <div style={{ fontSize: "14px", fontWeight: 600, color: "#475569" }}>Click a transaction</div>
                <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "4px" }}>to see its full payload</div>
              </div>
            ) : (
              <>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A", marginBottom: "16px", borderBottom: "1px solid #F1F5F9", paddingBottom: "12px" }}>Transaction Detail</div>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
                  {[
                    { label: "Block", value: `#${selected.block_number}` },
                    { label: "Function", value: selected.fn_name },
                    { label: "Trade ID", value: short(selected.trade_id, 24), mono: true },
                    { label: "Tx Hash", value: short(selected.tx_id, 18), mono: true },
                    { label: "Borrower", value: short(selected.borrower_did, 20), mono: true },
                    { label: "Lender", value: short(selected.lender_did, 20), mono: true },
                    { label: "Status", value: selected.status ?? "—" },
                    { label: "Time", value: new Date(selected.created_at).toLocaleString("en-IN") },
                  ].map(d => (
                    <div key={d.label} style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                      <span style={{ fontSize: "12px", color: "#94A3B8", flexShrink: 0 }}>{d.label}</span>
                      <span style={{ fontSize: "12px", color: "#0F172A", fontWeight: 600, textAlign: "right", fontFamily: d.mono?"monospace":"inherit", wordBreak: "break-all" }}>{d.value}</span>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#A78BFA", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px" }}>Payload</div>
                <pre style={{ borderRadius: "10px", background: "#0A0F1E", padding: "14px", fontSize: "11px", color: "#94A3B8", lineHeight: 1.6, overflow: "auto", margin: 0, border: "1px solid rgba(0,212,170,0.15)" }}>
                  {JSON.stringify(selected.payload ?? {}, null, 2)}
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
