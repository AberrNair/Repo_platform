import { Router } from "express";
import { db } from "../db/index.js";
import { requireAuth } from "../auth/index.js";

export const explorerRouter = Router();

explorerRouter.get("/transactions", requireAuth, (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = db.prepare(
    `SELECT tx_id, block_number, fn_name, trade_id, trade_hash,
            borrower_did, lender_did, status, created_at
     FROM ledger_transactions
     ORDER BY block_number DESC
     LIMIT ?`
  ).all(limit);
  res.json({ transactions: rows });
});

explorerRouter.get("/transactions/:txId", requireAuth, (req, res) => {
  const tx = db.prepare(`SELECT * FROM ledger_transactions WHERE tx_id = ?`).get(req.params.txId) as any;
  if (!tx) return res.status(404).json({ error: "transaction not found" });
  let payload: unknown = null;
  try { payload = JSON.parse(tx.payload_json ?? "{}"); } catch { /* leave null */ }
  res.json({ transaction: { ...tx, payload } });
});

explorerRouter.get("/blocks/:blockNumber", requireAuth, (req, res) => {
  const blockNumber = Number(req.params.blockNumber);
  if (!Number.isInteger(blockNumber)) {
    return res.status(400).json({ error: "block number must be an integer" });
  }
  const rows = db.prepare(
    `SELECT * FROM ledger_transactions WHERE block_number = ? ORDER BY created_at ASC`
  ).all(blockNumber);
  if (rows.length === 0) return res.status(404).json({ error: "block not found" });
  res.json({ blockNumber, transactions: rows });
});

explorerRouter.get("/search", requireAuth, (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (!q) return res.status(400).json({ error: "query parameter q is required" });
  const like = `%${q}%`;
  const rows = db.prepare(
    `SELECT tx_id, block_number, fn_name, trade_id, trade_hash,
            borrower_did, lender_did, status, created_at
     FROM ledger_transactions
     WHERE tx_id LIKE ? OR trade_id LIKE ? OR trade_hash LIKE ?
        OR borrower_did LIKE ? OR lender_did LIKE ?
     ORDER BY block_number DESC
     LIMIT 100`
  ).all(like, like, like, like, like);
  res.json({ query: q, results: rows });
});

explorerRouter.get("/stats", requireAuth, (_req, res) => {
  const totalTx = (db.prepare(`SELECT COUNT(*) AS n FROM ledger_transactions`).get() as any)?.n ?? 0;
  const latestBlock = (db.prepare(`SELECT MAX(block_number) AS b FROM ledger_transactions`).get() as any)?.b ?? 0;
  const trades = (db.prepare(`SELECT COUNT(DISTINCT trade_id) AS n FROM ledger_transactions`).get() as any)?.n ?? 0;
  res.json({ totalTransactions: totalTx, latestBlock, distinctTrades: trades });
});