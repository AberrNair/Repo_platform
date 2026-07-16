# Module 4 — Hyperledger Fabric: Deployment Guide

This guide walks through every step to replace the MockLedger with a real
Hyperledger Fabric network running your Go chaincode.

---

## What gets created

```
fabric/
├── config/
│   ├── crypto-config.yaml    ← org/peer/orderer definitions
│   └── configtx.yaml         ← channel + genesis block config
├── scripts/
│   ├── bootstrap.sh          ← one-shot setup script
│   └── teardown.sh           ← clean shutdown
├── docker-compose-fabric.yaml ← 10 Docker containers
│
│   After bootstrap.sh runs:
├── bin/                      ← Fabric CLI binaries (peer, configtxgen…)
├── crypto-material/          ← all X.509 certs and keys
├── channel-artifacts/        ← genesis block, channel tx
└── connection-profile.json   ← backend connection config
```

---

## Network architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   FSV Lab Fabric Network                     │
│                                                             │
│  ┌──────────────┐   ┌─────────────────┐   ┌─────────────┐  │
│  │  FSVLabOrg   │   │  BorrowerOrg    │   │  LenderOrg  │  │
│  │  peer0:7051  │   │  peer0:9051     │   │  peer0:11051│  │
│  │  CouchDB:5984│   │  CouchDB:7984   │   │  CouchDB:984│  │
│  │  CA:7054     │   │  CA:8054        │   │  CA:9054    │  │
│  └──────────────┘   └─────────────────┘   └─────────────┘  │
│                                                             │
│  ┌────────────────────────────────────────────────────────┐ │
│  │          Orderer (Raft)  orderer:7050                  │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                             │
│  Channel: repochannel                                       │
│  Chaincode: repo (Go) — 12 functions                        │
└─────────────────────────────────────────────────────────────┘
         ▲
         │  Fabric Gateway SDK
         │
┌────────────────────┐
│  FSV Lab Backend   │  LEDGER=fabric
│  (Node.js)         │  FabricLedger.ts
└────────────────────┘
```

---

## Step-by-step setup

### Step 1 — Prerequisites

Install these if not already present:

```
Docker Desktop (running)     https://www.docker.com/products/docker-desktop
Go 1.21+                     https://go.dev/dl/
```

Verify:
```bash
docker info
go version
```

### Step 2 — Run the bootstrap script

```bash
cd fabric
chmod +x scripts/bootstrap.sh
./scripts/bootstrap.sh
```

This takes 5–10 minutes on first run (downloads ~200MB of Fabric binaries and
Docker images). It:
- Downloads Fabric v2.5.4 binaries
- Generates certificates for all 3 orgs
- Starts 10 Docker containers
- Creates the `repochannel` channel
- Builds, packages, installs, and commits the Go chaincode
- Writes `fabric/connection-profile.json`

You should see at the end:
```
====================================================
 FSV Lab Fabric Network is UP and chaincode deployed!
====================================================
```

### Step 3 — Install the Fabric SDK in the backend

```bash
cd backend
npm install @hyperledger/fabric-gateway @grpc/grpc-js
```

### Step 4 — Configure environment

Open `fabric/connection-profile.json`. Copy the values:

```bash
cat fabric/connection-profile.json
```

Edit `backend/.env.fabric` and paste the base64 values:

```
FABRIC_IDENTITY_CERT=<paste certBase64 from connection-profile.json>
FABRIC_IDENTITY_KEY=<paste keyBase64 from connection-profile.json>
```

### Step 5 — Switch the backend to Fabric mode

```bash
cd backend
cp .env.fabric .env
npm run dev
```

You should see in the backend terminal:
```
[ledger] using FabricLedger (live chaincode)
[FabricLedger] Connected to localhost:7051 · channel=repochannel · cc=repo
```

### Step 6 — Verify

1. Go to `http://localhost:5173`
2. Log in as borrower and place a trade
3. Log in as admin and settle the ready leg
4. Go to the **Explorer** tab — you should see `createRepoTrade` and
   `executeReadyLeg` entries with REAL Fabric transaction hashes
   (they'll look like `abcd1234...` 64-char hex strings from the actual ledger)

---

## Switching back to MockLedger

If you want to go back to the mock (no Docker needed):

```bash
cd backend
# Edit .env and change LEDGER=mock (or delete .env to use the default)
npm run dev
```

The `LedgerClient` interface is identical — the app behaves the same way,
just with real immutable blockchain records instead of the in-memory mock.

---

## Chaincode functions (all 12 implemented)

| Function | Called by | What it does |
|---|---|---|
| `RegisterMember` | KYC approve | Mints a member record on-chain |
| `TokenizeCollateral` | Borrower deposits bonds | Mints a CollateralToken, lifts borrowing limit |
| `DepositMargin` | Lender deposits cash margin | Lifts lending capacity |
| `CreateRepoTrade` | Trade placed | Creates bilateral signed contract, both parties must endorse |
| `ExecuteReadyLeg` | Admin settles Leg 1 | Locks collateral, records bank ref, sets ACTIVE |
| `MarkToMarket` | Nightly cron | Revalues collateral at FIMMDA prices |
| `TriggerMarginCall` | MTM detects shortfall | Creates MarginCall record, alerts borrower |
| `ExecuteForwardLeg` | Admin settles Leg 2 | Releases collateral, records repayment, sets SETTLED |
| `RolloverTrade` | Rollover screen | Archives old contract, creates new one, records net cash |
| `FlagISINIneligible` | Corp action / rating drop | Removes ISIN from all baskets |
| `RevokeMembership` | Admin action | Freezes member, triggers SGF waterfall |
| `QueryTradeHistory` | Explorer screen | Returns full immutable lifecycle log |

---

## Tear down

```bash
cd fabric
./scripts/teardown.sh
```

This stops all containers and deletes all crypto material. Run `bootstrap.sh`
again to restart from scratch.

---

## Production notes

For production deployment, each organization would:
1. Run their own peer node on their own infrastructure
2. Have their own CA signing their certificates
3. Communicate over a private network with mutual TLS
4. Use HSM (Hardware Security Module) for key management

The channel endorsement policy (`MAJORITY Endorsement`) already requires
multiple orgs to sign every transaction, which means no single party can
manipulate the ledger unilaterally — the core security guarantee.
