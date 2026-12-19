import type { ReactNode } from "react";

export default function SystemConfig() {
  const baskets = [
    { code: "PSBFIAAA", sector: "PSU Banks, Public FIs", rating: "AAA", haircut: "5–15%" },
    { code: "PSBFIAA+", sector: "PSU Banks, Public FIs", rating: "AA+", haircut: "7.5–20%" },
    { code: "NBHFCAAA", sector: "NBFCs & Housing Finance", rating: "AAA", haircut: "5–15%" },
    { code: "NBHFCAA+", sector: "NBFCs & Housing Finance", rating: "AA+", haircut: "7.5–20%" },
    { code: "CORPAAA",  sector: "Corporates", rating: "AAA", haircut: "5–15%" },
    { code: "CORPAA+",  sector: "Corporates", rating: "AA+", haircut: "7.5–20%" },
    { code: "CPA1+",    sector: "Commercial Paper", rating: "A1+", haircut: "5%" },
    { code: "CDA1+",    sector: "Certificate of Deposits", rating: "A1+", haircut: "5%" },
  ];

  const systemParams = [
    { param: "Initial margin rate",        value: "0.50%",            desc: "Cash margin from lenders (the clearing corporation standard)" },
    { param: "Max order size",             value: "e₹250 crore",       desc: "Quantity freeze per order" },
    { param: "Min order size",             value: "e₹1 crore",         desc: "Minimum single order" },
    { param: "Settlement cycles",          value: "T+0, T+1",         desc: "Available options" },
    { param: "T+0 trading window",         value: "9:00 AM – 1:00 PM",desc: "Same-day settlement orders" },
    { param: "T+1 trading window",         value: "9:00 AM – 5:00 PM",desc: "Next-day settlement orders" },
    { param: "Corp action buffer (known)", value: "5 days before record date", desc: "ISIN ineligibility trigger" },
    { param: "Corp action buffer (unknown)", value: "45 days before action", desc: "When record date unavailable" },
    { param: "CP/CD buffer",               value: "5 days before maturity", desc: "Commercial paper and CD buffer" },
    { param: "Ledger mode",                value: "MockLedger (set LEDGER=fabric for Hyperledger Fabric)", desc: "" },
  ];

  const fees = [
    { name: "Admission fee (Clearing Member)", amount: "e₹50,000 + 18% GST" },
    { name: "Admission fee (Participant)",     amount: "e₹50,000 + 18% GST" },
    { name: "Annual fee",                      amount: "e₹10,000 + GST" },
    { name: "Interest-free deposit",           amount: "e₹1,00,000" },
    { name: "Transaction charges",             amount: "e₹15 per crore (min e₹15, max e₹1,500)" },
    { name: "Stamp duty",                      amount: "0.00001% on interest component" },
  ];

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold text-slate-900">System Configuration</h1>
      <p className="mt-1 text-sm text-slate-500">Platform parameters, basket master, fee schedule. Source: the clearing corporation operational framework.</p>

      <Section title="System Parameters">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
              {["Parameter","Value","Description"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
            </tr></thead>
            <tbody>{systemParams.map((p) => (
              <tr key={p.param} className="border-b border-slate-50 last:border-0">
                <td className="px-4 py-3 font-medium">{p.param}</td>
                <td className="px-4 py-3 font-mono text-xs text-blue-700">{p.value}</td>
                <td className="px-4 py-3 text-slate-500">{p.desc}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Section>

      <Section title="Collateral Basket Master">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
              {["Basket code","Sector","Rating","Haircut"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
            </tr></thead>
            <tbody>{baskets.map((b) => (
              <tr key={b.code} className="border-b border-slate-50 last:border-0">
                <td className="px-4 py-3 font-mono text-xs font-semibold">{b.code}</td>
                <td className="px-4 py-3 text-slate-600">{b.sector}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">{b.rating}</span></td>
                <td className="px-4 py-3 font-medium">{b.haircut}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Section>

      <Section title="Fee Schedule">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
              {["Fee type","Amount"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
            </tr></thead>
            <tbody>{fees.map((f) => (
              <tr key={f.name} className="border-b border-slate-50 last:border-0">
                <td className="px-4 py-3 text-slate-700">{f.name}</td>
                <td className="px-4 py-3 font-medium">{f.amount}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Section>

      <p className="mt-4 text-center text-xs text-slate-400">Source: the clearing corporation · arclindia.com · Subject to SEBI and RBI guidelines</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mt-6"><h2 className="mb-3 text-sm font-semibold text-slate-900">{title}</h2>{children}</div>;
}


