-- ============================================================
-- ANARA Web App — Cloudflare D1 (SQLite) Schema
-- Sesuai Konsep Web App ANARA v1.1 (Bagian 8: Skema Data Ringkas)
-- ============================================================

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'partner', 'worker', 'social_admin', 'client')),
  title TEXT NOT NULL,
  unit TEXT DEFAULT 'all',
  whatsapp TEXT,
  email TEXT,
  pin_hash TEXT NOT NULL,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT,
  institution TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workers (
  id TEXT PRIMARY KEY,
  profile_id TEXT,
  name TEXT NOT NULL,
  role_type TEXT NOT NULL CHECK (role_type IN ('worker', 'social_admin')),
  specialty_unit TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  honor_rate INTEGER DEFAULT 0,
  start_date TEXT,
  contract_number TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY,
  unit TEXT NOT NULL CHECK (unit IN ('studio', 'edukasi', 'tech')),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  price_type TEXT NOT NULL CHECK (price_type IN ('fixed', 'range')),
  price_min INTEGER NOT NULL,
  price_max INTEGER NOT NULL,
  dp_scheme TEXT DEFAULT '50/50' CHECK (dp_scheme IN ('50/50', '30/70')),
  est_days INTEGER DEFAULT 7,
  revisions_included INTEGER DEFAULT 2,
  deliverables_json TEXT NOT NULL,
  is_featured INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  client_id TEXT,
  client_name TEXT NOT NULL,
  client_whatsapp TEXT NOT NULL,
  client_email TEXT,
  unit TEXT NOT NULL CHECK (unit IN ('studio', 'edukasi', 'tech')),
  package_id TEXT NOT NULL,
  package_name TEXT NOT NULL,
  brief TEXT NOT NULL,
  deadline TEXT NOT NULL,
  edu_track TEXT CHECK (edu_track IN ('reguler', 'rpl', NULL)),
  edu_campus TEXT,
  edu_doc_type TEXT,
  tech_domain TEXT,
  include_source_code INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'masuk_brief' CHECK (
    status IN (
      'masuk_brief',
      'penawaran_kontrak',
      'menunggu_dp',
      'pengerjaan',
      'revisi',
      'menunggu_pelunasan',
      'serah_terima',
      'selesai',
      'ditahan',
      'dibatalkan'
    )
  ),
  assignee_id TEXT NOT NULL,
  assignee_name TEXT NOT NULL,
  quoted_amount INTEGER NOT NULL,
  final_amount INTEGER NOT NULL,
  dp_scheme TEXT DEFAULT '50/50' CHECK (dp_scheme IN ('50/50', '30/70')),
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

CREATE TABLE IF NOT EXISTS order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  actor_name TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sop_checks (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  sop_code TEXT NOT NULL,
  label TEXT NOT NULL,
  is_done INTEGER DEFAULT 0,
  checked_by TEXT,
  checked_at TEXT,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  worker_id TEXT,
  template_code TEXT NOT NULL CHECK (template_code IN ('01', '02', '03', '04', '05', '06', '07')),
  template_name TEXT NOT NULL,
  contract_number TEXT NOT NULL,
  title TEXT NOT NULL,
  body_text TEXT NOT NULL,
  fields_json TEXT NOT NULL,
  version INTEGER DEFAULT 1,
  doc_hash TEXT NOT NULL,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'signed', 'cancelled')),
  verify_code TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS signatures (
  id TEXT PRIMARY KEY,
  contract_id TEXT NOT NULL,
  signer_name TEXT NOT NULL,
  signer_whatsapp TEXT,
  verify_code_used TEXT NOT NULL,
  doc_hash TEXT NOT NULL,
  version INTEGER NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  signed_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL,
  invoice_type TEXT NOT NULL CHECK (invoice_type IN ('dp', 'pelunasan')),
  amount INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'pending_verification', 'paid', 'overdue', 'paused')),
  paid_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  payer_name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  transfer_ref TEXT,
  proof_note TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
  confirmed_by TEXT,
  confirmed_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS finance_splits (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE,
  order_number TEXT NOT NULL,
  unit TEXT NOT NULL,
  assignee_name TEXT NOT NULL,
  phase INTEGER NOT NULL CHECK (phase IN (1, 2, 3)),
  gross_amount INTEGER NOT NULL,
  referral_by TEXT,
  referral_amount INTEGER DEFAULT 0,
  net_base INTEGER NOT NULL,
  worker_pct INTEGER NOT NULL,
  cash_pct INTEGER NOT NULL,
  ops_pct INTEGER NOT NULL,
  profit_pct INTEGER NOT NULL,
  worker_amount INTEGER NOT NULL,
  cash_amount INTEGER NOT NULL,
  ops_amount INTEGER NOT NULL,
  profit_amount INTEGER NOT NULL,
  owner_profit_60 INTEGER NOT NULL,
  partner_profit_40 INTEGER NOT NULL,
  emergency_locked_20 INTEGER NOT NULL,
  month_key TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cash_ledger (
  id TEXT PRIMARY KEY,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('in', 'out')),
  bucket TEXT NOT NULL CHECK (bucket IN ('kas', 'operasional', 'darurat', 'laba', 'jasa', 'referral')),
  order_id TEXT,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL,
  recorded_by TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settlements (
  id TEXT PRIMARY KEY,
  month_key TEXT NOT NULL UNIQUE,
  phase INTEGER NOT NULL,
  total_revenue INTEGER NOT NULL,
  owner_profit_total INTEGER NOT NULL,
  partner_profit_total INTEGER NOT NULL,
  partner_honor_role INTEGER NOT NULL,
  worker_fee_total INTEGER NOT NULL,
  emergency_fund_total INTEGER NOT NULL,
  cash_balance_snapshot INTEGER NOT NULL,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'paid')),
  prepared_by TEXT,
  approved_by TEXT,
  approved_at TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  file_category TEXT NOT NULL CHECK (file_category IN ('bahan', 'draf', 'file_akhir', 'bukti_bayar')),
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size_kb INTEGER DEFAULT 0,
  is_edu_confidential INTEGER DEFAULT 0,
  requires_full_payment INTEGER DEFAULT 0,
  uploaded_by TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS automation_rules (
  id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  trigger_desc TEXT NOT NULL,
  action_desc TEXT NOT NULL,
  wa_template TEXT NOT NULL,
  is_enabled INTEGER DEFAULT 1,
  last_run_at TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  rule_key TEXT NOT NULL,
  order_id TEXT,
  recipient TEXT NOT NULL,
  channel TEXT DEFAULT 'whatsapp',
  message TEXT NOT NULL,
  status TEXT DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'logged')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media_calendar (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  unit TEXT NOT NULL CHECK (unit IN ('studio', 'tech', 'brand')),
  title TEXT NOT NULL,
  caption TEXT NOT NULL,
  scheduled_date TEXT NOT NULL,
  platform TEXT DEFAULT 'Instagram',
  client_consent_verified INTEGER DEFAULT 1,
  status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'ready', 'published')),
  created_by TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_unit ON orders(unit);
CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_contracts_order ON contracts(order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_order ON invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_splits_month ON finance_splits(month_key);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
