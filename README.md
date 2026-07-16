# FSV Lab — Corporate Bond Tri-Party Repo Platform (Full Stack)

A working web application for corporate bond repo, modelled on **ARCL** and
informed by **Broadridge DLR**. The frontend talks to the backend, the backend
runs the repo math and drives a blockchain-style ledger, and trades persist in a
database — all runnable today with `npm install && npm run dev`.

## What runs right now (no external services needed)

- **React + TypeScript + Tailwind** frontend: login, Trade Desk (Screen 6),
  live Portfolio (Screen 7) with WebSocket updates.
- **Node + Express** backend: JWT auth with roles, the repo math engine, an
  order→trade pipeline, and settlement endpoints.
- **SQLite** persistence (zero-config). Schema mirrors the on-chain structs, so
  a move to PostgreSQL is a driver swap.
- **In-process ledger** (`MockLedger`) that reproduces the Go chaincode's state
  machine, so the full lifecycle works without a Fabric network.
- **Hyperledger Fabric chaincode** (Go) plus a `FabricLedger` adapter you flip on
  with `LEDGER=fabric` when your network is live.

## How the implementation maps to the merge steps

| Step | What it is | Where it lives |
| ---- | ---------- | -------------- |
| 1 | Data-flow model (browser → backend → ledger) | `ledger/LedgerClient.ts` is the seam |
| 2 | Each layer runs alone | `backend/`, `frontend/` independent |
| 3 | Frontend → backend wiring | `frontend/src/lib/api.ts`, `App.tsx` order handler |
| 4 | Database persistence | `backend/src/db/index.ts` (SQLite) |
| 5 | Login + roles | `backend/src/auth/`, `routes/auth.ts`, `pages/Login.tsx` |
| 6 | Fabric network + chaincode | `chaincode/` + `docs/DEPLOYMENT.md` |
| 7 | Backend → chaincode | `ledger/FabricLedger.ts` (activate with `LEDGER=fabric`) |
| 8 | Events / live updates | `services/events.ts` (WebSocket), Portfolio subscribes |
| 9 | Remaining screens | Trade Desk + Portfolio built; same pattern repeats |
| 10 | Run the whole stack | root `npm run dev` / `docker compose up` |

## Quick start

```bash
# from the project root
npm install                 # installs concurrently (the dev runner)
npm run install:all         # installs backend + frontend deps
npm run dev                 # starts backend (:4000) and frontend (:5173) together
```

Then open http://localhost:5173 and sign in with a demo account:

| Role     | Email                  | Password     |
| -------- | ---------------------- | ------------ |
| Borrower | borrower@fsvlab.test   | password123  |
| Lender   | lender@fsvlab.test     | password123  |
| Admin    | admin@fsvlab.test      | password123  |

### Try the full lifecycle

1. Sign in as **borrower**, open the **Trade Desk**, place a Borrow order
   (e.g. 10 Cr, 7.5%, overnight). You'll get back a trade id and on-chain hash.
2. Switch to **Portfolio** — the position shows as `PENDING`.
3. Sign in as **admin** in another browser/incognito; on Portfolio, click
   **Settle ready leg** → status flips to `ACTIVE` and the collateral locks.
4. Click **Settle forward leg** → status `SETTLED`, collateral releases.

The Portfolio updates live via WebSocket as these events fire.

## Running each layer alone

```bash
cd backend  && npm install && npm test && npm run dev   # :4000, math tests pass
cd frontend && npm install && npm run dev               # :5173
```

## Turning on real blockchain (Step 6–7)

1. Stand up a Hyperledger Fabric v2.5 test network with CouchDB and deploy the
   chaincode in `chaincode/` — see `docs/DEPLOYMENT.md`.
2. In `backend/.env`, set `LEDGER=fabric` and the `FABRIC_*` connection vars.
3. Install the SDK in the backend: `npm i @hyperledger/fabric-gateway @grpc/grpc-js`
   and complete the connection in `ledger/FabricLedger.ts`.

No route or UI code changes — the backend depends only on the `LedgerClient`
interface, so swapping mock → Fabric is transparent.

## Run with Docker (Step 10)

```bash
docker compose up --build
# frontend on http://localhost:5173, backend on http://localhost:4000
```

## Project layout

```
fsv-platform/
├── package.json            root dev runner (concurrently)
├── docker-compose.yml
├── backend/
│   └── src/
│       ├── server.ts        wires everything together
│       ├── db/              SQLite schema + seed
│       ├── auth/            JWT + role guards
│       ├── engine/          repo math (haircut, ready leg, rollover) + tests
│       ├── ledger/          LedgerClient seam + MockLedger + FabricLedger
│       ├── routes/          auth, engine, trades, portfolio
│       └── services/        WebSocket event bus
├── frontend/
│   └── src/
│       ├── App.tsx          auth gate + nav + order wiring
│       ├── lib/api.ts       typed backend client
│       ├── context/         AuthContext
│       ├── pages/           Login, Portfolio
│       ├── components/      TradeDesk (Screen 6)
│       └── engine/          shared copy of the math core
└── chaincode/               Hyperledger Fabric v2.5 (Go) — 12 functions
```

## Verified

- Backend engine tests reproduce the ARCL FAQ examples exactly.
- An end-to-end lifecycle test (login → order → ready leg → forward leg, with
  collateral lock/release and limit accounting) passes against real SQLite.
- All TypeScript type-checks under `--strict`.
