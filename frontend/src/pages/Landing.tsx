import LiveTicker from "../components/LiveTicker";

interface LandingProps {
  onEnter: () => void;
}

const PROBLEMS = [
  { glyph: "⊟", title: "Reconciliation cost", body: "Institutions spend daily staff-hours matching trade records across systems that were never built to agree automatically." },
  { glyph: "◐", title: "Settlement window risk", body: "Cash moves before collateral locks. That gap — minutes, sometimes longer — is where counterparty risk lives." },
  { glyph: "▤", title: "Reporting lag", body: "RBI requires trade reporting within 15 minutes of execution. Compiling that from three disconnected systems rarely happens in real time." },
];

const STEPS = [
  { n: "01", title: "Onboard & tokenise", body: "KYC-approved members pledge corporate bonds; each becomes a CollateralToken on Hyperledger Fabric. The bond stays in NSDL/CDSL — only the ownership record moves on-chain." },
  { n: "02", title: "Price & match", body: "Borrowers post requests; lenders fund them from a live marketplace. Every ready leg is priced with the clearing corporation's own formula: Face Value ÷ (1 + Rate × Tenor / 365)." },
  { n: "03", title: "Settle atomically", body: "Ready leg settles → collateral locks. Forward leg settles → collateral releases. Both are chaincode functions, not manual entries." },
  { n: "04", title: "Report in real time", body: "Daily Position Statements and F-TRAC filings generate directly from the live ledger — not compiled after the fact." },
];

const COMPARE = [
  { name: "Broadridge DLR", stat: "$1T+ moved monthly", detail: "Shared-ledger repo clearing for the world's largest banks.", gap: "Built for US payment rails and the biggest institutions — not SEBI, not the clearing corporation's basket model.", color: "#3B82F6" },
  { name: "Incumbent CCP", stat: "India's actual CCP", detail: "The regulated central counterparty for corporate bond repo today.", gap: "Runs on coordinated, separate systems — not a shared ledger.", color: "#F59E0B" },
  { name: "RBI e-Rupee (Wholesale)", stat: "Live pilot since 2022", detail: "Interbank digital settlement for government securities.", gap: "Not yet connected to the corporate bond repo workflow.", color: "#A78BFA" },
];

const MODULES = [
  { name: "Trade Desk", color: "#00D4AA" },
  { name: "Settlement", color: "#F59E0B" },
  { name: "Collateral", color: "#3B82F6" },
  { name: "Risk Monitor", color: "#F87171" },
  { name: "Regulatory Reports", color: "#A78BFA" },
  { name: "Blockchain Ledger", color: "#34D399" },
];

const ROLES = [
  { label: "Borrower", sub: "Meridian Bank, Cavalry Bank, Blueprint Capital", color: "#00D4AA" },
  { label: "Lender", sub: "Aster AM, Vantage Industries, Continental", color: "#3B82F6" },
  { label: "Admin", sub: "Clearing Operator (CCP)", color: "#F59E0B" },
];

const TECH = ["React", "TypeScript", "Vite", "Node.js", "Express", "Hyperledger Fabric", "sql.js", "JWT"];

