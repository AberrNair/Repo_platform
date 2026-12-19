const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

let token: string | null = localStorage.getItem("fsv_token");

export function setToken(t: string | null): void {
  token = t;
  if (t) localStorage.setItem("fsv_token", t);
  else localStorage.removeItem("fsv_token");
}
export function getToken(): string | null { return token; }

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(options.headers as Record<string, string>) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `request failed (${res.status})`);
  return data as T;
}

export interface User {
  did: string; email: string;
  role: "BORROWER" | "LENDER" | "CLEARING_MEMBER" | "ADMIN";
  entityName: string;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ accessToken: string; refreshToken: string; user: User }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),

  refresh: (refreshToken: string) =>
    request<{ accessToken: string; refreshToken: string; user: User }>("/api/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken }) }),

  logout: (refreshToken: string) =>
    request<void>("/api/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) }),

  me: () => request<{ user: User }>("/api/auth/me"),

  readyLeg: (faceValue: number, repoRate: number, tenorDays: number) =>
    request<{ readyLeg: number; forwardLeg: number; interestEarned: number }>("/api/engine/repo/ready-leg", { method: "POST", body: JSON.stringify({ faceValue, repoRate, tenorDays }) }),

  placeOrder: (order: unknown) =>
    request<{ tradeId: string; tradeHash: string; status: string; readyLegValue: number; forwardLegValue: number; interestEstimate: number }>("/api/trades/orders", { method: "POST", body: JSON.stringify(order) }),

  listTrades: () => request<{ trades: Trade[] }>("/api/trades"),
  portfolio:  () => request<PortfolioResponse>("/api/portfolio"),

  settleReadyLeg:  (tradeId: string) => request<{ status: string }>(`/api/trades/${tradeId}/ready-leg`,  { method: "POST", body: "{}" }),
  settleForwardLeg:(tradeId: string) => request<{ status: string }>(`/api/trades/${tradeId}/forward-leg`,{ method: "POST", body: "{}" }),
  tradeHistory:    (tradeId: string) => request<{ history: unknown[] }>(`/api/trades/${tradeId}/history`),

  rolloverTrade: (tradeId: string, newRepoRate: number, newTenorDays: number) =>
    request<{ tradeId: string; status: string; newRepoRate: number; newTenorDays: number; newReadyLeg: number; newMaturity: string; netCash: number }>(
      `/api/trades/${tradeId}/rollover`, { method: "POST", body: JSON.stringify({ newRepoRate, newTenorDays }) }),

  kycApply: (payload: KycApplyInput) =>
    request<{ appId: string; status: string }>("/api/kyc/apply", { method: "POST", body: JSON.stringify(payload) }),

  kycUploadDoc: (appId: string, doc: { docType: string; fileName: string; mimeType: string; dataBase64: string }) =>
    request<{ docId: string; fileName: string; sizeBytes: number }>(`/api/kyc/${appId}/documents`, { method: "POST", body: JSON.stringify(doc) }),

  kycStatus:          (appId: string) => request<{ application: KycApplication }>(`/api/kyc/${appId}/status`),
  kycListApplications:(status?: string) => request<{ applications: KycApplication[] }>(`/api/kyc/applications${status ? `?status=${status}` : ""}`),
  kycGetApplication:  (appId: string) => request<{ application: KycApplication; documents: KycDocument[] }>(`/api/kyc/applications/${appId}`),

  kycDecision: (appId: string, decision: "APPROVE" | "REJECT" | "REQUEST_INFO", note?: string, creditLimit?: number) =>
    request<{ status: string; assignedDid?: string }>(`/api/kyc/applications/${appId}/decision`, { method: "POST", body: JSON.stringify({ decision, note, creditLimit }) }),

  explorerStats:       () => request<{ totalTransactions: number; latestBlock: number; distinctTrades: number }>("/api/explorer/stats"),
  explorerTransactions:(limit = 50) => request<{ transactions: LedgerTx[] }>(`/api/explorer/transactions?limit=${limit}`),
  explorerTransaction: (txId: string) => request<{ transaction: LedgerTx & { payload: unknown } }>(`/api/explorer/transactions/${encodeURIComponent(txId)}`),
  explorerBlock:       (blockNumber: number) => request<{ blockNumber: number; transactions: LedgerTx[] }>(`/api/explorer/blocks/${blockNumber}`),
  explorerSearch:      (q: string) => request<{ query: string; results: LedgerTx[] }>(`/api/explorer/search?q=${encodeURIComponent(q)}`),

  riskDashboard: () => request<RiskDashboard>("/api/risk/dashboard"),

  auditLog: (params?: { action?: string; actor?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.action) q.set("action", params.action);
    if (params?.actor)  q.set("actor",  params.actor);
    if (params?.limit)  q.set("limit",  String(params.limit));
    return request<{ events: AuditEvent[]; count: number }>(`/api/audit${q.toString() ? "?" + q.toString() : ""}`);
  },
  auditActions: () => request<{ actions: string[] }>("/api/audit/actions"),

  reportTrades:      (status?: string) => request<{ trades: any[]; count: number }>(`/api/reports/trades${status ? `?status=${status}` : ""}`),
  reportObligations: () => request<{ readyLeg: any[]; forwardLeg: any[]; totalReadyLeg: number; totalForwardLeg: number }>("/api/reports/obligations"),
  reportRegulatory:  () => request<any>("/api/reports/regulatory"),
  reportMembers:     () => request<{ members: any[] }>("/api/reports/members"),

  notifications: () => request<{ alerts: any[]; count: number }>("/api/notifications"),
};

export interface AuditEvent { id: number; actor_did: string | null; action: string; detail: unknown; created_at: string; }
export interface RiskDashboard { scope: "SYSTEM" | "MEMBER"; exposure: number; marginRequirement: number; var1d: number; haircuts: { weightedHaircut: number; totalMarketValue: number; totalEligibleValue: number }; limits: { did: string; entityName: string; role: string; creditLimit: number; used: number; available: number; utilizationPct: number }[]; alerts: { level: "INFO" | "WARNING" | "CRITICAL"; message: string }[]; tradeCounts: Record<string, number>; }
export interface LedgerTx { tx_id: string; block_number: number; fn_name: string; trade_id: string | null; trade_hash: string | null; borrower_did: string | null; lender_did: string | null; status: string | null; created_at: string; }
export interface KycApplyInput { entityName: string; email: string; password: string; memberType: string; requestedRole: string; pan?: string; cin?: string; lei?: string; contactPerson?: string; contactPhone?: string; }
export interface KycApplication { app_id: string; entity_name: string; email: string; member_type: string; requested_role: string; status: string; review_note: string | null; assigned_did: string | null; pan?: string | null; cin?: string | null; lei?: string | null; contact_person?: string | null; contact_phone?: string | null; created_at: string; updated_at: string; }
export interface KycDocument { doc_id: string; doc_type: string; file_name: string; mime_type: string | null; size_bytes: number; uploaded_at: string; }
export interface Trade { trade_id: string; trade_hash: string | null; borrower_did: string; lender_did: string; collateral_isin: string; face_value: number; ready_leg_value: number; repo_rate: number; tenor: number; maturity_date: string; settlement_cycle: string; status: string; side: string; basket_code: string; cbdc_settlement_hash_ready?: string | null; cbdc_settlement_hash_forward?: string | null; }
export interface PortfolioResponse { member: { did: string; entityName: string; role: string; borrowingLimit: number; lendingCapacity: number } | null; positions: Trade[]; collateral: { token_id: string; isin: string; eligible_value: number; basket_code: string; rating: string; status: string }[]; }
