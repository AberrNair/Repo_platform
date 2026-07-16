import { db } from "./index.js";

export function initAuthSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      token_id    TEXT PRIMARY KEY,
      member_did  TEXT NOT NULL,
      expires_at  TEXT NOT NULL,
      created_at  TEXT NOT NULL,
      used        INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_rt_member ON refresh_tokens(member_did);
  `);
  console.log("[db] Auth schema ready");
}

export function pruneRefreshTokens(): void {
  const now = new Date().toISOString();
  db.prepare(
    `DELETE FROM refresh_tokens WHERE expires_at < ? OR used = 1`
  ).run(now);
  console.log("[auth] Stale refresh tokens pruned");
}