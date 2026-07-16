# FSV Lab — Complete Setup Guide
## Every Terminal Command + Every VS Code Action, In Order

---

## BEFORE YOU START — Install These Once on Your Computer

These are tools you only install once. If you already have them, skip ahead.

### 1. Install Node.js (v20 LTS)
Download from: https://nodejs.org  
Choose "LTS" version. Run the installer. When done, verify:
```
node --version     → should show v20.x.x
npm --version      → should show 10.x.x
```

### 2. Install Visual Studio Code
Download from: https://code.visualstudio.com  
Install as normal. Open it once to confirm it works.

### 3. Install VS Code Extensions (do this inside VS Code)
Open VS Code → press Ctrl+Shift+X (or Cmd+Shift+X on Mac) → search and install:
- **ESLint** by Microsoft
- **Prettier** by Prettier
- **Tailwind CSS IntelliSense** by Tailwind Labs
- **TypeScript Vue Plugin** (optional, helps with types)
- **REST Client** by Huachao Mao (lets you test API calls inside VS Code)

### 4. Install Go (only needed for the blockchain chaincode later)
Download from: https://go.dev/dl  
Choose the installer for your OS. After installing:
```
go version     → should show go1.21.x or higher
```

### 5. Install Docker Desktop (only needed for blockchain later)
Download from: https://www.docker.com/products/docker-desktop  
Install and open it. Make sure the whale icon appears in your system tray.

---

## PART A — GET THE PROJECT FILES INTO VS CODE

### Step A1 — Download the project zip
Download the file `fsv-platform-complete.zip` that was shared with you.

### Step A2 — Extract it to a folder you can find
Right-click the zip → Extract All (Windows) or double-click (Mac).  
Choose a location like:
- Windows: `C:\Projects\fsv-platform`
- Mac/Linux: `~/Projects/fsv-platform`

After extracting you should see this folder structure inside:
```
fsv-platform/
├── package.json
├── docker-compose.yml
├── README.md
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── src/
│       ├── server.ts
│       ├── auth/index.ts
│       ├── db/index.ts
│       ├── engine/repoEngine.ts
│       ├── engine/repoEngine.test.ts
│       ├── ledger/LedgerClient.ts
│       ├── ledger/MockLedger.ts
│       ├── ledger/FabricLedger.ts
│       ├── ledger/index.ts
│       ├── routes/auth.ts
│       ├── routes/engine.ts
│       ├── routes/trades.ts
│       ├── routes/portfolio.ts
│       └── services/events.ts
├── frontend/
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── vite-env.d.ts
│       ├── lib/api.ts
│       ├── context/AuthContext.tsx
│       ├── components/TradeDesk.tsx
│       ├── pages/Login.tsx
│       └── pages/Portfolio.tsx
└── chaincode/
    ├── go.mod
    ├── main.go
    └── repo/
        ├── models.go
        ├── repo_contract.go
        └── repo_functions.go
```

### Step A3 — Open the project in VS Code
Two ways to do this:

**Option 1 (easiest):** Drag the `fsv-platform` folder and drop it onto the VS Code icon.

**Option 2 (menu):** Open VS Code → File → Open Folder → select `fsv-platform` → click Select Folder.

You should now see the full folder tree in the left panel (Explorer).  
If VS Code asks "Do you trust the authors of the files in this folder?" → click **Yes, I trust the authors**.

---

## PART B — OPEN THE TERMINAL INSIDE VS CODE

All commands from this point go into the VS Code terminal (not Windows CMD or Mac Terminal).

