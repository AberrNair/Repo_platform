/**
 * ledger/index.ts — selects the ledger implementation at boot.
 * Default is the mock; set LEDGER=fabric to use the real chaincode adapter.
 */

import type { LedgerClient } from "./LedgerClient.js";
import { MockLedger } from "./MockLedger.js";
import { FabricLedger } from "./FabricLedger.js";

let instance: LedgerClient | null = null;

export function getLedger(): LedgerClient {
  if (instance) return instance;
  if ((process.env.LEDGER ?? "mock").toLowerCase() === "fabric") {
    instance = new FabricLedger();
    console.log("[ledger] using FabricLedger (live chaincode)");
  } else {
    instance = new MockLedger();
    console.log("[ledger] using MockLedger (in-process chaincode simulation)");
  }
  return instance;
}

export type { LedgerClient } from "./LedgerClient.js";
