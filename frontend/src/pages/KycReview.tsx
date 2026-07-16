import { useEffect, useState, useCallback } from "react";
import { api, type KycApplication, type KycDocument } from "../lib/api";

const STATUS_TONE: Record<string, string> = {
  SUBMITTED: "bg-amber-100 text-amber-700",
  UNDER_REVIEW: "bg-blue-100 text-blue-700",
  INFO_REQUESTED: "bg-purple-100 text-purple-700",
  APPROVED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-rose-100 text-rose-700",
};

export default function KycReview() {
  const [apps, setApps] = useState<KycApplication[]>([]);
  const [selected, setSelected] = useState<KycApplication | null>(null);
  const [docs, setDocs] = useState<KycDocument[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.kycListApplications().then((r) => setApps(r.applications)).catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const open = async (app: KycApplication) => {
    setSelected(app);
    setNote("");
    const r = await api.kycGetApplication(app.app_id);
    setDocs(r.documents);
  };

  const decide = async (decision: "APPROVE" | "REJECT" | "REQUEST_INFO") => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.kycDecision(selected.app_id, decision, note);
      alert(`${r.status}${r.assignedDid ? ` · DID ${r.assignedDid}` : ""}`);
      setSelected(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="text-2xl font-semibold text-slate-900">Member Approval</h1>
      <p className="mt-1 text-sm text-slate-500">Review onboarding applications and approve new members.</p>

      {error && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">Applications</div>
          <div className="divide-y divide-slate-50">
            {apps.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-400">No applications yet.</p>}
            {apps.map((a) => (
              <button
                key={a.app_id}
                onClick={() => open(a)}
                className={`flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50 ${selected?.app_id === a.app_id ? "bg-slate-50" : ""}`}
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{a.entity_name}</p>
                  <p className="text-xs text-slate-500">{a.requested_role} · {a.member_type}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[a.status] ?? ""}`}>
                  {a.status}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {!selected ? (
            <p className="text-sm text-slate-400">Select an application to review.</p>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-slate-900">{selected.entity_name}</h2>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <Info label="Email" value={selected.email} />
                <Info label="Role" value={selected.requested_role} />
                <Info label="Type" value={selected.member_type} />
                <Info label="PAN" value={selected.pan ?? "—"} />
                <Info label="CIN" value={selected.cin ?? "—"} />
                <Info label="LEI" value={selected.lei ?? "—"} />
              </dl>

              <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Documents</h3>
              <div className="mt-2 space-y-1">
                {docs.length === 0 && <p className="text-sm text-slate-400">No documents uploaded.</p>}
                {docs.map((d) => (
                  <div key={d.doc_id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span>{d.doc_type.replace(/_/g, " ")}</span>
                    <span className="text-slate-500">{d.file_name} ({Math.round(d.size_bytes / 1024)} KB)</span>
                  </div>
                ))}
              </div>

              {selected.status !== "APPROVED" && selected.status !== "REJECTED" && (
                <>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Review note (optional)…"
                    className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    rows={2}
                  />
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => decide("APPROVE")} disabled={busy}
                      className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                      Approve
                    </button>
                    <button onClick={() => decide("REQUEST_INFO")} disabled={busy}
                      className="flex-1 rounded-lg bg-purple-600 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50">
                      Request info
                    </button>
                    <button onClick={() => decide("REJECT")} disabled={busy}
                      className="flex-1 rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
                      Reject
                    </button>
                  </div>
                </>
              )}
              {selected.assigned_did && (
                <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                  Approved · DID {selected.assigned_did}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}