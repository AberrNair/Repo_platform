/**
 * ledger/FabricLedger.ts — Hyperledger Fabric Gateway adapter (Module 4).
 *
 * Invokes the Repo Tokenization Go chaincode via the Fabric Gateway SDK.
 * Activated by setting LEDGER=fabric in the backend environment.
 *
 * PREREQUISITES (run these once):
 *   1. cd fabric && ./scripts/bootstrap.sh   ← starts network, deploys chaincode
 *   2. cd backend && npm install @hyperledger/fabric-gateway @grpc/grpc-js
 *   3. Set environment variables (see below)
 *   4. Set LEDGER=fabric in backend .env
 *
 * REQUIRED ENVIRONMENT VARIABLES:
 *   FABRIC_PEER_ENDPOINT    — e.g. "localhost:7051"
 *   FABRIC_PEER_HOST_ALIAS  — e.g. "peer0.repotoken.repotoken.local"
 *   FABRIC_MSP_ID           — e.g. "RepoTokenizationMSP"
 *   FABRIC_TLS_CERT_PATH    — path to peer TLS CA cert (pem)
 *   FABRIC_IDENTITY_CERT    — base64 admin cert (from connection-profile.json)
 *   FABRIC_IDENTITY_KEY     — base64 admin private key
 *   FABRIC_CHANNEL          — channel name (default: "repochannel")
 *   FABRIC_CHAINCODE        — chaincode name (default: "repo")
 */

import type {
  LedgerClient,
  LedgerTradeInput,
  LedgerTradeResult,
} from "./LedgerClient.js";
import { readFileSync } from "node:fs";

const CHANNEL   = process.env.FABRIC_CHANNEL   ?? "repochannel";
const CHAINCODE = process.env.FABRIC_CHAINCODE  ?? "repo";

export class FabricLedger implements LedgerClient {
  // The Fabric Gateway contract — typed as any so the file compiles
  // before the SDK npm package is installed.
  private contract: any = null;
  private gateway:  any = null;

  constructor() {
    const endpoint = process.env.FABRIC_PEER_ENDPOINT;
    if (!endpoint) {
      throw new Error(
        "FabricLedger requires FABRIC_PEER_ENDPOINT env var. " +
        "Run fabric/scripts/bootstrap.sh first, then set the env vars."
      );
    }
    // Actual connection is lazy — happens on first method call.
    // This lets the process start even if the Fabric network is briefly unavailable.
  }

  /** Lazy-connect to the Fabric peer on first use. */
  private async getContract(): Promise<any> {
    if (this.contract) return this.contract;

    // Dynamic import so the file compiles before npm install.
    const { connect, hash } = await import("@hyperledger/fabric-gateway" as any);
    const grpc = await import("@grpc/grpc-js" as any);

    const endpoint    = process.env.FABRIC_PEER_ENDPOINT!;
    const hostAlias   = process.env.FABRIC_PEER_HOST_ALIAS ?? endpoint.split(":")[0];
    const mspId       = process.env.FABRIC_MSP_ID ?? "RepoTokenizationMSP";
    const tlsCertPath = process.env.FABRIC_TLS_CERT_PATH;
    const certB64     = process.env.FABRIC_IDENTITY_CERT!;
    const keyB64      = process.env.FABRIC_IDENTITY_KEY!;

    if (!certB64 || !keyB64) {
      throw new Error("FABRIC_IDENTITY_CERT and FABRIC_IDENTITY_KEY must be set");
    }

    // Build gRPC credentials from the peer's TLS CA cert.
    const tlsCert = tlsCertPath
      ? readFileSync(tlsCertPath)
      : Buffer.from(certB64, "base64"); // fallback: use identity cert as TLS root
    const credentials = grpc.credentials.createSsl(tlsCert);

    const grpcClient = new grpc.Client(endpoint, credentials, {
      "grpc.ssl_target_name_override": hostAlias,
    });

    // Signer: decode the PEM private key from base64.
    const keyPem  = Buffer.from(keyB64,  "base64").toString("utf8");
    const certPem = Buffer.from(certB64, "base64").toString("utf8");

    const crypto = await import("node:crypto");
    const keyObj = crypto.createPrivateKey(keyPem);
    const signer = async (digest: Uint8Array) => {
      const sig = crypto.sign(null, Buffer.from(digest), { key: keyObj, dsaEncoding: "ieee-p1363" });
      return sig;
    };

    this.gateway = connect({
      client: grpcClient,
      identity: { mspId, credentials: Buffer.from(certPem) },
      signer,
      hash: hash.sha256,
    });

    const network = this.gateway.getNetwork(CHANNEL);
    this.contract = network.getContract(CHAINCODE);

    console.log(`[FabricLedger] Connected to ${endpoint} · channel=${CHANNEL} · cc=${CHAINCODE}`);
    return this.contract;
  }

  async registerMember(entityDID: string, memberType: string, creditLimit: number): Promise<void> {
    const contract = await this.getContract();
    await contract.submitTransaction("RegisterMember", entityDID, memberType, String(creditLimit));
  }

  async createRepoTrade(input: LedgerTradeInput): Promise<LedgerTradeResult> {
    const contract = await this.getContract();
    const bytes = await contract.submitTransaction(
      "CreateRepoTrade",
      input.tradeId,
      input.borrowerDID,
      input.lenderDID,
      input.collateralTokenId,
      String(input.faceValue),
      String(input.readyLegValue),
      String(input.repoRate),
      String(input.tenor),
      input.maturityDate,
      input.settlementCycle,
    );
    const t = JSON.parse(Buffer.from(bytes).toString("utf8"));
    // The chaincode returns the full RepoTrade object; we map to our interface.
    return {
      tradeId:   t.tradeId,
      tradeHash: t.tradeHash,
      status:    t.status,
    };
  }

  async executeReadyLeg(tradeId: string, clearingBankRef: string): Promise<LedgerTradeResult> {
    const contract = await this.getContract();
    const bytes = await contract.submitTransaction("ExecuteReadyLeg", tradeId, clearingBankRef);
    const t = JSON.parse(Buffer.from(bytes).toString("utf8"));
    return { tradeId: t.tradeId, tradeHash: t.tradeHash, status: t.status };
  }

  async executeForwardLeg(tradeId: string, clearingBankRef: string): Promise<LedgerTradeResult> {
    const contract = await this.getContract();
    const bytes = await contract.submitTransaction("ExecuteForwardLeg", tradeId, clearingBankRef);
    const t = JSON.parse(Buffer.from(bytes).toString("utf8"));
    return { tradeId: t.tradeId, tradeHash: t.tradeHash, status: t.status };
  }

  async queryTradeHistory(tradeId: string): Promise<unknown[]> {
    const contract = await this.getContract();
    const bytes = await contract.evaluateTransaction("QueryTradeHistory", tradeId);
    return JSON.parse(Buffer.from(bytes).toString("utf8"));
  }
}

