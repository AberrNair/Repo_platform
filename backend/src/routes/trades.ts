import { Router } from "express";
import { randomBytes } from "node:crypto";
import { db, audit } from "../db/index.js";
import { requireAuth, requireRole, type AuthedRequest } from "../auth/index.js";
import { calculateReadyLegConsideration } from "../engine/repoEngine.js";
import { getLedger } from "../ledger/index.js";
import { emit } from "../services/events.js";

export const tradesRouter = Router();
const ledger = getLedger();

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${randomBytes(3).toString("hex")}`;
}

tradesRouter.post("/orders", requireAuth, async (req: AuthedRequest, res) => {
  const user = req.user!;
  const { side, basketCode, tenorDays, settlementCycle, repoRate, faceValue } = req.body ?? {};

  if (!["BORROW", "LEND"].includes(side)) return res.status(400).json({ error: "side must be BORROW or LEND" });

  // RBAC: enforce side by role at the API level, not just the UI
  if (user.role === "LENDER" && side === "BORROW") {
    return res.status(403).json({ error: "LENDER accounts cannot place borrow orders" });
  }
  if (user.role === "BORROWER" && side === "LEND") {
    return res.status(403).json({ error: "BORROWER accounts cannot place lend orders" });
  }
  if (!basketCode || !faceValue || !tenorDays || !repoRate) {
    return res.status(400).json({ error: "missing order fields" });
  }
  if (!["T+0", "T+1"].includes(settlementCycle)) {
    return res.status(400).json({ error: "settlementCycle must be T+0 or T+1" });
  }

  let legs;
  try {
    legs = calculateReadyLegConsideration({
      faceValue: Number(faceValue), repoRate: Number(repoRate), tenorDays: Number(tenorDays),
    });
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }

  let borrowerDID: string, lenderDID: string;
  if (side === "BORROW") {
    borrowerDID = user.did;
    const lender = db.prepare(`SELECT did FROM members WHERE role = 'LENDER' AND active = 1 AND did != ? LIMIT 1`).get(user.did) as any;
    if (!lender) return res.status(409).json({ error: "no lender available to match" });
    lenderDID = lender.did;
  } else {
    lenderDID = user.did;
    const borrower = db.prepare(`SELECT did FROM members WHERE role = 'BORROWER' AND active = 1 AND did != ? LIMIT 1`).get(user.did) as any;
    if (!borrower) return res.status(409).json({ error: "no borrower available to match" });
    borrowerDID = borrower.did;
  }

  const token = db.prepare(
    `SELECT * FROM collateral_tokens WHERE owner_did = ? AND status = 'AVAILABLE'
     AND eligible_value >= ? ORDER BY eligible_value ASC LIMIT 1`
  ).get(borrowerDID, legs.readyLeg) as any;
  if (!token) return res.status(409).json({ error: "no eligible collateral available for this size" });

  const tradeId = newId("TRD");
  const now = new Date().toISOString();
  const maturity = new Date(Date.now() + Number(tenorDays) * 86400_000).toISOString();

  db.prepare(`
    INSERT INTO trades
      (trade_id, borrower_did, lender_did, collateral_isin, collateral_token,
       face_value, ready_leg_value, repo_rate, tenor, trade_date, maturity_date,
       settlement_cycle, status, side, basket_code, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)
  `).run(tradeId, borrowerDID, lenderDID, token.isin, token.token_id,
     Number(faceValue), legs.readyLeg, Number(repoRate), Number(tenorDays),
     now, maturity, settlementCycle, side, basketCode, now);

  let ledgerResult;
  try {
    ledgerResult = await ledger.createRepoTrade({
      tradeId, borrowerDID, lenderDID, collateralTokenId: token.token_id,
      faceValue: Number(faceValue), readyLegValue: legs.readyLeg,
      repoRate: Number(repoRate), tenor: Number(tenorDays),
      maturityDate: maturity, settlementCycle,
    });
  } catch (err) {
    db.prepare(`DELETE FROM trades WHERE trade_id = ?`).run(tradeId);
    return res.status(409).json({ error: `ledger rejected trade: ${(err as Error).message}` });
  }

  audit(user.did, "ORDER_PLACED", { tradeId, side, faceValue, basketCode });
  emit("TradeCreated", { tradeId, tradeHash: ledgerResult.tradeHash, borrowerDID, lenderDID });

  res.status(201).json({
    tradeId, tradeHash: ledgerResult.tradeHash, status: "PENDING",
    readyLegValue: legs.readyLeg, forwardLegValue: legs.forwardLeg,
    interestEstimate: legs.interestEarned, borrowerDID, lenderDID,
  });
});

tradesRouter.get("/", requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const isOperator = user.role === "ADMIN" || user.role === "CLEARING_MEMBER";
  const rows = isOperator
    ? db.prepare(`SELECT * FROM trades ORDER BY created_at DESC`).all()
    : db.prepare(`SELECT * FROM trades WHERE borrower_did = ? OR lender_did = ? ORDER BY created_at DESC`).all(user.did, user.did);
  res.json({ trades: rows });
});

tradesRouter.post("/:id/ready-leg", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER", "LENDER"), async (req: AuthedRequest, res) => {
  // RBAC scoping: a LENDER may only fund trades where they are the counterparty
  if (req.user!.role === "LENDER") {
    const t0 = db.prepare("SELECT lender_did FROM trades WHERE trade_id = ?").get(req.params.id) as any;
    if (!t0) return res.status(404).json({ error: "trade not found" });
    if (t0.lender_did !== req.user!.did) {
      return res.status(403).json({ error: "lenders can only fund trades where they are the designated counterparty" });
    }
  }
  const bankRef = req.body?.clearingBankRef ?? newId("BANK");
  try {
    const r = await ledger.executeReadyLeg(req.params.id, bankRef);
    audit(req.user!.did, "READY_LEG_SETTLED", { tradeId: req.params.id, bankRef });
    emit("ReadyLegSettled", { tradeId: req.params.id, bankRef });
    res.json(r);
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});

tradesRouter.post("/:id/forward-leg", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), async (req: AuthedRequest, res) => {
  const bankRef = req.body?.clearingBankRef ?? newId("BANK");
  try {
    const r = await ledger.executeForwardLeg(req.params.id, bankRef);
    audit(req.user!.did, "FORWARD_LEG_SETTLED", { tradeId: req.params.id, bankRef });
    emit("TradeSettled", { tradeId: req.params.id, bankRef });
    res.json(r);
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});

tradesRouter.get("/:id/history", requireAuth, async (req, res) => {
  res.json({ history: await ledger.queryTradeHistory(req.params.id) });
});

tradesRouter.post("/:id/rollover", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), async (req: AuthedRequest, res) => {
  const { newRepoRate, newTenorDays } = req.body ?? {};
  if (!newRepoRate || !newTenorDays) {
    return res.status(400).json({ error: "newRepoRate and newTenorDays are required" });
  }
  const trade = db.prepare(`SELECT * FROM trades WHERE trade_id = ?`).get(req.params.id) as any;
  if (!trade) return res.status(404).json({ error: "trade not found" });
  if (trade.status !== "ACTIVE") {
    return res.status(409).json({ error: `rollover requires ACTIVE trade, got ${trade.status}` });
  }
  const newLegs = calculateReadyLegConsideration({
    faceValue: trade.face_value, repoRate: Number(newRepoRate), tenorDays: Number(newTenorDays),
  });
  const netCash = trade.face_value - newLegs.readyLeg;
  const newMaturity = new Date(Date.now() + Number(newTenorDays) * 86400_000).toISOString();

  db.prepare(`
    UPDATE trades SET repo_rate = ?, tenor = ?, maturity_date = ?, ready_leg_value = ?, status = 'ACTIVE'
    WHERE trade_id = ?
  `).run(Number(newRepoRate), Number(newTenorDays), newMaturity, newLegs.readyLeg, req.params.id);

  audit(req.user!.did, "TRADE_ROLLED", { tradeId: req.params.id, newRepoRate, newTenorDays, netCash });
  emit("TradeRolled", { tradeId: req.params.id, netCash });

  res.json({
    tradeId: req.params.id, status: "ACTIVE",
    newRepoRate: Number(newRepoRate), newTenorDays: Number(newTenorDays),
    newReadyLeg: newLegs.readyLeg, newMaturity, netCash,
  });
});


