# Deployment Guide

This scaffold has three independently deployable layers. Below is how to run
each locally and the path to a real environment.

## Prerequisites

| Layer      | Needs                                   |
| ---------- | --------------------------------------- |
| Backend    | Node.js v20 LTS, npm                    |
| Frontend   | Node.js v20 LTS, npm                    |
| Chaincode  | Go 1.21+, Docker, a Hyperledger Fabric v2.5 test network |

## Backend

```bash
cd backend
npm install
npm test            # ARCL-example assertions
npm run dev         # tsx watch, http://localhost:4000
# or
npm run build && npm start
```

Endpoints:

- `GET  /health`
- `POST /api/collateral/eligible-value` — `{ marketPrice, faceUnits, accruedInterest, haircutRate }`
- `POST /api/repo/ready-leg` — `{ faceValue, repoRate, tenorDays }`
- `POST /api/repo/rollover` — `{ oldForwardLegPayable, faceValue, newRepoRate, newTenorDays }`
- `POST /api/orders` — accepts the TradeDesk payload

## Frontend

```bash
cd frontend
npm install
npm run dev         # http://localhost:5173
npm run build       # production bundle in dist/
```

To wire the Trade Desk to the live backend, uncomment the `fetch` call in
`src/App.tsx` (`handleOrder`) and point it at the backend `/api/orders` URL.

## Chaincode (Hyperledger Fabric)

```bash
cd chaincode
go mod tidy
go build ./...
```

Package and deploy onto a Fabric test network:

```bash
peer lifecycle chaincode package repo.tar.gz \
  --path . --lang golang --label repo_1.0

peer lifecycle chaincode install repo.tar.gz
# ...approveformyorg / commit per your channel's endorsement policy
```

The contract exposes all 12 functions: `RegisterMember`, `TokenizeCollateral`,
`DepositMargin`, `CreateRepoTrade`, `ExecuteReadyLeg`, `MarkToMarket`,
`TriggerMarginCall`, `ExecuteForwardLeg`, `RolloverTrade`, `FlagISINIneligible`,
`RevokeMembership`, `QueryTradeHistory`.

> CouchDB is required as the state database for the rich query used by
> `FlagISINIneligible`. Configure peers with `CORE_LEDGER_STATE_STATEDATABASE=CouchDB`.

## Sharing the engine (recommended next step)

Right now `repoEngine.ts` is copied into both `backend/` and `frontend/`. For a
single source of truth, extract it to `packages/repo-engine/` and reference it
from both via a workspace (npm/pnpm workspaces or Turborepo). The file is pure
and dependency-free, so the move is mechanical.

## Suggested run order for a demo

1. `cd backend && npm install && npm run dev`
2. `cd frontend && npm install && npm run dev`
3. Open the frontend, place an order, watch the payload in the console / network.
4. Bring up Fabric and deploy the chaincode when wiring real settlement.
