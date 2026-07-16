export const INITIAL_MARGIN_RATE = 0.005;
export const DEFAULT_DAILY_VOL = 0.005;
export const Z_99 = 2.33;

export interface TradeRow {
  trade_id: string;
  borrower_did: string;
  lender_did: string;
  face_value: number;
  ready_leg_value: number;
  repo_rate: number;
  tenor: number;
  status: string;
}

export interface CollateralRow {
  token_id: string;
  market_value: number;
  haircut_rate: number;
  eligible_value: number;
  status: string;
}

export interface MemberRow {
  did: string;
  entity_name: string;
  role: string;
  credit_limit: number;
}

export function calculateExposure(trades: TradeRow[]): number {
  return trades
    .filter((t) => t.status === "ACTIVE")
    .reduce((sum, t) => sum + t.ready_leg_value, 0);
}

export function calculateMarginRequirement(exposure: number, rate = INITIAL_MARGIN_RATE): number {
  return exposure * rate;
}

export function summarizeHaircuts(collateral: CollateralRow[]): {
  weightedHaircut: number;
  totalMarketValue: number;
  totalEligibleValue: number;
} {
  const totalMarketValue = collateral.reduce((s, c) => s + c.market_value, 0);
  const totalEligibleValue = collateral.reduce((s, c) => s + c.eligible_value, 0);
  const weightedHaircut =
    totalMarketValue > 0
      ? collateral.reduce((s, c) => s + c.haircut_rate * c.market_value, 0) / totalMarketValue
      : 0;
  return { weightedHaircut, totalMarketValue, totalEligibleValue };
}

export function calculateCounterpartyLimits(
  members: MemberRow[],
  trades: TradeRow[]
): Array<{
  did: string;
  entityName: string;
  role: string;
  creditLimit: number;
  used: number;
  available: number;
  utilizationPct: number;
}> {
  const active = trades.filter((t) => t.status === "ACTIVE");
  return members.map((m) => {
    const used = active
      .filter((t) => t.borrower_did === m.did || t.lender_did === m.did)
      .reduce((s, t) => s + t.ready_leg_value, 0);
    const creditLimit = m.credit_limit ?? 0;
    const available = Math.max(creditLimit - used, 0);
    const utilizationPct = creditLimit > 0 ? (used / creditLimit) * 100 : 0;
    return { did: m.did, entityName: m.entity_name, role: m.role, creditLimit, used, available, utilizationPct };
  });
}

export function calculateVaR(
  exposure: number,
  holdingDays = 1,
  dailyVol = DEFAULT_DAILY_VOL,
  z = Z_99
): number {
  return exposure * dailyVol * z * Math.sqrt(holdingDays);
}

export function buildAlerts(
  limits: Array<{ entityName: string; utilizationPct: number }>
): Array<{ level: "INFO" | "WARNING" | "CRITICAL"; message: string }> {
  const alerts: Array<{ level: "INFO" | "WARNING" | "CRITICAL"; message: string }> = [];
  for (const l of limits) {
    if (l.utilizationPct >= 90) {
      alerts.push({ level: "CRITICAL", message: `${l.entityName} is at ${l.utilizationPct.toFixed(1)}% of its credit limit` });
    } else if (l.utilizationPct >= 75) {
      alerts.push({ level: "WARNING", message: `${l.entityName} is at ${l.utilizationPct.toFixed(1)}% of its credit limit` });
    }
  }
  if (alerts.length === 0) {
    alerts.push({ level: "INFO", message: "All counterparties within limits" });
  }
  return alerts;
}