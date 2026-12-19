import { Router } from "express";
import { db } from "../db/index.js";
import { requireAuth, type AuthedRequest } from "../auth/index.js";

export const portfolioRouter = Router();

portfolioRouter.get("/", requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const member = db.prepare(`SELECT * FROM members WHERE did = ?`).get(user.did) as any;

  const isOperator = user.role === "ADMIN" || user.role === "CLEARING_MEMBER";

  const positions = isOperator
    ? db.prepare(
        `SELECT * FROM trades WHERE status IN ('PENDING','ACTIVE') ORDER BY maturity_date ASC`
      ).all()
    : db.prepare(
        `SELECT * FROM trades WHERE (borrower_did = ? OR lender_did = ?)
         AND status IN ('PENDING','ACTIVE') ORDER BY maturity_date ASC`
      ).all(user.did, user.did);

  const collateral = isOperator
    ? db.prepare(`SELECT * FROM collateral_tokens ORDER BY created_at DESC`).all()
    : db.prepare(
        `SELECT * FROM collateral_tokens WHERE owner_did = ? OR custodian_did = ? ORDER BY created_at DESC`
      ).all(user.did, user.did);

  res.json({
    member: member
      ? {
          did: member.did,
          entityName: member.entity_name,
          role: member.role,
          borrowingLimit: member.borrowing_limit,
          lendingCapacity: member.lending_capacity,
        }
      : null,
    positions,
    collateral,
  });
});
