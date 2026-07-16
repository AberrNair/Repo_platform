import { useState } from "react";
import { api } from "../lib/api";

const MEMBER_TYPES = ["BANK", "NBFC", "MUTUAL_FUND", "INSURANCE", "CORPORATE"];
const ROLES = ["BORROWER", "LENDER", "CLEARING_MEMBER"];
const DOC_TYPES = ["MOA", "BOARD_RESOLUTION", "AUDITED_ACCOUNTS", "PAN_CARD", "OTHER"];

type Mode = "apply" | "track";

export default function Apply({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<Mode>("apply");

  const [entityName, setEntityName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [memberType, setMemberType] = useState(MEMBER_TYPES[0]);
  const [requestedRole, setRequestedRole] = useState(ROLES[0]);
  const [pan, setPan] = useState("");
  const [cin, setCin] = useState("");
  const [lei, setLei] = useState("");

  const [appId, setAppId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [trackId, setTrackId] = useState("");
  const [tracked, setTracked] = useState<any>(null);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      const r = await api.kycApply({
        entityName, email, password, memberType, requestedRole, pan, cin, lei,
      });
      setAppId(r.appId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const uploadDoc = async (docType: string, file: File) => {
    if (!appId) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api.kycUploadDoc(appId, {
          docType,
          fileName: file.name,
          mimeType: file.type,
          dataBase64: String(reader.result),
        });
        alert(`Uploaded ${file.name} as ${docType}`);
      } catch (e) {
        setError((e as Error).message);
      }
    };
    reader.readAsDataURL(file);
  };

  const track = async () => {
    setError(null);
    try {
      const r = await api.kycStatus(trackId.trim());
      setTracked(r.application);
    } catch (e) {
      setError((e as Error).message);
      setTracked(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <button onClick={onBack} className="mb-4 text-sm text-slate-500 hover:text-slate-900">
          ← Back to login
        </button>

        <div className="mb-6 flex gap-2 rounded-xl bg-slate-100 p-1">
          <button
            onClick={() => setMode("apply")}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${mode === "apply" ? "bg-slate-900 text-white" : "text-slate-600"}`}
          >
            New Application
          </button>
          <button
            onClick={() => setMode("track")}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${mode === "track" ? "bg-slate-900 text-white" : "text-slate-600"}`}
          >
            Track Status
          </button>
        </div>

        {error && <p className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        {mode === "track" ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold">Track your application</h2>
            <div className="flex gap-2">
              <input
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                placeholder="APP-..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
              <button onClick={track} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white">
                Check
              </button>
            </div>
            {tracked && (
              <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm">
                <p><span className="text-slate-500">Entity:</span> {tracked.entity_name}</p>
                <p><span className="text-slate-500">Status:</span> <strong>{tracked.status}</strong></p>
                {tracked.review_note && <p><span className="text-slate-500">Note:</span> {tracked.review_note}</p>}
                {tracked.assigned_did && (
                  <p className="mt-2 text-emerald-700">
                    Approved! You can now log in with your email and password.
                  </p>
                )}
              </div>
            )}
          </div>
        ) : appId ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
              Application submitted. Your ID is <strong>{appId}</strong>. Save it to track status.
            </div>
            <h3 className="mb-3 text-sm font-semibold">Upload KYC documents</h3>
            <div className="space-y-3">
              {DOC_TYPES.map((dt) => (
                <div key={dt} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2">
                  <span className="text-sm text-slate-600">{dt.replace(/_/g, " ")}</span>
                  <input
                    type="file"
                    onChange={(e) => e.target.files?.[0] && uploadDoc(dt, e.target.files[0])}
                    className="text-xs"
                  />
                </div>
              ))}
            </div>
            <button onClick={onBack} className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">
              Done
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">Member Onboarding</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Entity name" value={entityName} onChange={setEntityName} />
              <Field label="Email" value={email} onChange={setEmail} type="email" />
              <Field label="Password" value={password} onChange={setPassword} type="password" />
              <Select label="Member type" value={memberType} onChange={setMemberType} options={MEMBER_TYPES} />
              <Select label="Requested role" value={requestedRole} onChange={setRequestedRole} options={ROLES} />
              <Field label="PAN" value={pan} onChange={setPan} />
              <Field label="CIN" value={cin} onChange={setCin} />
              <Field label="LEI" value={lei} onChange={setLei} />
            </div>
            <button
              onClick={submit}
              disabled={busy}
              className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Submitting…" : "Submit application"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: {
  label: string; value: string; onChange: (v: string) => void; type?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
      />
    </label>
  );
}

function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: string[];
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
      >
        {options.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
      </select>
    </label>
  );
}