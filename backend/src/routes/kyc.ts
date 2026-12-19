/**
 * routes/kyc.ts — Onboarding & KYC workflow.
 */

import { Router } from "express";
import { randomBytes } from "node:crypto";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";
import bcrypt from "bcryptjs";
import { db, audit } from "../db/index.js";
import { requireAuth, requireRole, type AuthedRequest } from "../auth/index.js";

export const kycRouter = Router();

const __dirname = dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = join(__dirname, "..", "..", "uploads");
if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });

const VALID_TYPES = ["BANK", "NBFC", "MUTUAL_FUND", "INSURANCE", "CORPORATE"];
const VALID_ROLES = ["BORROWER", "LENDER", "CLEARING_MEMBER"];

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${randomBytes(3).toString("hex")}`;
}

// PUBLIC: submit an application
kycRouter.post("/apply", (req, res) => {
  const {
    entityName, email, password, memberType, requestedRole,
    pan, cin, lei, contactPerson, contactPhone,
  } = req.body ?? {};

  if (!entityName || !email || !password) {
    return res.status(400).json({ error: "entityName, email and password are required" });
  }
  if (!VALID_TYPES.includes(memberType)) {
    return res.status(400).json({ error: `memberType must be one of ${VALID_TYPES.join(", ")}` });
  }
  if (!VALID_ROLES.includes(requestedRole)) {
    return res.status(400).json({ error: `requestedRole must be one of ${VALID_ROLES.join(", ")}` });
  }

  const existingMember = db.prepare(`SELECT did FROM members WHERE email = ?`).get(email);
  if (existingMember) return res.status(409).json({ error: "a member with this email already exists" });
  const existingApp = db.prepare(
    `SELECT app_id FROM applications WHERE email = ? AND status IN ('SUBMITTED','UNDER_REVIEW','INFO_REQUESTED')`
  ).get(email);
  if (existingApp) return res.status(409).json({ error: "an application with this email is already in progress" });

  const appId = newId("APP");
  const now = new Date().toISOString();
  const passwordHash = bcrypt.hashSync(password, 10);

  db.prepare(`
    INSERT INTO applications
      (app_id, entity_name, email, password_hash, member_type, requested_role,
       pan, cin, lei, contact_person, contact_phone, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?, ?)
  `).run(
    appId, entityName, email, passwordHash, memberType, requestedRole,
    pan ?? null, cin ?? null, lei ?? null, contactPerson ?? null, contactPhone ?? null,
    now, now
  );

  audit(null, "KYC_APPLY", { appId, entityName, email, requestedRole });
  res.status(201).json({ appId, status: "SUBMITTED" });
});

// PUBLIC: upload a document for an application
kycRouter.post("/:appId/documents", (req, res) => {
  const { appId } = req.params;
  const { docType, fileName, mimeType, dataBase64 } = req.body ?? {};

  const app = db.prepare(`SELECT * FROM applications WHERE app_id = ?`).get(appId) as any;
  if (!app) return res.status(404).json({ error: "application not found" });
  if (!docType || !fileName || !dataBase64) {
    return res.status(400).json({ error: "docType, fileName and dataBase64 are required" });
  }

  let buffer;
  try {
    buffer = Buffer.from(String(dataBase64).split(",").pop() ?? "", "base64");
  } catch {
    return res.status(400).json({ error: "invalid base64 file data" });
  }
  if (buffer.length === 0) return res.status(400).json({ error: "empty file" });
  if (buffer.length > 10 * 1024 * 1024) return res.status(400).json({ error: "file exceeds 10MB" });

  const docId = newId("DOC");
  const safeExt = extname(fileName).slice(0, 10) || ".bin";
  const storedName = `${docId}${safeExt}`;
  writeFileSync(join(UPLOAD_DIR, storedName), buffer);

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO kyc_documents
      (doc_id, app_id, doc_type, file_name, file_path, mime_type, size_bytes, uploaded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(docId, appId, docType, fileName, storedName, mimeType ?? null, buffer.length, now);

  audit(null, "KYC_DOC_UPLOAD", { appId, docId, docType, fileName });
  res.status(201).json({ docId, fileName, sizeBytes: buffer.length });
});

// PUBLIC: check status
kycRouter.get("/:appId/status", (req, res) => {
  const app = db.prepare(
    `SELECT app_id, entity_name, email, status, review_note, assigned_did, created_at, updated_at
     FROM applications WHERE app_id = ?`
  ).get(req.params.appId) as any;
  if (!app) return res.status(404).json({ error: "application not found" });
  res.json({ application: app });
});

// ADMIN: list all applications
kycRouter.get("/applications", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), (req, res) => {
  const status = req.query.status as string | undefined;
  const rows = status
    ? db.prepare(`SELECT * FROM applications WHERE status = ? ORDER BY created_at DESC`).all(status)
    : db.prepare(`SELECT * FROM applications ORDER BY created_at DESC`).all();
  res.json({ applications: rows });
});

// ADMIN: one application with its documents
kycRouter.get("/applications/:appId", requireAuth, requireRole("ADMIN", "CLEARING_MEMBER"), (req, res) => {
  const app = db.prepare(`SELECT * FROM applications WHERE app_id = ?`).get(req.params.appId) as any;
  if (!app) return res.status(404).json({ error: "application not found" });
  const documents = db.prepare(
    `SELECT doc_id, doc_type, file_name, mime_type, size_bytes, uploaded_at
     FROM kyc_documents WHERE app_id = ? ORDER BY uploaded_at ASC`
  ).all(req.params.appId);
  res.json({ application: app, documents });
});

// ADMIN: decision — approve | reject | request-info
kycRouter.post(
  "/applications/:appId/decision",
  requireAuth,
  requireRole("ADMIN", "CLEARING_MEMBER"),
  (req: AuthedRequest, res) => {
    const { appId } = req.params;
    const { decision, note, creditLimit } = req.body ?? {};
    const valid = ["APPROVE", "REJECT", "REQUEST_INFO"];
    if (!valid.includes(decision)) {
      return res.status(400).json({ error: `decision must be one of ${valid.join(", ")}` });
    }

    const app = db.prepare(`SELECT * FROM applications WHERE app_id = ?`).get(appId) as any;
    if (!app) return res.status(404).json({ error: "application not found" });
    if (app.status === "APPROVED") {
      return res.status(409).json({ error: "application is already approved" });
    }

    const now = new Date().toISOString();
    const adminDid = req.user!.did;

    if (decision === "APPROVE") {
      const did = `did:repo:${app.member_type.slice(0, 4)}-${randomBytes(3).toString("hex")}`;
      const limit = Number(creditLimit) > 0 ? Number(creditLimit) : 10_000_000_000;
      const borrowingLimit = app.requested_role === "BORROWER" ? 0 : 0;
      const lendingCapacity = app.requested_role === "LENDER" ? limit : 0;

      db.prepare(`
        INSERT INTO members
          (did, entity_name, email, password_hash, member_type, role,
           credit_limit, borrowing_limit, lending_capacity, active, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `).run(
        did, app.entity_name, app.email, app.password_hash, app.member_type,
        app.requested_role, limit, borrowingLimit, lendingCapacity, now
      );

      db.prepare(`
        UPDATE applications
        SET status = 'APPROVED', review_note = ?, reviewed_by = ?, assigned_did = ?, updated_at = ?
        WHERE app_id = ?
      `).run(note ?? "Approved", adminDid, did, now, appId);

      audit(adminDid, "KYC_APPROVED", { appId, did, role: app.requested_role });
      return res.json({ status: "APPROVED", assignedDid: did });
    }

    const newStatus = decision === "REJECT" ? "REJECTED" : "INFO_REQUESTED";
    db.prepare(`
      UPDATE applications SET status = ?, review_note = ?, reviewed_by = ?, updated_at = ?
      WHERE app_id = ?
    `).run(newStatus, note ?? null, adminDid, now, appId);

    audit(adminDid, `KYC_${newStatus}`, { appId, note });
    res.json({ status: newStatus });
  }
);
