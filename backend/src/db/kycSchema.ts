/**
 * db/kycSchema.ts — Onboarding & KYC tables.
 */

import { db } from "./index.js";

export function initKycSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      app_id           TEXT PRIMARY KEY,
      entity_name      TEXT NOT NULL,
      email            TEXT NOT NULL,
      password_hash    TEXT NOT NULL,
      member_type      TEXT NOT NULL,
      requested_role   TEXT NOT NULL,
      pan              TEXT,
      cin              TEXT,
      lei              TEXT,
      contact_person   TEXT,
      contact_phone    TEXT,
      status           TEXT NOT NULL DEFAULT 'SUBMITTED',
      review_note      TEXT,
      reviewed_by      TEXT,
      assigned_did     TEXT,
      created_at       TEXT NOT NULL,
      updated_at       TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kyc_documents (
      doc_id      TEXT PRIMARY KEY,
      app_id      TEXT NOT NULL,
      doc_type    TEXT NOT NULL,
      file_name   TEXT NOT NULL,
      file_path   TEXT NOT NULL,
      mime_type   TEXT,
      size_bytes  INTEGER,
      uploaded_at TEXT NOT NULL
    );
  `);
  console.log("[db] KYC schema ready");
}