export default function Landing({ onEnter }: LandingProps) {
  return (
    <div className="fsv-landing">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&display=swap');
        html { scroll-behavior: smooth; }
        .fsv-landing { background: #0A0F1E; min-height: 100vh; }
        .fsv-landing * { box-sizing: border-box; }
        .fsv-landing a, .fsv-landing button { text-decoration: none; }
        .fsv-landing a:focus-visible, .fsv-landing button:focus-visible {
          outline: 2px solid #00D4AA; outline-offset: 2px;
        }

        .fsv-nav {
          position: sticky; top: 0; z-index: 40;
          display: flex; align-items: center; justify-content: space-between;
          padding: 16px 40px; background: #0A0F1E; border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .fsv-nav-links { display: flex; gap: 28px; align-items: center; }
        .nav-link { font-size: 13px; color: #94A3B8; font-weight: 500; transition: color 0.15s ease; }
        .nav-link:hover { color: #E2E8F0; }

        .btn-primary {
          display: inline-flex; align-items: center; gap: 6px;
          background: linear-gradient(135deg, #00D4AA, #0099CC);
          color: #0A0F1E; font-weight: 700; font-size: 13px;
          padding: 10px 20px; border-radius: 10px; border: none; cursor: pointer;
          box-shadow: 0 4px 16px rgba(0,212,170,0.25); transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .btn-primary:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(0,212,170,0.35); }
        .btn-primary.large { padding: 14px 28px; font-size: 15px; border-radius: 12px; }

        .btn-ghost {
          display: inline-flex; align-items: center; gap: 6px;
          background: transparent; color: #E2E8F0; font-weight: 600; font-size: 15px;
          padding: 14px 24px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,0.12);
          cursor: pointer; transition: border-color 0.15s ease, background 0.15s ease;
        }
        .btn-ghost:hover { border-color: rgba(0,212,170,0.5); background: rgba(0,212,170,0.06); }

        .eyebrow {
          font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 600;
          letter-spacing: 0.14em; text-transform: uppercase; color: #00D4AA; margin-bottom: 14px;
        }

        .fsv-hero { padding: 72px 40px 56px; max-width: 900px; margin: 0 auto; text-align: center; }
        .fsv-hero h1 {
          font-family: 'Space Grotesk', sans-serif; font-weight: 700; color: #FFFFFF;
          font-size: 46px; line-height: 1.15; margin: 0 0 20px;
        }
        .fsv-hero p.sub { color: #94A3B8; font-size: 16px; line-height: 1.7; max-width: 640px; margin: 0 auto 32px; }
        .cta-row { display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; margin-bottom: 48px; }

        .stat-row {
          display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px;
          border-top: 1px solid rgba(255,255,255,0.08); padding-top: 32px;
        }
        .stat-item .num { font-family: 'JetBrains Mono', monospace; font-size: 22px; font-weight: 700; color: #00D4AA; }
        .stat-item .lbl { font-size: 11px; color: #64748B; margin-top: 4px; letter-spacing: 0.03em; }

        .fsv-section { padding: 88px 40px; max-width: 1080px; margin: 0 auto; scroll-margin-top: 90px; }
        .fsv-section h2 {
          font-family: 'Space Grotesk', sans-serif; font-weight: 700; color: #FFFFFF;
          font-size: 30px; margin: 0 0 14px; max-width: 560px;
        }
        .fsv-section > p.lead { color: #94A3B8; font-size: 15px; line-height: 1.7; max-width: 620px; margin: 0 0 48px; }

        .problem-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
        .problem-card {
          background: #0F1A2E; border: 1px solid rgba(255,255,255,0.07); border-radius: 16px;
          padding: 28px; transition: transform 0.15s ease, border-color 0.15s ease;
        }
        .problem-card:hover { transform: translateY(-2px); border-color: rgba(0,212,170,0.25); }
        .problem-card .glyph { font-size: 22px; color: #00D4AA; margin-bottom: 16px; display: block; }
        .problem-card h3 { font-family: 'Space Grotesk', sans-serif; color: #E2E8F0; font-size: 16px; margin: 0 0 10px; }
        .problem-card p { color: #64748B; font-size: 13px; line-height: 1.6; margin: 0; }

        .steps { display: flex; flex-direction: column; }
        .step-row { display: flex; gap: 24px; padding: 22px 0; border-top: 1px solid rgba(255,255,255,0.06); }
        .step-row:last-child { border-bottom: 1px solid rgba(255,255,255,0.06); }
        .step-n { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; color: #00D4AA; flex-shrink: 0; width: 32px; padding-top: 2px; }
        .step-body h3 { font-family: 'Space Grotesk', sans-serif; color: #E2E8F0; font-size: 16px; margin: 0 0 6px; }
        .step-body p { color: #64748B; font-size: 13px; line-height: 1.65; margin: 0; max-width: 620px; }

        .arch-stack { display: flex; flex-direction: column; gap: 0; max-width: 520px; margin-bottom: 40px; }
        .arch-box {
          background: #0F1A2E; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px;
          padding: 18px 22px;
        }
        .arch-box .k { font-family: 'JetBrains Mono', monospace; font-size: 10px; color: #64748B; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 4px; }
        .arch-box .v { color: #E2E8F0; font-size: 14px; font-weight: 600; }
        .arch-arrow { text-align: center; color: #334155; font-size: 14px; padding: 6px 0; }

        .tech-badges { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 32px; }
        .tech-badge {
          font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #94A3B8;
          background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
          padding: 6px 14px; border-radius: 8px;
        }

        .why-note {
          background: linear-gradient(135deg, #0F1A2E, #0A0F1E); border: 1px solid rgba(0,212,170,0.2);
          border-radius: 14px; padding: 18px 22px; max-width: 640px;
        }
        .why-note .lbl { font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700; color: #00D4AA; letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 8px; }
        .why-note p { color: #94A3B8; font-size: 13px; line-height: 1.65; margin: 0; }

        .compare-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 28px; }
        .compare-card {
          background: #0F1A2E; border: 1px solid rgba(255,255,255,0.07); border-top-width: 3px;
          border-radius: 14px; padding: 24px;
        }
        .compare-card .name { font-family: 'Space Grotesk', sans-serif; font-weight: 700; color: #FFFFFF; font-size: 15px; margin-bottom: 4px; }
        .compare-card .stat { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #64748B; margin-bottom: 14px; }
        .compare-card .detail { color: #94A3B8; font-size: 13px; line-height: 1.6; margin-bottom: 14px; }
        .compare-card .gap-lbl { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; color: #F87171; text-transform: uppercase; margin-bottom: 6px; }
        .compare-card .gap { color: #64748B; font-size: 12px; line-height: 1.6; }
        .synth {
          background: rgba(0,212,170,0.06); border: 1px solid rgba(0,212,170,0.2); border-radius: 12px;
          padding: 18px 22px; color: #E2E8F0; font-size: 14px; line-height: 1.6;
        }

        .module-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
        .module-card {
          background: #0F1A2E; border: 1px solid rgba(255,255,255,0.07); border-radius: 14px;
          overflow: hidden; transition: transform 0.15s ease, border-color 0.15s ease;
        }
        .module-card:hover { transform: translateY(-2px); }
        .module-head { padding: 12px 16px; font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700; color: #0A0F1E; }
        .module-body { padding: 16px; display: flex; flex-direction: column; gap: 8px; }
        .skel-row { height: 8px; border-radius: 4px; background: rgba(255,255,255,0.06); }

        .trust-strip {
          display: flex; justify-content: center; align-items: center; gap: 28px; flex-wrap: wrap;
          padding: 32px 40px; border-top: 1px solid rgba(255,255,255,0.06); border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .trust-item { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #475569; letter-spacing: 0.04em; }

        .cta-card {
          max-width: 620px; margin: 0 auto; text-align: center;
          background: linear-gradient(135deg, #0F1A2E, #0A0F1E); border: 1px solid rgba(0,212,170,0.2);
          border-radius: 20px; padding: 48px 40px;
        }
        .role-chips { display: flex; gap: 10px; justify-content: center; margin: 24px 0 28px; flex-wrap: wrap; }
        .role-chip {
          display: flex; flex-direction: column; gap: 2px; padding: 10px 16px; border-radius: 10px;
          background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);
        }
        .role-chip .lbl { font-size: 12px; font-weight: 700; }
        .role-chip .sub { font-size: 10px; color: #64748B; }
        .cred-box {
          margin-top: 24px; padding: 12px 16px; border-radius: 10px; background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.06); font-family: 'JetBrains Mono', monospace; font-size: 11px;
          color: #475569; line-height: 1.8;
        }

        .fsv-footer {
          display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;
          padding: 32px 40px; color: #334155; font-size: 11px;
        }

        @media (max-width: 900px) {
          .fsv-hero h1 { font-size: 32px; }
          .stat-row { grid-template-columns: repeat(2, 1fr); }
          .problem-grid, .compare-grid, .module-grid { grid-template-columns: 1fr; }
          .fsv-nav-links { display: none; }
          .fsv-section { padding: 56px 20px; }
          .fsv-hero { padding: 48px 20px 40px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .fsv-landing * { transition: none !important; }
        }
      `}</style>

      {/* Nav */}
      <nav className="fsv-nav">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "28px", height: "28px", borderRadius: "8px", background: "linear-gradient(135deg, #00D4AA, #0099CC)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 800, color: "#0A0F1E" }}>F</div>
          <div>
            <div style={{ color: "#FFFFFF", fontWeight: 700, fontSize: "13px", lineHeight: 1 }}>Repo Tokenization</div>
            <div style={{ color: "#00D4AA", fontSize: "8px", fontWeight: 700, letterSpacing: "0.1em" }}>REPO PLATFORM</div>
          </div>
        </div>
        <div className="fsv-nav-links">
          <a className="nav-link" href="#problem">Problem</a>
          <a className="nav-link" href="#how-it-works">How it works</a>
          <a className="nav-link" href="#architecture">Architecture</a>
          <a className="nav-link" href="#compare">Compare</a>
        </div>
        <button className="btn-primary" onClick={onEnter}>Enter platform →</button>
      </nav>

      <LiveTicker />

      {/* Hero */}
      <section className="fsv-hero">
        <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>Standard repo conventions · Hyperledger Fabric · SEBI / RBI aligned</div>
        <h1>Corporate bond repo,<br />settled on one shared ledger.</h1>
        <p className="sub">
          Repo Tokenization is a tri-party repo clearing prototype built on standard repo conventions's own rules — ready-leg pricing, basket haircuts, settlement cycles —
          with every leg tokenised and settled on Hyperledger Fabric instead of reconciled across separate systems.
        </p>
        <div className="cta-row">
          <button className="btn-primary large" onClick={onEnter}>Enter platform →</button>
          <a className="btn-ghost large" href="#how-it-works">See how it works ↓</a>
        </div>
        <div className="stat-row">
          <div className="stat-item"><div className="num">20</div><div className="lbl">Screens</div></div>
          <div className="stat-item"><div className="num">3</div><div className="lbl">Roles · full RBAC</div></div>
          <div className="stat-item"><div className="num">11</div><div className="lbl">Chaincode functions</div></div>
          <div className="stat-item"><div className="num">Live</div><div className="lbl">standard day-count formula</div></div>
        </div>
      </section>

      {/* Problem */}
      <section id="problem" className="fsv-section">
        <div className="eyebrow">The problem</div>
        <h2>Three parties. One trade. Three separate records.</h2>
        <p className="lead">Every corporate bond repo in India today is recorded three times — once by the borrower, once by the lender, once by the clearing corporation — then reconciled by hand.</p>
        <div className="problem-grid">
          {PROBLEMS.map(p => (
            <div key={p.title} className="problem-card">
              <span className="glyph">{p.glyph}</span>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="fsv-section">
        <div className="eyebrow">How it works</div>
        <h2>The same rules the clearing corporation uses. A different settlement layer.</h2>
        <div className="steps">
          {STEPS.map(s => (
            <div key={s.n} className="step-row">
              <div className="step-n">{s.n}</div>
              <div className="step-body">
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture */}
      <section id="architecture" className="fsv-section">
        <div className="eyebrow">Architecture</div>
        <h2>Three layers. One source of truth.</h2>
        <div className="arch-stack">
          <div className="arch-box"><div className="k">Client</div><div className="v">React · TypeScript — live order book &amp; risk terminal</div></div>
          <div className="arch-arrow">↓</div>
          <div className="arch-box"><div className="k">API</div><div className="v">Node.js · Express — role-scoped REST + WebSocket</div></div>
          <div className="arch-arrow">↓</div>
          <div className="arch-box"><div className="k">Ledger</div><div className="v">Hyperledger Fabric — 11 chaincode functions, immutable audit trail</div></div>
        </div>
        <div className="tech-badges">
          {TECH.map(t => <span key={t} className="tech-badge">{t}</span>)}
        </div>
        <div className="why-note">
          <div className="lbl">Why Fabric, not a public chain</div>
          <p>Permissioned membership, no gas fees, deterministic finality, HSM-ready key management — the requirements SEBI's cybersecurity framework actually asks for.</p>
        </div>
      </section>

      {/* Compare */}
      <section id="compare" className="fsv-section">
        <div className="eyebrow">Where this sits</div>
        <h2>Proven at scale elsewhere. Not yet built for this market.</h2>
        <div className="compare-grid">
          {COMPARE.map(c => (
            <div key={c.name} className="compare-card" style={{ borderTopColor: c.color }}>
              <div className="name">{c.name}</div>
              <div className="stat">{c.stat}</div>
              <div className="detail">{c.detail}</div>
              <div className="gap-lbl">Gap</div>
              <div className="gap">{c.gap}</div>
            </div>
          ))}
        </div>
        <div className="synth">Repo Tokenization combines the clearing corporation's exact rules with Broadridge's ledger model — and is built with a defined path to e-Rupee settlement.</div>
      </section>

      {/* Modules */}
      <section className="fsv-section">
        <div className="eyebrow">Inside the terminal</div>
        <h2>Twenty screens. Three roles. One ledger.</h2>
        <div className="module-grid">
          {MODULES.map(m => (
            <div key={m.name} className="module-card">
              <div className="module-head" style={{ background: m.color }}>{m.name}</div>
              <div className="module-body">
                <div className="skel-row" style={{ width: "88%" }} />
                <div className="skel-row" style={{ width: "62%" }} />
                <div className="skel-row" style={{ width: "74%" }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trust strip */}
      <div className="trust-strip">
        <span className="trust-item">SEBI · SECC Regulations 2018</span>
        <span className="trust-item">RBI · PSS Act 2007</span>
        <span className="trust-item">Hyperledger Fabric</span>
        <span className="trust-item">Standard repo conventions</span>
      </div>

      {/* Final CTA */}
      <section id="demo" className="fsv-section" style={{ textAlign: "center" }}>
        <div className="cta-card">
          <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>Live demo</div>
          <h2 style={{ margin: "0 auto 12px", fontSize: "26px" }}>See it running.</h2>
          <p style={{ color: "#94A3B8", fontSize: "14px", lineHeight: 1.6, margin: "0 auto" }}>Three roles, one ledger, the full trade lifecycle from order to regulatory report.</p>
          <div className="role-chips">
            {ROLES.map(r => (
              <div key={r.label} className="role-chip">
                <span className="lbl" style={{ color: r.color }}>{r.label}</span>
                <span className="sub">{r.sub}</span>
              </div>
            ))}
          </div>
          <button className="btn-primary large" onClick={onEnter}>Enter platform →</button>
          <div className="cred-box">
            admin@repotoken.test · borrower@repotoken.test · lender@repotoken.test<br />
            password123
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="fsv-footer">
        <div>
          <div style={{ color: "#64748B", fontWeight: 600 }}>Repo Tokenization — Repo Clearing Platform</div>
          <div>Repo Tokenization R&amp;D Division · Prototype v1.0</div>
        </div>
        <div style={{ display: "flex", gap: "20px" }}>
          <a className="nav-link" href="#problem" style={{ fontSize: "11px" }}>Problem</a>
          <a className="nav-link" href="#how-it-works" style={{ fontSize: "11px" }}>How it works</a>
          <a className="nav-link" href="#architecture" style={{ fontSize: "11px" }}>Architecture</a>
          <a className="nav-link" href="#compare" style={{ fontSize: "11px" }}>Compare</a>
        </div>
      </footer>
    </div>
  );
}

