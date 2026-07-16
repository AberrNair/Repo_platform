import { db } from "./index.js";

export function initLedgerSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ledger_transactions (
      tx_id         TEXT PRIMARY KEY,
      block_number  INTEGER NOT NULL,
      fn_name       TEXT NOT NULL,
      trade_id      TEXT,
      trade_hash    TEXT,
      borrower_did  TEXT,
      lender_did    TEXT,
      status        TEXT,
      payload_json  TEXT,
      created_at    TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ledger_trade ON ledger_transactions(trade_id);
    CREATE INDEX IF NOT EXISTS idx_ledger_borrower ON ledger_transactions(borrower_did);
    CREATE INDEX IF NOT EXISTS idx_ledger_lender ON ledger_transactions(lender_did);
  `);
  console.log("[db] Ledger explorer schema ready");
}

export function recordLedgerTx(entry: {
  txId: string;
  fnName: string;
  tradeId?: string;
  tradeHash?: string;
  borrowerDID?: string;
  lenderDID?: string;
  status?: string;
  payload: unknown;
}): { txId: string; blockNumber: number } {
  const row = db.prepare(`SELECT MAX(block_number) AS maxb FROM ledger_transactions`).get() as
    | { maxb: number | null }
    | undefined;
  const blockNumber = (row?.maxb ?? 0) + 1;

  db.prepare(`
    INSERT INTO ledger_transactions
      (tx_id, block_number, fn_name, trade_id, trade_hash, borrower_did, lender_did,
       status, payload_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    entry.txId, blockNumber, entry.fnName,
    entry.tradeId ?? null, entry.tradeHash ?? null,
    entry.borrowerDID ?? null, entry.lenderDID ?? null,
    entry.status ?? null, JSON.stringify(entry.payload ?? {}),
    new Date().toISOString()
  );

  return { txId: entry.txId, blockNumber };
}
