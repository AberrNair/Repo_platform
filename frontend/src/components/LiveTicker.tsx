import { useEffect, useState, useRef } from "react";

interface RateItem {
  label: string;
  value: number;
  prevValue: number;
  suffix: string;
}

const BASE_RATES: Omit<RateItem, "prevValue">[] = [
  { label: "MIBOR",     value: 6.85, suffix: "%" },
  { label: "CORPAAA",   value: 7.25, suffix: "%" },
  { label: "PSBFIAAA",  value: 7.15, suffix: "%" },
  { label: "NBHFCAAA",  value: 7.35, suffix: "%" },
  { label: "CORPAA+",   value: 7.45, suffix: "%" },
  { label: "CPA1+",     value: 7.05, suffix: "%" },
];

function jitter(base: number): number {
  const delta = (Math.random() - 0.5) * 0.06; // +/- 3 bps swing
  return +(base + delta).toFixed(2);
}

export default function LiveTicker() {
  const [rates, setRates] = useState<RateItem[]>(
    BASE_RATES.map(r => ({ ...r, prevValue: r.value }))
  );
  const flashTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const id = setInterval(() => {
      setRates(prev =>
        prev.map(r => {
          const next = jitter(r.value);
          return { ...r, prevValue: r.value, value: next };
        })
      );
    }, 3500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      Object.values(flashTimers.current).forEach(clearTimeout);
    };
  }, []);

  return (
    <div style={{
      background: "#0A0F1E",
      borderBottom: "1px solid rgba(0,212,170,0.12)",
      padding: "6px 24px",
      display: "flex",
      alignItems: "center",
      gap: "28px",
      overflowX: "auto",
      flexShrink: 0,
      whiteSpace: "nowrap",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "5px", flexShrink: 0 }}>
        <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#00D4AA", animation: "tickerPulse 2s infinite" }} />
        <span style={{ fontSize: "9px", fontWeight: 700, color: "#00D4AA", letterSpacing: "0.1em" }}>LIVE RATES</span>
      </div>

      {rates.map(r => {
        const up = r.value > r.prevValue;
        const down = r.value < r.prevValue;
        const arrow = up ? "▲" : down ? "▼" : "•";
        const color = up ? "#10B981" : down ? "#EF4444" : "#64748B";
        return (
          <div key={r.label} style={{ display: "flex", alignItems: "baseline", gap: "6px", flexShrink: 0 }}>
            <span style={{ fontSize: "10px", fontWeight: 600, color: "#64748B", letterSpacing: "0.04em" }}>{r.label}</span>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#E2E8F0", fontFamily: "monospace" }}>{r.value.toFixed(2)}{r.suffix}</span>
            <span style={{ fontSize: "9px", color, fontWeight: 700, transition: "color 0.3s ease" }}>{arrow}</span>
          </div>
        );
      })}

      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
        <span style={{ fontSize: "9px", color: "#334155" }}>Simulated feed · refreshes every 3.5s</span>
      </div>

      <style>{`@keyframes tickerPulse { 0%,100% { opacity: 1 } 50% { opacity: 0.3 } }`}</style>
    </div>
  );
}
