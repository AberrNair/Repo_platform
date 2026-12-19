const initSqlJs = require("sql.js");
const fs = require("fs");
const crypto = require("crypto");

const DB_PATH = "repotoken.db";

function readyLeg(faceValue, rate, tenor) {
  return Math.round(faceValue / (1 + rate * tenor / 365));
}

function newId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
}

const NOW = new Date().toISOString();
const future = (d) => new Date(Date.now() + d * 86400000).toISOString();

// [borrowerDid, lenderDid, basket, isin, faceCr, rate, tenor, cycle, haircut]
const REQUESTS = [
  ["did:repo:CAVLR-002",   "did:repo:ASTER-007",  "PSBFIAAA", "INX100M00123", 15, 0.0715, 1, "T+0", 0.075],
  ["did:repo:NRTHG-003",  "did:repo:HRBLN-008", "NBHFCAAA", "INX100N00134", 12, 0.0735, 3, "T+0", 0.10],
  ["did:repo:BLUPR-004",   "did:repo:VNTGE-009",    "CORPAA+",  "INX100P00145", 20, 0.0740, 1, "T+0", 0.20],
  ["did:repo:SENTL-005", "did:repo:CNTNL-010",    "CPA1+",    "INX100Q00156",  8, 0.0705, 1, "T+0", 0.05],
  ["did:repo:MERID-001",    "did:repo:ASTER-007",  "PSBFIAA+", "INX100R00167", 18, 0.0730, 7, "T+1", 0.15],
  ["did:repo:CAVLR-002",   "did:repo:HRBLN-008", "CORPAAA",  "INX100S00178", 25, 0.0725, 1, "T+0", 0.10],
  ["did:repo:NRTHG-003",  "did:repo:VNTGE-009",    "CPA1+",    "INX100T00189", 10, 0.0705, 1, "T+0", 0.05],
  ["did:repo:BLUPR-004",   "did:repo:CNTNL-010",    "NBHFCAAA", "INX100U00190", 14, 0.0735, 2, "T+0", 0.10],
];

initSqlJs().then(SQL => {
  const buf = fs.readFileSync(DB_PATH);
  const db = new SQL.Database(buf);

  let added = 0;
  for (const [borrowerDid, lenderDid, basket, isin, faceCr, rate, tenor, cycle, haircut] of REQUESTS) {
    const faceValue = faceCr * 10000000;
    const rl = readyLeg(faceValue, rate, tenor);
    const marketValue = Math.round(faceValue * 1.01);
    const eligibleValue = Math.round(marketValue * (1 - haircut));
    const tokenId = newId("TOK-MKT");
    const tradeId = newId("TRD-MKT");
    const hash = "0x" + crypto.randomBytes(16).toString("hex");
    const rating = basket.includes("AAA") ? "AAA" : basket.includes("AA+") ? "AA+" : "A1+";

    db.run(
      `INSERT INTO collateral_tokens
        (token_id, owner_did, isin, quantity, market_value, haircut_rate, eligible_value, basket_code, rating, status, created_at, last_updated)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [tokenId, borrowerDid, isin, faceValue, marketValue, haircut, eligibleValue, basket, rating, "AVAILABLE", NOW, NOW]
    );

    db.run(
      `INSERT INTO trades
        (trade_id, trade_hash, borrower_did, lender_did, collateral_isin, collateral_token,
         face_value, ready_leg_value, repo_rate, tenor, trade_date, maturity_date,
         settlement_cycle, status, side, basket_code, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'PENDING', 'BORROW', ?, ?)`,
      [tradeId, hash, borrowerDid, lenderDid, isin, tokenId, faceValue, rl, rate, tenor, NOW, future(tenor), cycle, basket, NOW]
    );

    db.run(
      `INSERT INTO audit_log (actor_did, action, detail, created_at) VALUES (?,?,?,?)`,
      [borrowerDid, "ORDER_PLACED", JSON.stringify({ tradeId, faceValue, basketCode: basket }), NOW]
    );

    added++;
  }

  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
  console.log(`Added ${added} new borrower requests to the marketplace, each with its own available collateral token.`);
});

