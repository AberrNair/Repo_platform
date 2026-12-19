import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const DEMO = [
  { label: "Borrower", sub: "Meridian Bank Ltd", email: "borrower@repotoken.test", accent: "#00D4AA", icon: "B" },
  { label: "Lender", sub: "Aster Asset Management", email: "lender@repotoken.test", accent: "#3B82F6", icon: "L" },
  { label: "Admin", sub: "Clearing Operator", email: "admin@repotoken.test", accent: "#F59E0B", icon: "A" },
];

const STATS = [
  { value: "e₹1T+/mo", label: "Global DLR Volume" },
  { value: "T+0", label: "Settlement Speed" },
  { value: "the clearing corporation", label: "Reference Model" },
];

export default function Login({ onApplyClick }: { onApplyClick?: () => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState("admin@repotoken.test");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setError(null);
    try { await login(email, password); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const selected = DEMO.find(d => d.email === email);

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "#0A0F1E" }}>

      {/* ── Left panel ── */}
      <div style={{
        width: "52%", display: "flex", flexDirection: "column", justifyContent: "space-between",
        padding: "48px 56px",
        background: "linear-gradient(135deg, #0A0F1E 0%, #0F1A2E 50%, #0A1628 100%)",
        borderRight: "1px solid rgba(0,212,170,0.15)",
        position: "relative", overflow: "hidden",
      }}>
        {/* Background decoration */}
        <div style={{
          position: "absolute", top: "-120px", right: "-120px",
          width: "400px", height: "400px", borderRadius: "50%",
          background: "radial-gradient(circle, rgba(0,212,170,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute", bottom: "-80px", left: "-80px",
          width: "300px", height: "300px", borderRadius: "50%",
          background: "radial-gradient(circle, rgba(59,130,246,0.06) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />

        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", position: "relative" }}>
          <div style={{
            width: "40px", height: "40px", borderRadius: "10px",
            background: "linear-gradient(135deg, #00D4AA, #0099AA)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "16px", fontWeight: "700", color: "#0A0F1E",
          }}>F</div>
          <div>
            <div style={{ color: "#FFFFFF", fontWeight: "700", fontSize: "15px" }}>Repo Tokenization</div>
            <div style={{ color: "#00D4AA", fontSize: "11px", fontWeight: "500", letterSpacing: "0.05em" }}>REPO CLEARING PLATFORM</div>
          </div>
        </div>

        {/* Main content */}
        <div style={{ position: "relative" }}>
          <div style={{
            fontSize: "11px", fontWeight: "600", letterSpacing: "0.12em",
            color: "#00D4AA", marginBottom: "16px", textTransform: "uppercase",
          }}>India's First Digital</div>

          <h1 style={{
            fontSize: "42px", fontWeight: "700", lineHeight: "1.15",
            color: "#FFFFFF", marginBottom: "20px",
          }}>
            Corporate Bond<br />
            <span style={{ color: "#00D4AA" }}>Tri-Party Repo</span><br />
            Platform
          </h1>

          <p style={{ color: "#94A3B8", fontSize: "14px", lineHeight: "1.7", marginBottom: "40px", maxWidth: "400px" }}>
            Standard repo conventions · Inspired by Broadridge DLR · Built on Hyperledger Fabric. Full transaction lifecycle from KYC onboarding to regulatory reporting.
          </p>

          {/* Stats row */}
          <div style={{ display: "flex", gap: "32px", marginBottom: "40px" }}>
            {STATS.map(s => (
              <div key={s.label}>
                <div style={{ fontSize: "22px", fontWeight: "700", color: "#00D4AA" }}>{s.value}</div>
                <div style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Feature list */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {[
              { label: "Live the clearing corporation ready leg formula — calculated on every keystroke" },
              { label: "Atomic settlement — collateral locked on chain in one transaction" },
              { label: "SEBI · RBI compliant — SECC 2018 · PSS Act 2007 architecture" },
              { label: "Blockchain explorer — every trade immutably recorded" },
            ].map((f, i) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                <div style={{
                  width: "6px", height: "6px", borderRadius: "50%",
                  background: "#00D4AA", flexShrink: 0, marginTop: "6px",
                }} />
                <span style={{ color: "#94A3B8", fontSize: "13px", lineHeight: "1.5" }}>{f.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ color: "#334155", fontSize: "11px", position: "relative" }}>
          Repo Tokenization · Prototype v1.0 · June 2026
        </div>
      </div>

      {/* ── Right panel ── */}
      <div style={{
        flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
        padding: "40px 32px", background: "#0D1421",
      }}>
        <div style={{ width: "100%", maxWidth: "380px" }}>

          <div style={{ marginBottom: "32px" }}>
            <h2 style={{ color: "#FFFFFF", fontSize: "22px", fontWeight: "700", marginBottom: "6px" }}>
              Sign in
            </h2>
            <p style={{ color: "#64748B", fontSize: "13px" }}>Select your role to pre-fill credentials</p>
          </div>

          {/* Role selector */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginBottom: "28px" }}>
            {DEMO.map(d => (
              <button key={d.email} type="button" onClick={() => setEmail(d.email)}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", gap: "8px",
                  padding: "16px 8px", borderRadius: "12px", cursor: "pointer",
                  border: email === d.email ? `1.5px solid ${d.accent}` : "1.5px solid #1E293B",
                  background: email === d.email ? `${d.accent}15` : "#131C2E",
                  transition: "all 0.15s ease",
                }}>
                <div style={{
                  width: "36px", height: "36px", borderRadius: "50%",
                  background: email === d.email ? d.accent : "#1E293B",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "14px", fontWeight: "700",
                  color: email === d.email ? "#0A0F1E" : "#64748B",
                  transition: "all 0.15s ease",
                }}>{d.icon}</div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: "12px", fontWeight: "600", color: email === d.email ? "#FFFFFF" : "#94A3B8" }}>{d.label}</div>
                  <div style={{ fontSize: "10px", color: "#475569", marginTop: "2px" }}>{d.sub}</div>
                </div>
              </button>
            ))}
          </div>

          {/* Form */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "20px" }}>
            <div>
              <label style={{ fontSize: "11px", fontWeight: "600", color: "#64748B", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                style={{
                  width: "100%", padding: "11px 14px", borderRadius: "10px", fontSize: "14px",
                  border: "1.5px solid #1E293B", background: "#131C2E", color: "#FFFFFF",
                  boxSizing: "border-box", transition: "border-color 0.15s",
                }}
                onFocus={e => e.target.style.borderColor = "#00D4AA"}
                onBlur={e => e.target.style.borderColor = "#1E293B"}
              />
            </div>
            <div>
              <label style={{ fontSize: "11px", fontWeight: "600", color: "#64748B", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === "Enter" && submit()}
                style={{
                  width: "100%", padding: "11px 14px", borderRadius: "10px", fontSize: "14px",
                  border: "1.5px solid #1E293B", background: "#131C2E", color: "#FFFFFF",
                  boxSizing: "border-box", transition: "border-color 0.15s",
                }}
                onFocus={e => e.target.style.borderColor = "#00D4AA"}
                onBlur={e => e.target.style.borderColor = "#1E293B"}
              />
            </div>
          </div>

          {error && (
            <div style={{ marginBottom: "16px", padding: "10px 14px", borderRadius: "10px", background: "#EF444415", border: "1px solid #EF444440", color: "#FCA5A5", fontSize: "13px" }}>
              {error}
            </div>
          )}

          <button type="button" onClick={submit} disabled={busy}
            style={{
              width: "100%", padding: "13px", borderRadius: "10px", fontSize: "14px",
              fontWeight: "700", color: "#0A0F1E", cursor: busy ? "not-allowed" : "pointer",
              background: busy ? "#00A888" : "linear-gradient(135deg, #00D4AA, #0099CC)",
              border: "none", opacity: busy ? 0.7 : 1, transition: "all 0.15s ease",
              letterSpacing: "0.02em",
            }}>
            {busy ? "Signing in..." : "Sign in →"}
          </button>

          <div style={{ textAlign: "center", marginTop: "20px" }}>
            <button type="button" onClick={onApplyClick}
              style={{ fontSize: "13px", color: "#64748B", background: "none", border: "none", cursor: "pointer", transition: "color 0.15s" }}
              onMouseEnter={e => (e.target as HTMLElement).style.color = "#00D4AA"}
              onMouseLeave={e => (e.target as HTMLElement).style.color = "#64748B"}>
              New entity? Apply for membership →
            </button>
          </div>

          <div style={{ marginTop: "32px", padding: "16px", borderRadius: "12px", background: "#131C2E", border: "1px solid #1E293B" }}>
            <div style={{ fontSize: "10px", fontWeight: "600", color: "#475569", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "8px" }}>Demo credentials</div>
            {DEMO.map(d => (
              <div key={d.email} style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                <span style={{ fontSize: "12px", color: "#64748B" }}>{d.email}</span>
                <span style={{ fontSize: "12px", color: "#334155", fontFamily: "monospace" }}>password123</span>
              </div>
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}



