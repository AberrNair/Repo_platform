import { useEffect, useState } from "react";
import { api } from "../lib/api";

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;
const fmtDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const RATING_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  "AAA":  { bg: "#ECFDF5", color: "#065F46", border: "#6EE7B7" },
  "AA+":  { bg: "#EFF6FF", color: "#1E40AF", border: "#93C5FD" },
  "AA":   { bg: "#F5F3FF", color: "#4C1D95", border: "#C4B5FD" },
  "A1+":  { bg: "#FFF7ED", color: "#92400E", border: "#FCD34D" },
};

const STATUS_STYLE: Record<string, { bg: string; color: string; dot: string; label: string }> = {
  "AVAILABLE":  { bg: "#ECFDF5", color: "#065F46", dot: "#10B981", label: "Available" },
  "LOCKED":     { bg: "#FEF3C7", color: "#92400E", dot: "#F59E0B", label: "Locked — In Trade" },
  "INELIGIBLE": { bg: "#FEF2F2", color: "#991B1B", dot: "#EF4444", label: "Ineligible" },
};

const BASKET_COLOR: Record<string, string> = {
  "CORPAAA":  "#00D4AA",
  "PSBFIAAA": "#3B82F6",
  "NBHFCAAA": "#8B5CF6",
  "CORPAA+":  "#06B6D4",
  "CPA1+":    "#F59E0B",
  "CDA1+":    "#EC4899",
};

const BOND_TYPE: Record<string, string> = {
  "CORPAAA":  "NCD",
  "PSBFIAAA": "NCD",
  "NBHFCAAA": "NCD",
  "CORPAA+":  "NCD",
  "CPA1+":    "CP",
  "CDA1+":    "CD",
};

interface Token {
  token_id: string;
  owner_did: string;
  custodian_did: string | null;
  isin: string;
  quantity: number;
  market_value: number;
  haircut_rate: number;
  eligible_value: number;
  basket_code: string;
  rating: string;
  status: string;
  locked_to_trade: string | null;
  created_at: string;
  last_updated: string;
}

