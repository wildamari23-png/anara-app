-- ============================================================
-- Migration 0004: Production-Ready Clean State
-- 1. Remove sample/demo records
-- 2. Add real username + brute-force lockout columns on profiles
-- 3. Support 100/0 (Tanpa DP / Bayar Penuh) & Multi-Item Cart (items_json)
-- 4. Support invoice_type = 'full' (Bayar Penuh 100%)
-- ============================================================

-- 1. Clean all sample/demo data
DELETE FROM signatures;
DELETE FROM contracts;
DELETE FROM payments;
DELETE FROM invoices;
DELETE FROM finance_splits;
DELETE FROM cash_ledger;
DELETE FROM settlements;
DELETE FROM file_blobs;
DELETE FROM files;
DELETE FROM sop_checks;
DELETE FROM order_events;
DELETE FROM orders;
DELETE FROM media_calendar;
DELETE FROM workers WHERE id IN ('wrk-1', 'wrk-2');
DELETE FROM profiles WHERE id IN ('usr-worker-1', 'usr-socmed-1');
DELETE FROM notifications;
DELETE FROM audit_log;

-- 2. Rebuild profiles with username & security lockout
CREATE TABLE IF NOT EXISTS profiles_v2 (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'partner', 'worker', 'social_admin', 'client')),
  title TEXT NOT NULL,
  unit TEXT DEFAULT 'all',
  whatsapp TEXT,
  email TEXT,
  pin_hash TEXT NOT NULL,
  failed_attempts INTEGER DEFAULT 0,
  locked_until TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

INSERT OR REPLACE INTO profiles_v2 (id, username, name, role, title, unit, whatsapp, email, pin_hash, is_active) VALUES
  ('usr-owner', 'wilda', 'M. Wilda Alfiansyah, A.Md.Kes.', 'owner', 'Pemilik · ANARA Studio & Tech', 'studio,tech', '0858-1169-9699', 'owner@anara.id', 'pbkdf2:100000:065da16cd9644003ebfd27f2278c0924:4d7c256dd0077e2e2e044b6c7473616d5b33c9948226bd8f43712303528ad9d3', 1),
  ('usr-partner', 'fadilah', 'M. Fadilah Alkadri', 'partner', 'Mitra Pengelola · Manager Keuangan, Admin WA & Edukasi', 'edukasi', '0858-1169-9699', 'keuangan@anara.id', 'pbkdf2:100000:4eeea704d625980c680ebc3e53f391f0:62a2090b04bbc962198ad67f85fd9a418ee82f14a064756dd4c031ad5d729409', 1);

DROP TABLE IF EXISTS profiles;
ALTER TABLE profiles_v2 RENAME TO profiles;

-- 3. Rebuild orders supporting 100/0 (Tanpa DP) & multi-item cart (items_json)
CREATE TABLE IF NOT EXISTS orders_v2 (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  client_id TEXT,
  client_name TEXT NOT NULL,
  client_whatsapp TEXT NOT NULL,
  client_email TEXT,
  unit TEXT NOT NULL CHECK (unit IN ('studio', 'edukasi', 'tech', 'multi')),
  package_id TEXT NOT NULL,
  package_name TEXT NOT NULL,
  items_json TEXT,
  brief TEXT NOT NULL,
  deadline TEXT NOT NULL,
  edu_track TEXT CHECK (edu_track IN ('reguler', 'rpl', NULL)),
  edu_campus TEXT,
  edu_doc_type TEXT,
  tech_domain TEXT,
  include_source_code INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'masuk_brief' CHECK (
    status IN ('masuk_brief','penawaran_kontrak','menunggu_dp','pengerjaan','revisi','menunggu_pelunasan','serah_terima','selesai','ditahan','dibatalkan')
  ),
  assignee_id TEXT NOT NULL,
  assignee_name TEXT NOT NULL,
  quoted_amount INTEGER NOT NULL,
  final_amount INTEGER NOT NULL,
  dp_scheme TEXT DEFAULT '50/50' CHECK (dp_scheme IN ('50/50', '30/70', '100/0')),
  dp_amount INTEGER NOT NULL,
  remaining_amount INTEGER NOT NULL,
  referral_by TEXT,
  revision_count INTEGER DEFAULT 0,
  max_revisions INTEGER DEFAULT 2,
  is_dp_paid INTEGER DEFAULT 0,
  is_fully_paid INTEGER DEFAULT 0,
  testimonial_consent INTEGER DEFAULT 0,
  media_consent INTEGER DEFAULT 0,
  is_sample INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

DROP TABLE IF EXISTS orders;
ALTER TABLE orders_v2 RENAME TO orders;
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_unit ON orders(unit);
CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);

-- 4. Rebuild invoices supporting 'dp', 'pelunasan', and 'full' (Tanpa DP / Bayar Penuh)
CREATE TABLE IF NOT EXISTS invoices_v2 (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL,
  invoice_type TEXT NOT NULL CHECK (invoice_type IN ('dp', 'pelunasan', 'full')),
  amount INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'pending_verification', 'paid', 'overdue', 'paused')),
  paid_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

DROP TABLE IF EXISTS invoices;
ALTER TABLE invoices_v2 RENAME TO invoices;
CREATE INDEX IF NOT EXISTS idx_invoices_order ON invoices(order_id);

-- Initial clean production audit entry
INSERT INTO audit_log (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary) VALUES
  ('aud-prod-init', 'usr-owner', 'M. Wilda Alfiansyah, A.Md.Kes.', 'owner', 'PROD_LAUNCH', 'app_settings', 'active_phase', 'Sistem ANARA beralih ke mode produksi bersih dengan autentikasi PBKDF2-SHA256, QRIS resmi, keranjang multi-order, dan opsi Tanpa DP.');
