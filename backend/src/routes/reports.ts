import { Router } from "express";
import { db } from "../db/index.js";
import { requireAuth, requireRole, type AuthedRequest } from "../auth/index.js";

export const reportsRouter = Router();

reportsRouter.get("/trades", requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const isOperator = user.role === "ADMIN" || user.role === "CLEARING_MEMBER";
  const status = req.query.status as string | undefined;

  let sql = `SELECT t.*, b.entity_name AS borrower_name, l.entity_name AS lender_name
    FROM trades t
    LEFT JOIN members b ON t.borrower_did = b.did
    LEFT JOIN members l ON t.lender_did = l.did`;

  const params: unknown[] = [];
  const where: string[] = [];
  if (!isOperator) { where.push(`(t.borrower_did = ? OR t.lender_did = ?)`); params.push(user.did, user.did); }
  if (status) { where.push(`t.status = ?`); params.push(status); }
  if (where.length) sql += ` WHERE ${where.join(" AND ")}`;
  sql += ` ORDER BY t.created_at DESC LIMIT 500`;

  const trades = db.prepare(sql).all(...params);
  res.json({ trades, count: trades.length });
});

reportsRouter.get("/obligations", requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const isOperator = user.role === "ADMIN" || user.role === "CLEARING_MEMBER";

  const rSql = isOperator
    ? `SELECT t.*, b.entity_name AS borrower_name, l.entity_name AS lender_name FROM trades t LEFT JOIN members b ON t.borrower_did = b.did LEFT JOIN members l ON t.lender_did = l.did WHERE t.status = 'PENDING' ORDER BY t.settlement_cycle`
    : `SELECT t.*, b.entity_name AS borrower_name, l.entity_name AS lender_name FROM trades t LEFT JOIN members b ON t.borrower_did = b.did LEFT JOIN members l ON t.lender_did = l.did WHERE t.status = 'PENDING' AND (t.borrower_did = ? OR t.lender_did = ?) ORDER BY t.settlement_cycle`;

  const fSql = isOperator
    ? `SELECT t.*, b.entity_name AS borrower_name, l.entity_name AS lender_name FROM trades t LEFT JOIN members b ON t.borrower_did = b.did LEFT JOIN members l ON t.lender_did = l.did WHERE t.status = 'ACTIVE' ORDER BY t.maturity_date`
    : `SELECT t.*, b.entity_name AS borrower_name, l.entity_name AS lender_name FROM trades t LEFT JOIN members b ON t.borrower_did = b.did LEFT JOIN members l ON t.lender_did = l.did WHERE t.status = 'ACTIVE' AND (t.borrower_did = ? OR t.lender_did = ?) ORDER BY t.maturity_date`;

  const readyLeg   = isOperator ? db.prepare(rSql).all() : db.prepare(rSql).all(user.did, user.did);
  const forwardLeg = isOperator ? db.prepare(fSql).all() : db.prepare(fSql).all(user.did, user.did);
  const totalReadyLeg   = (readyLeg   as any[]).reduce((s, t) => s + t.ready_leg_value, 0);
  const totalForwardLeg = (forwardLeg as any[]).reduce((s, t) => s + t.face_value, 0);
  res.json({ readyLeg, forwardLeg, totalReadyLeg, totalForwardLeg });
});

reportsRouter.get("/regulatory", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), (_req, res) => {
  const now = new Date().toISOString();
  const exposure = (db.prepare(`SELECT COALESCE(SUM(ready_leg_value),0) AS total FROM trades WHERE status IN ('PENDING','ACTIVE')`).get() as any)?.total ?? 0;
  const counts    = db.prepare(`SELECT status, COUNT(*) AS count, COALESCE(SUM(face_value),0) AS volume FROM trades GROUP BY status`).all();
  const members   = db.prepare(`SELECT role, COUNT(*) AS count FROM members WHERE active = 1 GROUP BY role`).all();
  const collateral = db.prepare(`SELECT status, COUNT(*) AS count, COALESCE(SUM(market_value),0) AS market_value, COALESCE(SUM(eligible_value),0) AS eligible_value FROM collateral_tokens GROUP BY status`).all();
  const topTrades  = db.prepare(`SELECT t.trade_id, t.face_value, t.repo_rate, t.status, t.basket_code, b.entity_name AS borrower, l.entity_name AS lender FROM trades t LEFT JOIN members b ON t.borrower_did = b.did LEFT JOIN members l ON t.lender_did = l.did ORDER BY t.face_value DESC LIMIT 5`).all();
  res.json({ reportDate: now, reportType: "DAILY_POSITION_STATEMENT", regulatoryBody: ["SEBI","RBI"], platform: "Repo Tokenization Repo Platform", totalExposure: exposure, tradeSummary: counts, memberSummary: members, collateralSummary: collateral, topTrades });
});

reportsRouter.get("/members", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), (_req, res) => {
  const members = db.prepare(`SELECT * FROM members WHERE active = 1`).all() as any[];
  const active  = db.prepare(`SELECT borrower_did, lender_did, ready_leg_value FROM trades WHERE status IN ('PENDING','ACTIVE')`).all() as any[];
  const result  = members.map((m) => {
    const asBorrower = active.filter((t) => t.borrower_did === m.did).reduce((s: number, t: any) => s + t.ready_leg_value, 0);
    const asLender   = active.filter((t) => t.lender_did   === m.did).reduce((s: number, t: any) => s + t.ready_leg_value, 0);
    const totalExposure = asBorrower + asLender;
    const utilizationPct = m.credit_limit > 0 ? Math.round((totalExposure / m.credit_limit) * 1000) / 10 : 0;
    return { did: m.did, entityName: m.entity_name, role: m.role, memberType: m.member_type, creditLimit: m.credit_limit, borrowingLimit: m.borrowing_limit, lendingCapacity: m.lending_capacity, asBorrower, asLender, totalExposure, utilizationPct, active: m.active };
  });
  res.json({ members: result });
});
