import initSqlJs from "sql.js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import bcrypt from "bcryptjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH ?? join(__dirname, "..", "..", "fsvlab.db");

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

  // ── 6 Members ──────────────────────────────────────────────────────────────
  const members = [
    { did: "did:fsv:HDFC-001",   name: "HDFC Bank Ltd",              email: "borrower@fsvlab.test",   role: "BORROWER",         type: "BANK",            cl: 100000000000, bl: 8000000000,  lc: 0            },
    { did: "did:fsv:AXISB-002",  name: "Axis Bank Ltd",              email: "borrower2@fsvlab.test",  role: "BORROWER",         type: "BANK",            cl: 75000000000,  bl: 5000000000,  lc: 0            },
    { did: "did:fsv:BAJFIN-003", name: "Bajaj Finance Ltd",          email: "borrower3@fsvlab.test",  role: "BORROWER",         type: "NBFC",            cl: 50000000000,  bl: 3000000000,  lc: 0            },
    { did: "did:fsv:SBIMF-007",  name: "SBI Mutual Fund",            email: "lender@fsvlab.test",     role: "LENDER",           type: "MUTUAL_FUND",     cl: 100000000000, bl: 0,           lc: 50000000000  },
    { did: "did:fsv:HDFCMF-008", name: "HDFC Mutual Fund",           email: "lender2@fsvlab.test",    role: "LENDER",           type: "MUTUAL_FUND",     cl: 80000000000,  bl: 0,           lc: 40000000000  },
    { did: "did:fsv:ARCL-ADMIN", name: "FSV Lab Clearing (Admin)",   email: "admin@fsvlab.test",      role: "ADMIN",            type: "CLEARING_MEMBER", cl: 0,            bl: 0,           lc: 0            },
  ];

  for (const m of members) {
    db.prepare(`INSERT INTO members
      (did,entity_name,email,password_hash,member_type,role,credit_limit,borrowing_limit,lending_capacity,active,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,1,?)`)
      .run(m.did, m.name, m.email, pw, m.type, m.role, m.cl, m.bl, m.lc, d(30));
  }

  // ── 8 Collateral tokens ────────────────────────────────────────────────────
  const tokens = [
    { id: "TOK-HDFC-001", own: "did:fsv:HDFC-001",   isin: "INE001A01036", qty: 20000000000, mv: 20200000000, hc: 0.10, ev: 18180000000, bkt: "CORPAAA",   rat: "AAA", st: "AVAILABLE" },
    { id: "TOK-HDFC-002", own: "did:fsv:HDFC-001",   isin: "INE040A01034", qty: 10000000000, mv: 10100000000, hc: 0.10, ev: 9090000000,  bkt: "CORPAAA",   rat: "AAA", st: "AVAILABLE" },
    { id: "TOK-HDFC-003", own: "did:fsv:HDFC-001",   isin: "INE238A01034", qty: 15000000000, mv: 15150000000, hc: 0.15, ev: 12877500000, bkt: "PSBFIAAA",  rat: "AAA", st: "LOCKED"    },
    { id: "TOK-AXIS-001", own: "did:fsv:AXISB-002",  isin: "INE261F01014", qty: 8000000000,  mv: 8080000000,  hc: 0.10, ev: 7272000000,  bkt: "CORPAAA",   rat: "AAA", st: "AVAILABLE" },
    { id: "TOK-AXIS-002", own: "did:fsv:AXISB-002",  isin: "INE733E01010", qty: 5000000000,  mv: 5075000000,  hc: 0.075,ev: 4694375000,  bkt: "NBHFCAAA",  rat: "AAA", st: "LOCKED"    },
    { id: "TOK-BAJ-001",  own: "did:fsv:BAJFIN-003", isin: "INE296A01024", qty: 6000000000,  mv: 6060000000,  hc: 0.15, ev: 5151000000,  bkt: "NBHFCAAA",  rat: "AAA", st: "AVAILABLE" },
    { id: "TOK-BAJ-002",  own: "did:fsv:BAJFIN-003", isin: "INE523H01014", qty: 3000000000,  mv: 3030000000,  hc: 0.20, ev: 2424000000,  bkt: "CORPAA+",   rat: "AA+", st: "AVAILABLE" },
    { id: "TOK-HDFC-004", own: "did:fsv:HDFC-001",   isin: "INE883F09001", qty: 4000000000,  mv: 4000000000,  hc: 0.05, ev: 3800000000,  bkt: "CPA1+",     rat: "A1+", st: "AVAILABLE" },
  ];

  for (const t of tokens) {
    db.prepare(`INSERT INTO collateral_tokens
      (token_id,owner_did,isin,quantity,market_value,haircut_rate,eligible_value,basket_code,rating,status,created_at,last_updated)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(t.id, t.own, t.isin, t.qty, t.mv, t.hc, t.ev, t.bkt, t.rat, t.st, d(20), now);
  }

  // ── 12 Trades ──────────────────────────────────────────────────────────────
  const trades = [
    // SETTLED trades (historical)
    { id:"TRD-DEMO-001", hash:"0xabc111def456abc111def456abc111de", bor:"did:fsv:HDFC-001",   len:"did:fsv:SBIMF-007",  isin:"INE001A01036", tok:"TOK-HDFC-001", fv:2000000000,  rl:1999589041, rate:0.0725, tenor:1,  td:d(10), mat:d(9),  cyc:"T+0", st:"SETTLED", bref:"HDFC-SL-001",  fref:"HDFC-FL-001",  sat:d(9)  },
    { id:"TRD-DEMO-002", hash:"0xdef222abc123def222abc123def222ab", bor:"did:fsv:HDFC-001",   len:"did:fsv:HDFCMF-008", isin:"INE040A01034", tok:"TOK-HDFC-002", fv:5000000000,  rl:4999041096, rate:0.0700, tenor:1,  td:d(8),  mat:d(7),  cyc:"T+0", st:"SETTLED", bref:"ICICI-SL-002", fref:"ICICI-FL-002", sat:d(7)  },
    { id:"TRD-DEMO-003", hash:"0x789abc333def789abc333def789abc33", bor:"did:fsv:AXISB-002",  len:"did:fsv:SBIMF-007",  isin:"INE261F01014", tok:"TOK-AXIS-001", fv:3000000000,  rl:2998808219, rate:0.0730, tenor:2,  td:d(7),  mat:d(5),  cyc:"T+1", st:"SETTLED", bref:"AXIS-SL-003",  fref:"AXIS-FL-003",  sat:d(5)  },
    { id:"TRD-DEMO-004", hash:"0x321cba444fed321cba444fed321cba44", bor:"did:fsv:BAJFIN-003", len:"did:fsv:HDFCMF-008", isin:"INE296A01024", tok:"TOK-BAJ-001",  fv:1500000000,  rl:1499794521, rate:0.0750, tenor:1,  td:d(6),  mat:d(5),  cyc:"T+0", st:"SETTLED", bref:"HDFC-SL-004",  fref:"HDFC-FL-004",  sat:d(5)  },
    { id:"TRD-DEMO-005", hash:"0x555eee666fff555eee666fff555eee66", bor:"did:fsv:HDFC-001",   len:"did:fsv:SBIMF-007",  isin:"INE001A01036", tok:"TOK-HDFC-001", fv:8000000000,  rl:7997808219, rate:0.0725, tenor:2,  td:d(5),  mat:d(3),  cyc:"T+0", st:"SETTLED", bref:"HDFC-SL-005",  fref:"HDFC-FL-005",  sat:d(3)  },
    // ACTIVE trades (currently open)
    { id:"TRD-DEMO-006", hash:"0x666fff777aaa666fff777aaa666fff77", bor:"did:fsv:HDFC-001",   len:"did:fsv:SBIMF-007",  isin:"INE238A01034", tok:"TOK-HDFC-003", fv:10000000000, rl:9997808219, rate:0.0720, tenor:7,  td:d(3),  mat:f(4),  cyc:"T+0", st:"ACTIVE",  bref:"HDFC-SL-006",  fref:null,           sat:null  },
    { id:"TRD-DEMO-007", hash:"0x777bbb888ccc777bbb888ccc777bbb88", bor:"did:fsv:AXISB-002",  len:"did:fsv:HDFCMF-008", isin:"INE733E01010", tok:"TOK-AXIS-002", fv:4000000000,  rl:3999452055, rate:0.0725, tenor:3,  td:d(2),  mat:f(1),  cyc:"T+1", st:"ACTIVE",  bref:"ICICI-SL-007", fref:null,           sat:null  },
    { id:"TRD-DEMO-008", hash:"0x888ddd999eee888ddd999eee888ddd99", bor:"did:fsv:BAJFIN-003", len:"did:fsv:SBIMF-007",  isin:"INE296A01024", tok:"TOK-BAJ-001",  fv:2500000000,  rl:2499657534, rate:0.0730, tenor:14, td:d(1),  mat:f(13), cyc:"T+0", st:"ACTIVE",  bref:"AXIS-SL-008",  fref:null,           sat:null  },
    { id:"TRD-DEMO-009", hash:"0x999fff000aaa999fff000aaa999fff00", bor:"did:fsv:HDFC-001",   len:"did:fsv:HDFCMF-008", isin:"INE001A01036", tok:"TOK-HDFC-001", fv:6000000000,  rl:5998849315, rate:0.0700, tenor:30, td:d(1),  mat:f(29), cyc:"T+0", st:"ACTIVE",  bref:"HDFC-SL-009",  fref:null,           sat:null  },
    // PENDING trades (awaiting settlement)
    { id:"TRD-DEMO-010", hash:"0xaaabbb111ccc000ddd111eee222fff33", bor:"did:fsv:HDFC-001",   len:"did:fsv:SBIMF-007",  isin:"INE040A01034", tok:"TOK-HDFC-002", fv:3000000000,  rl:2999589041, rate:0.0725, tenor:1,  td:now,   mat:f(1),  cyc:"T+0", st:"PENDING", bref:null,           fref:null,           sat:null  },
    { id:"TRD-DEMO-011", hash:"0xbbbccc222ddd111eee222fff333aaa44", bor:"did:fsv:AXISB-002",  len:"did:fsv:HDFCMF-008", isin:"INE261F01014", tok:"TOK-AXIS-001", fv:2000000000,  rl:1999726027, rate:0.0750, tenor:2,  td:now,   mat:f(2),  cyc:"T+1", st:"PENDING", bref:null,           fref:null,           sat:null  },
    { id:"TRD-DEMO-012", hash:"0xccc444ddd555eee666fff777aaa888bb", bor:"did:fsv:BAJFIN-003", len:"did:fsv:SBIMF-007",  isin:"INE523H01014", tok:"TOK-BAJ-002",  fv:1000000000,  rl:999931507,  rate:0.0700, tenor:1,  td:now,   mat:f(1),  cyc:"T+0", st:"PENDING", bref:null,           fref:null,           sat:null  },
  ];

  for (const t of trades) {
    db.prepare(`INSERT INTO trades
      (trade_id,trade_hash,borrower_did,lender_did,collateral_isin,collateral_token,
       face_value,ready_leg_value,repo_rate,tenor,trade_date,maturity_date,
       settlement_cycle,status,ready_leg_bank_ref,forward_leg_bank_ref,side,basket_code,created_at,settled_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(t.id, t.hash, t.bor, t.len, t.isin, t.tok, t.fv, t.rl, t.rate, t.tenor,
        t.td, t.mat, t.cyc, t.st, t.bref, t.fref, "BORROW",
        t.isin==="INE238A01034"||t.isin==="INE733E01010"?"PSBFIAAA":t.isin==="INE523H01014"?"CORPAA+":t.isin==="INE296A01024"||t.isin==="INE261F01014"?"NBHFCAAA":"CORPAAA",
        t.td, t.sat);
  }

  // Lock collateral for active trades
  db.prepare(`UPDATE collateral_tokens SET status='LOCKED', locked_to_trade='0x666fff777aaa666fff777aaa666fff77' WHERE token_id='TOK-HDFC-003'`).run();
  db.prepare(`UPDATE collateral_tokens SET status='LOCKED', locked_to_trade='0x777bbb888ccc777bbb888ccc777bbb88' WHERE token_id='TOK-AXIS-002'`).run();

  // Update borrowing limits to reflect active + pending trades
  db.prepare(`UPDATE members SET borrowing_limit=borrowing_limit-19000000000 WHERE did='did:fsv:HDFC-001'`).run();
  db.prepare(`UPDATE members SET borrowing_limit=borrowing_limit-8000000000  WHERE did='did:fsv:AXISB-002'`).run();
  db.prepare(`UPDATE members SET borrowing_limit=borrowing_limit-3500000000  WHERE did='did:fsv:BAJFIN-003'`).run();
  db.prepare(`UPDATE members SET lending_capacity=lending_capacity-21500000000 WHERE did='did:fsv:SBIMF-007'`).run();
  db.prepare(`UPDATE members SET lending_capacity=lending_capacity-12000000000 WHERE did='did:fsv:HDFCMF-008'`).run();

  // ── Audit history ──────────────────────────────────────────────────────────
  const auditEvents = [
    { did: "did:fsv:ARCL-ADMIN", action: "LOGIN",               detail: { ip: "192.168.1.1" },                          at: d(30) },
    { did: "did:fsv:HDFC-001",   action: "KYC_APPROVED",        detail: { memberType: "BANK" },                          at: d(29) },
    { did: "did:fsv:AXISB-002",  action: "KYC_APPROVED",        detail: { memberType: "BANK" },                          at: d(28) },
    { did: "did:fsv:BAJFIN-003", action: "KYC_APPROVED",        detail: { memberType: "NBFC" },                          at: d(27) },
    { did: "did:fsv:SBIMF-007",  action: "KYC_APPROVED",        detail: { memberType: "MUTUAL_FUND" },                   at: d(27) },
    { did: "did:fsv:HDFCMF-008", action: "KYC_APPROVED",        detail: { memberType: "MUTUAL_FUND" },                   at: d(26) },
    { did: "did:fsv:HDFC-001",   action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-001", faceValue: 2000000000 }, at: d(10) },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-001" },                    at: d(10) },
    { did: "did:fsv:ARCL-ADMIN", action: "FORWARD_LEG_SETTLED", detail: { tradeId: "TRD-DEMO-001" },                    at: d(9)  },
    { did: "did:fsv:HDFC-001",   action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-002", faceValue: 5000000000 }, at: d(8)  },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-002" },                    at: d(8)  },
    { did: "did:fsv:ARCL-ADMIN", action: "FORWARD_LEG_SETTLED", detail: { tradeId: "TRD-DEMO-002" },                    at: d(7)  },
    { did: "did:fsv:AXISB-002",  action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-003", faceValue: 3000000000 }, at: d(7)  },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-003" },                    at: d(7)  },
    { did: "did:fsv:ARCL-ADMIN", action: "FORWARD_LEG_SETTLED", detail: { tradeId: "TRD-DEMO-003" },                    at: d(5)  },
    { did: "did:fsv:BAJFIN-003", action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-004", faceValue: 1500000000 }, at: d(6)  },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-004" },                    at: d(6)  },
    { did: "did:fsv:ARCL-ADMIN", action: "FORWARD_LEG_SETTLED", detail: { tradeId: "TRD-DEMO-004" },                    at: d(5)  },
    { did: "did:fsv:HDFC-001",   action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-005", faceValue: 8000000000 }, at: d(5)  },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-005" },                    at: d(5)  },
    { did: "did:fsv:ARCL-ADMIN", action: "FORWARD_LEG_SETTLED", detail: { tradeId: "TRD-DEMO-005" },                    at: d(3)  },
    { did: "did:fsv:HDFC-001",   action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-006", faceValue: 10000000000 }, at: d(3) },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-006" },                    at: d(3)  },
    { did: "did:fsv:AXISB-002",  action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-007", faceValue: 4000000000 }, at: d(2)  },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-007" },                    at: d(2)  },
    { did: "did:fsv:BAJFIN-003", action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-008", faceValue: 2500000000 }, at: d(1)  },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-008" },                    at: d(1)  },
    { did: "did:fsv:HDFC-001",   action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-009", faceValue: 6000000000 }, at: d(1)  },
    { did: "did:fsv:ARCL-ADMIN", action: "READY_LEG_SETTLED",   detail: { tradeId: "TRD-DEMO-009" },                    at: d(1)  },
    { did: "did:fsv:HDFC-001",   action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-010", faceValue: 3000000000 }, at: now   },
    { did: "did:fsv:AXISB-002",  action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-011", faceValue: 2000000000 }, at: now   },
    { did: "did:fsv:BAJFIN-003", action: "ORDER_PLACED",        detail: { tradeId: "TRD-DEMO-012", faceValue: 1000000000 }, at: now   },
    { did: "did:fsv:ARCL-ADMIN", action: "LOGIN",               detail: { ip: "192.168.1.1" },                          at: now   },
  ];

  for (const e of auditEvents) {
    db.prepare(`INSERT INTO audit_log (actor_did,action,detail,created_at) VALUES (?,?,?,?)`)
      .run(e.did, e.action, JSON.stringify(e.detail), e.at);
  }

  console.log("[db] Demo data seeded - 6 members, 8 collateral tokens, 12 trades (5 settled, 4 active, 3 pending), 33 audit events");
}