### Step B1 — Open the integrated terminal
Press `` Ctrl+` `` (backtick key, top-left of keyboard, same key as ~)  
Or: Terminal menu → New Terminal

The terminal opens at the bottom. It should show your project folder path like:
```
PS C:\Projects\fsv-platform>     (Windows PowerShell)
~/Projects/fsv-platform $        (Mac/Linux)
```

If it shows a different folder, run:
```
cd C:\Projects\fsv-platform      (Windows)
cd ~/Projects/fsv-platform       (Mac/Linux)
```

---

## PART C — STEP 1: UNDERSTAND THE STRUCTURE (read only, no commands)

Open these three files in VS Code by clicking them in the Explorer panel on the left.  
Read each one to understand what it does before running anything.

| Open this file | What to notice |
|---|---|
| `backend/src/server.ts` | This starts the backend. It connects auth, database, and routes. |
| `frontend/src/App.tsx` | This is the React shell. It handles login, navigation, and sends orders to the backend. |
| `frontend/src/lib/api.ts` | This is how the frontend calls the backend. Every API call is defined here. |
| `backend/src/ledger/LedgerClient.ts` | This is the interface between backend and blockchain. |

---

## PART D — STEP 2: CREATE THE ENVIRONMENT FILES

The project needs `.env` files to know things like port numbers and secret keys.  
These are not included in the zip (intentionally — never commit secrets).

### Step D1 — Create the backend .env file
In VS Code Explorer, right-click the `backend` folder → New File → name it `.env`  
Then paste this content exactly:
```
PORT=4000
JWT_SECRET=fsv-lab-dev-secret-2026
LEDGER=mock
DB_PATH=./fsvlab.db
```

### Step D2 — Create the frontend .env file
Right-click the `frontend` folder → New File → name it `.env`  
Paste:
```
VITE_API_URL=http://localhost:4000
```

### Step D3 — Save both files
Press Ctrl+S (Cmd+S on Mac). VS Code shows a dot on the tab when unsaved.

---

## PART E — STEP 2: INSTALL DEPENDENCIES

This is where npm downloads all the libraries the code needs. You need internet for this.

### Step E1 — Install root dependencies (the dev runner)
In the VS Code terminal, make sure you are in the `fsv-platform` folder, then run:
```
npm install
```
Wait for it to finish. You'll see a progress bar and then a summary like "added 23 packages".

### Step E2 — Install backend dependencies
```
cd backend
npm install
```
This downloads about 15 packages: Express, SQLite, bcrypt, JWT, WebSocket, TypeScript, etc.  
Wait for it to finish (may take 1–2 minutes).

### Step E3 — Run the backend tests (prove the math is correct)
```
npm test
```
You should see exactly this output:
```
  ok  haircut: eligible borrow value matches ARCL example
  ok  ready leg: 100cr @8% overnight matches ARCL example
  ok  rollover: net obligation matches ARCL example
  ok  validation: rejects haircut >= 1
  ok  validation: rejects non-positive tenor

5 checks passed.
```
If you see this: the math engine is working correctly and all ARCL formulas are verified.  
If you see errors: check that Node.js v20 is installed and you are in the `backend` folder.

### Step E4 — Install frontend dependencies
Open a second terminal: Terminal menu → New Terminal (or click the + icon in the terminal panel)  
In the new terminal:
```
cd frontend
npm install
```
This downloads React, Vite, Tailwind, TypeScript, and related packages (~150 packages total).

---

## PART F — STEP 2: START EACH LAYER AND VERIFY IT WORKS

### Step F1 — Start the backend
In the terminal that's inside the `backend` folder:
```
npm run dev
```
You should see:
```
[ledger] using MockLedger (in-process chaincode simulation)
FSV Lab backend on http://localhost:4000
  health   GET  /health
  login    POST /api/auth/login
  orders   POST /api/trades/orders
  ws       ws://localhost:4000/ws
Demo logins (password: password123):
  borrower@fsvlab.test · lender@fsvlab.test · admin@fsvlab.test
