import initSqlJs from "sql.js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import bcrypt from "bcryptjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH ?? join(__dirname, "..", "..", "repotoken.db");

let _db: any = null;

function save(): void {
  if (!_db) return;
  writeFileSync(DB_PATH, Buffer.from(_db.export()));
}

function esc(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
}

function bind(sql: string, params: unknown[]): string {
  let i = 0;
  return sql.replace(/\?/g, () => esc(params[i++]));
}

class Statement {
  constructor(private sql: string) {}
  run(...args: unknown[]): void {
    const params = this._flatten(args);
    _db.run(bind(this.sql, params));
    save();
  }
  get(...args: unknown[]): Record<string, unknown> | undefined {
    const params = this._flatten(args);
    const result = _db.exec(bind(this.sql, params));
    if (!result.length || !result[0].values.length) return undefined;
    const { columns, values } = result[0];
    return Object.fromEntries(columns.map((c: string, i: number) => [c, values[0][i]]));
  }
  all(...args: unknown[]): Record<string, unknown>[] {
    const params = this._flatten(args);
    const result = _db.exec(bind(this.sql, params));
    if (!result.length) return [];
    const { columns, values } = result[0];
    return values.map((row: unknown[]) =>
      Object.fromEntries(columns.map((c: string, i: number) => [c, row[i]])));
  }
  private _flatten(args: unknown[]): unknown[] {
    if (args.length === 1 && args[0] !== null && typeof args[0] === "object" && !Array.isArray(args[0])) {
      return Object.values(args[0] as Record<string, unknown>);
    }
    return args;
  }
}

class Db {
  prepare(sql: string): Statement { return new Statement(sql); }
  exec(sql: string): void { _db.run(sql); save(); }
  pragma(_: string): void {}
  transaction<T extends (...a: any[]) => any>(fn: T): T {
    return ((...args: any[]) => {
      const result = fn(...args);
      save();
      return result;
    }) as unknown as T;
  }
}

export const db = new Db();

