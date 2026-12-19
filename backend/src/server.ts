import http from "node:http";
import express from "express";
import cors from "cors";
import { initDb, initSchema, seedDemoData } from "./db/index.js";
import { initKycSchema } from "./db/kycSchema.js";
import { initLedgerSchema } from "./db/ledgerSchema.js";
import { initAuthSchema, pruneRefreshTokens } from "./db/authSchema.js";
import { attachWebSocket } from "./services/events.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/auth.js";
import { engineRouter } from "./routes/engine.js";
import { tradesRouter } from "./routes/trades.js";
import { portfolioRouter } from "./routes/portfolio.js";
import { kycRouter } from "./routes/kyc.js";
import { riskRouter } from "./routes/risk.js";
import { explorerRouter } from "./routes/explorer.js";
import { auditRouter } from "./routes/auditLog.js";
import { reportsRouter } from "./routes/reports.js";
import { notificationsRouter } from "./routes/notifications.js";

(async () => {
  await initDb();
  initSchema();
  initKycSchema();
  initLedgerSchema();
  initAuthSchema();
  pruneRefreshTokens();
  seedDemoData();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "15mb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "fsv-lab-backend", time: new Date().toISOString() });
  });

  app.use("/api/auth",          authRouter);
  app.use("/api/engine",        engineRouter);
  app.use("/api/trades",        tradesRouter);
  app.use("/api/portfolio",     portfolioRouter);
  app.use("/api/kyc",           kycRouter);
  app.use("/api/risk",          riskRouter);
  app.use("/api/explorer",      explorerRouter);
  app.use("/api/audit",         auditRouter);
  app.use("/api/reports",       reportsRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use(errorHandler);

  const PORT = Number(process.env.PORT ?? 4000);
  const server = http.createServer(app);
  attachWebSocket(server);

  server.listen(PORT, () => {
    console.log(`Repo Tokenization backend on http://localhost:${PORT}`);
    console.log("All 20 screens active. Demo: borrower@repotoken.test · lender@repotoken.test · admin@repotoken.test");
  });
})();