```
The backend is now running. Leave this terminal open. It must stay running.

### Step F2 — Test the backend is alive
Open a third terminal (or use a browser). Type:
```
curl http://localhost:4000/health
```
Or just open http://localhost:4000/health in your browser.  
You should see: `{"status":"ok","service":"fsv-lab-backend","time":"..."}`

### Step F3 — Start the frontend
In the terminal that's inside the `frontend` folder:
```
npm run dev
```
You should see:
```
  VITE v5.x.x  ready in 300 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```
The frontend is now running. Leave this terminal open too.

### Step F4 — Open the app in your browser
Go to: http://localhost:5173  
You should see the FSV Lab login screen with:
- An email field (pre-filled with borrower@fsvlab.test)
- A password field
- Demo account quick-select buttons

If the page does not load: check that the frontend terminal says "ready" and there are no red errors.

---

## PART G — STEP 3: THE FRONTEND IS ALREADY WIRED TO THE BACKEND

This step was already done for you. Here is where to see it in VS Code:

### Step G1 — Open frontend/src/lib/api.ts
Click it in the Explorer. Look at line 1–10:
```typescript
const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
```
This reads your `.env` file to know where the backend is. Every API call (login, placeOrder, portfolio) is defined in this file.

### Step G2 — Open frontend/src/App.tsx
Look at the `handleOrder` function (around line 20–35):
```typescript
const handleOrder = async (payload: RepoOrderPayload): Promise<OrderResult> => {
  const r = await api.placeOrder({ ... });
  return { ok: true, message: `Order placed · ${r.tradeId} ...` };
};
```
This is what happens when you click "Place borrow order" on the Trade Desk — it calls the backend.

### Step G3 — Verify the connection works
In the browser at http://localhost:5173:
1. Click "Borrower (HDFC Bank)" in the demo accounts section
2. Click "Sign in"
3. You should land on the Trade Desk
4. Change quantity to 10, rate to 7.50, click "Place borrow order"
5. You should see a green message: `Order placed · TRD-... · on-chain hash 0x... · status PENDING`

That green message means: frontend called backend → backend calculated math → backend wrote to SQLite → backend called the mock ledger → backend returned the trade hash. The whole pipeline is working.

---

## PART H — STEP 4: THE DATABASE IS ALREADY SET UP (SQLite)

No installation needed. SQLite is built into Node.js via the `better-sqlite3` package you already installed.

### Step H1 — After you place an order, verify it was saved
Look in the `backend` folder in VS Code Explorer. You should now see a new file: `fsvlab.db`  
This is the SQLite database. It was created automatically on first run.

### Step H2 — Inspect the database (optional but educational)
Install the VS Code extension "SQLite Viewer" by Florian Klampfer (Ctrl+Shift+X → search SQLite Viewer).  
After installing, click the `backend/fsvlab.db` file in Explorer. You'll see the tables:
- `members` — three rows (borrower, lender, admin demo accounts)
- `trades` — one row for the order you placed
- `collateral_tokens` — the seed bond position
- `audit_log` — login and order events

### Step H3 — Understand what goes where
The database stores data for the UI to read quickly.  
The ledger (MockLedger now, Fabric later) stores the immutable on-chain record.  
Both hold the same trade, for different reasons. This is the same approach Broadridge DLR uses.

---

## PART I — STEP 5: LOGIN AND ROLES ARE ALREADY WORKING

### Step I1 — See the auth code in VS Code
Open `backend/src/auth/index.ts`. This file:
- Signs JWT tokens when someone logs in (line: `signToken`)
- Verifies tokens on protected routes (line: `requireAuth`)
- Checks roles (line: `requireRole`)

### Step I2 — See how routes are protected
Open `backend/src/routes/trades.ts`. Look at this line near the top of each route:
```typescript
tradesRouter.post("/orders", requireAuth, async (req, res) => {
```
`requireAuth` means: if there is no valid JWT token in the request, reject it with 401 Unauthorized.

### Step I3 — Try placing an order without logging in (to see the protection)
Open a new terminal and run:
```
curl -X POST http://localhost:4000/api/trades/orders -H "Content-Type: application/json" -d "{}"
```
You should get: `{"error":"missing or malformed Authorization header"}`  
That proves the auth guard is working.

### Step I4 — Try the full lifecycle with different roles
1. Log in as **borrower@fsvlab.test** → place a borrow order → go to Portfolio → see it as PENDING
2. Open a new browser tab / incognito window → go to http://localhost:5173
3. Log in as **admin@fsvlab.test**
4. Go to Portfolio → see the same trade
5. Click "Settle ready leg" → the trade becomes ACTIVE
6. Click "Settle forward leg" → the trade becomes SETTLED
7. Switch back to the borrower tab → Portfolio refreshes automatically (WebSocket)

The settlement buttons only appear for ADMIN and CLEARING_MEMBER roles. If you're logged in as a borrower, you can see trades but cannot settle them.

---

## PART J — STEP 6 ONWARD: THE BLOCKCHAIN (do this after the app is working)

Do Steps A through I first and confirm the full trade lifecycle works. Then come back here.

### Step J1 — What you have right now
The backend is using `MockLedger` — it runs the same chaincode logic in memory, without needing Fabric. The trade hashes it generates (like `0x3f2a1b...`) are local random IDs, not real blockchain hashes. But the state machine is identical: PENDING → ACTIVE → SETTLED, collateral locks and releases correctly.

### Step J2 — What changes when you add Fabric
Only one thing changes in the backend: which implementation of `LedgerClient` is used. All your routes, auth, and database code stay exactly the same. To see this, open `backend/src/ledger/index.ts`:
```typescript
if (process.env.LEDGER === "fabric") {
  instance = new FabricLedger();   // real blockchain
} else {
  instance = new MockLedger();     // in-process simulation
}
```
That single environment variable switches it.

### Step J3 — Install Hyperledger Fabric test network
Open a terminal and create a folder for Fabric outside your project:
```
mkdir -p ~/fabric-samples
cd ~/fabric-samples
curl -sSL https://bit.ly/2ysbOFE | bash -s
```
Wait for Docker to pull all the Fabric images (large download, 2–5 GB, takes time).

### Step J4 — Start the Fabric test network
```
cd ~/fabric-samples/test-network
./network.sh up createChannel -c repochannel -ca -s couchdb
```
When it's done you should see: "Channel 'repochannel' joined"

### Step J5 — Deploy your chaincode
From your project root:
```
cd ~/fabric-samples/test-network
./network.sh deployCC -ccn repo -ccp ~/Projects/fsv-platform/chaincode -ccl go
```
When done you'll see: "Chaincode definition committed on channel 'repochannel'"

### Step J6 — Switch the backend to use real Fabric
Open `backend/.env` in VS Code and change one line:
```
LEDGER=fabric
```
Add the Fabric connection details (from your test network):
```
FABRIC_PEER_ENDPOINT=localhost:7051
FABRIC_CHANNEL=repochannel
FABRIC_CHAINCODE=repo
```
Then install the Fabric SDK in the backend terminal:
```
cd backend
npm install @hyperledger/fabric-gateway @grpc/grpc-js
```
Then complete the `connect()` call in `backend/src/ledger/FabricLedger.ts` using the certificate files the test network generated in `~/fabric-samples/test-network/organizations/`.

---

## PART K — STEP 7, 8: WEBSOCKET EVENTS ARE ALREADY WIRED

### Step K1 — See how events fire
Open `backend/src/routes/trades.ts`. After a trade is created (line ~107):
```typescript
emit("TradeCreated", { tradeId, tradeHash, borrowerDID, lenderDID });
```
This broadcasts to all connected browsers immediately.

### Step K2 — See how the Portfolio listens
Open `frontend/src/pages/Portfolio.tsx`. Look for the WebSocket block (around line 25–35):
```typescript
const ws = new WebSocket(`${base}/ws`);
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (["TradeCreated","ReadyLegSettled","TradeSettled"].includes(msg.type)) load();
};
```
When an event arrives, it re-fetches the portfolio. This is why the borrower's Portfolio page updates when the admin settles a trade in another browser — no page refresh needed.

---

## PART L — STEP 9: ADDING MORE SCREENS (the repeating pattern)

Every screen in the spec follows the same 3-file pattern. Here's how to add Screen 8 (Settlement Queue) as an example. Follow these exact steps.

### Step L1 — Create the backend route
In VS Code Explorer, right-click `backend/src/routes` → New File → `settlement.ts`  
Paste:
```typescript
import { Router } from "express";
import { db } from "../db/index.js";
import { requireAuth, type AuthedRequest } from "../auth/index.js";

export const settlementRouter = Router();

settlementRouter.get("/queue", requireAuth, (req: AuthedRequest, res) => {
  const trades = db.prepare(
    `SELECT * FROM trades WHERE status IN ('PENDING','ACTIVE')
     ORDER BY maturity_date ASC`
  ).all();
  res.json({ queue: trades });
});
```

### Step L2 — Register the route in server.ts
Open `backend/src/server.ts`. Add two lines:
```typescript
// After the other import lines at the top:
import { settlementRouter } from "./routes/settlement.js";

// After the other app.use() lines:
app.use("/api/settlement", settlementRouter);
```

### Step L3 — Add it to the frontend api.ts
Open `frontend/src/lib/api.ts`. Add inside the `api` object:
```typescript
settlementQueue: () => request<{ queue: Trade[] }>("/api/settlement/queue"),
```

### Step L4 — Create the frontend page
Right-click `frontend/src/pages` → New File → `SettlementQueue.tsx`  
Build it the same way Portfolio.tsx is built — call `api.settlementQueue()` on load.

### Step L5 — Add it to the nav in App.tsx
Open `frontend/src/App.tsx`. Add `"settlement"` to the `Tab` type and add a `<NavBtn>` for it.

That same five-step pattern works for all 20 screens.

---

## PART M — STEP 10: RUN THE FULL STACK WITH ONE COMMAND

### Option 1 — Concurrently (simplest, for development)
In VS Code terminal at the project root (`fsv-platform` folder):
```
npm run dev
```
This starts backend (port 4000) and frontend (port 5173) together in one terminal, with coloured output labels so you know which line came from which service.

### Option 2 — Docker Compose (for production-like environment)
Make sure Docker Desktop is running, then in the project root:
```
docker compose up --build
```
This builds the Docker images and starts both services. The app is available at:
- Frontend: http://localhost:5173
- Backend:  http://localhost:4000

To stop: Ctrl+C or `docker compose down`

---

## QUICK REFERENCE — ALL TERMINAL COMMANDS IN ORDER

Copy-paste this entire block to set up from scratch on a new machine:

```bash
# 1. Go into the project folder
cd ~/Projects/fsv-platform

# 2. Install root dev runner
npm install

# 3. Install and test backend
cd backend
npm install
npm test
# → 5 checks passed

# 4. Start the backend (leave running, open new terminal)
npm run dev
# → FSV Lab backend on http://localhost:4000

# 5. In a new terminal: install and start frontend
cd ../frontend
npm install
npm run dev
# → Local: http://localhost:5173

# 6. Open the app
# http://localhost:5173 in your browser
```

---

## QUICK REFERENCE — VS CODE FILE MAP

| Purpose | Open this file in VS Code |
|---|---|
| Backend entry point | `backend/src/server.ts` |
| Database schema | `backend/src/db/index.ts` |
| JWT auth | `backend/src/auth/index.ts` |
| Math engine | `backend/src/engine/repoEngine.ts` |
| Math engine tests | `backend/src/engine/repoEngine.test.ts` |
| Order placement route | `backend/src/routes/trades.ts` |
| Portfolio route | `backend/src/routes/portfolio.ts` |
| Ledger switch | `backend/src/ledger/index.ts` |
| Fabric adapter (off) | `backend/src/ledger/FabricLedger.ts` |
| Mock ledger (on) | `backend/src/ledger/MockLedger.ts` |
| WebSocket events | `backend/src/services/events.ts` |
| Frontend entry | `frontend/src/main.tsx` |
| App shell & routing | `frontend/src/App.tsx` |
| API client | `frontend/src/lib/api.ts` |
| Auth context | `frontend/src/context/AuthContext.tsx` |
| Login page | `frontend/src/pages/Login.tsx` |
| Portfolio page | `frontend/src/pages/Portfolio.tsx` |
| Trade Desk (Screen 6) | `frontend/src/components/TradeDesk.tsx` |
| Blockchain chaincode | `chaincode/repo/repo_contract.go` |

---

## WHAT EACH TERMINAL SHOULD SHOW WHEN EVERYTHING IS WORKING

**Terminal 1 (backend):**
```
[ledger] using MockLedger (in-process chaincode simulation)
FSV Lab backend on http://localhost:4000
```

**Terminal 2 (frontend):**
```
  VITE v5.x.x  ready in 300 ms
  ➜  Local:   http://localhost:5173/
```

**Browser at http://localhost:5173:**
```
FSV Lab login screen with demo account buttons
```

**After logging in and placing an order:**
```
Order placed · TRD-1234567-abc · on-chain hash 0x3f2a1b... · status PENDING
```

If you see all four of these, the full merge is working.
