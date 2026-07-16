/**
 * ledger/LedgerClient.ts — the seam between the backend and the blockchain.
 *
 * The backend depends only on this interface. Two implementations exist:
 *   - MockLedger     : pure in-process, mirrors the chaincode state machine,
 *                      so the whole app runs with no Fabric network (default).
 *   - FabricLedger   : invokes the real Go chaincode via the Fabric SDK,
 *                      activated by setting LEDGER=fabric.
 *
 * Each method maps 1:1 to a chaincode function, so switching implementations
 * never touches business logic in the routes.
 */

export interface LedgerTradeInput {
  tradeId: string;
  borrowerDID: string;
  lenderDID: string;
  collateralTokenId: string;
  faceValue: number;
  readyLegValue: number;
  repoRate: number;
  tenor: number;
  maturityDate: string; // RFC3339
  settlementCycle: "T+0" | "T+1";
}

export interface LedgerTradeResult {
  tradeId: string;
  tradeHash: string;
  status: string;
}

export interface LedgerClient {
  /** registerMember chaincode fn. */
  registerMember(entityDID: string, memberType: string, creditLimit: number): Promise<void>;

  /** createRepoTrade chaincode fn — returns the immutable trade hash. */
  createRepoTrade(input: LedgerTradeInput): Promise<LedgerTradeResult>;

  /** executeReadyLeg chaincode fn — settles Leg 1, locks collateral. */
  executeReadyLeg(tradeId: string, clearingBankRef: string): Promise<LedgerTradeResult>;

  /** executeForwardLeg chaincode fn — settles Leg 2 at maturity. */
  executeForwardLeg(tradeId: string, clearingBankRef: string): Promise<LedgerTradeResult>;

  /** queryTradeHistory chaincode fn — full immutable lifecycle log. */
  queryTradeHistory(tradeId: string): Promise<unknown[]>;
}