export async function initDb(): Promise<void> {
  const SQL = await initSqlJs();
  if (existsSync(DB_PATH)) {
    _db = new SQL.Database(readFileSync(DB_PATH));
  } else {
    _db = new SQL.Database();
  }
  console.log("[db] SQLite ready:", existsSync(DB_PATH) ? "loaded from disk" : "new database");
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS members (
      did              TEXT PRIMARY KEY,
      entity_name      TEXT NOT NULL,
      email            TEXT NOT NULL UNIQUE,
      password_hash    TEXT NOT NULL,
      member_type      TEXT NOT NULL,
      role             TEXT NOT NULL,
      credit_limit     INTEGER NOT NULL DEFAULT 0,
      borrowing_limit  INTEGER NOT NULL DEFAULT 0,
      lending_capacity INTEGER NOT NULL DEFAULT 0,
      active           INTEGER NOT NULL DEFAULT 1,
      created_at       TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collateral_tokens (
      token_id        TEXT PRIMARY KEY,
      owner_did       TEXT NOT NULL,
      custodian_did   TEXT,
      isin            TEXT NOT NULL,
      quantity        INTEGER NOT NULL,
      market_value    INTEGER NOT NULL,
      haircut_rate    REAL NOT NULL,
      eligible_value  INTEGER NOT NULL,
      basket_code     TEXT NOT NULL,
      rating          TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'AVAILABLE',
      locked_to_trade TEXT,
      created_at      TEXT NOT NULL,
      last_updated    TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS trades (
      trade_id             TEXT PRIMARY KEY,
      trade_hash           TEXT,
      borrower_did         TEXT NOT NULL,
      lender_did           TEXT NOT NULL,
      collateral_isin      TEXT NOT NULL,
      collateral_token     TEXT,
      face_value           INTEGER NOT NULL,
      ready_leg_value      INTEGER NOT NULL,
      repo_rate            REAL NOT NULL,
      tenor                INTEGER NOT NULL,
      trade_date           TEXT NOT NULL,
      maturity_date        TEXT NOT NULL,
      settlement_cycle     TEXT NOT NULL,
      status               TEXT NOT NULL DEFAULT 'PENDING',
      ready_leg_bank_ref   TEXT,
      forward_leg_bank_ref TEXT,
      cbdc_settlement_hash_ready   TEXT,
      cbdc_settlement_hash_forward TEXT,
      side                 TEXT NOT NULL,
      basket_code          TEXT NOT NULL,
      created_at           TEXT NOT NULL,
      settled_at           TEXT
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_did  TEXT,
      action     TEXT NOT NULL,
      detail     TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migration for pre-existing databases that predate custodian_did.
  // Fresh installs already have the column from CREATE TABLE above, so this
  // ALTER throws (harmlessly, caught) on a fresh DB and succeeds once on an old one.
  try { db.exec(`ALTER TABLE collateral_tokens ADD COLUMN custodian_did TEXT`); } catch { /* column already exists */ }
  try { db.exec(`UPDATE collateral_tokens SET custodian_did = owner_did WHERE custodian_did IS NULL`); } catch { /* ignore */ }
  try { db.exec(`ALTER TABLE trades ADD COLUMN cbdc_settlement_hash_ready TEXT`); } catch { /* column already exists */ }
  try { db.exec(`ALTER TABLE trades ADD COLUMN cbdc_settlement_hash_forward TEXT`); } catch { /* column already exists */ }
}

export function audit(actorDid: string | null, action: string, detail: unknown): void {
  db.prepare(
    `INSERT INTO audit_log (actor_did, action, detail, created_at) VALUES (?, ?, ?, ?)`
  ).run(actorDid, action, JSON.stringify(detail ?? {}), new Date().toISOString());
}

export function seedDemoData(): void {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM members`).get();
  if (row && Number(row["n"]) > 0) return;

  const now = new Date().toISOString();
  const pw = bcrypt.hashSync("password123", 10);
  const d = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString();
  const f = (daysFromNow: number) => new Date(Date.now() + daysFromNow * 86400000).toISOString();

  // ── 10 Members — banks, NBFCs, corporate treasury, insurer, admin ──────────
  const members = [
    { did: "did:repo:MERID-001",    name: "Meridian Bank Ltd",            email: "borrower@repotoken.test",  role: "BORROWER", type: "BANK",            cl: 10000000000, bl: 4200000000, lc: 0 },
    { did: "did:repo:CAVLR-002",   name: "Cavalry Bank Ltd",            email: "borrower2@repotoken.test", role: "BORROWER", type: "BANK",            cl: 7500000000,  bl: 4100000000, lc: 0 },
    { did: "did:repo:NRTHG-003",  name: "Northgate Finance Ltd",        email: "borrower3@repotoken.test", role: "BORROWER", type: "NBFC",            cl: 5000000000,  bl: 2750000000, lc: 0 },
    { did: "did:repo:BLUPR-004",   name: "Blueprint Capital Ltd",          email: "borrower4@repotoken.test", role: "BORROWER", type: "NBFC",            cl: 4000000000,  bl: 2600000000, lc: 0 },
    { did: "did:repo:SENTL-005", name: "Sentinel Finance Ltd",      email: "borrower5@repotoken.test", role: "BORROWER", type: "NBFC",            cl: 3000000000,  bl: 2100000000, lc: 0 },
    { did: "did:repo:ASTER-007",   name: "Aster Asset Management",          email: "lender@repotoken.test",    role: "LENDER",   type: "MUTUAL_FUND",     cl: 10000000000, bl: 0, lc: 4600000000 },
    { did: "did:repo:HRBLN-008",  name: "Harbourline Funds",         email: "lender2@repotoken.test",   role: "LENDER",   type: "MUTUAL_FUND",     cl: 8000000000,  bl: 0, lc: 3800000000 },
    { did: "did:repo:VNTGE-009",     name: "Vantage Industries Ltd",  email: "lender3@repotoken.test",   role: "LENDER",   type: "CORPORATE",       cl: 6000000000,  bl: 0, lc: 3400000000 },
    { did: "did:repo:CNTNL-010",     name: "Continental Assurance",             email: "lender4@repotoken.test",   role: "LENDER",   type: "INSURANCE",       cl: 12000000000, bl: 0, lc: 7000000000 },
    { did: "did:repo:CLEAR-ADMIN",  name: "Clearing Operator", email: "admin@repotoken.test",     role: "ADMIN",    type: "CLEARING_MEMBER", cl: 0, bl: 0, lc: 0 },
  ];
  for (const m of members) {
    db.prepare(`INSERT INTO members
      (did,entity_name,email,password_hash,member_type,role,credit_limit,borrowing_limit,lending_capacity,active,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,1,?)`)
      .run(m.did, m.name, m.email, pw, m.type, m.role, m.cl, m.bl, m.lc, d(30));
  }

  // ── 12 Collateral tokens — real issuer diversity ────────────────────────────
  // cust = current custodian (title-holder). lock = trade_hash if currently pledged as active collateral.
  const tokens = [
    { id: "TOK-MERID-001", own: "did:repo:MERID-001",    isin: "INX100A00011", qty: 15000000000, mv: 15150000000, hc: 0.10,  ev: 13635000000, bkt: "CORPAAA",  rat: "AAA", st: "AVAILABLE", cust: "did:repo:MERID-001",    lock: null, desc: "Vantage Industries NCD" },
    { id: "TOK-MERID-002", own: "did:repo:MERID-001",    isin: "INX100B00022", qty: 12000000000, mv: 12120000000, hc: 0.10,  ev: 10908000000, bkt: "PSBFIAAA", rat: "AAA", st: "AVAILABLE", cust: "did:repo:MERID-001",    lock: null, desc: "Infra Finance Corp NCD" },
    { id: "TOK-MERID-003", own: "did:repo:MERID-001",    isin: "INX100C00033", qty: 10000000000, mv: 10100000000, hc: 0.10,  ev: 9090000000,  bkt: "CORPAAA",  rat: "AAA", st: "AVAILABLE", cust: "did:repo:MERID-001",    lock: null, desc: "Blueprint Infra NCD" },
    { id: "TOK-MERID-004", own: "did:repo:MERID-001",    isin: "INX100D00044", qty: 9000000000,  mv: 9090000000,  hc: 0.15,  ev: 7726500000,  bkt: "PSBFIAA+", rat: "AA+", st: "LOCKED",    cust: "did:repo:CNTNL-010",     lock: "0x4d5e6f1a2b3c4d5e6f1a2b3c4d5e6f1a", desc: "Highland Bank Bond" },
    { id: "TOK-CAVLR-001", own: "did:repo:CAVLR-002",   isin: "INX100E00055", qty: 10000000000, mv: 10100000000, hc: 0.075, ev: 9342500000,  bkt: "PSBFIAAA", rat: "AAA", st: "AVAILABLE", cust: "did:repo:CAVLR-002",   lock: null, desc: "Gridline Finance NCD" },
    { id: "TOK-CAVLR-002", own: "did:repo:CAVLR-002",   isin: "INX100F00066", qty: 8000000000,  mv: 8080000000,  hc: 0.20,  ev: 6464000000,  bkt: "CORPAA+",  rat: "AA+", st: "LOCKED",    cust: "did:repo:VNTGE-009",     lock: "0x1a2b3c4d5e6f1a2b3c4d5e6f1a2b3c4d", desc: "Ironwood Capital NCD" },
    { id: "TOK-NRTHG-001",  own: "did:repo:NRTHG-003",  isin: "INX100G00077", qty: 5000000000,  mv: 5000000000,  hc: 0.05,  ev: 4750000000,  bkt: "CPA1+",    rat: "A1+", st: "AVAILABLE", cust: "did:repo:NRTHG-003",  lock: null, desc: "Northgate Finance CP" },
    { id: "TOK-NRTHG-002",  own: "did:repo:NRTHG-003",  isin: "INX100H00088", qty: 7000000000,  mv: 7070000000,  hc: 0.10,  ev: 6363000000,  bkt: "NBHFCAAA", rat: "AAA", st: "LOCKED",    cust: "did:repo:HRBLN-008",  lock: "0x2b3c4d5e6f1a2b3c4d5e6f1a2b3c4d5e", desc: "Continental Housing NCD" },
    { id: "TOK-BLUPR-001",  own: "did:repo:BLUPR-004",   isin: "INX100J00099", qty: 8000000000,  mv: 8080000000,  hc: 0.10,  ev: 7272000000,  bkt: "NBHFCAAA", rat: "AAA", st: "AVAILABLE", cust: "did:repo:BLUPR-004",   lock: null, desc: "Blueprint Capital NCD" },
    { id: "TOK-BLUPR-002",  own: "did:repo:BLUPR-004",   isin: "INX100E00055", qty: 6000000000,  mv: 6060000000,  hc: 0.075, ev: 5605500000,  bkt: "PSBFIAAA", rat: "AAA", st: "LOCKED",    cust: "did:repo:ASTER-007",   lock: "0x3c4d5e6f1a2b3c4d5e6f1a2b3c4d5e6f", desc: "Gridline Finance NCD" },
    { id: "TOK-SENTL-001",  own: "did:repo:SENTL-005", isin: "INX100K00101", qty: 4000000000,  mv: 4040000000,  hc: 0.20,  ev: 3232000000,  bkt: "CORPAA+",  rat: "AA+", st: "AVAILABLE", cust: "did:repo:SENTL-005", lock: null, desc: "Sentinel Finance NCD" },
    { id: "TOK-SENTL-002",  own: "did:repo:SENTL-005", isin: "INX100L00112", qty: 3000000000,  mv: 3000000000,  hc: 0.05,  ev: 2850000000,  bkt: "CPA1+",    rat: "A1+", st: "LOCKED",    cust: "did:repo:VNTGE-009",     lock: "0x5e6f1a2b3c4d5e6f1a2b3c4d5e6f1a2b", desc: "Sentinel Finance CP" },
  ];
  for (const t of tokens) {
    db.prepare(`INSERT INTO collateral_tokens
      (token_id,owner_did,custodian_did,isin,quantity,market_value,haircut_rate,eligible_value,basket_code,rating,status,locked_to_trade,created_at,last_updated)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(t.id, t.own, t.cust, t.isin, t.qty, t.mv, t.hc, t.ev, t.bkt, t.rat, t.st, t.lock, d(20), now);
  }

  // ── 15 Trades — 6 settled / 5 active / 4 pending, across all borrowers+lenders ──
  const trades = [
    // SETTLED
    { id: "TRD-D-001", hash: "0xa1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4", bor: "did:repo:MERID-001",    len: "did:repo:ASTER-007",  tok: "TOK-MERID-001", fv: 500000000,  rl: 499901436, rate: 0.0720, tenor: 1, td: d(9), mat: d(8), cyc: "T+0", st: "SETTLED", bref: "CBA-SL-01", fref: "CBA-FL-01", sat: d(8), bkt: "CORPAAA" },
    { id: "TRD-D-002", hash: "0xb2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5", bor: "did:repo:CAVLR-002",   len: "did:repo:HRBLN-008", tok: "TOK-CAVLR-001", fv: 800000000,  rl: 799688907, rate: 0.0710, tenor: 2, td: d(9), mat: d(7), cyc: "T+0", st: "SETTLED", bref: "CBB-SL-02", fref: "CBB-FL-02", sat: d(7), bkt: "PSBFIAAA" },
    { id: "TRD-D-003", hash: "0xc3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6", bor: "did:repo:NRTHG-003",  len: "did:repo:VNTGE-009",    tok: "TOK-NRTHG-001",  fv: 300000000,  rl: 299942882, rate: 0.0695, tenor: 1, td: d(7), mat: d(6), cyc: "T+0", st: "SETTLED", bref: "CBC-SL-03",  fref: "CBC-FL-03",  sat: d(6), bkt: "CPA1+" },
    { id: "TRD-D-004", hash: "0xd4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1", bor: "did:repo:BLUPR-004",   len: "did:repo:CNTNL-010",    tok: "TOK-BLUPR-001",  fv: 600000000,  rl: 599642700, rate: 0.0725, tenor: 3, td: d(8), mat: d(5), cyc: "T+1", st: "SETTLED", bref: "CBA-SL-04",  fref: "CBA-FL-04",  sat: d(5), bkt: "NBHFCAAA" },
    { id: "TRD-D-005", hash: "0xe5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2", bor: "did:repo:SENTL-005", len: "did:repo:ASTER-007",  tok: "TOK-SENTL-001",  fv: 200000000,  rl: 199959461, rate: 0.0740, tenor: 1, td: d(5), mat: d(4), cyc: "T+0", st: "SETTLED", bref: "CBB-SL-05", fref: "CBB-FL-05", sat: d(4), bkt: "CORPAA+" },
    { id: "TRD-D-006", hash: "0xf6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3", bor: "did:repo:MERID-001",    len: "did:repo:CNTNL-010",    tok: "TOK-MERID-001", fv: 1000000000, rl: 999608368, rate: 0.0715, tenor: 2, td: d(5), mat: d(3), cyc: "T+0", st: "SETTLED", bref: "CBA-SL-06",  fref: "CBA-FL-06",  sat: d(3), bkt: "CORPAAA" },
    // ACTIVE
    { id: "TRD-D-007", hash: "0x1a2b3c4d5e6f1a2b3c4d5e6f1a2b3c4d", bor: "did:repo:CAVLR-002",   len: "did:repo:VNTGE-009",    tok: "TOK-CAVLR-002", fv: 450000000, rl: 449370247, rate: 0.0730, tenor: 7,  td: d(2), mat: f(5),  cyc: "T+0", st: "ACTIVE", bref: "CBC-SL-07",  fref: null, sat: null, bkt: "CORPAA+" },
    { id: "TRD-D-008", hash: "0x2b3c4d5e6f1a2b3c4d5e6f1a2b3c4d5e", bor: "did:repo:NRTHG-003",  len: "did:repo:HRBLN-008", tok: "TOK-NRTHG-002",  fv: 350000000, rl: 349033431, rate: 0.0720, tenor: 14, td: d(2), mat: f(12), cyc: "T+0", st: "ACTIVE", bref: "CBB-SL-08", fref: null, sat: null, bkt: "NBHFCAAA" },
    { id: "TRD-D-009", hash: "0x3c4d5e6f1a2b3c4d5e6f1a2b3c4d5e6f", bor: "did:repo:BLUPR-004",   len: "did:repo:ASTER-007",  tok: "TOK-BLUPR-002",  fv: 550000000, rl: 549681301, rate: 0.0705, tenor: 3,  td: d(2), mat: f(1),  cyc: "T+1", st: "ACTIVE", bref: "CBA-SL-09",  fref: null, sat: null, bkt: "PSBFIAAA" },
    { id: "TRD-D-010", hash: "0x4d5e6f1a2b3c4d5e6f1a2b3c4d5e6f1a", bor: "did:repo:MERID-001",    len: "did:repo:CNTNL-010",    tok: "TOK-MERID-004", fv: 700000000, rl: 695771233, rate: 0.0735, tenor: 30, td: d(3), mat: f(27), cyc: "T+0", st: "ACTIVE", bref: "CBC-SL-10",  fref: null, sat: null, bkt: "PSBFIAA+" },
    { id: "TRD-D-011", hash: "0x5e6f1a2b3c4d5e6f1a2b3c4d5e6f1a2b", bor: "did:repo:SENTL-005", len: "did:repo:VNTGE-009",    tok: "TOK-SENTL-002",  fv: 150000000, rl: 149971644, rate: 0.0690, tenor: 1,  td: now,  mat: f(1),  cyc: "T+0", st: "ACTIVE", bref: "CBB-SL-11", fref: null, sat: null, bkt: "CPA1+" },
    // PENDING
    { id: "TRD-D-012", hash: "0x6f1a2b3c4d5e6f1a2b3c4d5e6f1a2b3c", bor: "did:repo:MERID-001",    len: "did:repo:ASTER-007",  tok: "TOK-MERID-001", fv: 250000000, rl: 249950341, rate: 0.0725, tenor: 1, td: now, mat: f(1), cyc: "T+0", st: "PENDING", bref: null, fref: null, sat: null, bkt: "CORPAAA" },
    { id: "TRD-D-013", hash: "0x7a2b3c4d5e6f7a2b3c4d5e6f7a2b3c4d", bor: "did:repo:CAVLR-002",   len: "did:repo:HRBLN-008", tok: "TOK-CAVLR-001", fv: 400000000, rl: 399843288, rate: 0.0715, tenor: 2, td: now, mat: f(2), cyc: "T+0", st: "PENDING", bref: null, fref: null, sat: null, bkt: "PSBFIAAA" },
    { id: "TRD-D-014", hash: "0x8b3c4d5e6f7a8b3c4d5e6f7a8b3c4d5e", bor: "did:repo:NRTHG-003",  len: "did:repo:VNTGE-009",    tok: "TOK-NRTHG-001",  fv: 180000000, rl: 179965479, rate: 0.0700, tenor: 1, td: now, mat: f(1), cyc: "T+0", st: "PENDING", bref: null, fref: null, sat: null, bkt: "CPA1+" },
    { id: "TRD-D-015", hash: "0x9c4d5e6f7a8b9c4d5e6f7a8b9c4d5e6f", bor: "did:repo:BLUPR-004",   len: "did:repo:CNTNL-010",    tok: "TOK-BLUPR-001",  fv: 320000000, rl: 319564274, rate: 0.0710, tenor: 7, td: now, mat: f(7), cyc: "T+0", st: "PENDING", bref: null, fref: null, sat: null, bkt: "NBHFCAAA" },
  ];

  for (const t of trades) {
    const tok = tokens.find(x => x.id === t.tok)!;
    db.prepare(`INSERT INTO trades
      (trade_id,trade_hash,borrower_did,lender_did,collateral_isin,collateral_token,
       face_value,ready_leg_value,repo_rate,tenor,trade_date,maturity_date,
       settlement_cycle,status,ready_leg_bank_ref,forward_leg_bank_ref,side,basket_code,created_at,settled_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(t.id, t.hash, t.bor, t.len, tok.isin, t.tok, t.fv, t.rl, t.rate, t.tenor,
        t.td, t.mat, t.cyc, t.st, t.bref, t.fref, "BORROW", t.bkt, t.td, t.sat);

    if (t.st !== "PENDING") {
      audit(t.bor, "ORDER_PLACED", { tradeId: t.id, faceValue: t.fv, basketCode: t.bkt });
      audit("did:repo:CLEAR-ADMIN", "READY_LEG_SETTLED", { tradeId: t.id, bankRef: t.bref });
      if (t.st === "SETTLED") {
        audit("did:repo:CLEAR-ADMIN", "FORWARD_LEG_SETTLED", { tradeId: t.id, bankRef: t.fref });
      }
    } else {
      audit(t.bor, "ORDER_PLACED", { tradeId: t.id, faceValue: t.fv, basketCode: t.bkt });
    }
  }

  // ── KYC + login audit history ───────────────────────────────────────────────
  for (const m of members) {
    if (m.role !== "ADMIN") {
      audit(m.did, "KYC_APPROVED", { memberType: m.type });
    }
  }
  audit("did:repo:CLEAR-ADMIN", "LOGIN", { ip: "192.168.1.1" });

  console.log("[db] Demo data seeded - 10 members (banks, NBFCs, corporate treasury, insurer), 12 collateral tokens, 15 trades (6 settled, 5 active, 4 pending), full audit history");
}






