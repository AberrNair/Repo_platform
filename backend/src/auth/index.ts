import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { db, audit } from "../db/index.js";

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-only-secret-change-me";
const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_DAYS = 7;

export type Role = "BORROWER" | "LENDER" | "CLEARING_MEMBER" | "ADMIN";

export interface AuthPayload {
  did: string;
  email: string;
  role: Role;
  entityName: string;
}

export interface AuthedRequest extends Request {
  user?: AuthPayload;
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
}

export function issueRefreshToken(memberDid: string): string {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 86_400_000).toISOString();
  db.prepare(
    `INSERT INTO refresh_tokens (token_id, member_did, expires_at, created_at, used)
     VALUES (?, ?, ?, ?, 0)`
  ).run(token, memberDid, expiresAt, new Date().toISOString());
  return token;
}

export function rotateRefreshToken(oldToken: string): {
  accessToken: string;
  refreshToken: string;
  user: AuthPayload;
} | null {
  const row = db.prepare(`SELECT * FROM refresh_tokens WHERE token_id = ?`).get(oldToken) as any;
  if (!row) return null;

  if (row.used === 1) {
    db.prepare(`DELETE FROM refresh_tokens WHERE member_did = ?`).run(row.member_did);
    audit(row.member_did, "REFRESH_TOKEN_REUSE_DETECTED", { tokenId: oldToken.slice(0, 8) });
    return null;
  }

  if (new Date(row.expires_at) < new Date()) {
    db.prepare(`DELETE FROM refresh_tokens WHERE token_id = ?`).run(oldToken);
    return null;
  }

  db.prepare(`UPDATE refresh_tokens SET used = 1 WHERE token_id = ?`).run(oldToken);

  const member = db.prepare(
    `SELECT did, email, role, entity_name FROM members WHERE did = ? AND active = 1`
  ).get(row.member_did) as any;
  if (!member) return null;

  const user: AuthPayload = {
    did: member.did,
    email: member.email,
    role: member.role as Role,
    entityName: member.entity_name,
  };

  return {
    accessToken: signToken(user),
    refreshToken: issueRefreshToken(member.did),
    user,
  };
}

export function revokeRefreshToken(token: string): void {
  db.prepare(`DELETE FROM refresh_tokens WHERE token_id = ?`).run(token);
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "missing or malformed Authorization header" });
    return;
  }
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET) as AuthPayload;
    next();
  } catch {
    res.status(401).json({ error: "invalid or expired token" });
  }
}

export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) { res.status(401).json({ error: "not authenticated" }); return; }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `requires role: ${roles.join(" or ")}` });
      return;
    }
    next();
  };
}