export default function AssetLedger() {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [selected, setSelected] = useState<Token | null>(null);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterBasket, setFilterBasket] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.portfolio()
      .then(r => setTokens(r.collateral as unknown as Token[]))
      .catch(e => setError((e as Error).message));
    api.reportMembers()
      .then(r => setMembers(r.members))
      .catch(() => {});
  }, []);

  const filtered = tokens.filter(t =>
    (!filterStatus || t.status === filterStatus) &&
    (!filterBasket || t.basket_code === filterBasket)
  );

  const totalMV = filtered.reduce((s, t) => s + t.market_value, 0);
  const totalEV = filtered.reduce((s, t) => s + t.eligible_value, 0);
  const lockedCount = filtered.filter(t => t.status === "LOCKED").length;
  const availableCount = filtered.filter(t => t.status === "AVAILABLE").length;

  const getMemberName = (did: string) => {
    const m = members.find(m => m.did === did);
    return m?.entityName ?? did.slice(0, 20) + "...";
  };

  const baskets = [...new Set(tokens.map(t => t.basket_code))];
  const th: React.CSSProperties = {
    padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700,
    color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase",
    borderBottom: "1px solid #F1F5F9", background: "#F8FAFC", whiteSpace: "nowrap",
  };
  const td0: React.CSSProperties = { padding: "13px 16px", borderBottom: "1px solid #F8FAFC", fontSize: "13px" };

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(0,212,170,0.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#00D4AA", marginBottom: "6px", textTransform: "uppercase" }}>Blockchain · Asset Ledger</div>
            <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Tokenized Asset Ledger</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>
              Corporate bonds tokenized as digital ownership certificates on Hyperledger Fabric. Every CollateralToken is a blockchain record of a pledged bond.
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(0,212,170,0.15)", border: "1px solid rgba(0,212,170,0.3)", fontSize: "11px", fontWeight: 600, color: "#00D4AA" }}>ERC-1400 Model</div>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(139,92,246,0.15)", border: "1px solid rgba(139,92,246,0.3)", fontSize: "11px", fontWeight: 600, color: "#A78BFA" }}>Hyperledger Fabric</div>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", fontSize: "11px", fontWeight: 600, color: "#60A5FA" }}>NSDL / CDSL</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>

        {/* Explainer banner */}
        <div style={{ padding: "16px 20px", borderRadius: "12px", background: "linear-gradient(135deg, #0A0F1E, #0F1A2E)", border: "1px solid rgba(0,212,170,0.2)", marginBottom: "20px", display: "flex", gap: "16px" }}>
          <div style={{ fontSize: "24px", flexShrink: 0 }}>🔗</div>
          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#00D4AA", marginBottom: "6px" }}>How Tokenization Works on Repo Tokenization</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px" }}>
              {[
                { step: "1", label: "Bond deposited", desc: "Borrower deposits NCD/CP/CD from their NSDL/CDSL demat account into clearing pool" },
                { step: "2", label: "Token minted", desc: "tokenizeCollateral() chaincode mints a CollateralToken on Hyperledger Fabric world state" },
                { step: "3", label: "Ownership on chain", desc: "Physical bond stays in NSDL/CDSL. Only the ownership record moves on-chain — collateral immobilisation" },
              ].map(s => (
                <div key={s.step} style={{ display: "flex", gap: "10px" }}>
                  <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: "#00D4AA", color: "#0A0F1E", fontSize: "10px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "1px" }}>{s.step}</div>
                  <div>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#E2E8F0", marginBottom: "2px" }}>{s.label}</div>
                    <div style={{ fontSize: "11px", color: "#64748B", lineHeight: 1.4 }}>{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Stat cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px", marginBottom: "20px" }}>
          {[
            { label: "Total Tokens", value: String(filtered.length), accent: "#A78BFA", sub: "Tokenized bonds" },
            { label: "Total Market Value", value: fmtCr(totalMV), accent: "#00D4AA", sub: "Pre-haircut" },
            { label: "Eligible Value", value: fmtCr(totalEV), accent: "#3B82F6", sub: "Post haircut" },
            { label: "Locked Tokens", value: `${lockedCount} / ${filtered.length}`, accent: "#F59E0B", sub: `${availableCount} available` },
          ].map(s => (
            <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.accent}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "10px" }}>{s.label}</div>
              <div style={{ fontSize: "22px", fontWeight: 700, color: "#0F172A", marginBottom: "4px" }}>{s.value}</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            style={{ padding: "10px 16px", borderRadius: "10px", fontSize: "13px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", outline: "none", cursor: "pointer" }}>
            <option value="">All statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="LOCKED">Locked</option>
            <option value="INELIGIBLE">Ineligible</option>
          </select>
          <select value={filterBasket} onChange={e => setFilterBasket(e.target.value)}
            style={{ padding: "10px 16px", borderRadius: "10px", fontSize: "13px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", outline: "none", cursor: "pointer" }}>
            <option value="">All baskets</option>
            {baskets.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <div style={{ fontSize: "13px", color: "#94A3B8", display: "flex", alignItems: "center", marginLeft: "4px" }}>
            {filtered.length} tokens · <span style={{ color: "#00D4AA", fontWeight: 600, marginLeft: "4px" }}>{fmtCr(totalMV)}</span>
          </div>
        </div>

        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        <div style={{ display: "grid", gridTemplateColumns: selected ? "1fr 380px" : "1fr", gap: "20px" }}>

          {/* Token table */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>CollateralToken Registry</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>Click a token to see its on-chain record</div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "900px" }}>
                <thead>
                  <tr>
                    {["Token ID","Pledged By","Held By","ISIN","Bond Type","Basket","Rating","Market Value","Haircut","Eligible Value","Status","Minted"].map(h => (
                      <th key={h} style={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 && (
                    <tr><td colSpan={12} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "40px" }}>No tokens found.</td></tr>
                  )}
                  {filtered.map((t, i) => {
                    const rs = RATING_STYLE[t.rating] ?? { bg: "#F8FAFC", color: "#64748B", border: "#E2E8F0" };
                    const ss = STATUS_STYLE[t.status] ?? STATUS_STYLE.AVAILABLE;
                    const bc = BASKET_COLOR[t.basket_code] ?? "#94A3B8";
                    const bt = BOND_TYPE[t.basket_code] ?? "NCD";
                    const isSelected = selected?.token_id === t.token_id;
                    return (
                      <tr key={t.token_id} onClick={() => setSelected(isSelected ? null : t)}
                        style={{ cursor: "pointer", background: isSelected ? "#F5F3FF" : i%2===0 ? "#FFFFFF" : "#FAFBFF", borderBottom: "1px solid #F8FAFC", borderLeft: isSelected ? "3px solid #A78BFA" : "3px solid transparent", transition: "all 0.1s ease" }}>
                        <td style={{ ...td0, fontFamily: "monospace", fontSize: "10px", color: "#94A3B8" }}>{t.token_id.slice(0,16)}...</td>
                        <td style={{ ...td0, fontSize: "12px", fontWeight: 500, color: "#0F172A" }}>{getMemberName(t.owner_did)}</td>
                        <td style={td0}>
                          {t.custodian_did && t.custodian_did !== t.owner_did ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: "12px", fontWeight: 700, color: "#F59E0B" }}>
                              🔒 {getMemberName(t.custodian_did)}
                            </span>
                          ) : (
                            <span style={{ fontSize: "11px", color: "#94A3B8" }}>Self-custodied</span>
                          )}
                        </td>
                        <td style={{ ...td0, fontFamily: "monospace", fontSize: "11px", color: "#0F172A", fontWeight: 600 }}>{t.isin}</td>
                        <td style={td0}><span style={{ padding: "2px 8px", borderRadius: "5px", fontSize: "10px", fontWeight: 700, background: "#1E293B", color: "#94A3B8" }}>{bt}</span></td>
                        <td style={td0}><span style={{ padding: "2px 8px", borderRadius: "5px", fontSize: "10px", fontWeight: 700, background: `${bc}18`, color: bc, border: `1px solid ${bc}40` }}>{t.basket_code}</span></td>
                        <td style={td0}><span style={{ padding: "2px 8px", borderRadius: "5px", fontSize: "10px", fontWeight: 700, background: rs.bg, color: rs.color, border: `1px solid ${rs.border}` }}>{t.rating}</span></td>
                        <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{fmtCr(t.market_value)}</td>
                        <td style={{ ...td0, color: "#64748B" }}>{(t.haircut_rate * 100).toFixed(1)}%</td>
                        <td style={{ ...td0, fontWeight: 700, color: "#00D4AA" }}>{fmtCr(t.eligible_value)}</td>
                        <td style={td0}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "10px", fontWeight: 600, background: ss.bg, color: ss.color }}>
                            <span style={{ width: 5, height: 5, borderRadius: "50%", background: ss.dot }} />{ss.label}
                          </span>
                        </td>
                        <td style={{ ...td0, color: "#94A3B8", fontSize: "11px", whiteSpace: "nowrap" }}>{fmtDate(t.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Token detail panel */}
          {selected && (
            <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)", alignSelf: "start" }}>
              {/* Panel header */}
              <div style={{ background: "linear-gradient(135deg, #0A0F1E, #0F1A2E)", padding: "16px 20px", borderBottom: "1px solid rgba(0,212,170,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#00D4AA", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "3px" }}>On-Chain Record</div>
                  <div style={{ fontFamily: "monospace", fontSize: "11px", color: "#64748B" }}>{selected.token_id}</div>
                </div>
                <button onClick={() => setSelected(null)}
                  style={{ background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: "16px", padding: "4px" }}>✕</button>
              </div>

              <div style={{ padding: "20px" }}>
                {/* Status badge */}
                {(() => {
                  const ss = STATUS_STYLE[selected.status] ?? STATUS_STYLE.AVAILABLE;
                  return (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: 700, background: ss.bg, color: ss.color, marginBottom: "20px" }}>
                      <span style={{ width: 7, height: 7, borderRadius: "50%", background: ss.dot }} />{ss.label}
                    </div>
                  );
                })()}

                {/* Bond details */}
                <div style={{ marginBottom: "20px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "12px" }}>Bond Details</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {[
                      { label: "ISIN", value: selected.isin, mono: true },
                      { label: "Bond Type", value: BOND_TYPE[selected.basket_code] ?? "NCD" },
                      { label: "Basket", value: selected.basket_code },
                      { label: "Rating", value: selected.rating },
                      { label: "Pledged By", value: getMemberName(selected.owner_did) },
                      { label: "Currently Held By", value: selected.custodian_did && selected.custodian_did !== selected.owner_did ? getMemberName(selected.custodian_did) : `${getMemberName(selected.owner_did)} (self)` },
                      { label: "Quantity (face)", value: fmtCr(selected.quantity) },
                    ].map(d => (
                      <div key={d.label} style={{ display: "flex", justifyContent: "space-between", gap: "8px", paddingBottom: "8px", borderBottom: "1px solid #F8FAFC" }}>
                        <span style={{ fontSize: "12px", color: "#94A3B8" }}>{d.label}</span>
                        <span style={{ fontSize: "12px", color: "#0F172A", fontWeight: 600, fontFamily: d.mono ? "monospace" : "inherit" }}>{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {selected.custodian_did && selected.custodian_did !== selected.owner_did && (
                  <div style={{ marginBottom: "20px", padding: "14px 16px", borderRadius: "10px", background: "#FFFBEB", border: "1px solid #FDE68A", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <div style={{ textAlign: "center", flex: 1 }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", marginBottom: "4px" }}>Borrower</div>
                      <div style={{ fontSize: "12px", fontWeight: 700, color: "#0F172A" }}>{getMemberName(selected.owner_did)}</div>
                    </div>
                    <div style={{ fontSize: "18px", color: "#F59E0B" }}>🔒→</div>
                    <div style={{ textAlign: "center", flex: 1 }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", marginBottom: "4px" }}>Lender (Custodian)</div>
                      <div style={{ fontSize: "12px", fontWeight: 700, color: "#92400E" }}>{getMemberName(selected.custodian_did)}</div>
                    </div>
                  </div>
                )}

                {/* Valuation */}
                <div style={{ marginBottom: "20px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "12px" }}>Valuation</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", borderRadius: "8px", background: "#F8FAFC" }}>
                      <span style={{ fontSize: "12px", color: "#64748B" }}>Market Value</span>
                      <span style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>{fmtCr(selected.market_value)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", borderRadius: "8px", background: "#FEF3C7" }}>
                      <span style={{ fontSize: "12px", color: "#92400E" }}>Haircut ({(selected.haircut_rate * 100).toFixed(1)}%)</span>
                      <span style={{ fontSize: "13px", fontWeight: 700, color: "#92400E" }}>−{fmtCr(selected.market_value * selected.haircut_rate)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", borderRadius: "8px", background: "#ECFDF5" }}>
                      <span style={{ fontSize: "12px", color: "#065F46", fontWeight: 600 }}>Eligible Value</span>
                      <span style={{ fontSize: "14px", fontWeight: 800, color: "#00D4AA" }}>{fmtCr(selected.eligible_value)}</span>
                    </div>
                  </div>
                </div>

                {/* On-chain data */}
                <div style={{ marginBottom: "16px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "12px" }}>On-Chain Record</div>
                  <div style={{ padding: "14px", borderRadius: "10px", background: "#0A0F1E", border: "1px solid rgba(0,212,170,0.15)" }}>
                    <pre style={{ margin: 0, fontSize: "10px", color: "#94A3B8", lineHeight: 1.7, fontFamily: "monospace", overflow: "auto" }}>
{`{
  "tokenId": "${selected.token_id}",
  "ownerDID": "${selected.owner_did}",
  "custodianDID": "${selected.custodian_did ?? selected.owner_did}",
  "isin": "${selected.isin}",
  "basketCode": "${selected.basket_code}",
  "rating": "${selected.rating}",
  "marketValue": ${selected.market_value},
  "haircutRate": ${selected.haircut_rate},
  "eligibleValue": ${selected.eligible_value},
  "status": "${selected.status}",
  "lockedToTrade": ${selected.locked_to_trade ? `"${selected.locked_to_trade}"` : "null"},
  "mintedAt": "${selected.created_at}",
  "lastUpdated": "${selected.last_updated}"
}`}
                    </pre>
                  </div>
                </div>

                {/* Locked to trade info */}
                {selected.locked_to_trade && (
                  <div style={{ padding: "12px 16px", borderRadius: "10px", background: "#FEF3C7", border: "1px solid #FDE68A" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#92400E", marginBottom: "4px" }}>🔒 Locked to Active Trade</div>
                    <div style={{ fontFamily: "monospace", fontSize: "10px", color: "#92400E", wordBreak: "break-all" }}>{selected.locked_to_trade}</div>
                    <div style={{ fontSize: "11px", color: "#B45309", marginTop: "4px" }}>Cannot be withdrawn until forward leg settles.</div>
                  </div>
                )}

                <div style={{ marginTop: "16px", padding: "10px 14px", borderRadius: "8px", background: "#F8FAFC", border: "1px solid #F1F5F9" }}>
                  <div style={{ fontSize: "10px", color: "#94A3B8", lineHeight: 1.5 }}>
                    This token was minted via <span style={{ color: "#00D4AA", fontFamily: "monospace" }}>tokenizeCollateral()</span> chaincode on Hyperledger Fabric. The physical bond remains in NSDL/CDSL — only the ownership record exists on-chain (collateral immobilisation, per Broadridge DLR model).
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* the clearing corporation Haircut reference */}
        <div style={{ marginTop: "20px", background: "#FFFFFF", borderRadius: "14px", padding: "20px", border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A", marginBottom: "4px" }}>Haircut Reference — Tokenization Standards</div>
          <div style={{ fontSize: "12px", color: "#94A3B8", marginBottom: "16px" }}>Eligible value = market value × (1 − haircut rate). Haircuts applied per rating-based basket eligibility.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "12px" }}>
            {[
              { rating: "AAA", type: "NCD", haircut: "5% – 15%", color: "#00D4AA" },
              { rating: "AA+", type: "NCD", haircut: "7.5% – 20%", color: "#3B82F6" },
              { rating: "AA",  type: "NCD", haircut: "15% – 25%", color: "#8B5CF6" },
              { rating: "A1+", type: "CP / CD", haircut: "5%",    color: "#F59E0B" },
            ].map(r => (
              <div key={r.rating} style={{ padding: "14px", borderRadius: "10px", background: "#F8FAFC", borderLeft: `3px solid ${r.color}` }}>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A", marginBottom: "4px" }}>
                  {r.rating} <span style={{ fontSize: "11px", fontWeight: 400, color: "#94A3B8" }}>({r.type})</span>
                </div>
                <div style={{ fontSize: "16px", fontWeight: 700, color: r.color }}>{r.haircut}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}






