import { useEffect, useState, useCallback } from "react";
import { api, type AuditEvent } from "../lib/api";

const ACTION_COLORS: Record<string, { bg: string; color: string }> = {
  LOGIN:                        { bg: "#F8FAFC", color: "#475569" },
  KYC_APPLY:                    { bg: "#EFF6FF", color: "#1E40AF" },
  KYC_APPROVED:                 { bg: "#ECFDF5", color: "#065F46" },
  KYC_REJECTED:                 { bg: "#FEF2F2", color: "#991B1B" },
  ORDER_PLACED:                 { bg: "#FFFBEB", color: "#92400E" },
  READY_LEG_SETTLED:            { bg: "#FFFBEB", color: "#92400E" },
  FORWARD_LEG_SETTLED:          { bg: "#ECFDF5", color: "#065F46" },
  TRADE_ROLLED:                 { bg: "#EFF6FF", color: "#1E40AF" },
  SERVER_ERROR:                 { bg: "#FEF2F2", color: "#991B1B" },
  REFRESH_TOKEN_REUSE_DETECTED: { bg: "#FEF2F2", color: "#991B1B" },
};

export default function AuditLog() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [filterAction, setFilterAction] = useState("");
  const [filterActor, setFilterActor] = useState("");
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.auditLog({ action: filterAction || undefined, actor: filterActor || undefined })
      .then(r => setEvents(r.events)).catch(e => setError((e as Error).message));
  }, [filterAction, filterActor]);

  useEffect(() => { api.auditActions().then(r => setActions(r.actions)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);

  const th: React.CSSProperties = { padding: "10px 16px", textAlign: "left", fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid #F1F5F9", background: "#F8FAFC" };

  return (
    <div>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 100%)", padding: "28px 32px 24px", borderBottom: "1px solid rgba(139,92,246,0.2)" }}>
        <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", color: "#A78BFA", marginBottom: "6px", textTransform: "uppercase" }}>Admin · Audit</div>
        <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px" }}>Audit Log</h1>
        <p style={{ fontSize: "13px", color: "#64748B", margin: 0 }}>Complete immutable record of every action on the platform. Accessible to regulators.</p>
      </div>

      <div style={{ padding: "24px 32px" }}>
        {/* Filters */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
          <select value={filterAction} onChange={e => setFilterAction(e.target.value)}
            style={{ padding: "10px 16px", borderRadius: "10px", fontSize: "13px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", outline: "none", cursor: "pointer" }}>
            <option value="">All actions</option>
            {actions.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
          <input value={filterActor} onChange={e => setFilterActor(e.target.value)}
            placeholder="Filter by actor DID..."
            style={{ flex: 1, padding: "10px 16px", borderRadius: "10px", fontSize: "13px", border: "1.5px solid #E2E8F0", background: "#FFFFFF", color: "#0F172A", outline: "none" }} />
          <button onClick={() => { setFilterAction(""); setFilterActor(""); }}
            style={{ padding: "10px 20px", borderRadius: "10px", fontSize: "13px", fontWeight: 600, color: "#64748B", border: "1.5px solid #E2E8F0", background: "#FFFFFF", cursor: "pointer" }}>
            Reset
          </button>
        </div>

        {error && <div style={{ marginBottom: "16px", padding: "12px 16px", borderRadius: "10px", background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", fontSize: "13px" }}>{error}</div>}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: "20px" }}>
          {/* Event list */}
          <div style={{ background: "#FFFFFF", borderRadius: "14px", border: "1px solid #E2E8F0", overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #F1F5F9", display: "flex", justifyContent: "space-between" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>Event History</div>
              <div style={{ fontSize: "11px", color: "#94A3B8" }}>{events.length} events</div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={th}>Time</th><th style={th}>Action</th><th style={th}>Actor</th></tr></thead>
                <tbody>
                  {events.length === 0 && <tr><td colSpan={3} style={{ padding: "40px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>No audit events yet.</td></tr>}
                  {events.map((e, i) => {
                    const ac = ACTION_COLORS[e.action] ?? { bg: "#F8FAFC", color: "#475569" };
                    return (
                      <tr key={e.id} onClick={() => setSelected(e)} style={{ cursor: "pointer", background: selected?.id===e.id?"#F5F3FF":i%2===0?"#FFFFFF":"#FAFBFF", borderBottom: "1px solid #F8FAFC", transition: "background 0.1s" }}>
                        <td style={{ padding: "12px 16px", fontSize: "12px", color: "#64748B", whiteSpace: "nowrap", fontFamily: "monospace" }}>{new Date(e.created_at).toLocaleString("en-IN")}</td>
                        <td style={{ padding: "12px 16px" }}><span style={{ padding: "3px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, background: ac.bg, color: ac.color }}>{e.action}</span></td>
                        <td style={{ padding: "12px 16px", fontFamily: "monospace", fontSize: "11px", color: "#94A3B8" }}>{e.actor_did ? e.actor_did.slice(0,20)+"…" : "system"}</td>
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
                <div style={{ fontSize: "32px", marginBottom: "12px" }}>🗂️</div>
                <div style={{ fontSize: "14px", fontWeight: 600, color: "#475569" }}>Click an event</div>
                <div style={{ fontSize: "12px", color: "#94A3B8", marginTop: "4px" }}>to see its full detail</div>
              </div>
            ) : (
              <>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#0F172A", marginBottom: "16px", borderBottom: "1px solid #F1F5F9", paddingBottom: "12px" }}>Event Detail</div>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "16px" }}>
                  {[
                    { label: "ID", value: String(selected.id) },
                    { label: "Action", value: selected.action },
                    { label: "Actor", value: selected.actor_did ?? "system", mono: true },
                    { label: "Time", value: new Date(selected.created_at).toLocaleString("en-IN") },
                  ].map(d => (
                    <div key={d.label} style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                      <span style={{ fontSize: "12px", color: "#94A3B8", flexShrink: 0 }}>{d.label}</span>
                      <span style={{ fontSize: "12px", color: "#0F172A", fontWeight: 600, textAlign: "right", fontFamily: d.mono?"monospace":"inherit", wordBreak: "break-all" }}>{d.value}</span>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#A78BFA", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px" }}>Detail</div>
                <pre style={{ borderRadius: "10px", background: "#0A0F1E", padding: "14px", fontSize: "11px", color: "#94A3B8", lineHeight: 1.6, overflow: "auto", margin: 0, border: "1px solid rgba(0,212,170,0.15)" }}>
                  {JSON.stringify(selected.detail ?? {}, null, 2)}
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
