import { useEffect, useState, useCallback } from "react";
import { api, type KycApplication, type KycDocument } from "../lib/api";

const STATUS_COLORS: Record<string, { bg: string; color: string; dot: string }> = {
  SUBMITTED:      { bg: "#FEF3C7", color: "#92400E", dot: "#F59E0B" },
  UNDER_REVIEW:   { bg: "#EFF6FF", color: "#1E40AF", dot: "#3B82F6" },
  INFO_REQUESTED: { bg: "#F5F3FF", color: "#4C1D95", dot: "#A78BFA" },
  APPROVED:       { bg: "#ECFDF5", color: "#065F46", dot: "#10B981" },
  REJECTED:       { bg: "#FEF2F2", color: "#991B1B", dot: "#EF4444" },
};

const ROLE_COLORS: Record<string, string> = {
  BORROWER: "#00D4AA",
  LENDER:   "#3B82F6",
  ADMIN:    "#F59E0B",
  CLEARING_MEMBER: "#F59E0B",
};

const fmtCr = (n: number) => `e₹${(n / 1e7).toFixed(2)} Cr`;

interface Member {
  did: string;
  entityName: string;
  role: string;
  memberType: string;
  creditLimit: number;
  totalExposure: number;
  utilizationPct: number;
}

export default function KycReview() {
  const [apps, setApps] = useState<KycApplication[]>([]);
  const [selected, setSelected] = useState<KycApplication | null>(null);
  const [docs, setDocs] = useState<KycDocument[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);

  const load = useCallback(() => {
    api.kycListApplications().then(r => setApps(r.applications)).catch(e => setError((e as Error).message));
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.reportMembers().then(r => setMembers(r.members as Member[])).catch(() => {}); }, []);

  const open = async (app: KycApplication) => {
    setSelected(app);
    setNote("");
    const r = await api.kycGetApplication(app.app_id);
    setDocs(r.documents);
  };

  const decide = async (decision: "APPROVE" | "REJECT" | "REQUEST_INFO") => {
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      const r = await api.kycDecision(selected.app_id, decision, note);
      alert(`${r.status}${r.assignedDid ? ` · DID ${r.assignedDid}` : ""}`);
      setSelected(null);
      load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };
  const td0: React.CSSProperties = { padding: "13px 16px", borderBottom: "1px solid #F8FAFC", fontSize: "13px" };

  const borrowers = members.filter(m => m.role === "BORROWER");
  const lenders = members.filter(m => m.role === "LENDER");

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(245,158,11,0.2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#F59E0B", marginBottom: "6px", textTransform: "uppercase" }}>Administration · Members</div>
            <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Member Management</h1>
            <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Review onboarding applications and manage active clearing members.</p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(0,212,170,0.15)", border: "1px solid rgba(0,212,170,0.3)", fontSize: "11px", fontWeight: 600, color: "#00D4AA" }}>{members.length} Active Members</div>
            <div style={{ padding: "6px 14px", borderRadius: "20px", background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", fontSize: "11px", fontWeight: 600, color: "#F59E0B" }}>{apps.length} Applications</div>
          </div>
        </div>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        {/* ── Active Members — always visible, this is what proves the market is real ── */}
        <div style={{ marginBottom: "28px" }}>
          <div style={{ borderLeft: "4px solid #00D4AA", paddingLeft: "14px", marginBottom: "14px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>Active Members ({members.length})</div>
            <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "2px" }}>All clearing members currently onboarded on the platform — borrowers, lenders, and admin.</div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "16px", marginBottom: "18px" }}>
            {[
              { label: "Borrowers", value: borrowers.length, sub: "Banks & NBFCs", color: "#00D4AA" },
              { label: "Lenders", value: lenders.length, sub: "MFs, corporate treasury, insurer", color: "#3B82F6" },
              { label: "Total System Exposure", value: fmtCr(members.reduce((s, m) => s + (m.totalExposure ?? 0), 0)), sub: "Across all active trades", color: "#F59E0B" },
            ].map(s => (
              <div key={s.label} style={{ background: "#FFFFFF", borderRadius: "14px", padding: "18px 20px", border: "1px solid #E2E8F0", borderTop: `3px solid ${s.color}`, boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px" }}>{s.label}</div>
                <div style={{ fontSize: "22px", fontWeight: 700, color: "#0F172A", marginBottom: "3px" }}>{s.value}</div>
                <div style={{ fontSize: "11px", color: "#94A3B8" }}>{s.sub}</div>
              </div>
            ))}
          </div>

          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>{["Entity","Role","Type","Credit Limit","Exposure","Utilisation","Status"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {members.length === 0 && <tr><td colSpan={7} style={{ ...td0, textAlign: "center", color: "#94A3B8", padding: "36px" }}>Loading members…</td></tr>}
                  {members.map((m, i) => {
                    const rc = ROLE_COLORS[m.role] ?? "#94A3B8";
                    const pct = m.utilizationPct ?? 0;
                    const utilColor = pct >= 90 ? "#EF4444" : pct >= 75 ? "#F59E0B" : "#10B981";
                    return (
                      <tr key={m.did} style={{ background: i % 2 === 0 ? "#FFFFFF" : "#FAFBFF" }}>
                        <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{m.entityName}</td>
                        <td style={td0}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: `${rc}18`, color: rc, border: `1px solid ${rc}40` }}>{m.role}</span></td>
                        <td style={{ ...td0, color: "#64748B" }}>{m.memberType}</td>
                        <td style={{ ...td0, color: "#64748B" }}>{fmtCr(m.creditLimit ?? 0)}</td>
                        <td style={{ ...td0, fontWeight: 600, color: "#0F172A" }}>{fmtCr(m.totalExposure ?? 0)}</td>
                        <td style={td0}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <div style={{ width: "50px", height: "6px", borderRadius: "3px", background: "#F1F5F9", overflow: "hidden" }}>
                              <div style={{ height: "100%", width: `${Math.min(pct, 100)}%`, background: utilColor }} />
                            </div>
                            <span style={{ fontSize: "11px", color: utilColor, fontWeight: 600 }}>{pct.toFixed(0)}%</span>
                          </div>
                        </td>
                        <td style={td0}><span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: "#ECFDF5", color: "#065F46" }}><span style={{ width: 5, height: 5, borderRadius: "50%", background: "#10B981" }} />Active</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Applications queue — original KYC review logic, unchanged ── */}
        <div style={{ borderLeft: "4px solid #F59E0B", paddingLeft: "14px", marginBottom: "14px" }}>
          <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>Onboarding Applications</div>
          <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "2px" }}>New membership requests awaiting KYC review and approval.</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #F1F5F9", fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Applications</div>
            {apps.length === 0 ? (
              <div style={{ padding: "36px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>
                No pending applications. All current members were onboarded directly for this demo — see Active Members above.
              </div>
            ) : (
              apps.map(a => {
                const sc = STATUS_COLORS[a.status] ?? STATUS_COLORS.SUBMITTED;
                return (
                  <button key={a.app_id} onClick={() => open(a)}
                    style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", textAlign: "left", background: selected?.app_id === a.app_id ? "#F8FAFF" : "#FFFFFF", border: "none", borderBottom: "1px solid #F8FAFC", cursor: "pointer" }}>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "#0F172A" }}>{a.entity_name}</div>
                      <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: "2px" }}>{a.requested_role} · {a.member_type}</div>
                    </div>
                    <span style={{ padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 600, background: sc.bg, color: sc.color }}>{a.status}</span>
                  </button>
                );
              })
            )}
          </div>

          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", padding: "20px", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            {!selected ? (
              <div style={{ textAlign: "center", padding: "36px 0", color: "#94A3B8" }}>
                <div style={{ fontSize: "28px", marginBottom: "10px" }}>📄</div>
                <div style={{ fontSize: "13px" }}>Select an application to review.</div>
              </div>
            ) : (
              <>
                <div style={{ fontSize: "15px", fontWeight: 700, color: "#0F172A", marginBottom: "14px" }}>{selected.entity_name}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "16px" }}>
                  {[
                    ["Email", selected.email], ["Role", selected.requested_role], ["Type", selected.member_type],
                    ["PAN", selected.pan ?? "—"], ["CIN", selected.cin ?? "—"], ["LEI", selected.lei ?? "—"],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "2px" }}>{l}</div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "#0F172A" }}>{v}</div>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "8px" }}>Documents</div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "16px" }}>
                  {docs.length === 0 && <div style={{ fontSize: "12px", color: "#94A3B8" }}>No documents uploaded.</div>}
                  {docs.map(d => (
                    <div key={d.doc_id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", borderRadius: "8px", background: "#F8FAFC", fontSize: "12px" }}>
                      <span style={{ color: "#0F172A" }}>{d.doc_type.replace(/_/g, " ")}</span>
                      <span style={{ color: "#94A3B8" }}>{d.file_name} ({Math.round(d.size_bytes / 1024)} KB)</span>
                    </div>
                  ))}
                </div>

                {selected.status !== "APPROVED" && selected.status !== "REJECTED" && (
                  <>
                    <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="Review note (optional)…" rows={2}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1.5px solid #E2E8F0", fontSize: "13px", marginBottom: "12px", resize: "vertical", fontFamily: "inherit" }} />
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button onClick={() => decide("APPROVE")} disabled={busy} style={{ flex: 1, padding: "10px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, color: "#FFFFFF", border: "none", cursor: "pointer", background: "linear-gradient(135deg,#10B981,#059669)", opacity: busy ? 0.5 : 1 }}>Approve</button>
                      <button onClick={() => decide("REQUEST_INFO")} disabled={busy} style={{ flex: 1, padding: "10px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, color: "#FFFFFF", border: "none", cursor: "pointer", background: "linear-gradient(135deg,#A78BFA,#7C3AED)", opacity: busy ? 0.5 : 1 }}>Request info</button>
                      <button onClick={() => decide("REJECT")} disabled={busy} style={{ flex: 1, padding: "10px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, color: "#FFFFFF", border: "none", cursor: "pointer", background: "linear-gradient(135deg,#EF4444,#DC2626)", opacity: busy ? 0.5 : 1 }}>Reject</button>
                    </div>
                  </>
                )}
                {selected.assigned_did && (
                  <div style={{ marginTop: "14px", padding: "10px 14px", borderRadius: "10px", background: "#ECFDF5", border: "1px solid #6EE7B7", fontSize: "12px", color: "#065F46" }}>
                    Approved · DID {selected.assigned_did}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}



