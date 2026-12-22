-- ============================================================
-- Migration 0006: Worker / Team Payout Bank & E-Wallet Accounts
-- ============================================================

CREATE TABLE IF NOT EXISTS user_payout_accounts (
  user_id TEXT PRIMARY KEY,
  method_type TEXT NOT NULL CHECK (method_type IN ('bank', 'ewallet')),
  provider_code TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_holder TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);
