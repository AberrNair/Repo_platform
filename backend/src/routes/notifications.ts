import { Router } from "express";
import { db } from "../db/index.js";
import { requireAuth, type AuthedRequest } from "../auth/index.js";

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const isOperator = user.role === "ADMIN" || user.role === "CLEARING_MEMBER";
  const alerts: any[] = [];
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const in3Days  = new Date(now.getTime() + 3 * 86400_000).toISOString().slice(0, 10);
  const ts = now.toISOString();
  let id = 1;

  const trades = (isOperator
    ? db.prepare(`SELECT * FROM trades WHERE status IN ('PENDING','ACTIVE')`).all()
    : db.prepare(`SELECT * FROM trades WHERE (borrower_did = ? OR lender_did = ?) AND status IN ('PENDING','ACTIVE')`).all(user.did, user.did)
  ) as any[];

  const collateral = (isOperator
    ? db.prepare(`SELECT * FROM collateral_tokens`).all()
    : db.prepare(`SELECT * FROM collateral_tokens WHERE owner_did = ?`).all(user.did)
  ) as any[];

  trades.filter((t) => t.maturity_date?.slice(0,10) === todayStr && t.status === "ACTIVE").forEach((t) => {
    alerts.push({ id: String(id++), level: "CRITICAL", category: "MATURITY", title: "Trade maturing today", message: `Trade ${t.trade_id} forward leg due today. ₹${(t.face_value/1e7).toFixed(2)} Cr`, tradeId: t.trade_id, createdAt: ts });
  });

  trades.filter((t) => { const m = t.maturity_date?.slice(0,10); return m > todayStr && m <= in3Days && t.status === "ACTIVE"; }).forEach((t) => {
    alerts.push({ id: String(id++), level: "WARNING", category: "MATURITY", title: "Trade maturing in 3 days", message: `Trade ${t.trade_id} matures ${t.maturity_date?.slice(0,10)}. Consider rollover.`, tradeId: t.trade_id, createdAt: ts });
  });

  trades.filter((t) => t.status === "PENDING").forEach((t) => {
    alerts.push({ id: String(id++), level: "WARNING", category: "SETTLEMENT", title: "Ready leg pending", message: `Trade ${t.trade_id} awaiting ready leg settlement (${t.settlement_cycle}).`, tradeId: t.trade_id, createdAt: ts });
  });

  collateral.filter((c) => c.status === "LOCKED").forEach((c) => {
    if (!c.maturity_date) return;
    const days = Math.ceil((new Date(c.maturity_date).getTime() - now.getTime()) / 86400_000);
    if (days <= 5 && days >= 0) {
      alerts.push({ id: String(id++), level: "CRITICAL", category: "COLLATERAL", title: "Collateral approaching maturity", message: `Bond ${c.isin} matures in ${days} day(s). Action required.`, createdAt: ts });
    }
  });

  if (isOperator) {
    const allMembers = db.prepare(`SELECT * FROM members WHERE active = 1`).all() as any[];
    const allActive  = db.prepare(`SELECT borrower_did, lender_did, ready_leg_value FROM trades WHERE status IN ('PENDING','ACTIVE')`).all() as any[];
    allMembers.forEach((m) => {
      const used = allActive.filter((t) => t.borrower_did === m.did || t.lender_did === m.did).reduce((s: number, t: any) => s + t.ready_leg_value, 0);
      const pct  = m.credit_limit > 0 ? (used / m.credit_limit) * 100 : 0;
      if (pct >= 90) alerts.push({ id: String(id++), level: "CRITICAL", category: "RISK", title: "Credit limit critical", message: `${m.entity_name} is at ${pct.toFixed(1)}% of credit limit.`, createdAt: ts });
      else if (pct >= 75) alerts.push({ id: String(id++), level: "WARNING",  category: "RISK", title: "Credit limit warning",  message: `${m.entity_name} is at ${pct.toFixed(1)}% of credit limit.`, createdAt: ts });
    });
  }

  if (alerts.length === 0) {
    alerts.push({ id: "1", level: "INFO", category: "SYSTEM", title: "All systems normal", message: "No pending alerts. All trades and limits within normal range.", createdAt: ts });
  }

  res.json({ alerts, count: alerts.length });
});