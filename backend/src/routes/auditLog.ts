import { Router } from "express";
import { db } from "../db/index.js";
import { requireAuth, requireRole } from "../auth/index.js";

export const auditRouter = Router();

auditRouter.get("/", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const action = req.query.action as string | undefined;
  const actor = req.query.actor as string | undefined;

  let sql = `SELECT id, actor_did, action, detail, created_at FROM audit_log`;
  const params: unknown[] = [];
  const where: string[] = [];

  if (action) { where.push(`action = ?`); params.push(action); }
  if (actor) { where.push(`actor_did LIKE ?`); params.push(`%${actor}%`); }
  if (where.length) sql += ` WHERE ${where.join(" AND ")}`;
  sql += ` ORDER BY id DESC LIMIT ?`;
  params.push(limit);

  const rows = db.prepare(sql).all(...params);
  const events = rows.map((r: any) => ({
    ...r,
    detail: (() => { try { return JSON.parse(r.detail ?? "{}"); } catch { return r.detail; } })(),
  }));
  res.json({ events, count: events.length });
});

auditRouter.get("/actions", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), (_req, res) => {
  const rows = db.prepare(`SELECT DISTINCT action FROM audit_log ORDER BY action ASC`).all() as { action: string }[];
  res.json({ actions: rows.map((r) => r.action) });
});