import { randomBytes } from "node:crypto";
import { db } from "../db/index.js";
import { recordLedgerTx } from "../db/ledgerSchema.js";
import type {
  LedgerClient,
  LedgerTradeInput,
  LedgerTradeResult,
} from "./LedgerClient.js";

const history = new Map<string, unknown[]>();

function pushHistory(tradeId: string, snapshot: unknown): void {
  const list = history.get(tradeId) ?? [];
  list.push({
    txId: "0x" + randomBytes(8).toString("hex"),
    timestamp: new Date().toISOString(),
    value: snapshot,
  });
  history.set(tradeId, list);
}

function txHash(): string {
  return "0x" + randomBytes(16).toString("hex");
}

export class MockLedger implements LedgerClient {
  async registerMember(): Promise<void> {
    return;
  }

  async createRepoTrade(input: LedgerTradeInput): Promise<LedgerTradeResult> {
    if (input.borrowerDID === input.lenderDID) {
      throw new Error("borrower and lender must differ");
    }
    if (input.readyLegValue >= input.faceValue) {
      throw new Error("ready leg must be less than face value");
    }

    const borrower = db.prepare(`SELECT * FROM members WHERE did = ?`).get(input.borrowerDID) as any;
    const lender = db.prepare(`SELECT * FROM members WHERE did = ?`).get(input.lenderDID) as any;
    if (!borrower?.active) throw new Error("borrower is not an active member");
    if (!lender?.active) throw new Error("lender is not an active member");
    if (borrower.borrowing_limit < input.readyLegValue) {
      throw new Error("borrower limit insufficient for ready leg");
    }
    if (lender.lending_capacity < input.readyLegValue) {
      throw new Error("lender capacity insufficient for ready leg");
    }

    const token = db.prepare(`SELECT * FROM collateral_tokens WHERE token_id = ?`)
      .get(input.collateralTokenId) as any;
    if (!token) throw new Error("collateral token not found");
    if (token.owner_did !== input.borrowerDID) throw new Error("collateral not owned by borrower");
    if (token.status !== "AVAILABLE") throw new Error(`collateral not AVAILABLE (${token.status})`);
    if (token.eligible_value < input.readyLegValue) {
      throw new Error("collateral eligible value cannot cover ready leg");
    }

    const hash = txHash();
    db.prepare(`UPDATE trades SET trade_hash = ?, status = 'PENDING' WHERE trade_id = ?`)
      .run(hash, input.tradeId);

    const snapshot = { ...input, tradeHash: hash, status: "PENDING" };
    pushHistory(input.tradeId, snapshot);
    recordLedgerTx({
      txId: hash,
      fnName: "createRepoTrade",
      tradeId: input.tradeId,
      tradeHash: hash,
      borrowerDID: input.borrowerDID,
      lenderDID: input.lenderDID,
      status: "PENDING",
      payload: snapshot,
    });
    return { tradeId: input.tradeId, tradeHash: hash, status: "PENDING" };
  }

  async executeReadyLeg(tradeId: string, clearingBankRef: string): Promise<LedgerTradeResult> {
    const trade = db.prepare(`SELECT * FROM trades WHERE trade_id = ?`).get(tradeId) as any;
    if (!trade) throw new Error("trade not found");
    if (trade.status !== "PENDING") {
      throw new Error(`ready leg requires PENDING trade, got ${trade.status}`);
    }

    // Tokenised e\u20b9 (wCBDC) settlement reference \u2014 the cash leg's on-chain equivalent
    // of clearingBankRef, generated atomically with the collateral lock below.
    const cbdcHashReady = "e\u20b9-" + txHash().slice(2, 18);

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE collateral_tokens SET status = 'LOCKED', locked_to_trade = ?, custodian_did = ?, last_updated = ?
         WHERE token_id = ?`
      ).run(trade.trade_hash, trade.lender_did, new Date().toISOString(), trade.collateral_token);
      db.prepare(`UPDATE members SET borrowing_limit = borrowing_limit - ? WHERE did = ?`)
        .run(trade.ready_leg_value, trade.borrower_did);
      db.prepare(`UPDATE members SET lending_capacity = lending_capacity - ? WHERE did = ?`)
        .run(trade.ready_leg_value, trade.lender_did);
      db.prepare(`UPDATE trades SET status = 'ACTIVE', ready_leg_bank_ref = ?, cbdc_settlement_hash_ready = ? WHERE trade_id = ?`)
        .run(clearingBankRef, cbdcHashReady, tradeId);
    });
    tx();

    const updated = db.prepare(`SELECT * FROM trades WHERE trade_id = ?`).get(tradeId) as any;
    pushHistory(tradeId, updated);
    recordLedgerTx({
      txId: txHash(),
      fnName: "executeReadyLeg",
      tradeId,
      tradeHash: trade.trade_hash,
      borrowerDID: trade.borrower_did,
      lenderDID: trade.lender_did,
      status: "ACTIVE",
      payload: updated,
    });
    return { tradeId, tradeHash: trade.trade_hash, status: "ACTIVE" };
  }

  async executeForwardLeg(tradeId: string, clearingBankRef: string): Promise<LedgerTradeResult> {
    const trade = db.prepare(`SELECT * FROM trades WHERE trade_id = ?`).get(tradeId) as any;
    if (!trade) throw new Error("trade not found");
    if (trade.status !== "ACTIVE") {
      throw new Error(`forward leg requires ACTIVE trade, got ${trade.status}`);
    }
    const token = db.prepare(`SELECT * FROM collateral_tokens WHERE token_id = ?`)
      .get(trade.collateral_token) as any;

    // Tokenised e\u20b9 (wCBDC) settlement reference for the forward-leg repayment \u2014
    // generated atomically with the collateral release below (atomic DvP).
    const cbdcHashForward = "e\u20b9-" + txHash().slice(2, 18);

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE collateral_tokens SET status = 'AVAILABLE', locked_to_trade = NULL, custodian_did = owner_did, last_updated = ?
         WHERE token_id = ?`
      ).run(now, trade.collateral_token);
      db.prepare(`UPDATE members SET borrowing_limit = borrowing_limit + ? WHERE did = ?`)
        .run(token?.eligible_value ?? trade.ready_leg_value, trade.borrower_did);
      db.prepare(`UPDATE members SET lending_capacity = lending_capacity + ? WHERE did = ?`)
        .run(trade.ready_leg_value, trade.lender_did);
      db.prepare(
        `UPDATE trades SET status = 'SETTLED', forward_leg_bank_ref = ?, cbdc_settlement_hash_forward = ?, settled_at = ?
         WHERE trade_id = ?`
      ).run(clearingBankRef, cbdcHashForward, now, tradeId);
    });
    tx();

    const updated = db.prepare(`SELECT * FROM trades WHERE trade_id = ?`).get(tradeId) as any;
    pushHistory(tradeId, updated);
    recordLedgerTx({
      txId: txHash(),
      fnName: "executeForwardLeg",
      tradeId,
      tradeHash: trade.trade_hash,
      borrowerDID: trade.borrower_did,
      lenderDID: trade.lender_did,
      status: "SETTLED",
      payload: updated,
    });
    return { tradeId, tradeHash: trade.trade_hash, status: "SETTLED" };
  }

  async queryTradeHistory(tradeId: string): Promise<unknown[]> {
    return history.get(tradeId) ?? [];
  }
}

