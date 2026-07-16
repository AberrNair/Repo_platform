import { Router } from "express";
import { db } from "../db/index.js";
import { requireAuth, type AuthedRequest } from "../auth/index.js";
import {
  calculateExposure,
  calculateMarginRequirement,
  summarizeHaircuts,
  calculateCounterpartyLimits,
  calculateVaR,
  buildAlerts,
  type TradeRow,
  type CollateralRow,
  type MemberRow,
} from "../engine/riskEngine.js";

export const riskRouter = Router();

function loadScope(req: AuthedRequest) {
  const role = req.user!.role;
  const did = req.user!.did;
  const isOperator = role === "ADMIN" || role === "CLEARING_MEMBER";

  const trades = (
    isOperator
      ? db.prepare(`SELECT * FROM trades`).all()
      : db.prepare(`SELECT * FROM trades WHERE borrower_did = ? OR lender_did = ?`).all(did, did)
  ) as unknown as TradeRow[];

  const collateral = (
    isOperator
      ? db.prepare(`SELECT * FROM collateral_tokens`).all()
      : db.prepare(`SELECT * FROM collateral_tokens WHERE owner_did = ?`).all(did)
  ) as unknown as CollateralRow[];

  const members = (
    isOperator
      ? db.prepare(`SELECT did, entity_name, role, credit_limit FROM members WHERE active = 1`).all()
      : db.prepare(`SELECT did, entity_name, role, credit_limit FROM members WHERE did = ?`).all(did)
  ) as unknown as MemberRow[];

  return { isOperator, trades, collateral, members };
}

riskRouter.get("/dashboard", requireAuth, (req: AuthedRequest, res) => {
  const { isOperator, trades, collateral, members } = loadScope(req);

  const exposure = calculateExposure(trades);
  const margin = calculateMarginRequirement(exposure);
  const haircuts = summarizeHaircuts(collateral);
  const limits = calculateCounterpartyLimits(members, trades);
  const alerts = buildAlerts(limits);
  const var1d = calculateVaR(exposure, 1);

  const byStatus = { PENDING: 0, ACTIVE: 0, SETTLED: 0 } as Record<string, number>;
  for (const t of trades) byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;

  res.json({
    scope: isOperator ? "SYSTEM" : "MEMBER",
    exposure,
    marginRequirement: margin,
    var1d,
    haircuts,
    limits,
    alerts,
    tradeCounts: byStatus,
  });
});

riskRouter.get("/var", requireAuth, (req: AuthedRequest, res) => {
  const { trades } = loadScope(req);
  const days = Math.max(Number(req.query.days) || 1, 1);
  const exposure = calculateExposure(trades);
  res.json({ exposure, holdingDays: days, var: calculateVaR(exposure, days) });
});